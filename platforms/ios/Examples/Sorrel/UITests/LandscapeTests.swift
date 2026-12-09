// Every screen with the device on its side, and the composer with the
// keyboard up there, where the least height is left. Each screen must still
// take a scroll, and the audit runs on it.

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
      let app = XCUIApplication.sorrel(screen)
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
  func testTheComposerOnItsSideWithTheKeyboardUp() {
    let app = XCUIApplication.sorrel(.compose)
    XCUIDevice.shared.orientation = .landscapeLeft
    let subject = app.textFields["Subject"].waited()
    subject.tap()
    subject.typeText("Plans")
    Output.shoot("landscape-compose-keyboard")
    XCTAssertTrue(subject.isHittable, "the field being typed in is under the keyboard")
  }
}
