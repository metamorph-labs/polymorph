// Text, read and written. A reply streams in tokens, and a table and a chart are
// held as comma-separated rows, so each has a reader and a writer here. The rules
// are the web app's (`apps/research/src/logic/text.ts`). A length or a place in a
// text is counted in characters.

import Foundation

/// A regular expression, matched by ICU. Each one is written in the source, so one that does
/// not compile is a fault in the code and stops the app at its first use.
struct Pattern: @unchecked Sendable {
  // NSRegularExpression is immutable once made and safe to share between threads.
  private let regex: NSRegularExpression

  init(_ pattern: String, ignoringCase: Bool = false) {
    do {
      regex = try NSRegularExpression(
        pattern: pattern, options: ignoringCase ? [.caseInsensitive] : [])
    } catch {
      fatalError("The pattern \(pattern) does not compile: \(error)")
    }
  }

  struct Match {
    let range: Range<String.Index>
    let value: String
    /// Each group's text, or nil for a group that took no part in the match. Group 0 is the match.
    let groups: [String?]
  }

  private func match(_ result: NSTextCheckingResult, in text: String) -> Match? {
    guard let range = Range(result.range, in: text) else { return nil }
    let groups = (0..<result.numberOfRanges).map { index -> String? in
      Range(result.range(at: index), in: text).map { String(text[$0]) }
    }
    return Match(range: range, value: String(text[range]), groups: groups)
  }

  func matches(in text: String) -> [Match] {
    regex.matches(in: text, range: NSRange(text.startIndex..., in: text)).compactMap {
      match($0, in: text)
    }
  }

  func firstMatch(in text: String) -> Match? {
    regex.firstMatch(in: text, range: NSRange(text.startIndex..., in: text)).flatMap {
      match($0, in: text)
    }
  }

  /// Whether any part of the text matches.
  func found(in text: String) -> Bool {
    regex.firstMatch(in: text, range: NSRange(text.startIndex..., in: text)) != nil
  }

  /// Every match replaced by a template, in which `$1` names a group.
  func replacing(in text: String, with template: String) -> String {
    regex.stringByReplacingMatches(
      in: text, range: NSRange(text.startIndex..., in: text), withTemplate: template)
  }

  /// The pieces between the matches, the empty ones included.
  func split(_ text: String) -> [String] {
    var out: [String] = []
    var from = text.startIndex
    for match in matches(in: text) {
      out.append(String(text[from..<match.range.lowerBound]))
      from = match.range.upperBound
    }
    out.append(String(text[from...]))
    return out
  }
}

extension String {
  /// The text without white space at either end.
  var trimmed: String { trimmingCharacters(in: .whitespacesAndNewlines) }

  /// The text without white space at its end.
  var trimmedEnd: String { trimmingEnd { $0.isWhitespace } }

  /// The text without the characters at its end that `drop` names.
  func trimmingEnd(_ drop: (Character) -> Bool) -> String {
    var end = endIndex
    while end > startIndex {
      let before = index(before: end)
      guard drop(self[before]) else { break }
      end = before
    }
    return String(self[..<end])
  }

  /// Whether the text is empty or only white space.
  var isBlank: Bool { allSatisfy(\.isWhitespace) }

  /// The pieces between each `separator`, the empty ones included.
  func pieces(_ separator: String) -> [String] {
    components(separatedBy: separator)
  }
}

extension Array {
  /// The array sorted by `before`, with elements it holds equal kept in their order.
  func stableSorted(by before: (Element, Element) -> Bool) -> [Element] {
    enumerated()
      .sorted { left, right in
        if before(left.element, right.element) { return true }
        if before(right.element, left.element) { return false }
        return left.offset < right.offset
      }
      .map(\.element)
  }
}

public enum TextKit {
  private static let token = Pattern(#"\S+\s*|\s+"#)
  private static let sentence = Pattern(#"[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$"#)
  private static let word = Pattern(#"[\p{L}\p{N}][\p{L}\p{N}'’-]*"#)
  private static let line = Pattern(#"[^\n]*\n|[^\n]+$"#)

  /// A text cut into the pieces it streams in: each word with the space after it.
  public static func tokens(_ text: String) -> [String] {
    token.matches(in: text).map(\.value)
  }

  /// A text's sentences. A sentence ends at a full stop, a question mark or an exclamation mark.
  public static func sentences(_ text: String) -> [String] {
    sentence.matches(in: text).map(\.value.trimmed).filter { !$0.isEmpty }
  }

  /// A text cut to a length at a word, with an ellipsis when it was cut.
  public static func clip(_ text: String, _ limit: Int) -> String {
    if text.count <= limit { return text }
    let cut = String(text.prefix(limit))
    let space = cut.lastIndex(of: " ").map { cut.distance(from: cut.startIndex, to: $0) } ?? -1
    let kept = space > limit / 2 ? String(cut.prefix(space)) : cut
    return kept.trimmingEnd { " ,;:\n\t".contains($0) } + "…"
  }

  /// How many words a text holds.
  public static func wordCount(_ text: String) -> Int {
    word.matches(in: text).count
  }

  /// A text cut into pieces of a few characters, for a screen spec, whose words are short.
  public static func chunks(_ text: String, _ size: Int) -> [String] {
    var out: [String] = []
    var from = text.startIndex
    while from < text.endIndex {
      let to = text.index(from, offsetBy: size, limitedBy: text.endIndex) ?? text.endIndex
      out.append(String(text[from..<to]))
      from = to
    }
    return out
  }

  /// A text's lines, each with its line break.
  public static func lines(_ text: String) -> [String] {
    line.matches(in: text).map(\.value).filter { !$0.isEmpty }
  }

  // MARK: Comma-separated rows

  public struct Sheet: Hashable, Sendable {
    public var columns: [String]
    public var rows: [[String]]
    public var numeric: [Bool]

    public init(columns: [String], rows: [[String]], numeric: [Bool]) {
      self.columns = columns
      self.rows = rows
      self.numeric = numeric
    }
  }

  private static func readRow(_ line: String) -> [String] {
    var out: [String] = []
    var cell = ""
    var quoted = false
    let chars = Array(line)
    var index = 0
    while index < chars.count {
      let char = chars[index]
      if quoted {
        if char == "\"" && index + 1 < chars.count && chars[index + 1] == "\"" {
          cell.append("\"")
          index += 1
        } else if char == "\"" {
          quoted = false
        } else {
          cell.append(char)
        }
      } else if char == "\"" {
        quoted = true
      } else if char == "," {
        out.append(cell.trimmed)
        cell = ""
      } else {
        cell.append(char)
      }
      index += 1
    }
    out.append(cell.trimmed)
    return out
  }

  public static func isNumber(_ value: String) -> Bool {
    !value.isEmpty && (Double(value)?.isFinite ?? false)
  }

  /// Comma-separated text as a sheet. The first line names the columns. While the text is still
  /// arriving, `streaming` leaves out a last line that has not ended, so a half-written row is
  /// never drawn.
  public static func readSheet(_ text: String, streaming: Bool = false) -> Sheet {
    var lines = text.pieces("\n")
    if streaming && !text.hasSuffix("\n") { lines.removeLast() }
    let kept = lines.filter { !$0.isBlank }
    guard let head = kept.first else { return Sheet(columns: [], rows: [], numeric: []) }
    let columns = readRow(head)
    let rows = kept.dropFirst().map { line -> [String] in
      let row = readRow(line)
      return columns.indices.map { $0 < row.count ? row[$0] : "" }
    }
    let numeric = columns.indices.map { index in
      !rows.isEmpty && rows.allSatisfy { isNumber(index < $0.count ? $0[index] : "") }
    }
    return Sheet(columns: columns, rows: rows, numeric: numeric)
  }

  private static func writeCell(_ value: String) -> String {
    value.contains(where: { $0 == "\"" || $0 == "," || $0 == "\n" })
      ? "\"\(value.replacingOccurrences(of: "\"", with: "\"\""))\"" : value
  }

  /// A sheet as comma-separated text, each row ended by a line break.
  public static func writeSheet(_ columns: [String], _ rows: [[String]]) -> String {
    ([columns] + rows).map { row in row.map(writeCell).joined(separator: ",") + "\n" }.joined()
  }

  /// A number as JavaScript writes it: no fraction for a whole number.
  public static func number(_ value: Double) -> String {
    if value == value.rounded(.down) && !value.isInfinite && abs(value) < 1e15 {
      return String(Int64(value))
    }
    return "\(value)"
  }
}

/// A text file the person adds, made into a source (`apps/research/src/parts/Composer.tsx`).
public enum Uploads {
  public static let maxBytes: Int64 = 500 * 1024
  public static let extensions: Set<String> = ["txt", "md", "csv", "json", "log"]
  public static let accept =
    ".txt,.md,.csv,.json,.log,text/plain,text/markdown,text/csv,application/json"

  private static let blankLine = Pattern(#"\n\s*\n"#)
  private static let space = Pattern(#"\s+"#)
  private static let fileExtension = Pattern(#"\.[A-Za-z0-9]+$"#)

  /// The paragraphs of a text: its blank-line blocks, or its lines when it has one block.
  public static func paragraphsOf(_ text: String) -> [String] {
    let blocks = blankLine.split(text).map { space.replacing(in: $0, with: " ").trimmed }.filter {
      !$0.isEmpty
    }
    if blocks.count > 1 { return blocks }
    return text.pieces("\n").map(\.trimmed).filter { !$0.isEmpty }
  }

  public static func isText(name: String, type: String) -> Bool {
    let dot = name.lastIndex(of: ".")
    let suffix = dot.map { String(name[name.index(after: $0)...]) } ?? ""
    return extensions.contains(suffix.lowercased()) || type.hasPrefix("text/")
      || type == "application/json"
  }

  public static func source(
    id: String, projectId: String, name: String, author: String, at: Date, paragraphs: [String]
  ) -> Source {
    let month = DateFormatter()
    month.locale = Locale(identifier: "en_GB")
    month.timeZone = .current
    month.dateFormat = "MMMM yyyy"
    return Source(
      id: id,
      projectId: projectId,
      title: fileExtension.replacing(in: name, with: ""),
      kind: .upload,
      author: author,
      published: month.string(from: at),
      origin: name,
      addedAt: at,
      paragraphs: paragraphs
    )
  }
}
