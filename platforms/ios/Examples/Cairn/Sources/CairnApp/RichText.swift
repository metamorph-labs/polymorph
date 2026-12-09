// Rich-text documents (`polymorph-rich-text/1`) as the app reads and writes
// them. RichTextContent draws a document; a document is written in a
// Textarea, because RichTextInput has no iOS rendering. The text a person
// writes has a small markup: a blank line starts a block, a line that starts
// with `- ` or `1. ` is a list item, `# ` a heading and `> ` a quotation, and a
// fence of three backticks holds code. `@` and a teammate's first or full
// name is a mention, and `#` and an issue's key a reference to it.

import Foundation
import PolymorphUI

enum RichText {
  static let format = "polymorph-rich-text/1"

  // MARK: Reading

  /// Every word of a document, as one text.
  static func plain(_ document: PMJSONValue) -> String {
    blocks(document).map(plainBlock).joined(separator: "\n")
  }

  /// Whether a document holds no words.
  static func isEmpty(_ document: PMJSONValue) -> Bool {
    plain(document).trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
  }

  /// The people a document mentions, in order, once each.
  static func mentions(_ document: PMJSONValue) -> [String] {
    var found: [String] = []
    func walk(_ value: PMJSONValue) {
      switch value {
      case .object(let members):
        if field(value, "type") == .string("entity"), field(value, "kind") == .string("user"),
          case .string(let id)? = field(value, "id"), !found.contains(id)
        {
          found.append(id)
        }
        members.forEach { walk($0.value) }
      case .array(let items): items.forEach(walk)
      default: break
      }
    }
    walk(document)
    return found
  }

  /// A document as the text a person edits, in the markup above.
  static func markup(_ document: PMJSONValue) -> String {
    blocks(document).map { block -> String in
      switch string(block, "type") {
      case "heading": return "# \(inline(block))"
      case "list":
        let ordered = field(block, "ordered") == .bool(true)
        return items(block).enumerated().map { at, item in
          "\(ordered ? "\(at + 1)." : "-") \(items(item, key: "content").map(inline).joined(separator: " "))"
        }.joined(separator: "\n")
      case "blockquote":
        return items(block, key: "content").map { "> \(inline($0))" }.joined(separator: "\n")
      case "codeBlock": return "```\n\(string(block, "text"))\n```"
      default: return inline(block)
      }
    }.joined(separator: "\n\n")
  }

  // MARK: Writing

  /// A document of one paragraph of plain words.
  static func paragraph(_ text: String) -> PMJSONValue {
    document([block("paragraph", content: [run(text)])])
  }

  /// The document a person's text writes, in the markup above. `people`
  /// resolves a mention, `issues` the keys a reference may name.
  static func parse(_ source: String, people: [Person], issues: Set<String>) -> PMJSONValue {
    var blocks: [PMJSONValue] = []
    var lines = source.replacingOccurrences(of: "\r\n", with: "\n")
      .components(separatedBy: "\n")[...]
    var paragraph: [String] = []
    var list: (ordered: Bool, items: [String])?
    func flush() {
      if !paragraph.isEmpty {
        blocks.append(
          block("paragraph", content: inlines(paragraph.joined(separator: "\n"), people, issues)))
        paragraph = []
      }
      if let held = list {
        blocks.append(
          .object([
            PMJSONMember("type", "list"), PMJSONMember("ordered", .bool(held.ordered)),
            PMJSONMember(
              "items",
              .array(
                held.items.map {
                  .object([
                    PMJSONMember("type", "listItem"),
                    PMJSONMember(
                      "content", .array([block("paragraph", content: inlines($0, people, issues))])
                    ),
                  ])
                })),
          ]))
        list = nil
      }
    }
    while let line = lines.popFirst() {
      let trimmed = line.trimmingCharacters(in: .whitespaces)
      if trimmed.hasPrefix("```") {
        flush()
        var code: [String] = []
        while let next = lines.popFirst(), !next.trimmingCharacters(in: .whitespaces).hasPrefix("```") {
          code.append(next)
        }
        blocks.append(
          .object([
            PMJSONMember("type", "codeBlock"),
            PMJSONMember("text", .string(code.joined(separator: "\n"))),
          ]))
      } else if trimmed.isEmpty {
        flush()
      } else if let rest = strip(trimmed, "# ") {
        flush()
        blocks.append(
          .object([
            PMJSONMember("type", "heading"), PMJSONMember("level", 1),
            PMJSONMember("content", .array([run(rest)])),
          ]))
      } else if let rest = strip(trimmed, "> ") {
        flush()
        blocks.append(
          .object([
            PMJSONMember("type", "blockquote"),
            PMJSONMember(
              "content", .array([block("paragraph", content: inlines(rest, people, issues))])),
          ]))
      } else if let (ordered, rest) = listItem(trimmed) {
        if !paragraph.isEmpty || (list != nil && list?.ordered != ordered) { flush() }
        if list == nil { list = (ordered, []) }
        list?.items.append(rest)
      } else {
        if list != nil { flush() }
        paragraph.append(trimmed)
      }
    }
    flush()
    return document(blocks)
  }

  private static func listItem(_ line: String) -> (Bool, String)? {
    if let rest = strip(line, "- ") ?? strip(line, "* ") { return (false, rest) }
    guard let dot = line.firstIndex(of: "."), line[..<dot].allSatisfy(\.isNumber),
      !line[..<dot].isEmpty, line[line.index(after: dot)...].hasPrefix(" ")
    else { return nil }
    return (true, String(line[line.index(dot, offsetBy: 2)...]))
  }

  private static func strip(_ line: String, _ prefix: String) -> String? {
    guard line.hasPrefix(prefix) else { return nil }
    let rest = line.dropFirst(prefix.count).trimmingCharacters(in: .whitespaces)
    return rest.isEmpty ? nil : rest
  }

  /// A line's words, with its mentions and references as entities.
  static func inlines(_ line: String, _ people: [Person], _ issues: Set<String>) -> [PMJSONValue] {
    var out: [PMJSONValue] = []
    var pending = ""
    var rest = Substring(line)
    func emit() {
      if !pending.isEmpty { out.append(run(pending)) }
      pending = ""
    }
    while let first = rest.first {
      if first == "@", let (person, length) = mention(rest.dropFirst(), people) {
        emit()
        out.append(entity(kind: "user", id: person.id, label: "@\(person.name)"))
        rest = rest.dropFirst(1 + length)
      } else if first == "#", let key = reference(rest.dropFirst(), issues) {
        emit()
        out.append(entity(kind: "issue", id: key, label: key))
        rest = rest.dropFirst(1 + key.count)
      } else {
        pending.append(first)
        rest = rest.dropFirst()
      }
    }
    emit()
    return out
  }

  /// The person a mention names, by full name or first name, and how many
  /// characters the name takes.
  private static func mention(_ text: Substring, _ people: [Person]) -> (Person, Int)? {
    let lowered = text.lowercased()
    let ends = { (length: Int) -> Bool in
      length == text.count || !(text[text.index(text.startIndex, offsetBy: length)].isLetter)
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

  private static func reference(_ text: Substring, _ issues: Set<String>) -> String? {
    let key = text.prefix { $0.isLetter || $0.isNumber || $0 == "-" }.uppercased()
    return issues.contains(key) ? key : nil
  }

  // MARK: The document's shape

  private static func document(_ blocks: [PMJSONValue]) -> PMJSONValue {
    .object([PMJSONMember("format", .string(format)), PMJSONMember("blocks", .array(blocks))])
  }

  private static func block(_ type: String, content: [PMJSONValue]) -> PMJSONValue {
    .object([PMJSONMember("type", .string(type)), PMJSONMember("content", .array(content))])
  }

  private static func run(_ text: String) -> PMJSONValue {
    .object([PMJSONMember("type", "text"), PMJSONMember("text", .string(text))])
  }

  private static func entity(kind: String, id: String, label: String) -> PMJSONValue {
    .object([
      PMJSONMember("type", "entity"), PMJSONMember("kind", .string(kind)),
      PMJSONMember("id", .string(id)), PMJSONMember("label", .string(label)),
    ])
  }

  private static func field(_ value: PMJSONValue, _ key: String) -> PMJSONValue? {
    guard case .object(let members) = value else { return nil }
    return members.first { $0.key == key }?.value
  }

  private static func string(_ value: PMJSONValue, _ key: String) -> String {
    if case .string(let text)? = field(value, key) { return text }
    return ""
  }

  private static func items(_ value: PMJSONValue, key: String = "items") -> [PMJSONValue] {
    if case .array(let items)? = field(value, key) { return items }
    return []
  }

  private static func blocks(_ document: PMJSONValue) -> [PMJSONValue] {
    items(document, key: "blocks")
  }

  /// A block's inline content as the markup writes it.
  private static func inline(_ block: PMJSONValue) -> String {
    items(block, key: "content").map { node in
      switch string(node, "type") {
      case "entity":
        let label = string(node, "label")
        return string(node, "kind") == "issue" ? "#\(label)" : label
      case "paragraph": return inline(node)
      default: return string(node, "text")
      }
    }.joined()
  }

  private static func plainBlock(_ block: PMJSONValue) -> String {
    switch string(block, "type") {
    case "list": items(block).map { items($0, key: "content").map(inline).joined(separator: " ") }
      .joined(separator: "\n")
    case "codeBlock": string(block, "text")
    case "blockquote": items(block, key: "content").map(inline).joined(separator: "\n")
    default: inline(block)
    }
  }
}
