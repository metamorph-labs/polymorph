// Every screen with the device on its side, and a form with the keyboard up
// there, where the least height is left. Each screen must still show its
// title and take a scroll, and the audit runs on it.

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
      let app = XCUIApplication.tidemark(screen)
      XCUIDevice.shared.orientation = .landscapeLeft
      sleep(5)
      Output.shoot("landscape-\(screen.rawValue)")
      Audit.check(app, "landscape-\(screen.rawValue)", in: self)
      app.swipeUp()
      Output.shoot("landscape-\(screen.rawValue)-scrolled")
      app.terminate()
    }
  }

  @MainActor
  func testTheSegmentFormOnItsSideWithTheKeyboardUp() {
    let app = XCUIApplication.tidemark(.newsegment)
    XCUIDevice.shared.orientation = .landscapeLeft
    let name = app.textFields["Name"].waited(20)
    name.tap()
    name.typeText("Big")
    Output.shoot("landscape-segment-keyboard")
    XCTAssertTrue(name.isHittable, "the field being typed in is under the keyboard")
  }
}
