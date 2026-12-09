// A page's words as one rich-text document (`polymorph-rich-text/1`), typed,
// and how the wiki reads it. RichTextContent draws the document as JSON, so
// `json` writes it as `PMJSONValue`.
//
// The document format has no table and no callout, so the wiki keeps two
// conventions inside it, as the web app's `logic/body.ts` does: a code block
// whose language is `table` is a table, one row a line and cells divided by
// `|`, and a quote that opens with `Note:`, `Tip:`, `Warning:` or
// `Important:` is a callout. `parts` cuts the document at its headings and at
// those blocks, and the reader draws each part with the member that suits it.

import Foundation
import PolymorphUI

struct Doc: Codable, Hashable, Sendable {
  static let format = "polymorph-rich-text/1"

  var format = Doc.format
  var blocks: [Block]

  init(_ blocks: [Block]) {
    self.blocks = blocks
  }
}

enum Mark: Hashable, Sendable {
  case bold, italic, strike, code
  case link(String)
  case annotation(String)

  var annotationId: String? {
    if case .annotation(let id) = self { return id }
    return nil
  }
}

enum Inline: Hashable, Sendable {
  case text(String, marks: [Mark])
  case entity(kind: String, id: String, label: String, marks: [Mark])
  case lineBreak

  /// The words a reader sees: an entity's label, a break's space.
  var words: String {
    switch self {
    case .text(let text, _): text
    case .entity(_, _, let label, _): label
    case .lineBreak: " "
    }
  }

  var marks: [Mark] {
    switch self {
    case .text(_, let marks), .entity(_, _, _, let marks): marks
    case .lineBreak: []
    }
  }

  func with(marks: [Mark]) -> Inline {
    switch self {
    case .text(let text, _): .text(text, marks: marks)
    case .entity(let kind, let id, let label, _): .entity(kind: kind, id: id, label: label, marks: marks)
    case .lineBreak: .lineBreak
    }
  }
}

indirect enum Block: Hashable, Sendable {
  case paragraph([Inline])
  case heading(level: Int, [Inline])
  case list(ordered: Bool, start: Int?, items: [[Block]])
  case blockquote([Block])
  case codeBlock(text: String, language: String?)

  /// The block's words on one line.
  var words: String {
    switch self {
    case .paragraph(let content), .heading(_, let content): content.map(\.words).joined()
    case .list(_, _, let items): items.map { $0.map(\.words).joined(separator: " ") }.joined(separator: " ")
    case .blockquote(let blocks): blocks.map(\.words).joined(separator: " ")
    case .codeBlock(let text, _): text
    }
  }
}

// MARK: - Reading

extension Doc {
  static let empty = Doc([])

  /// The words a person reads, on one line.
  var plain: String {
    blocks.map(\.words).joined(separator: " ")
      .split(whereSeparator: { $0.isWhitespace }).joined(separator: " ")
  }

  var isEmpty: Bool { plain.isEmpty }

  var wordCount: Int { plain.isEmpty ? 0 : plain.split(separator: " ").count }

  /// Whole minutes to read it, never under one.
  var readingMinutes: Int { max(1, Int((Double(wordCount) / 220).rounded())) }

  /// The words it opens with: what stands before its first heading, or its
  /// first stretch of prose when it starts with a heading.
  var opening: String {
    guard let first = blocks.firstIndex(where: { !$0.isHeading }) else { return "" }
    let rest = blocks[first...]
    let end = rest.firstIndex(where: \.isHeading) ?? blocks.endIndex
    return Doc(Array(blocks[first..<end])).plain
  }

  /// The people it mentions, in order, once each.
  var mentions: [String] {
    var found: [String] = []
    func walk(_ inlines: [Inline]) {
      for inline in inlines {
        if case .entity(let kind, let id, _, _) = inline, kind == "person", !found.contains(id) {
          found.append(id)
        }
      }
    }
    func visit(_ block: Block) {
      switch block {
      case .paragraph(let content), .heading(_, let content): walk(content)
      case .list(_, _, let items): items.flatMap { $0 }.forEach(visit)
      case .blockquote(let inner): inner.forEach(visit)
      case .codeBlock: break
      }
    }
    blocks.forEach(visit)
    return found
  }

  /// The ids of the annotations it holds.
  var annotations: Set<String> {
    var found = Set<String>()
    mapInlines { inline in
      inline.marks.compactMap(\.annotationId).forEach { found.insert($0) }
      return inline
    }
    return found
  }

  /// A copy with every inline rewritten.
  @discardableResult
  func mapInlines(_ change: (Inline) -> Inline) -> Doc {
    func block(_ held: Block) -> Block {
      switch held {
      case .paragraph(let content): .paragraph(content.map(change))
      case .heading(let level, let content): .heading(level: level, content.map(change))
      case .list(let ordered, let start, let items):
        .list(ordered: ordered, start: start, items: items.map { $0.map(block) })
      case .blockquote(let inner): .blockquote(inner.map(block))
      case .codeBlock: held
      }
    }
    return Doc(blocks.map(block))
  }

  /// The document with one annotation's marks taken off its words.
  func removingAnnotation(_ id: String) -> Doc {
    mapInlines { inline in
      inline.with(marks: inline.marks.filter { $0 != .annotation(id) })
    }
  }

  /// The document with every annotation taken off, as a version keeps it.
  var withoutAnnotations: Doc {
    mapInlines { inline in inline.with(marks: inline.marks.filter { $0.annotationId == nil }) }
  }
}

extension Block {
  var isHeading: Bool {
    if case .heading = self { return true }
    return false
  }
}

// MARK: - Parts

enum CalloutTone: String, Sendable {
  case info, success, warning, danger
}

/// One piece of a page as the reader draws it.
enum Part: Hashable, Sendable {
  case heading(id: String, level: Int, text: String)
  /// A run of plain blocks: `start` and `end` index the document's blocks.
  case prose(start: Int, end: Int, doc: Doc)
  case table(head: [String], rows: [[String]], numeric: [Bool])
  case callout(tone: CalloutTone, title: String, doc: Doc)
}

struct OutlineItem: Hashable, Sendable {
  var id: String
  var label: String
  var level: Int
}

extension Doc {
  /// A heading's words as an id a link can name: lower case, with hyphens for
  /// what is not a letter or a digit.
  static func slug(_ text: String) -> String {
    let folded = text.lowercased().folding(options: .diacriticInsensitive, locale: nil)
    var out = ""
    var dash = false
    for scalar in folded.unicodeScalars {
      if ("a"..."z").contains(scalar) || ("0"..."9").contains(scalar) {
        if dash, !out.isEmpty { out.append("-") }
        dash = false
        out.unicodeScalars.append(scalar)
      } else {
        dash = true
      }
    }
    return out.isEmpty ? "section" : out
  }

  /// A table block's text as a header row, body rows and which columns hold only numbers.
  static func readTable(_ text: String) -> (head: [String], rows: [[String]], numeric: [Bool]) {
    let lines = text.split(separator: "\n").map { $0.trimmingCharacters(in: .whitespaces) }
      .filter { !$0.isEmpty }
      .map { $0.split(separator: "|", omittingEmptySubsequences: false).map { $0.trimmingCharacters(in: .whitespaces) } }
    guard let first = lines.first else { return ([], [], []) }
    let width = lines.map(\.count).max() ?? 0
    let pad = { (row: [String]) in (0..<width).map { $0 < row.count ? row[$0] : "" } }
    let rows = lines.dropFirst().map(pad)
    let number = #/^[-+]?[£$€]?\d[\d,.]*\s?(%|ms|s|h|min|days?|x)?$/#
    let numeric = (0..<width).map { column in
      !rows.isEmpty
        && rows.allSatisfy { $0[column].isEmpty || $0[column].wholeMatch(of: number) != nil }
        && rows.contains { !$0[column].isEmpty }
    }
    return (pad(first), rows, numeric)
  }

  private static func tableText(_ language: String?, _ text: String) -> String? {
    if language == "table" { return text }
    if let language, !language.isEmpty { return nil }
    let lines = text.split(separator: "\n", omittingEmptySubsequences: false)
    guard let first = lines.first, first.trimmingCharacters(in: .whitespaces).lowercased() == "table"
    else { return nil }
    return lines.dropFirst().joined(separator: "\n")
  }

  private static let callouts: [String: CalloutTone] = [
    "Note": .info, "Tip": .success, "Warning": .warning, "Important": .danger,
  ]

  private static func callout(_ block: Block) -> (CalloutTone, String, Doc)? {
    guard case .blockquote(let inner) = block, case .paragraph(let content)? = inner.first,
      case .text(let lead, let marks)? = content.first
    else { return nil }
    guard let match = lead.prefixMatch(of: #/(Note|Tip|Warning|Important):\s*/#) else { return nil }
    let title = String(match.output.1)
    let rest = String(lead[match.range.upperBound...])
    let opened = (rest.isEmpty ? [] : [Inline.text(rest, marks: marks)]) + content.dropFirst()
    return (callouts[title] ?? .info, title, Doc([.paragraph(opened)] + inner.dropFirst()))
  }

  /// The document cut into the parts the reader draws, in order.
  var parts: [Part] {
    var out: [Part] = []
    var seen: [String: Int] = [:]
    var run: Int?
    func close(_ end: Int) {
      guard let start = run else { return }
      out.append(.prose(start: start, end: end, doc: Doc(Array(blocks[start..<end]))))
      run = nil
    }
    for (index, block) in blocks.enumerated() {
      if case .heading(let level, _) = block {
        close(index)
        let text = block.words.trimmingCharacters(in: .whitespaces)
        guard !text.isEmpty else { continue }
        let base = Doc.slug(text)
        let count = seen[base, default: 0]
        seen[base] = count + 1
        out.append(.heading(id: count == 0 ? base : "\(base)-\(count + 1)", level: level, text: text))
        continue
      }
      if case .codeBlock(let text, let language) = block, let table = Doc.tableText(language, text) {
        close(index)
        let read = Doc.readTable(table)
        out.append(.table(head: read.head, rows: read.rows, numeric: read.numeric))
        continue
      }
      if let (tone, title, doc) = Doc.callout(block) {
        close(index)
        out.append(.callout(tone: tone, title: title, doc: doc))
        continue
      }
      if run == nil { run = index }
    }
    close(blocks.count)
    return out
  }

  /// The headings a table of contents lists: the document's first two levels.
  var outline: [OutlineItem] {
    parts.compactMap { part in
      guard case .heading(let id, let level, let text) = part, level < 3 else { return nil }
      return OutlineItem(id: id, label: text, level: level)
    }
  }
}

// MARK: - Lines, for a comparison of versions

extension Doc {
  private static func lines(_ block: Block, indent: String = "") -> [String] {
    switch block {
    case .heading(let level, _): return ["\(String(repeating: "#", count: level)) \(block.words)", ""]
    case .paragraph: return ["\(indent)\(block.words)", ""]
    case .codeBlock(let text, let language):
      return ["```\(language ?? "")"] + text.components(separatedBy: "\n") + ["```", ""]
    case .blockquote(let inner):
      return inner.flatMap { lines($0) }.filter { !$0.isEmpty }.map { "> \($0)" } + [""]
    case .list(let ordered, let start, let items):
      return items.enumerated().flatMap { index, item -> [String] in
        let mark = ordered ? "\((start ?? 1) + index). " : "- "
        let held = item.flatMap { lines($0) }.filter { !$0.isEmpty }
        guard let first = held.first else { return ["\(indent)\(mark)"] }
        return ["\(indent)\(mark)\(first)"] + held.dropFirst().map { "\(indent)  \($0)" }
      } + [""]
    }
  }

  /// The document as lines of text under its title. A paragraph is one line,
  /// so a changed sentence shows as one changed line.
  static func asLines(title: String, _ doc: Doc) -> String {
    var all = [title, ""] + doc.blocks.flatMap { lines($0) }
    while all.last == "" { all.removeLast() }
    return all.joined(separator: "\n")
  }

  /// How many lines a change added and removed, a changed line counting as one of each.
  static func lineChanges(_ before: String, _ after: String) -> (added: Int, removed: Int) {
    var held: [Substring: Int] = [:]
    for line in before.split(separator: "\n") { held[line, default: 0] += 1 }
    var added = 0
    for line in after.split(separator: "\n") {
      if let count = held[line], count > 0 {
        held[line] = count - 1
      } else {
        added += 1
      }
    }
    return (added, held.values.reduce(0, +))
  }
}

// MARK: - Anchors for comments

/// A stretch of one paragraph's words that a comment thread can be anchored
/// to. `path` is the paragraph's place: the block's index, and for a list the
/// item's index.
struct Anchor: Hashable, Sendable {
  var path: [Int]
  var start: Int
  var end: Int
  var text: String
}

extension Doc {
  /// The paragraphs a reader can comment on, with their place: top-level
  /// paragraphs and the first paragraph of each list item.
  var paragraphs: [(path: [Int], content: [Inline])] {
    var out: [(path: [Int], content: [Inline])] = []
    for (index, block) in blocks.enumerated() {
      switch block {
      case .paragraph(let content): out.append(([index], content))
      case .list(_, _, let items):
        for (at, item) in items.enumerated() {
          if case .paragraph(let content)? = item.first { out.append(([index, at], content)) }
        }
      default: break
      }
    }
    return out
  }

  /// Every sentence of the commentable paragraphs, in reading order.
  var sentences: [Anchor] {
    paragraphs.flatMap { path, content -> [Anchor] in
      let text = content.map(\.words).joined()
      var out: [Anchor] = []
      var start = text.startIndex
      var index = text.startIndex
      func push(_ end: String.Index) {
        let piece = text[start..<end]
        let lead = piece.prefix { $0.isWhitespace }.count
        let trimmed = piece.trimmingCharacters(in: .whitespaces)
        if trimmed.count >= 8 {
          let from = text.distance(from: text.startIndex, to: start) + lead
          out.append(Anchor(path: path, start: from, end: from + trimmed.count, text: trimmed))
        }
        start = end
      }
      while index < text.endIndex {
        let next = text.index(after: index)
        if ".!?".contains(text[index]), next == text.endIndex || text[next] == " " { push(next) }
        index = next
      }
      if start < text.endIndex { push(text.endIndex) }
      return out
    }
  }

  /// The first stretch of a commentable paragraph that reads `quote`.
  func find(_ quote: String) -> Anchor? {
    guard !quote.isEmpty else { return nil }
    for (path, content) in paragraphs {
      let text = content.map(\.words).joined()
      if let range = text.range(of: quote) {
        let start = text.distance(from: text.startIndex, to: range.lowerBound)
        return Anchor(path: path, start: start, end: start + quote.count, text: quote)
      }
    }
    return nil
  }

  /// The document with an annotation on an anchor's words. A text run the
  /// anchor cuts is split; an entity it touches is marked whole.
  func annotating(_ anchor: Anchor, id: String) -> Doc {
    func mark(_ content: [Inline]) -> [Inline] {
      var out: [Inline] = []
      var at = 0
      for inline in content {
        let length = inline.words.count
        let from = at
        let to = at + length
        at = to
        guard to > anchor.start, from < anchor.end else {
          out.append(inline)
          continue
        }
        let marked = inline.marks.filter { $0 != .annotation(id) } + [.annotation(id)]
        guard case .text(let text, let marks) = inline else {
          out.append(inline.with(marks: marked))
          continue
        }
        let cutStart = max(0, anchor.start - from)
        let cutEnd = min(length, anchor.end - from)
        let chars = Array(text)
        if cutStart > 0 { out.append(.text(String(chars[0..<cutStart]), marks: marks)) }
        out.append(.text(String(chars[cutStart..<cutEnd]), marks: marked))
        if cutEnd < length { out.append(.text(String(chars[cutEnd...]), marks: marks)) }
      }
      return out
    }
    var next = blocks
    guard let first = anchor.path.first, next.indices.contains(first) else { return self }
    switch next[first] {
    case .paragraph(let content) where anchor.path.count == 1:
      next[first] = .paragraph(mark(content))
    case .list(let ordered, let start, var items) where anchor.path.count == 2:
      let item = anchor.path[1]
      guard items.indices.contains(item), case .paragraph(let content)? = items[item].first
      else { return self }
      items[item][0] = .paragraph(mark(content))
      next[first] = .list(ordered: ordered, start: start, items: items)
    default: return self
    }
    return Doc(next)
  }
}

// MARK: - Codable, as the format writes it

extension Mark: Codable {
  private enum Keys: String, CodingKey { case type, href, id }

  init(from decoder: Decoder) throws {
    let held = try decoder.container(keyedBy: Keys.self)
    switch try held.decode(String.self, forKey: .type) {
    case "bold": self = .bold
    case "italic": self = .italic
    case "strike": self = .strike
    case "code": self = .code
    case "link": self = .link(try held.decode(String.self, forKey: .href))
    case "annotation": self = .annotation(try held.decode(String.self, forKey: .id))
    case let other:
      throw DecodingError.dataCorruptedError(
        forKey: .type, in: held, debugDescription: "No mark \(other)")
    }
  }

  func encode(to encoder: Encoder) throws {
    var held = encoder.container(keyedBy: Keys.self)
    switch self {
    case .bold: try held.encode("bold", forKey: .type)
    case .italic: try held.encode("italic", forKey: .type)
    case .strike: try held.encode("strike", forKey: .type)
    case .code: try held.encode("code", forKey: .type)
    case .link(let href):
      try held.encode("link", forKey: .type)
      try held.encode(href, forKey: .href)
    case .annotation(let id):
      try held.encode("annotation", forKey: .type)
      try held.encode(id, forKey: .id)
    }
  }
}

extension Inline: Codable {
  private enum Keys: String, CodingKey { case type, text, marks, kind, id, label }

  init(from decoder: Decoder) throws {
    let held = try decoder.container(keyedBy: Keys.self)
    let marks = try held.decodeIfPresent([Mark].self, forKey: .marks) ?? []
    switch try held.decode(String.self, forKey: .type) {
    case "entity":
      self = .entity(
        kind: try held.decode(String.self, forKey: .kind),
        id: try held.decode(String.self, forKey: .id),
        label: try held.decode(String.self, forKey: .label), marks: marks)
    case "break": self = .lineBreak
    default: self = .text(try held.decodeIfPresent(String.self, forKey: .text) ?? "", marks: marks)
    }
  }

  func encode(to encoder: Encoder) throws {
    var held = encoder.container(keyedBy: Keys.self)
    switch self {
    case .text(let text, let marks):
      try held.encode("text", forKey: .type)
      try held.encode(text, forKey: .text)
      if !marks.isEmpty { try held.encode(marks, forKey: .marks) }
    case .entity(let kind, let id, let label, let marks):
      try held.encode("entity", forKey: .type)
      try held.encode(kind, forKey: .kind)
      try held.encode(id, forKey: .id)
      try held.encode(label, forKey: .label)
      if !marks.isEmpty { try held.encode(marks, forKey: .marks) }
    case .lineBreak: try held.encode("break", forKey: .type)
    }
  }
}

/// One item of a list, as the format writes it.
private struct ListItem: Codable {
  var type = "listItem"
  var content: [Block]
}

extension Block: Codable {
  private enum Keys: String, CodingKey { case type, content, level, ordered, start, items, text, language }

  init(from decoder: Decoder) throws {
    let held = try decoder.container(keyedBy: Keys.self)
    switch try held.decode(String.self, forKey: .type) {
    case "heading":
      self = .heading(
        level: try held.decode(Int.self, forKey: .level),
        try held.decode([Inline].self, forKey: .content))
    case "list":
      self = .list(
        ordered: try held.decode(Bool.self, forKey: .ordered),
        start: try held.decodeIfPresent(Int.self, forKey: .start),
        items: try held.decode([ListItem].self, forKey: .items).map(\.content))
    case "blockquote": self = .blockquote(try held.decode([Block].self, forKey: .content))
    case "codeBlock":
      self = .codeBlock(
        text: try held.decode(String.self, forKey: .text),
        language: try held.decodeIfPresent(String.self, forKey: .language))
    default: self = .paragraph(try held.decodeIfPresent([Inline].self, forKey: .content) ?? [])
    }
  }

  func encode(to encoder: Encoder) throws {
    var held = encoder.container(keyedBy: Keys.self)
    switch self {
    case .paragraph(let content):
      try held.encode("paragraph", forKey: .type)
      try held.encode(content, forKey: .content)
    case .heading(let level, let content):
      try held.encode("heading", forKey: .type)
      try held.encode(level, forKey: .level)
      try held.encode(content, forKey: .content)
    case .list(let ordered, let start, let items):
      try held.encode("list", forKey: .type)
      try held.encode(ordered, forKey: .ordered)
      try held.encodeIfPresent(start, forKey: .start)
      try held.encode(items.map { ListItem(content: $0) }, forKey: .items)
    case .blockquote(let inner):
      try held.encode("blockquote", forKey: .type)
      try held.encode(inner, forKey: .content)
    case .codeBlock(let text, let language):
      try held.encode("codeBlock", forKey: .type)
      try held.encode(text, forKey: .text)
      try held.encodeIfPresent(language, forKey: .language)
    }
  }
}

// MARK: - As RichTextContent reads it

extension Doc {
  /// The document as the JSON RichTextContent draws.
  var json: PMJSONValue {
    .object([
      PMJSONMember("format", .string(format)),
      PMJSONMember("blocks", .array(blocks.map(Doc.json))),
    ])
  }

  private static func json(_ mark: Mark) -> PMJSONValue {
    switch mark {
    case .bold: ["type": "bold"]
    case .italic: ["type": "italic"]
    case .strike: ["type": "strike"]
    case .code: ["type": "code"]
    case .link(let href): .object([PMJSONMember("type", "link"), PMJSONMember("href", .string(href))])
    case .annotation(let id):
      .object([PMJSONMember("type", "annotation"), PMJSONMember("id", .string(id))])
    }
  }

  private static func json(_ inline: Inline) -> PMJSONValue {
    var members: [PMJSONMember]
    switch inline {
    case .text(let text, _):
      members = [PMJSONMember("type", "text"), PMJSONMember("text", .string(text))]
    case .entity(let kind, let id, let label, _):
      members = [
        PMJSONMember("type", "entity"), PMJSONMember("kind", .string(kind)),
        PMJSONMember("id", .string(id)), PMJSONMember("label", .string(label)),
      ]
    case .lineBreak: return ["type": "break"]
    }
    if !inline.marks.isEmpty {
      members.append(PMJSONMember("marks", .array(inline.marks.map(json))))
    }
    return .object(members)
  }

  private static func json(_ block: Block) -> PMJSONValue {
    switch block {
    case .paragraph(let content):
      .object([PMJSONMember("type", "paragraph"), PMJSONMember("content", .array(content.map(json)))])
    case .heading(let level, let content):
      .object([
        PMJSONMember("type", "heading"), PMJSONMember("level", .number(Double(level))),
        PMJSONMember("content", .array(content.map(json))),
      ])
    case .list(let ordered, let start, let items):
      .object(
        [PMJSONMember("type", "list"), PMJSONMember("ordered", .bool(ordered))]
          + (start.map { [PMJSONMember("start", .number(Double($0)))] } ?? [])
          + [
            PMJSONMember(
              "items",
              .array(
                items.map { item in
                  .object([
                    PMJSONMember("type", "listItem"),
                    PMJSONMember("content", .array(item.map(json))),
                  ])
                }))
          ])
    case .blockquote(let inner):
      .object([PMJSONMember("type", "blockquote"), PMJSONMember("content", .array(inner.map(json)))])
    case .codeBlock(let text, let language):
      .object(
        [PMJSONMember("type", "codeBlock"), PMJSONMember("text", .string(text))]
          + (language.map { [PMJSONMember("language", .string($0))] } ?? []))
    }
  }
}
