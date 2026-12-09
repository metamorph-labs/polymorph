// Screenshots for the review passes: every screen from the top to its end, a
// swipe at a time, under the look `PLUMBLINE_PAIRING` and `PLUMBLINE_MODE`
// name. It checks nothing; it writes pictures to `PLUMBLINE_SHOTS` for a
// person to read.

import XCTest

final class ReviewTests: XCTestCase {
  override func setUp() {
    continueAfterFailure = true
  }

  @MainActor
  func testEveryScreenTopToEnd() throws {
    try XCTSkipIf(Output.folder == nil, "No folder for the pictures")
    let signIn = XCUIApplication.plumbline(nil)
    sleep(4)
    walk(signIn, "review-sign-in")
    signIn.terminate()
    for screen in Screen.allCases {
      let app = XCUIApplication.plumbline(screen)
      sleep(4)
      walk(app, "review-\(screen.rawValue)")
      app.terminate()
    }
  }

  /// Shoots the screen, then swipes up until it stops moving, eight times at most.
  @MainActor
  private func walk(_ app: XCUIApplication, _ name: String) {
    Output.shoot("\(name)-0")
    var last = XCUIScreen.main.screenshot().pngRepresentation
    for step in 1...8 {
      app.swipeUp(velocity: .slow)
      sleep(1)
      let next = XCUIScreen.main.screenshot().pngRepresentation
      if next == last { break }
      Output.shoot("\(name)-\(step)")
      last = next
    }
  }
}
