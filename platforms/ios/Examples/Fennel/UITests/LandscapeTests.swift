// Every screen with the device on its side, where the least height is left.
// Each screen must still take a scroll, and the audit runs on it.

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
    for screen in Screen.chosen() {
      let app = XCUIApplication.fennel(screen)
      XCUIDevice.shared.orientation = .landscapeLeft
      sleep(3)
      Output.shoot("landscape-\(screen.rawValue)")
      Audit.check(app, "landscape-\(screen.rawValue)", in: self)
      app.swipeUp()
      Output.shoot("landscape-\(screen.rawValue)-scrolled")
      app.terminate()
    }
  }

  @MainActor
  func testTheSignUpFormOnItsSideWithTheKeyboardUp() {
    let app = XCUIApplication.fennel(.signUp)
    XCUIDevice.shared.orientation = .landscapeLeft
    let name = app.textFields["Your name"].waited()
    name.tap()
    name.typeText("Ana Lima")
    Output.shoot("landscape-sign-up-keyboard")
    XCTAssertTrue(name.isHittable, "the field being typed in is under the keyboard")
  }
}
