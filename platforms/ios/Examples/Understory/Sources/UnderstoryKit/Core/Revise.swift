// A change to an artifact, as Fern makes one. Each kind has a few changes it
// knows by the words that ask for them, and some it makes when it knows none. A
// change that would leave the text as it is gives way to the next, so a request
// always makes a new version (`apps/research/src/logic/engine/revise.ts`).

import Foundation

public struct Revision: Hashable, Sendable {
  public var text: String
  public var meta: ArtifactMeta
  public var note: String

  public init(text: String, meta: ArtifactMeta, note: String) {
    self.text = text
    self.meta = meta
    self.note = note
  }
}

public enum Revise {
  private struct Change {
    let asks: Pattern?
    let note: String
    let make: (String, ArtifactMeta) -> (String, ArtifactMeta)?
  }

  private static func rx(_ pattern: String) -> Pattern { Pattern(pattern, ignoringCase: true) }

  private static let listLine = Pattern(#"^([-*] |\d+[.)] )"#)
  private static let blocks = Pattern(#"\n{2,}"#)
  private static let secondHeadings = Pattern(#"(?m)^## (.+)$"#)

  // MARK: Documents

  public static func shorten(_ markdown: String) -> String {
    blocks.split(markdown.trimmed).map { block -> String in
      if block.hasPrefix("#") || block.hasPrefix("```") { return block }
      let lines = block.pieces("\n")
      if lines.allSatisfy({ listLine.found(in: $0) }) {
        return lines.prefix(2).joined(separator: "\n")
      }
      return TextKit.sentences(block.replacingOccurrences(of: "\n", with: " ")).first ?? block
    }.joined(separator: "\n\n") + "\n"
  }

  private static func inShort(_ markdown: String) -> String {
    let parts = blocks.split(markdown.trimmed)
    var firsts: [String] = []
    for (index, block) in parts.enumerated() {
      guard block.hasPrefix("## "), index + 1 < parts.count else { continue }
      let next = parts[index + 1]
      if next.hasPrefix("#") || listLine.found(in: next) { continue }
      if let first = TextKit.sentences(next.replacingOccurrences(of: "\n", with: " ")).first {
        firsts.append(first)
      }
    }
    let at = parts.firstIndex { $0.hasPrefix("# ") } ?? -1
    let lines = "## In short\n\n" + firsts.prefix(3).map { "- \($0)" }.joined(separator: "\n")
    return (Array(parts.prefix(at + 1)) + [lines] + Array(parts.dropFirst(at + 1))).joined(
      separator: "\n\n") + "\n"
  }

  private static func documentChanges(_ playbook: Playbook?) -> [Change] {
    let questions =
      playbook?.brief.questions ?? [
        "Which of these claims rests on a single source?",
        "What would change the conclusion if it turned out to be wrong?",
        "Who has to agree before this goes any further?",
      ]
    return [
      Change(
        asks: rx(#"\b(short|shorter|shorten|brief|briefer|tight|tighten|trim|concise|cut)\b"#),
        note: "Shortened: one sentence for each paragraph"
      ) { text, meta in (shorten(text), meta) },
      Change(
        asks: rx(#"\b(question|questions|unknown|unknowns|risk|risks|open)\b"#),
        note: "Added a section of open questions"
      ) { text, meta in
        if text.contains("## Open questions") { return nil }
        return (
          "\(text.trimmedEnd)\n\n## Open questions\n\n\(questions.map { "- \($0)" }.joined(separator: "\n"))\n",
          meta
        )
      },
      Change(
        asks: rx(#"\b(summary|summarise|summarize|tl;?dr|in short|key points|at the top)\b"#),
        note: "Added a short summary under the title"
      ) { text, meta in
        text.contains("## In short") ? nil : (inShort(text), meta)
      },
      Change(asks: nil, note: "Added next steps") { text, meta in
        if text.contains("## Next steps") { return nil }
        let headings = secondHeadings.matches(in: text).prefix(3).map { $0.groups[1] ?? "" }
        let steps = headings.enumerated().map { index, heading in
          "\(index + 1). Check the figures in \"\(heading)\" against their sources."
        }
        return (
          "\(text.trimmedEnd)\n\n## Next steps\n\n\(steps.joined(separator: "\n"))\n\(steps.count + 1). Share the draft with one reader who has not seen the sources.\n",
          meta
        )
      },
      Change(asks: nil, note: "Shortened: one sentence for each paragraph") { text, meta in
        (shorten(text), meta)
      },
      Change(asks: nil, note: "Added a line on when this was last revised") { text, meta in
        ("\(text.trimmedEnd)\n\n*Revised again at the reader's request.*\n", meta)
      },
    ]
  }

  // MARK: Code

  private static func comment(_ language: String?) -> String {
    switch language {
    case "sql": return "--"
    case "python": return "#"
    default: return "//"
    }
  }

  private static func codeChanges(_ playbook: Playbook?, _ title: String) -> [Change] {
    let withTest = { (text: String, meta: ArtifactMeta) -> (String, ArtifactMeta)? in
      let test =
        playbook?.code.test
        ?? "\n\n\(comment(meta.language)) Check: run this on a file you know the answer for before you trust it.\n"
      if text.contains(test.trimmed) { return nil }
      return ("\(text.trimmedEnd)\n\(test)", meta)
    }
    return [
      Change(
        asks: rx(#"\b(test|tests|check|checks|assert)\b"#), note: "Added a test", make: withTest),
      Change(asks: nil, note: "Added a header that says what the file does and how to run it") {
        text, meta in
        let mark = comment(meta.language)
        let header =
          "\(mark) \(title)\n\(mark) Reads a local file and prints a table. It sends nothing anywhere.\n\(mark) Written by Fern, a scripted assistant: read it before you run it.\n\n"
        return text.hasPrefix(header) ? nil : (header + text, meta)
      },
      Change(asks: nil, note: "Added a test", make: withTest),
      Change(asks: nil, note: "Added a closing note") { text, meta in
        (
          "\(text.trimmedEnd)\n\n\(comment(meta.language)) Revised again at the reader's request.\n",
          meta
        )
      },
    ]
  }

  // MARK: Tables and charts

  /// Two strings in order with case set aside: character by character, each pair compared
  /// upper-cased and then lower-cased, and a string first when the other begins with it.
  private static func compareIgnoringCase(_ left: String, _ right: String) -> Int {
    let a = Array(left.utf16)
    let b = Array(right.utf16)
    for index in 0..<min(a.count, b.count) where a[index] != b[index] {
      let upperA = String(utf16CodeUnits: [a[index]], count: 1).uppercased()
      let upperB = String(utf16CodeUnits: [b[index]], count: 1).uppercased()
      if upperA != upperB {
        let lowerA = upperA.lowercased()
        let lowerB = upperB.lowercased()
        if lowerA != lowerB { return lowerA < lowerB ? -1 : 1 }
      }
    }
    return a.count - b.count
  }

  private static func sortSheet(_ text: String, _ wanted: String?) -> (String, String)? {
    let sheet = TextKit.readSheet(text)
    var index =
      wanted.flatMap { wanted in sheet.columns.firstIndex { $0.lowercased().contains(wanted) } }
      ?? -1
    if index < 0 { index = sheet.numeric.firstIndex(of: true) ?? -1 }
    if index < 0 { return nil }
    let rows: [[String]]
    if sheet.numeric[index] {
      rows = sheet.rows.stableSorted { (Double($0[index]) ?? 0) > (Double($1[index]) ?? 0) }
    } else {
      rows = sheet.rows.stableSorted { compareIgnoringCase($0[index], $1[index]) < 0 }
    }
    return (TextKit.writeSheet(sheet.columns, rows), sheet.columns[index])
  }

  private static func withTotal(_ text: String, across: Bool) -> String? {
    let sheet = TextKit.readSheet(text)
    if across {
      if sheet.columns.contains("Total") { return nil }
      let numeric = sheet.numeric.enumerated().map { index, flag in flag && index > 0 }
      if !numeric.contains(true) { return nil }
      return TextKit.writeSheet(
        sheet.columns + ["Total"],
        sheet.rows.map { row in
          row + [
            TextKit.number(
              row.indices.reduce(0.0) { sum, index in
                sum + (numeric[index] ? Double(row[index]) ?? 0 : 0)
              })
          ]
        }
      )
    }
    if sheet.rows.contains(where: { $0.first == "Total" }) || !sheet.numeric.contains(true) {
      return nil
    }
    let total = sheet.columns.indices.map { index -> String in
      if index == 0 { return "Total" }
      if !sheet.numeric[index] { return "" }
      let sum = sheet.rows.reduce(0.0) { $0 + (Double($1[index]) ?? 0) }
      // Rounded to the hundredth, a half rounded up.
      return TextKit.number((sum * 100 + 0.5).rounded(.down) / 100)
    }
    return TextKit.writeSheet(sheet.columns, sheet.rows + [total])
  }

  private static let sortedBy = Pattern(
    #"\b(?:sort|order|rank)(?:ed)?\b.*?\bby\s+(?:the\s+)?([\p{L}\p{N}%£ ]+?)\s*(?:column)?[.?!]?$"#,
    ignoringCase: true)

  private static func sheetChanges(_ prompt: String, chart: Bool) -> [Change] {
    let named = sortedBy.firstMatch(in: prompt)
    let wanted = named.flatMap { $0.groups.count > 1 ? $0.groups[1] : nil }.map {
      $0.trimmed.lowercased()
    }
    var changes: [Change] = []
    if chart {
      changes.append(
        Change(asks: rx(#"\blines?\b"#), note: "Drawn as lines") { text, meta in
          if meta.form == "line" { return nil }
          var next = meta
          next.form = "line"
          return (text, next)
        })
      changes.append(
        Change(asks: rx(#"\bbars?\b"#), note: "Drawn as bars") { text, meta in
          if meta.form == "bar" { return nil }
          var next = meta
          next.form = "bar"
          return (text, next)
        })
    }
    changes.append(
      Change(
        asks: rx(#"\b(sort|sorted|order|ordered|rank|ranked)\b"#),
        note: "Sorted by \(wanted ?? "the first number")"
      ) { text, meta in
        guard let sorted = sortSheet(text, wanted), sorted.0 != text else { return nil }
        return (sorted.0, meta)
      })
    changes.append(
      Change(
        asks: rx(#"\b(total|totals|sum|combined|overall)\b"#),
        note: chart ? "Added a total series" : "Added a total row"
      ) { text, meta in
        withTotal(text, across: chart).map { ($0, meta) }
      })
    if chart {
      changes.append(
        Change(asks: nil, note: "Drawn the other way") { text, meta in
          var next = meta
          next.form = meta.form == "line" ? "bar" : "line"
          return (text, next)
        })
    } else {
      changes.append(
        Change(asks: nil, note: "Sorted by the first number, largest first") { text, meta in
          guard let sorted = sortSheet(text, nil), sorted.0 != text else { return nil }
          return (sorted.0, meta)
        })
      changes.append(
        Change(asks: nil, note: "Added a total row") { text, meta in
          withTotal(text, across: false).map { ($0, meta) }
        })
      changes.append(
        Change(asks: nil, note: "Put the rows in the opposite order") { text, meta in
          let sheet = TextKit.readSheet(text)
          return (TextKit.writeSheet(sheet.columns, sheet.rows.reversed()), meta)
        })
    }
    return changes
  }

  // MARK: Screens

  /// The spec with a field added before the last Button of the first list of children that ends
  /// with one, written as the web writes a spec: indented by two spaces, with a line break at the end.
  private static func withField(_ text: String, _ name: String, _ field: JSONValue) -> String? {
    if text.contains("\"name\": \"\(name)\"") { return nil }
    guard let spec = try? JSONValue.parse(text), spec.members != nil, let root = spec["root"] else {
      return nil
    }
    var added = false
    func walk(_ node: JSONValue) -> JSONValue {
      guard !added, node.members != nil, let children = node["children"]?.elements else {
        return node
      }
      if let last = children.last, last["component"]?.stringValue == "Button" {
        added = true
        return node.setting("children", to: .array(Array(children.dropLast()) + [field, last]))
      }
      return node.setting("children", to: .array(children.map(walk)))
    }
    let next = walk(root)
    if !added { return nil }
    return spec.setting("root", to: next).pretty + "\n"
  }

  private static func field(_ label: String, _ member: String, _ props: JSONValue) -> JSONValue {
    [
      "component": "FormField",
      "props": ["label": .string(label)],
      "children": [["component": .string(member), "props": props]],
    ]
  }

  private struct ScreenField {
    let asks: Pattern
    let note: String
    let name: String
    let field: JSONValue
  }

  private static let screenFields: [ScreenField] = [
    ScreenField(
      asks: rx(#"\b(consent|agree|permission|allow)\b"#),
      note: "Added a consent checkbox",
      name: "consent",
      field: [
        "component": "Checkbox",
        "props": ["name": "consent", "label": "They agreed to their answers being kept"],
      ]
    ),
    ScreenField(
      asks: rx(#"\b(name|contact|email|who)\b"#),
      note: "Added a field for who filled it in",
      name: "filledBy",
      field: field("Filled in by", "Input", ["name": "filledBy", "placeholder": "Your name"])
    ),
    ScreenField(
      asks: rx(#"\b(note|notes|comment|comments|anything else|free text)\b"#),
      note: "Added a field for anything else",
      name: "anythingElse",
      field: field("Anything else?", "Textarea", ["name": "anythingElse", "rows": 2])
    ),
    ScreenField(
      asks: rx(#"\b(rating|rate|score|stars|satisf)"#),
      note: "Added a rating",
      name: "rating",
      field: field(
        "Overall, how did it go?", "Rating",
        ["name": "rating", "label": "Overall, how did it go?", "defaultValue": 4])
    ),
  ]

  private static func screenChanges() -> [Change] {
    let make = { (entry: ScreenField) -> (String, ArtifactMeta) -> (String, ArtifactMeta)? in
      { text, meta in withField(text, entry.name, entry.field).map { ($0, meta) } }
    }
    return screenFields.map { Change(asks: $0.asks, note: $0.note, make: make($0)) }
      + screenFields.map { Change(asks: nil, note: $0.note, make: make($0)) }
  }

  /// The next version of an artifact for a request, or nil when Fern knows no change that would alter it.
  public static func revise(
    _ artifact: Artifact, from: Version, prompt: String, playbook: Playbook?
  ) -> Revision? {
    let changes: [Change]
    switch artifact.kind {
    case .document: changes = documentChanges(playbook)
    case .code: changes = codeChanges(playbook, artifact.title)
    case .screen: changes = screenChanges()
    case .table: changes = sheetChanges(prompt, chart: false)
    case .chart: changes = sheetChanges(prompt, chart: true)
    }
    let asked = changes.filter { $0.asks?.found(in: prompt) ?? false }
    let fallback = changes.filter { $0.asks == nil }
    for change in asked + fallback {
      guard case (let text, let meta)? = change.make(from.text, from.meta) else { continue }
      if text == from.text && meta == from.meta { continue }
      return Revision(text: text, meta: meta, note: change.note)
    }
    return nil
  }
}
