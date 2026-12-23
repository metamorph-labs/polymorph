import PolymorphTokens
import SwiftUI
import XCTest

@testable import PolymorphUI

/// What a hostile Markdown source can cost: a reply can repeat text another person wrote. The
/// system's parser reads the source, and what PMMarkdown draws from it has a limited depth and
/// takes time that grows with the length of the source.
@MainActor
final class MarkdownLimitsTests: XCTestCase {
  /// Far more than each of these takes on a busy machine.
  private let slow: TimeInterval = 5

  private func picture(_ source: String) -> CGImage? {
    let content = PMMarkdown(props: PMMarkdownProps(children: source))
      .frame(width: 600).pmTheme(PMTheme.default)
    return ImageRenderer(content: content).cgImage
  }

  /// Draws `source` at lengths that double, so a drawing that grows faster fails at the first slow one.
  private func assertDrawnInTime(
    _ name: String, _ lengths: [Int], _ source: (Int) -> String, line: UInt = #line
  ) {
    for length in lengths {
      let start = Date()
      XCTAssertNotNil(picture(source(length)), name, line: line)
      let took = Date().timeIntervalSince(start)
      XCTAssertLessThan(took, slow, "\(name) at \(length)", line: line)
      if took >= slow { return }
    }
  }

  func testAReplyNestedToAnyDepthIsDrawnInTime() {
    let levels = [8, 12, 13, 14, 15, 16, 32, 5_000]
    assertDrawnInTime("quotes", levels) { String(repeating: ">", count: $0) + "deep" }
    assertDrawnInTime("lists", levels) { String(repeating: "- ", count: $0) + "deep" }
    assertDrawnInTime("lists and quotes", levels) { String(repeating: "- > ", count: $0) + "deep" }
  }

  func testAWideTableWithShortRowsIsDrawnInTime() {
    assertDrawnInTime("a table", [50, 100, 200]) { count in
      String(repeating: "a|", count: count) + "b\n" + String(repeating: "-|", count: count) + "-\n"
        + String(repeating: "|x\n", count: count)
    }
  }

  /// A cell with no text has no run in the parsed reply, so its column is read from the cell and
  /// not counted. A no-break space draws nothing and holds its column.
  func testACellAfterAnEmptyOneKeepsItsColumn() throws {
    let head = "| a | b | c |\n|---|---|---|\n| 1 | 2 | 3 |\n"
    let empty = try XCTUnwrap(picture(head + "| | x | |")?.dataProvider?.data)
    let held = try XCTUnwrap(picture(head + "| \u{A0} | x | \u{A0} |")?.dataProvider?.data)
    let first = try XCTUnwrap(picture(head + "| x | | |")?.dataProvider?.data)
    XCTAssertEqual(empty, held)
    XCTAssertNotEqual(empty, first)
  }
}
