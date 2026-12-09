// Every screen under other pairings, in dark mode and at the largest text
// size, for reading by eye. Each look writes `look-<look>-<screen>.png`, and
// the audit runs on each.

import XCTest

final class LookTests: XCTestCase {
  override func setUp() {
    continueAfterFailure = true
  }

  private static let largest = [
    "-UIPreferredContentSizeCategoryName", "UICTContentSizeCategoryAccessibilityXXXL",
  ]

  @MainActor
  private func walk(_ look: String, pairing: String? = nil, mode: String? = nil, extra: [String] = []) {
    for screen in Screen.allCases {
      let app = XCUIApplication.lindenDesk(
        screen, account: AuditTests.account(screen), pairing: pairing, mode: mode, extra: extra)
      sleep(3)
      Output.shoot("look-\(look)-\(screen.rawValue)")
      Audit.check(app, "look-\(look)-\(screen.rawValue)", in: self)
      app.terminate()
    }
  }

  @MainActor func testDark() { walk("dark", mode: "dark") }
  @MainActor func testJournalUmber() { walk("journal", pairing: "journal_umber") }
  @MainActor func testTerminalPetrolDark() { walk("terminal", pairing: "terminal_petrol", mode: "dark") }
  @MainActor func testLargestText() { walk("largest", extra: Self.largest) }
}
