// Screenshots for the review passes: every screen from the top to its end, a
// swipe at a time, under the look `UNDERSTORY_PAIRING` and `UNDERSTORY_MODE` name.
// It checks nothing; it writes pictures to `UNDERSTORY_SHOTS` for a person to
// read.

import XCTest

final class ReviewTests: XCTestCase {
  override func setUp() {
    continueAfterFailure = true
  }

  @MainActor
  func testEveryScreenTopToEnd() throws {
    try XCTSkipIf(Output.folder == nil, "No folder for the pictures")
    for screen in Screen.allCases {
      let app = XCUIApplication.understory(screen)
      sleep(3)
      walk(app, "review-\(screen.rawValue)")
      app.terminate()
    }
  }

  /// Shoots the screen, then swipes up until it stops moving, five times at most.
  @MainActor
  private func walk(_ app: XCUIApplication, _ name: String) {
    Output.shoot("\(name)-0")
    var last = XCUIScreen.main.screenshot().pngRepresentation
    for step in 1...5 {
      app.swipeUp(velocity: .slow)
      sleep(1)
      let next = XCUIScreen.main.screenshot().pngRepresentation
      if next == last { break }
      Output.shoot("\(name)-\(step)")
      last = next
    }
  }
}
