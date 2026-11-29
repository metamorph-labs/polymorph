// Every screen with the device on its side, and the forms with the keyboard
// up there, where the least height is left. Each screen must still show its
// title and take a scroll, and the audit runs on it.

import XCTest

final class LandscapeTests: XCTestCase {
  override func setUp() {
    continueAfterFailure = false
  }

  override func tearDown() {
    XCUIDevice.shared.orientation = .portrait
  }

  @MainActor
  func testEveryScreenOnItsSide() {
    for screen in Screen.allCases {
      let app = XCUIApplication.outbound(screen)
      XCUIDevice.shared.orientation = .landscapeLeft
      sleep(2)
      Output.shoot("landscape-\(screen.rawValue)")
      Audit.check(app, "landscape-\(screen.rawValue)", in: self)
      app.swipeUp()
      Output.shoot("landscape-\(screen.rawValue)-scrolled")
      app.terminate()
    }
  }

  @MainActor
  func testAFormOnItsSideWithTheKeyboardUp() {
    let app = XCUIApplication.outbound(nil)
    XCUIDevice.shared.orientation = .landscapeLeft
    let phone = app.textFields["Phone number"].waited()
    phone.tap()
    phone.typeText("2079460958")
    Output.shoot("landscape-sign-in-keyboard")
    XCTAssertTrue(phone.isHittable, "the field being typed in is under the keyboard")
  }
}
