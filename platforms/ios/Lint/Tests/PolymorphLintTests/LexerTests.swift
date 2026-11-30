import XCTest

@testable import PolymorphLintRules

/// The lexer tells code from text, so no rule reads a comment or a string as code.
final class LexerTests: XCTestCase {
  func kinds(_ source: String) -> [String] {
    lex(source).tokens.map { "\($0.kind):\($0.text)" }
  }

  func testStringsOfEveryKindAreOneToken() {
    XCTAssertEqual(kinds(#"let a = "x \(Color.red) y""#), ["identifier:let", "identifier:a", "operator:=", #"string:"x \(Color.red) y""#])
    XCTAssertEqual(kinds(##"let a = #"raw "quoted" .padding(12)"#"##).last, ##"string:#"raw "quoted" .padding(12)"#"##)
    let multiline = "let a = \"\"\"\n  .font(.title)\n  \\(value)\n  \"\"\"\nlet b = 1"
    XCTAssertEqual(kinds(multiline).filter { $0.hasPrefix("string:") }.count, 1)
    XCTAssertEqual(kinds(multiline).suffix(4), ["identifier:let", "identifier:b", "operator:=", "number:1"])
    XCTAssertEqual(kinds(#"let r = #/\d+px/#"#).last, #"string:#/\d+px/#"#)
  }

  func testCommentsAreNotTokens() {
    let lexed = lex("/* outer /* inner */ still */ let x = 1 // .padding(12)\n/// Color.red")
    XCTAssertEqual(lexed.tokens.map(\.text), ["let", "x", "=", "1"])
    XCTAssertEqual(lexed.comments.count, 3)
  }

  func testNumbersInEveryBase() {
    XCTAssertEqual(
      kinds("0x1F 0b101 1_000 1.5 2e10 3.0e-2").map { $0.components(separatedBy: ":")[0] },
      Array(repeating: "number", count: 6))
  }

  func testADirectiveLineIsOneToken() {
    XCTAssertEqual(
      kinds("#if os(iOS)\nlet a = 1\n#endif"),
      ["directive:#if os(iOS)", "identifier:let", "identifier:a", "operator:=", "number:1", "directive:#endif"])
  }

  func testPostfixOperatorsStandAlone() {
    XCTAssertEqual(kinds("a?.b!.c ?? d").map { $0.components(separatedBy: ":")[1] }, ["a", "?", ".", "b", "!", ".", "c", "??", "d"])
  }
}
