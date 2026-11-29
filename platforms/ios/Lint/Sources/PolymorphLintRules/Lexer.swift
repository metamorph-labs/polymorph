// The Swift the rules read, as tokens. A rule never matches the text of a
// file: it reads identifiers, literals and punctuation with their brackets
// matched, so a colour in a comment, a length in a string and a word inside an
// identifier are never mistaken for code.
//
// The lexer knows what the rules need to tell code from text: line and block
// comments (nested), string literals of every kind (escaped, interpolated,
// multi-line, raw), numbers in every base, identifiers (backticked, `$0`,
// `@attribute`, `#directive`) and operators. A compiler directive line
// (`#if os(iOS)`, `#else`, `#endif`) is one token the readers skip, so a
// modifier chain that crosses one reads as one chain. Interpolated code inside
// a string is part of the string.

import Foundation

public enum TokenKind: Equatable, Sendable {
  case identifier
  case number
  case string
  case punctuation
  case `operator`
  case directive
}

public struct Token: Equatable, Sendable {
  public let kind: TokenKind
  public let text: String
  public let line: Int
  public let column: Int
  /// Whether a line break separates this token from the one before it.
  public let afterNewline: Bool
  /// Whether whitespace or a comment separates this token from the one before it.
  public let afterSpace: Bool
}

public struct Comment: Equatable, Sendable {
  public let text: String
  public let line: Int
  public let column: Int
}

public struct Lexed: Sendable {
  public let tokens: [Token]
  public let comments: [Comment]
}

private let operatorCharacters = Set("/=-+!*%<>&|^~?")

public func lex(_ source: String) -> Lexed {
  let chars = Array(source.unicodeScalars)
  var tokens: [Token] = []
  var comments: [Comment] = []
  var index = 0
  var line = 1
  var lineStart = 0
  var newline = true
  var space = true

  func peek(_ offset: Int = 0) -> Unicode.Scalar? {
    let at = index + offset
    return at < chars.count ? chars[at] : nil
  }

  func advance() {
    if chars[index] == "\n" {
      line += 1
      lineStart = index + 1
    }
    index += 1
  }

  func text(from start: Int) -> String {
    var result = String.UnicodeScalarView()
    result.append(contentsOf: chars[start..<index])
    return String(result)
  }

  func emit(_ kind: TokenKind, from start: Int, line startLine: Int, column: Int) {
    tokens.append(
      Token(
        kind: kind, text: text(from: start), line: startLine, column: column,
        afterNewline: newline, afterSpace: space))
    newline = false
    space = false
  }

  func isIdentifierStart(_ scalar: Unicode.Scalar) -> Bool {
    scalar == "_" || scalar.properties.isAlphabetic
  }

  func isIdentifierPart(_ scalar: Unicode.Scalar) -> Bool {
    isIdentifierStart(scalar) || scalar.properties.numericType != nil
      || scalar.properties.generalCategory == .nonspacingMark
  }

  func isDigit(_ scalar: Unicode.Scalar?) -> Bool {
    guard let scalar else { return false }
    return ("0"..."9").contains(scalar)
  }

  /// Skips a string literal whose opening quote (after `hashes` pound signs) is at `index`.
  func skipString(hashes: Int) {
    let multiline = peek() == "\"" && peek(1) == "\"" && peek(2) == "\""
    let quotes = multiline ? 3 : 1
    for _ in 0..<quotes { advance() }
    while index < chars.count {
      let scalar = chars[index]
      if scalar == "\\" {
        // An escape is a backslash followed by the literal's pound signs.
        var count = 0
        while count < hashes, peek(1 + count) == "#" { count += 1 }
        if count == hashes {
          for _ in 0...hashes { advance() }
          if peek() == "(" {
            // Interpolated code: skip to its closing parenthesis.
            var depth = 0
            while index < chars.count {
              let inner = chars[index]
              if inner == "(" { depth += 1 }
              if inner == ")" {
                depth -= 1
                if depth == 0 {
                  advance()
                  break
                }
              }
              if inner == "\"" {
                skipString(hashes: 0)
                continue
              }
              advance()
            }
          } else if index < chars.count {
            advance()
          }
          continue
        }
      }
      if scalar == "\"" {
        var closes = true
        for offset in 0..<quotes where peek(offset) != "\"" { closes = false }
        if closes {
          var count = 0
          while count < hashes, peek(quotes + count) == "#" { count += 1 }
          if count == hashes {
            for _ in 0..<(quotes + hashes) { advance() }
            return
          }
        }
      }
      if scalar == "\n" && !multiline && hashes == 0 { return }
      advance()
    }
  }

  while index < chars.count {
    let scalar = chars[index]
    let startLine = line
    let column = index - lineStart + 1

    if scalar == "\n" {
      advance()
      newline = true
      space = true
      continue
    }
    if scalar == " " || scalar == "\t" || scalar == "\r" {
      advance()
      space = true
      continue
    }

    // Comments.
    if scalar == "/" && peek(1) == "/" {
      let start = index
      while index < chars.count && chars[index] != "\n" { advance() }
      comments.append(Comment(text: text(from: start), line: startLine, column: column))
      space = true
      continue
    }
    if scalar == "/" && peek(1) == "*" {
      let start = index
      var depth = 0
      while index < chars.count {
        if chars[index] == "/" && peek(1) == "*" {
          depth += 1
          advance()
          advance()
          continue
        }
        if chars[index] == "*" && peek(1) == "/" {
          depth -= 1
          advance()
          advance()
          if depth == 0 { break }
          continue
        }
        advance()
      }
      comments.append(Comment(text: text(from: start), line: startLine, column: column))
      space = true
      continue
    }

    // Strings, raw strings and extended regular expressions.
    if scalar == "\"" {
      let start = index
      skipString(hashes: 0)
      emit(.string, from: start, line: startLine, column: column)
      continue
    }
    if scalar == "#" {
      var hashes = 0
      while peek(hashes) == "#" { hashes += 1 }
      if peek(hashes) == "\"" {
        let start = index
        for _ in 0..<hashes { advance() }
        skipString(hashes: hashes)
        emit(.string, from: start, line: startLine, column: column)
        continue
      }
      if peek(hashes) == "/" {
        // `#/…/#`: an extended regular expression literal.
        let start = index
        for _ in 0...hashes { advance() }
        while index < chars.count {
          if chars[index] == "/" {
            var count = 0
            while count < hashes, peek(1 + count) == "#" { count += 1 }
            if count == hashes {
              for _ in 0...hashes { advance() }
              break
            }
          }
          advance()
        }
        emit(.string, from: start, line: startLine, column: column)
        continue
      }
      if let next = peek(1), isIdentifierStart(next) {
        let start = index
        advance()
        while let part = peek(), isIdentifierPart(part) { advance() }
        let word = text(from: start)
        if ["#if", "#elseif", "#else", "#endif"].contains(word) {
          // The directive and the rest of its line: a condition, not code.
          while index < chars.count && chars[index] != "\n" {
            if chars[index] == "/" && peek(1) == "/" { break }
            advance()
          }
          emit(.directive, from: start, line: startLine, column: column)
        } else {
          emit(.identifier, from: start, line: startLine, column: column)
        }
        continue
      }
      let start = index
      advance()
      emit(.punctuation, from: start, line: startLine, column: column)
      continue
    }

    // Identifiers, attributes, `$0` and backticked names.
    if scalar == "`" {
      let start = index
      advance()
      while index < chars.count && chars[index] != "`" && chars[index] != "\n" { advance() }
      if peek() == "`" { advance() }
      let word = text(from: start)
      tokens.append(
        Token(
          kind: .identifier, text: String(word.dropFirst().dropLast()), line: startLine,
          column: column, afterNewline: newline, afterSpace: space))
      newline = false
      space = false
      continue
    }
    if isIdentifierStart(scalar) || scalar == "$" || (scalar == "@" && peek(1).map(isIdentifierStart) == true) {
      let start = index
      advance()
      while let part = peek(), isIdentifierPart(part) { advance() }
      emit(.identifier, from: start, line: startLine, column: column)
      continue
    }

    // Numbers.
    if isDigit(scalar) {
      let start = index
      if scalar == "0", let base = peek(1), ["x", "o", "b"].contains(base) {
        advance()
        advance()
        while let part = peek(), part.properties.isASCIIHexDigit || part == "_" || part == "." || part == "p" || part == "P"
        {
          if part == "." && !(peek(1).map { $0.properties.isASCIIHexDigit } ?? false) { break }
          advance()
        }
      } else {
        while let part = peek(), isDigit(part) || part == "_" { advance() }
        if peek() == ".", isDigit(peek(1)) {
          advance()
          while let part = peek(), isDigit(part) || part == "_" { advance() }
        }
        if let exponent = peek(), exponent == "e" || exponent == "E" {
          let sign = peek(1)
          if isDigit(sign) || ((sign == "+" || sign == "-") && isDigit(peek(2))) {
            advance()
            advance()
            while let part = peek(), isDigit(part) { advance() }
          }
        }
      }
      emit(.number, from: start, line: startLine, column: column)
      continue
    }

    // `.` alone is member access; `...` and `..<` are operators.
    if scalar == "." {
      let start = index
      if peek(1) == "." {
        while peek() == "." { advance() }
        while let part = peek(), operatorCharacters.contains(Character(part)) { advance() }
        emit(.operator, from: start, line: startLine, column: column)
      } else {
        advance()
        emit(.punctuation, from: start, line: startLine, column: column)
      }
      continue
    }

    if operatorCharacters.contains(Character(scalar)) {
      let start = index
      // `?` and `!` straight after an expression are postfix, one character each.
      if (scalar == "?" || scalar == "!") && !space {
        advance()
        emit(.operator, from: start, line: startLine, column: column)
        continue
      }
      while let part = peek(), operatorCharacters.contains(Character(part)) {
        // A comment starts a new token.
        if part == "/" && (peek(1) == "/" || peek(1) == "*") && index > start { break }
        advance()
      }
      emit(.operator, from: start, line: startLine, column: column)
      continue
    }

    let start = index
    advance()
    emit(.punctuation, from: start, line: startLine, column: column)
  }

  return Lexed(tokens: tokens, comments: comments)
}
