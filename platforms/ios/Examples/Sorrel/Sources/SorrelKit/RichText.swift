// The few things the app does with a rich-text document
// (`polymorph-rich-text/1`) itself: its words as plain text, for a row's
// snippet, search and the composer's field, and a document made of plain text,
// which is what the composer sends. RichTextContent draws the documents.

import Foundation
import PolymorphUI

public enum RichText {
  public static let format = "polymorph-rich-text/1"

  /// A document with no blocks.
  public static var empty: PMJSONValue {
    .object([PMJSONMember("format", .string(format)), PMJSONMember("blocks", .array([]))])
  }

  /// A document of paragraphs, one for each run of text between blank lines; a single line
  /// break inside a paragraph is a break.
  public static func document(_ text: String) -> PMJSONValue {
    let paragraphs = text.replacingOccurrences(of: "\r\n", with: "\n")
      .components(separatedBy: "\n\n")
    let blocks: [PMJSONValue] = paragraphs.map { paragraph in
      var content: [PMJSONValue] = []
      for (index, line) in paragraph.components(separatedBy: "\n").enumerated() {
        if index > 0 { content.append(.object([PMJSONMember("type", "break")])) }
        if !line.isEmpty {
          content.append(.object([PMJSONMember("type", "text"), PMJSONMember("text", .string(line))]))
        }
      }
      return .object([PMJSONMember("type", "paragraph"), PMJSONMember("content", .array(content))])
    }
    return .object([PMJSONMember("format", .string(format)), PMJSONMember("blocks", .array(blocks))])
  }

  /// The document's words, its blocks separated by blank lines and its breaks by newlines.
  public static func plainText(_ document: PMJSONValue) -> String {
    guard let blocks = field(document, "blocks")?.list else { return "" }
    return blocks.map(blockText).joined(separator: "\n\n")
  }

  /// The words on one line, cut at a word's edge to `length` characters.
  public static func excerpt(_ document: PMJSONValue, length: Int) -> String {
    let flat = plainText(document).split(whereSeparator: \.isWhitespace).joined(separator: " ")
    guard flat.count > length else { return flat }
    let cut = flat.prefix(length)
    let atWord = cut.lastIndex(of: " ").map { cut[..<$0] } ?? cut
    return "\(atWord)…"
  }

  /// Whether the document holds no words.
  public static func isEmpty(_ document: PMJSONValue) -> Bool {
    plainText(document).trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
  }

  private static func blockText(_ block: PMJSONValue) -> String {
    switch field(block, "type")?.text {
    case "list":
      return (field(block, "items")?.list ?? []).map { item in
        "- " + (field(item, "content")?.list ?? []).map(blockText).joined(separator: " ")
      }.joined(separator: "\n")
    case "quote":
      return (field(block, "content")?.list ?? []).map(blockText).joined(separator: "\n")
    default:
      return (field(block, "content")?.list ?? []).map(inlineText).joined()
    }
  }

  private static func inlineText(_ inline: PMJSONValue) -> String {
    switch field(inline, "type")?.text {
    case "break": "\n"
    case "text": field(inline, "text")?.text ?? ""
    default:
      field(inline, "text")?.text
        ?? (field(inline, "content")?.list ?? []).map(inlineText).joined()
    }
  }

  private static func field(_ value: PMJSONValue, _ key: String) -> PMJSONValue? {
    guard case .object(let members) = value else { return nil }
    return members.last { $0.key == key }?.value
  }
}

extension PMJSONValue {
  fileprivate var list: [PMJSONValue]? {
    if case .array(let items) = self { items } else { nil }
  }

  fileprivate var text: String? {
    if case .string(let value) = self { value } else { nil }
  }
}
