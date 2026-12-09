// Every screen with the device on its side, and the new-episode form with
// the keyboard up there, where the least height is left. Each screen is
// audited and must take a scroll.

import XCTest

final class LandscapeTests: XCTestCase {
  override func setUp() {
    continueAfterFailure = true
  }

  override func tearDown() {
    XCUIDevice.shared.orientation = .portrait
  }

  @MainActor
  func testEveryScreenOnItsSide() {
    for screen in Screen.allCases {
      let app = XCUIApplication.fernlight(screen)
      XCUIDevice.shared.orientation = .landscapeLeft
      sleep(4)
      Output.shoot("landscape-\(screen.rawValue)")
      Audit.check(app, "landscape-\(screen.rawValue)", in: self)
      app.swipeUp()
      Output.shoot("landscape-\(screen.rawValue)-scrolled")
      app.terminate()
    }
  }

  @MainActor
  func testTheFormOnItsSideWithTheKeyboardUp() {
    let app = XCUIApplication.fernlight(.newEpisode)
    XCUIDevice.shared.orientation = .landscapeLeft
    let title = app.textFields["Title"].firstMatch.waited(30)
    title.tap()
    title.typeText("Seals at Blakeney")
    Output.shoot("landscape-new-episode-keyboard")
    XCTAssertTrue(title.isHittable, "the field being typed in is under the keyboard")
  }
}
