// The text a person writes a page in. RichTextInput has no iOS rendering, so
// a page is edited as text in a Textarea, in the seed's own markup, and read
// back into the document when it is previewed and published.
//
// A block is divided from the next by an empty line. `# `, `## ` and `### `
// start a heading, `- ` a bulleted item, `1. ` a numbered one, `> ` a quote
// (`> Note:` a callout) and a fence of three backticks a code block with its
// language (`table` for a table). In a line, `**bold**`, `*italic*`,
// `` `code` ``, `[words](address)`, `@` and a person's name a mention, and
// `[n]` the page's nth source.

import Foundation

enum Markup {
  // MARK: Writing

  /// A document as the text a person edits. Annotations are left out: a
  /// thread is anchored again to its words when the page is published.
  static func write(_ doc: Doc, sources: [Source]) -> String {
    doc.blocks.map { block($0, sources) }.joined(separator: "\n\n")
  }

  private static func block(_ block: Block, _ sources: [Source]) -> String {
    switch block {
    case .heading(let level, let content):
      return "\(String(repeating: "#", count: max(1, min(3, level)))) \(inline(content, sources))"
    case .paragraph(let content): return inline(content, sources)
    case .list(let ordered, let start, let items):
      return items.enumerated().map { index, item in
        let mark = ordered ? "\((start ?? 1) + index)." : "-"
        let words = item.map { held -> String in
          if case .paragraph(let content) = held { return inline(content, sources) }
          return held.words
        }.joined(separator: " ")
        return "\(mark) \(words)"
      }.joined(separator: "\n")
    case .blockquote(let inner):
      return inner.map { self.block($0, sources) }.joined(separator: "\n\n")
        .components(separatedBy: "\n").map { $0.isEmpty ? ">" : "> \($0)" }.joined(separator: "\n")
    case .codeBlock(let text, let language):
      return "```\(language ?? "")\n\(text)\n```"
    }
  }

  /// A line's inlines, with neighbouring runs of the same marks joined, so a
  /// run an annotation cut reads as one.
  private static func inline(_ content: [Inline], _ sources: [Source]) -> String {
    var merged: [Inline] = []
    for item in content {
      let plain = item.with(marks: item.marks.filter { $0.annotationId == nil })
      if case .text(let text, let marks) = plain, case .text(let before, let held)? = merged.last,
        held == marks
      {
        merged[merged.count - 1] = .text(before + text, marks: marks)
      } else {
        merged.append(plain)
      }
    }
    return merged.map { item -> String in
      switch item {
      case .lineBreak: return " "
      case .entity(let kind, let id, let label, _):
        if kind == "cite", let at = sources.firstIndex(where: { $0.id == id }) { return "[\(at + 1)]" }
        return label
      case .text(let text, let marks):
        var out = text
        if marks.contains(.code) { out = "`\(out)`" }
        if marks.contains(.italic) { out = "*\(out)*" }
        if marks.contains(.bold) { out = "**\(out)**" }
        for case .link(let href) in marks { out = "[\(out)](\(href))" }
        return out
      }
    }.joined()
  }

  // MARK: Reading

  /// The document a person's text writes. `people` resolves a mention and
  /// `sources` a citation by its number.
  static func read(_ source: String, people: [Person], sources: [Source]) -> Doc {
    Doc(blocks(source.replacingOccurrences(of: "\r\n", with: "\n"), people, sources))
  }

  private static func blocks(_ source: String, _ people: [Person], _ sources: [Source]) -> [Block] {
    var out: [Block] = []
    let lines = source.components(separatedBy: "\n")
    var index = 0
    let isList = { (line: String) in line.hasPrefix("- ") || line.prefixMatch(of: #/\d+\. /#) != nil }
    let starts = { (line: String) in
      line.hasPrefix("#") || isList(line) || line.hasPrefix(">") || line.hasPrefix("```")
    }
    while index < lines.count {
      let line = lines[index]
      if line.trimmingCharacters(in: .whitespaces).isEmpty {
        index += 1
        continue
      }
      if line.hasPrefix("```") {
        let language = line.dropFirst(3).trimmingCharacters(in: .whitespaces)
        var code: [String] = []
        index += 1
        while index < lines.count, !lines[index].hasPrefix("```") {
          code.append(lines[index])
          index += 1
        }
        index += 1
        out.append(.codeBlock(text: code.joined(separator: "\n"), language: language.isEmpty ? nil : language))
        continue
      }
      if let heading = line.wholeMatch(of: #/(#{1,3}) +(.+)/#) {
        out.append(.heading(level: heading.output.1.count, inlines(String(heading.output.2), people, sources)))
        index += 1
        continue
      }
      if isList(line) {
        let bulleted = line.hasPrefix("- ")
        var items: [[Block]] = []
        while index < lines.count, isList(lines[index]), lines[index].hasPrefix("- ") == bulleted {
          let text = lines[index].replacing(#/^(- |\d+\. )/#, with: "")
          items.append([.paragraph(inlines(text, people, sources))])
          index += 1
        }
        out.append(.list(ordered: !bulleted, start: nil, items: items))
        continue
      }
      if line.hasPrefix(">") {
        var quoted: [String] = []
        while index < lines.count, lines[index].hasPrefix(">") {
          quoted.append(lines[index].replacing(#/^> ?/#, with: ""))
          index += 1
        }
        out.append(.blockquote(blocks(quoted.joined(separator: "\n"), people, sources)))
        continue
      }
      var text: [String] = []
      while index < lines.count, !lines[index].trimmingCharacters(in: .whitespaces).isEmpty,
        text.isEmpty || !starts(lines[index])
      {
        text.append(lines[index].trimmingCharacters(in: .whitespaces))
        index += 1
      }
      out.append(.paragraph(inlines(text.joined(separator: " "), people, sources)))
    }
    return out
  }

  /// A line's words, with its marks, mentions and citations.
  static func inlines(_ line: String, _ people: [Person], _ sources: [Source]) -> [Inline] {
    var out: [Inline] = []
    var pending = ""
    var rest = Substring(line)
    func flush() {
      if !pending.isEmpty { out.append(.text(pending, marks: [])) }
      pending = ""
    }
    let byLength = people.sorted { $0.name.count > $1.name.count }
    while let first = rest.first {
      if first == "*", rest.hasPrefix("**"), let end = rest.dropFirst(2).range(of: "**"),
        end.lowerBound > rest.index(rest.startIndex, offsetBy: 2)
      {
        flush()
        let inner = String(rest[rest.index(rest.startIndex, offsetBy: 2)..<end.lowerBound])
        out += inlines(inner, people, sources).map { $0.with(marks: $0.marks + [.bold]) }
        rest = rest[end.upperBound...]
      } else if first == "*", let end = rest.dropFirst().firstIndex(of: "*"),
        end > rest.index(after: rest.startIndex)
      {
        flush()
        let inner = String(rest[rest.index(after: rest.startIndex)..<end])
        out += inlines(inner, people, sources).map { $0.with(marks: $0.marks + [.italic]) }
        rest = rest[rest.index(after: end)...]
      } else if first == "`", let end = rest.dropFirst().firstIndex(of: "`") {
        flush()
        out.append(.text(String(rest[rest.index(after: rest.startIndex)..<end]), marks: [.code]))
        rest = rest[rest.index(after: end)...]
      } else if first == "[", let link = rest.prefixMatch(of: #/\[([^\]]+)\]\(([^)\s]+)\)/#) {
        flush()
        let inner = inlines(String(link.output.1), people, sources)
        out += inner.map { $0.with(marks: $0.marks + [.link(String(link.output.2))]) }
        rest = rest[link.range.upperBound...]
      } else if first == "[", let cite = rest.prefixMatch(of: #/\[(\d+)\]/#),
        let number = Int(cite.output.1), sources.indices.contains(number - 1)
      {
        flush()
        out.append(.entity(kind: "cite", id: sources[number - 1].id, label: "[\(number)]", marks: []))
        rest = rest[cite.range.upperBound...]
      } else if first == "@", let person = mention(rest.dropFirst(), byLength) {
        flush()
        out.append(.entity(kind: "person", id: person.0.id, label: "@\(person.0.name)", marks: []))
        rest = rest.dropFirst(1 + person.1)
      } else {
        pending.append(first)
        rest = rest.dropFirst()
      }
    }
    flush()
    return out
  }

  /// The person a mention names, by full name or first name, and how many
  /// characters the name takes.
  private static func mention(_ text: Substring, _ people: [Person]) -> (Person, Int)? {
    let lowered = text.lowercased()
    let ends = { (length: Int) -> Bool in
      length == text.count || !text[text.index(text.startIndex, offsetBy: length)].isLetter
    }
    if let person = people.first(where: {
      lowered.hasPrefix($0.name.lowercased()) && ends($0.name.count)
    }) {
      return (person, person.name.count)
    }
    if let person = people.first(where: {
      lowered.hasPrefix($0.firstName.lowercased()) && ends($0.firstName.count)
    }) {
      return (person, person.firstName.count)
    }
    return nil
  }

  /// A comment's text as a document: paragraphs divided by an empty line,
  /// with mentions.
  static func comment(_ text: String, people: [Person]) -> Doc {
    let paragraphs = text.components(separatedBy: "\n\n")
      .map { $0.split(separator: "\n").joined(separator: " ").trimmingCharacters(in: .whitespaces) }
      .filter { !$0.isEmpty }
    return Doc(paragraphs.map { .paragraph(inlines($0, people, [])) })
  }
}
