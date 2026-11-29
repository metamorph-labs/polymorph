// Xcode's accessibility audit over every screen of the app as a launch opens
// it. `FlowTests` runs the same audit at the states a walk reaches: a sheet,
// a later step of a form, a day of the itinerary, a finished assistant turn.

import XCTest

final class AuditTests: XCTestCase {
  override func setUp() {
    continueAfterFailure = true
  }

  @MainActor
  func testSignIn() {
    let app = XCUIApplication.outbound(nil)
    app.buttons["Send code"].waited()
    Audit.check(app, "sign-in", in: self)
  }

  @MainActor
  func testEveryScreen() {
    for screen in Screen.allCases {
      let app = XCUIApplication.outbound(screen)
      sleep(2)
      Audit.check(app, screen.rawValue, in: self)
      app.terminate()
    }
  }
}
