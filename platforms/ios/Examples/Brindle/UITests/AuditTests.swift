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
    let app = XCUIApplication.brindle(nil)
    app.buttons["Open the wiki"].waited(20)
    Audit.check(app, "sign-in", in: self)
  }

  @MainActor
  func testEveryScreen() {
    for screen in Screen.allCases {
      let app = XCUIApplication.brindle(screen)
      sleep(3)
      Output.shoot("audit-\(screen.rawValue)")
      Audit.check(app, screen.rawValue, in: self)
      app.terminate()
    }
  }

  @MainActor
  func testEveryHeldState() {
    for state in ["loading", "empty", "failed"] {
      for screen in [Screen.home, .space, .page, .search, .changes, .people] {
        let app = XCUIApplication.brindle(screen, state: state)
        sleep(1)
        Output.shoot("state-\(screen.rawValue)-\(state)")
        Audit.check(app, "\(screen.rawValue)-\(state)", in: self)
        app.terminate()
      }
    }
  }

  @MainActor
  func testTheMissingAndTheFlakyPage() {
    let missing = XCUIApplication.brindle(.page, id: "no-such-page")
    missing.staticTexts["No page here"].firstMatch.waited(20)
    Output.shoot("state-page-missing")
    Audit.check(missing, "page-missing", in: self)
    missing.terminate()
    let flaky = XCUIApplication.brindle(.page, id: "hb-vendors")
    flaky.buttons["Try again"].firstMatch.waited(20)
    Output.shoot("state-page-flaky")
    Audit.check(flaky, "page-flaky", in: self)
    flaky.buttons["Try again"].firstMatch.tap()
    flaky.staticTexts["Vendor contracts"].firstMatch.waited()
  }
}
