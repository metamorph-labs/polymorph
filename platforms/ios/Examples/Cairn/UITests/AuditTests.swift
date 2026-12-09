// Xcode's accessibility audit over every screen of the app as a launch opens
// it, and over each held load state. `FlowTests` runs the same audit at the
// states a walk reaches: a sheet, a dialog, a refused submit.

import XCTest

final class AuditTests: XCTestCase {
  override func setUp() {
    continueAfterFailure = true
  }

  @MainActor
  func testSignIn() {
    let app = XCUIApplication.cairn(nil)
    app.buttons["Sign in"].waited()
    Audit.check(app, "sign-in", in: self)
  }

  @MainActor
  func testEveryScreen() {
    for screen in Screen.allCases {
      let app = XCUIApplication.cairn(screen)
      sleep(2)
      Output.shoot("audit-\(screen.rawValue)")
      Audit.check(app, screen.rawValue, in: self)
      app.terminate()
    }
  }

  @MainActor
  func testEveryHeldState() {
    for state in ["loading", "empty", "failed"] {
      for screen in [Screen.myWork, .issues, .issue, .inbox, .project, .cycle] {
        let app = XCUIApplication.cairn(screen, state: state)
        sleep(1)
        Output.shoot("state-\(screen.rawValue)-\(state)")
        Audit.check(app, "\(screen.rawValue)-\(state)", in: self)
        app.terminate()
      }
    }
  }
}
