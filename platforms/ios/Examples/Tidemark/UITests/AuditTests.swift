// Xcode's accessibility audit over every screen of the app as a launch opens
// it, and every data screen in each load state. `FlowTests` runs the same
// audit at the states a walk reaches: a dialog, a sheet, a refused save.

import XCTest

final class AuditTests: XCTestCase {
  override func setUp() {
    continueAfterFailure = true
  }

  @MainActor
  func testSignIn() {
    let app = XCUIApplication.tidemark(nil)
    app.buttons["Continue as Noor"].waited(20)
    Output.shoot("audit-sign-in")
    Audit.check(app, "sign-in", in: self)
  }

  @MainActor
  func testEveryScreen() {
    for screen in Screen.allCases {
      let app = XCUIApplication.tidemark(screen)
      sleep(5)
      Output.shoot("audit-\(screen.rawValue)")
      Output.write(app.debugDescription, to: "tree-screen-\(screen.rawValue).txt")
      Audit.check(app, screen.rawValue, in: self)
      app.terminate()
    }
  }

  @MainActor
  func testEveryDataScreenInEachLoadState() {
    for state in ["loading", "empty", "failed"] {
      for screen in Screen.data {
        let app = XCUIApplication.tidemark(screen, state: state)
        sleep(4)
        Output.shoot("state-\(screen.rawValue)-\(state)")
        Audit.check(app, "\(screen.rawValue)-\(state)", in: self)
        app.terminate()
      }
    }
  }
}
