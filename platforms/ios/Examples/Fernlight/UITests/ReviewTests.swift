// Screenshots for the review passes: every screen and every part of an
// episode from the top to its end, a swipe at a time, under the look
// `FERNLIGHT_PAIRING` and `FERNLIGHT_MODE` name. It checks nothing; it writes
// pictures to `FERNLIGHT_SHOTS` for a person to read.

import XCTest

final class ReviewTests: XCTestCase {
  override func setUp() {
    continueAfterFailure = true
  }

  @MainActor
  func testEveryScreenTopToEnd() throws {
    try XCTSkipIf(Output.folder == nil, "No folder for the pictures")
    let signIn = XCUIApplication.fernlight(nil)
    signIn.buttons["Continue"].waited(30)
    walk(signIn, "review-sign-in")
    signIn.terminate()
    for screen in Screen.allCases {
      let app = XCUIApplication.fernlight(screen)
      sleep(4)
      walk(app, "review-\(screen.rawValue)")
      app.terminate()
    }
    for part in ["notes", "transcript", "takes", "release"] {
      let app = XCUIApplication.fernlight(.episode, part: part)
      sleep(4)
      walk(app, "review-episode-\(part)")
      app.terminate()
    }
  }

  /// Shoots the screen, then drags up until it stops moving, ten times at most. The drag runs
  /// near the leading edge, where no slider, player or editor takes it.
  @MainActor
  private func walk(_ app: XCUIApplication, _ name: String) {
    Output.shoot("\(name)-0")
    var last = XCUIScreen.main.screenshot().pngRepresentation
    for step in 1...10 {
      let start = app.coordinate(withNormalizedOffset: CGVector(dx: 0.04, dy: 0.8))
      start.press(
        forDuration: 0.05,
        thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.04, dy: 0.3)),
        withVelocity: .slow, thenHoldForDuration: 0.3)
      sleep(1)
      let next = XCUIScreen.main.screenshot().pngRepresentation
      if next == last { break }
      Output.shoot("\(name)-\(step)")
      last = next
    }
  }
}
