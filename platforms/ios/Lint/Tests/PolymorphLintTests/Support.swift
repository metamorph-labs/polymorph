import XCTest

@testable import PolymorphLintRules

/// The findings for one file of application code, as `rule@line`.
func found(_ source: String, declared: Set<String> = []) -> [String] {
  check(SourceFile(path: "Screen.swift", text: source), declared: declared).findings.map {
    "\($0.rule)@\($0.line)"
  }
}

/// The messages of the findings for one file.
func messages(_ source: String) -> [String] {
  check(SourceFile(path: "Screen.swift", text: source)).findings.map(\.message)
}

/// A view's body around the code, so each case reads as a screen does. The code starts on line 6.
func screen(_ body: String) -> String {
  """
  import PolymorphUI
  import SwiftUI

  struct Screen: View {
    var body: some View {
  \(body)
    }
  }
  """
}

func XCTAssertClean(_ source: String, file: StaticString = #filePath, line: UInt = #line) {
  let report = check(SourceFile(path: "Screen.swift", text: source))
  XCTAssertEqual(
    report.findings.map { "\($0.rule)@\($0.line): \($0.message)" }, [], file: file, line: line)
}
