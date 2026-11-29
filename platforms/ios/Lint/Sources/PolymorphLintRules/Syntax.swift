// What the rules read from the tokens: matched brackets, calls with their
// arguments and trailing closures, modifier chains and the call each chain
// starts from. The readers follow Swift's own grammar where it decides what a
// token is: a `.` after an expression is member access on it (a modifier on
// the line below included), and a `.` anywhere else starts an implicit member
// (`.red`, `.title`). Directive lines are skipped, so `#if os(iOS)` inside a
// chain does not end it.

import Foundation

/// Keywords after which a `.` starts an implicit member rather than accessing one.
let statementKeywords: Set<String> = [
  "return", "case", "in", "if", "else", "guard", "while", "for", "switch", "where", "is", "as",
  "try", "await", "throw", "throws", "rethrows", "let", "var", "func", "import", "default",
  "repeat", "defer", "do", "catch", "some", "any", "inout", "static", "private", "public",
  "internal", "fileprivate", "open", "final", "override", "mutating", "nonmutating", "struct",
  "class", "enum", "extension", "protocol", "typealias", "init", "deinit", "subscript",
  "operator", "associatedtype", "weak", "unowned", "lazy", "convenience", "required", "dynamic",
  "indirect", "nonisolated", "consuming", "borrowing", "get", "set", "willSet", "didSet", "yield",
]

/// Keywords before which a name is declared rather than called.
let declarationKeywords: Set<String> = [
  "func", "struct", "class", "enum", "extension", "protocol", "typealias", "actor", "case", "let",
  "var", "init", "macro", "associatedtype",
]

public struct Argument {
  /// The argument's label, or `nil` for an unlabelled one.
  public let label: String?
  /// The index of the label, or of the value's first token when there is no label.
  public let start: Int
  /// The value's tokens, `valueStart..<valueEnd`.
  public let valueStart: Int
  public let valueEnd: Int
}

public struct Call {
  /// The index of the called name.
  public let name: Int
  /// The parentheses, when the call has them.
  public let open: Int?
  public let close: Int?
  /// Each trailing closure's braces.
  public let closures: [(open: Int, close: Int)]
  /// The last token of the call.
  public let end: Int
}

public final class SourceFile {
  public let path: String
  public let tokens: [Token]
  public let comments: [Comment]
  /// For each bracket, the index of the bracket that matches it.
  private(set) var partner: [Int: Int] = [:]

  public init(path: String, text: String) {
    self.path = path
    let lexed = lex(text)
    tokens = lexed.tokens
    comments = lexed.comments
    var stack: [Int] = []
    for (index, token) in tokens.enumerated() where token.kind == .punctuation {
      switch token.text {
      case "(", "[", "{":
        stack.append(index)
      case ")", "]", "}":
        if let open = stack.popLast() {
          partner[open] = index
          partner[index] = open
        }
      default:
        break
      }
    }
  }

  func text(_ index: Int) -> String {
    index >= 0 && index < tokens.count ? tokens[index].text : ""
  }

  func isPunctuation(_ index: Int, _ text: String) -> Bool {
    index >= 0 && index < tokens.count && tokens[index].kind == .punctuation
      && tokens[index].text == text
  }

  func isIdentifier(_ index: Int) -> Bool {
    index >= 0 && index < tokens.count && tokens[index].kind == .identifier
  }

  func match(_ index: Int) -> Int? { partner[index] }

  /// The nearest token before `index` that is not a directive line.
  func previous(_ index: Int) -> Int {
    var at = index - 1
    while at >= 0 && tokens[at].kind == .directive { at -= 1 }
    return at
  }

  /// The nearest token after `index` that is not a directive line.
  func next(_ index: Int) -> Int {
    var at = index + 1
    while at < tokens.count && tokens[at].kind == .directive { at += 1 }
    return at
  }

  /// Whether the token at `index` ends an expression, so a `.` after it accesses a member.
  func endsExpression(_ index: Int) -> Bool {
    guard index >= 0 && index < tokens.count else { return false }
    let token = tokens[index]
    switch token.kind {
    case .identifier:
      return !statementKeywords.contains(token.text)
    case .number, .string:
      return true
    case .punctuation:
      return [")", "]", "}"].contains(token.text)
    case .operator:
      // A postfix `?`, `!` or the end of a generic argument list.
      return (token.text == "?" || token.text == "!" || token.text == ">") && !token.afterSpace
    case .directive:
      return false
    }
  }

  /// Whether the `.` at `index` accesses a member of the expression before it.
  func isMemberAccess(_ index: Int) -> Bool {
    isPunctuation(index, ".") && endsExpression(previous(index))
  }

  /// Whether the `.` at `index` starts an implicit member such as `.red`.
  func isImplicitMember(_ index: Int) -> Bool {
    isPunctuation(index, ".") && !endsExpression(previous(index)) && isIdentifier(index + 1)
  }

  /// The call whose name is at `index`: the name followed by parentheses on its line, by a
  /// trailing closure on its line, or both. `nil` when the name is not called.
  func call(at index: Int) -> Call? {
    guard isIdentifier(index) else { return nil }
    var end = index
    var open: Int?
    var close: Int?
    let after = index + 1
    if isPunctuation(after, "("), !tokens[after].afterNewline, let closing = match(after) {
      open = after
      close = closing
      end = closing
    }
    var closures: [(open: Int, close: Int)] = []
    var at = end + 1
    // A trailing closure opens on the line its call ends on.
    if isPunctuation(at, "{"), !tokens[at].afterNewline, let closing = match(at) {
      closures.append((at, closing))
      end = closing
      at = closing + 1
      // Labelled trailing closures: `} label: {`.
      while isIdentifier(at), isPunctuation(at + 1, ":"), isPunctuation(at + 2, "{"),
        let closing = match(at + 2)
      {
        closures.append((at + 2, closing))
        end = closing
        at = closing + 1
      }
    }
    if open == nil && closures.isEmpty { return nil }
    return Call(name: index, open: open, close: close, closures: closures, end: end)
  }

  /// The arguments between the parentheses at `open` and `close`.
  func arguments(open: Int, close: Int) -> [Argument] {
    var result: [Argument] = []
    var start = open + 1
    var at = open + 1
    func finish(_ end: Int) {
      guard start < end else { return }
      if isIdentifier(start), isPunctuation(start + 1, ":"), start + 2 <= end {
        result.append(
          Argument(label: tokens[start].text, start: start, valueStart: start + 2, valueEnd: end))
      } else {
        result.append(Argument(label: nil, start: start, valueStart: start, valueEnd: end))
      }
    }
    while at < close {
      if let closing = match(at), closing > at {
        at = closing + 1
        continue
      }
      if isPunctuation(at, ",") {
        finish(at)
        start = at + 1
      }
      at += 1
    }
    finish(close)
    return result
  }

  /// The arguments of a call, the trailing closures left out.
  func arguments(of call: Call) -> [Argument] {
    guard let open = call.open, let close = call.close else { return [] }
    return arguments(open: open, close: close)
  }

  /// The first token of the chain a member access at `dot` belongs to: the name a chain of
  /// calls and modifiers starts from, such as `PMButton` in `PMButton(…).padding().frame(…)`.
  func chainRoot(beforeDot dot: Int) -> Int? {
    var at = previous(dot)
    while at >= 0 {
      let token = tokens[at]
      if token.kind == .operator && (token.text == "?" || token.text == "!") {
        at = previous(at)
        continue
      }
      if token.kind == .punctuation && (token.text == ")" || token.text == "]") {
        guard let open = match(at) else { return nil }
        at = previous(open)
        // A parenthesised expression or a literal: no name before it.
        if !isIdentifier(at) && !isPunctuation(at, "}") && !isPunctuation(at, ")")
          && !isPunctuation(at, "]")
        {
          return nil
        }
        continue
      }
      if token.kind == .punctuation && token.text == "}" {
        guard let open = match(at) else { return nil }
        at = previous(open)
        // `} label: {`: an earlier trailing closure of the same call.
        while isPunctuation(at, ":"), isIdentifier(at - 1), isPunctuation(at - 2, "}"),
          let earlier = match(at - 2)
        {
          at = previous(earlier)
        }
        if isPunctuation(at, ")") || isIdentifier(at) { continue }
        return nil
      }
      if token.kind == .identifier {
        let before = previous(at)
        if isMemberAccess(before) {
          at = previous(before)
          continue
        }
        return at
      }
      return nil
    }
    return nil
  }

  /// The text of the tokens `start..<end`, joined by single spaces where the source has space.
  func code(_ start: Int, _ end: Int) -> String {
    var result = ""
    for index in start..<min(end, tokens.count) {
      if index > start && tokens[index].afterSpace { result += " " }
      result += tokens[index].text
    }
    return result
  }
}

/// A member's name: `PM` and a capital, as every SwiftUI member is named.
func isMemberName(_ name: String) -> Bool {
  guard name.hasPrefix("PM"), name.count > 2 else { return false }
  let third = name[name.index(name.startIndex, offsetBy: 2)]
  return third.isUppercase
}
