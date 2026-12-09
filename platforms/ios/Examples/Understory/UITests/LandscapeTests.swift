// Every screen with the device on its side, and the new-project form with the
// keyboard up there, where the least height is left. Each screen is audited
// and must take a scroll.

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
      let app = XCUIApplication.understory(screen)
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
  func testTheFormOnItsSideWithTheKeyboardUp() {
    let app = XCUIApplication.understory(.newProject)
    XCUIDevice.shared.orientation = .landscapeLeft
    let title = app.textFields["Name"].firstMatch.waited(20)
    title.tap()
    title.typeText("Ferry timetables")
    Output.shoot("landscape-new-project-keyboard")
    XCTAssertTrue(title.isHittable, "the field being typed in is under the keyboard")
  }
}
