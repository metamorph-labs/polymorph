// A JSON value with its object members in the order they were written. A tool
// call's input and a screen spec are held as one, and the state file is read
// and written through it. The written text is what `JSON.stringify` writes on
// the web: compact, or indented by two spaces for a screen spec. An artifact
// version keeps a screen spec as text, so a revision leaves every member where
// it was.

import Foundation

public enum JSONValue: Hashable, Sendable {
  case string(String)
  case number(Double)
  case bool(Bool)
  case null
  case array([JSONValue])
  /// The members in the order they were written.
  case object([Member])

  public struct Member: Hashable, Sendable {
    public var key: String
    public var value: JSONValue

    public init(_ key: String, _ value: JSONValue) {
      self.key = key
      self.value = value
    }
  }

  /// A member's value, or nil when this is not an object or has no member by that key.
  public subscript(key: String) -> JSONValue? {
    guard case .object(let members) = self else { return nil }
    return members.first { $0.key == key }?.value
  }

  public var members: [Member]? {
    if case .object(let members) = self { return members }
    return nil
  }

  public var elements: [JSONValue]? {
    if case .array(let elements) = self { return elements }
    return nil
  }

  public var stringValue: String? {
    if case .string(let text) = self { return text }
    return nil
  }

  /// The object's keys in their order, or none when this is not an object.
  public var keys: [String] { members?.map(\.key) ?? [] }

  /// This object with a member's value replaced where the member stands, or added at the end.
  public func setting(_ key: String, to value: JSONValue) -> JSONValue {
    guard var members else { return self }
    if let index = members.firstIndex(where: { $0.key == key }) {
      members[index].value = value
    } else {
      members.append(Member(key, value))
    }
    return .object(members)
  }
}

extension JSONValue: ExpressibleByStringLiteral, ExpressibleByIntegerLiteral,
  ExpressibleByFloatLiteral,
  ExpressibleByBooleanLiteral, ExpressibleByArrayLiteral, ExpressibleByDictionaryLiteral
{
  public init(stringLiteral value: String) { self = .string(value) }
  public init(integerLiteral value: Int) { self = .number(Double(value)) }
  public init(floatLiteral value: Double) { self = .number(value) }
  public init(booleanLiteral value: Bool) { self = .bool(value) }
  public init(arrayLiteral elements: JSONValue...) { self = .array(elements) }

  /// An object whose members keep the order the literal writes them in.
  public init(dictionaryLiteral elements: (String, JSONValue)...) {
    self = .object(elements.map { Member($0.0, $0.1) })
  }
}

// MARK: - Writing

extension JSONValue {
  /// The value as `JSON.stringify(value)` writes it: no space anywhere.
  public var compact: String {
    var out = ""
    write(into: &out, indent: nil, level: 0)
    return out
  }

  /// The value as `JSON.stringify(value, null, 2)` writes it: a member or an element on each
  /// line, indented by two spaces a level, and an empty array or object on one line.
  public var pretty: String {
    var out = ""
    write(into: &out, indent: "  ", level: 0)
    return out
  }

  private func write(into out: inout String, indent: String?, level: Int) {
    switch self {
    case .string(let text): out += JSONValue.quoted(text)
    case .number(let value): out += value.isFinite ? TextKit.number(value) : "null"
    case .bool(let value): out += value ? "true" : "false"
    case .null: out += "null"
    case .array(let elements):
      if elements.isEmpty {
        out += "[]"
        return
      }
      out += "["
      for (index, element) in elements.enumerated() {
        if index > 0 { out += "," }
        JSONValue.newline(&out, indent: indent, level: level + 1)
        element.write(into: &out, indent: indent, level: level + 1)
      }
      JSONValue.newline(&out, indent: indent, level: level)
      out += "]"
    case .object(let members):
      if members.isEmpty {
        out += "{}"
        return
      }
      out += "{"
      for (index, member) in members.enumerated() {
        if index > 0 { out += "," }
        JSONValue.newline(&out, indent: indent, level: level + 1)
        out += JSONValue.quoted(member.key)
        out += indent == nil ? ":" : ": "
        member.value.write(into: &out, indent: indent, level: level + 1)
      }
      JSONValue.newline(&out, indent: indent, level: level)
      out += "}"
    }
  }

  private static func newline(_ out: inout String, indent: String?, level: Int) {
    guard let indent else { return }
    out += "\n"
    for _ in 0..<level { out += indent }
  }

  /// A string in quotes, escaped as `JSON.stringify` escapes it.
  static func quoted(_ text: String) -> String {
    var out = "\""
    for scalar in text.unicodeScalars {
      switch scalar {
      case "\"": out += "\\\""
      case "\\": out += "\\\\"
      case "\n": out += "\\n"
      case "\r": out += "\\r"
      case "\t": out += "\\t"
      case "\u{08}": out += "\\b"
      case "\u{0C}": out += "\\f"
      default:
        if scalar.value < 0x20 {
          let hex = String(scalar.value, radix: 16)
          out += "\\u" + String(repeating: "0", count: 4 - hex.count) + hex
        } else {
          out.unicodeScalars.append(scalar)
        }
      }
    }
    return out + "\""
  }
}

// MARK: - Reading

public struct JSONParseError: Error, Equatable, Sendable {
  /// The byte the reader stopped at.
  public let offset: Int
  public let reason: String
}

extension JSONValue {
  /// The value a JSON text holds. Text after the value, other than white space, is an error.
  public static func parse(_ data: Data) throws -> JSONValue {
    var reader = Reader(bytes: [UInt8](data))
    let value = try reader.value(depth: 0)
    reader.skipSpace()
    guard reader.at == reader.bytes.count else { throw reader.fail("text after the value") }
    return value
  }

  public static func parse(_ text: String) throws -> JSONValue {
    try parse(Data(text.utf8))
  }
}

private struct Reader {
  let bytes: [UInt8]
  var at = 0

  /// A text nested deeper than this is refused, so a malformed file cannot exhaust the stack.
  static let deepest = 512

  init(bytes: [UInt8]) {
    self.bytes = bytes
  }

  func fail(_ reason: String) -> JSONParseError {
    JSONParseError(offset: at, reason: reason)
  }

  mutating func skipSpace() {
    while at < bytes.count {
      switch bytes[at] {
      case 0x20, 0x09, 0x0A, 0x0D: at += 1
      default: return
      }
    }
  }

  mutating func value(depth: Int) throws -> JSONValue {
    guard depth < Reader.deepest else { throw fail("nested too deep") }
    skipSpace()
    guard at < bytes.count else { throw fail("no value") }
    switch bytes[at] {
    case UInt8(ascii: "{"): return try object(depth: depth)
    case UInt8(ascii: "["): return try array(depth: depth)
    case UInt8(ascii: "\""): return .string(try string())
    case UInt8(ascii: "t"):
      try word("true")
      return .bool(true)
    case UInt8(ascii: "f"):
      try word("false")
      return .bool(false)
    case UInt8(ascii: "n"):
      try word("null")
      return .null
    default: return try number()
    }
  }

  private mutating func word(_ word: String) throws {
    for byte in word.utf8 {
      guard at < bytes.count, bytes[at] == byte else { throw fail("expected \(word)") }
      at += 1
    }
  }

  private mutating func object(depth: Int) throws -> JSONValue {
    at += 1
    var members: [JSONValue.Member] = []
    skipSpace()
    if at < bytes.count, bytes[at] == UInt8(ascii: "}") {
      at += 1
      return .object(members)
    }
    while true {
      skipSpace()
      guard at < bytes.count, bytes[at] == UInt8(ascii: "\"") else { throw fail("expected a key") }
      let key = try string()
      skipSpace()
      guard at < bytes.count, bytes[at] == UInt8(ascii: ":") else { throw fail("expected a colon") }
      at += 1
      let value = try value(depth: depth + 1)
      members.append(JSONValue.Member(key, value))
      skipSpace()
      guard at < bytes.count else { throw fail("an object that does not end") }
      if bytes[at] == UInt8(ascii: ",") {
        at += 1
      } else if bytes[at] == UInt8(ascii: "}") {
        at += 1
        return .object(members)
      } else {
        throw fail("expected a comma or a closing brace")
      }
    }
  }

  private mutating func array(depth: Int) throws -> JSONValue {
    at += 1
    var elements: [JSONValue] = []
    skipSpace()
    if at < bytes.count, bytes[at] == UInt8(ascii: "]") {
      at += 1
      return .array(elements)
    }
    while true {
      elements.append(try value(depth: depth + 1))
      skipSpace()
      guard at < bytes.count else { throw fail("an array that does not end") }
      if bytes[at] == UInt8(ascii: ",") {
        at += 1
      } else if bytes[at] == UInt8(ascii: "]") {
        at += 1
        return .array(elements)
      } else {
        throw fail("expected a comma or a closing bracket")
      }
    }
  }

  private mutating func string() throws -> String {
    at += 1
    var out: [UInt8] = []
    while at < bytes.count {
      let byte = bytes[at]
      if byte == UInt8(ascii: "\"") {
        at += 1
        return String(decoding: out, as: UTF8.self)
      }
      if byte != UInt8(ascii: "\\") {
        out.append(byte)
        at += 1
        continue
      }
      at += 1
      guard at < bytes.count else { break }
      let escaped = bytes[at]
      at += 1
      switch escaped {
      case UInt8(ascii: "\""): out.append(UInt8(ascii: "\""))
      case UInt8(ascii: "\\"): out.append(UInt8(ascii: "\\"))
      case UInt8(ascii: "/"): out.append(UInt8(ascii: "/"))
      case UInt8(ascii: "b"): out.append(0x08)
      case UInt8(ascii: "f"): out.append(0x0C)
      case UInt8(ascii: "n"): out.append(0x0A)
      case UInt8(ascii: "r"): out.append(0x0D)
      case UInt8(ascii: "t"): out.append(0x09)
      case UInt8(ascii: "u"):
        var unit = try hex4()
        var scalar: Unicode.Scalar?
        if (0xD800...0xDBFF).contains(unit), at + 1 < bytes.count, bytes[at] == UInt8(ascii: "\\"),
          bytes[at + 1] == UInt8(ascii: "u")
        {
          let mark = at
          at += 2
          let low = try hex4()
          if (0xDC00...0xDFFF).contains(low) {
            unit = 0x10000 + ((unit - 0xD800) << 10) + (low - 0xDC00)
            scalar = Unicode.Scalar(unit)
          } else {
            at = mark
          }
        } else {
          scalar = Unicode.Scalar(unit)
        }
        out.append(contentsOf: Array(String(scalar ?? "\u{FFFD}").utf8))
      default: throw fail("an unknown escape")
      }
    }
    throw fail("a string that does not end")
  }

  private mutating func hex4() throws -> UInt32 {
    guard at + 4 <= bytes.count,
      let value = UInt32(String(decoding: bytes[at..<at + 4], as: UTF8.self), radix: 16)
    else { throw fail("a \\u escape without four hex digits") }
    at += 4
    return value
  }

  private mutating func number() throws -> JSONValue {
    let start = at
    func digits() {
      while at < bytes.count, (UInt8(ascii: "0")...UInt8(ascii: "9")).contains(bytes[at]) {
        at += 1
      }
    }
    if at < bytes.count, bytes[at] == UInt8(ascii: "-") { at += 1 }
    digits()
    if at < bytes.count, bytes[at] == UInt8(ascii: ".") {
      at += 1
      digits()
    }
    if at < bytes.count, bytes[at] == UInt8(ascii: "e") || bytes[at] == UInt8(ascii: "E") {
      at += 1
      if at < bytes.count, bytes[at] == UInt8(ascii: "+") || bytes[at] == UInt8(ascii: "-") {
        at += 1
      }
      digits()
    }
    guard at > start, let value = Double(String(decoding: bytes[start..<at], as: UTF8.self)) else {
      at = start
      throw fail("not a value")
    }
    return .number(value)
  }
}
