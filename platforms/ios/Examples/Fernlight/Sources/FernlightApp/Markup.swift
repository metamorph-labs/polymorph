// Show notes as a person writes them on a phone, and as the web stores them.
// RichTextInput has no SwiftUI rendering, so the notes are edited as text in a
// small markup and shown with RichTextContent: a blank line between
// paragraphs, `## ` before a heading, `- ` before a list item, `**` around
// bold words and `[words](/path)` for a link. Reading the text gives the
// rich-text document the web keeps (`polymorph-rich-text/1`), and writing a
// document gives the text back, so an edit starts from what is there.

import Foundation
import PolymorphUI

enum Markup {
  static let format = "polymorph-rich-text/1"

  /// An empty document.
  static var empty: PMJSONValue { document([]) }

  private static func document(_ blocks: [PMJSONValue]) -> PMJSONValue {
    .object([PMJSONMember("format", .string(format)), PMJSONMember("blocks", .array(blocks))])
  }

  // MARK: Reading the document

  private static func field(_ value: PMJSONValue, _ key: String) -> PMJSONValue? {
    guard case .object(let members) = value else { return nil }
    return members.first { $0.key == key }?.value
  }

  private static func string(_ value: PMJSONValue?) -> String? {
    if case .string(let text)? = value { return text }
    return nil
  }

  private static func list(_ value: PMJSONValue?) -> [PMJSONValue] {
    if case .array(let items)? = value { return items }
    return []
  }

  /// The document's blocks.
  static func blocks(_ doc: PMJSONValue) -> [PMJSONValue] { list(field(doc, "blocks")) }

  /// Whether the document holds no words.
  static func isEmpty(_ doc: PMJSONValue) -> Bool {
    text(doc).trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
  }

  /// The inline content of a block as markup.
  private static func inline(_ content: [PMJSONValue]) -> String {
    content.map { piece in
      let words = string(field(piece, "text")) ?? ""
      var bold = false
      var href: String?
      for mark in list(field(piece, "marks")) {
        switch string(field(mark, "type")) {
        case "bold": bold = true
        case "link": href = string(field(mark, "href"))
        default: break
        }
      }
      var out = bold ? "**\(words)**" : words
      if let href { out = "[\(out)](\(href))" }
      return out
    }.joined()
  }

  /// The document as markup.
  static func text(_ doc: PMJSONValue) -> String {
    blocks(doc).compactMap { block -> String? in
      switch string(field(block, "type")) {
      case "paragraph": return inline(list(field(block, "content")))
      case "heading": return "## " + inline(list(field(block, "content")))
      case "list":
        return list(field(block, "items")).map { item in
          let first = list(field(item, "content")).first.map { list(field($0, "content")) } ?? []
          return "- " + inline(first)
        }.joined(separator: "\n")
      default: return nil
      }
    }.joined(separator: "\n\n")
  }

  // MARK: Writing the document

  /// Markup as inline content: plain runs, bold runs and links.
  static func content(_ line: String) -> [PMJSONValue] {
    var pieces: [PMJSONValue] = []
    var rest = Substring(line)
    func run(_ words: Substring, bold: Bool, href: String?) {
      guard !words.isEmpty else { return }
      var members = [PMJSONMember("type", "text"), PMJSONMember("text", .string(String(words)))]
      var marks: [PMJSONValue] = []
      if bold { marks.append(.object([PMJSONMember("type", "bold")])) }
      if let href {
        marks.append(.object([PMJSONMember("type", "link"), PMJSONMember("href", .string(href))]))
      }
      if !marks.isEmpty { members.append(PMJSONMember("marks", .array(marks))) }
      pieces.append(.object(members))
    }
    func plain(_ words: Substring, href: String?) {
      var text = words
      while let open = text.range(of: "**"), let close = text[open.upperBound...].range(of: "**") {
        run(text[..<open.lowerBound], bold: false, href: href)
        run(text[open.upperBound..<close.lowerBound], bold: true, href: href)
        text = text[close.upperBound...]
      }
      run(text, bold: false, href: href)
    }
    while let open = rest.firstIndex(of: "["),
      let middle = rest[open...].range(of: "]("),
      let close = rest[middle.upperBound...].firstIndex(of: ")")
    {
      plain(rest[..<open], href: nil)
      let words = rest[rest.index(after: open)..<middle.lowerBound]
      plain(words, href: String(rest[middle.upperBound..<close]))
      rest = rest[rest.index(after: close)...]
    }
    plain(rest, href: nil)
    return pieces
  }

  /// Markup as a document.
  static func read(_ text: String) -> PMJSONValue {
    let normalised = text.replacingOccurrences(of: "\r\n", with: "\n")
    var blocks: [PMJSONValue] = []
    for chunk in normalised.components(separatedBy: "\n\n") {
      let lines = chunk.split(separator: "\n", omittingEmptySubsequences: true).map {
        $0.trimmingCharacters(in: .whitespaces)
      }.filter { !$0.isEmpty }
      guard !lines.isEmpty else { continue }
      var items: [PMJSONValue] = []
      var paragraph: [String] = []
      func flushParagraph() {
        guard !paragraph.isEmpty else { return }
        blocks.append(
          .object([
            PMJSONMember("type", "paragraph"),
            PMJSONMember("content", .array(content(paragraph.joined(separator: " ")))),
          ]))
        paragraph = []
      }
      func flushList() {
        guard !items.isEmpty else { return }
        blocks.append(
          .object([
            PMJSONMember("type", "list"), PMJSONMember("ordered", false),
            PMJSONMember("items", .array(items)),
          ]))
        items = []
      }
      for line in lines {
        if line.hasPrefix("## ") {
          flushParagraph()
          flushList()
          blocks.append(
            .object([
              PMJSONMember("type", "heading"), PMJSONMember("level", 2),
              PMJSONMember("content", .array(content(String(line.dropFirst(3))))),
            ]))
        } else if line.hasPrefix("- ") {
          flushParagraph()
          let paragraph: PMJSONValue = .object([
            PMJSONMember("type", "paragraph"),
            PMJSONMember("content", .array(content(String(line.dropFirst(2))))),
          ])
          items.append(
            .object([
              PMJSONMember("type", "listItem"), PMJSONMember("content", .array([paragraph])),
            ]))
        } else {
          flushList()
          paragraph.append(line)
        }
      }
      flushParagraph()
      flushList()
    }
    return document(blocks)
  }
}
