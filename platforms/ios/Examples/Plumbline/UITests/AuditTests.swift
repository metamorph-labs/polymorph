// Xcode's accessibility audit over every screen of the app as a launch opens
// it, and over each held load state. `FlowTests` runs the same audit at the
// states a walk reaches: a sheet, a dialog, a refused save.

import XCTest

final class AuditTests: XCTestCase {
  override func setUp() {
    continueAfterFailure = true
  }

  @MainActor
  func testSignIn() {
    let app = XCUIApplication.plumbline(nil)
    app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Continue as'")).firstMatch.waited(30)
    Output.shoot("audit-sign-in")
    Audit.check(app, "sign-in", in: self)
  }

  @MainActor
  func testEveryScreen() {
    for screen in Screen.allCases {
      let app = XCUIApplication.plumbline(screen)
      sleep(4)
      Output.shoot("audit-\(screen.rawValue)")
      Audit.check(app, screen.rawValue, in: self)
      app.terminate()
    }
  }

  @MainActor
  func testEveryHeldState() {
    for state in ["loading", "empty", "failed"] {
      for screen in [Screen.overview, .pipeline, .list, .deal, .forecast, .accounts, .account, .team] {
        let app = XCUIApplication.plumbline(screen, state: state)
        sleep(2)
        Output.shoot("state-\(screen.rawValue)-\(state)")
        Audit.check(app, "\(screen.rawValue)-\(state)", in: self)
        app.terminate()
      }
    }
  }

  @MainActor
  func testTheMissingRecordsAndTheFailingActivity() {
    let deal = XCUIApplication.plumbline(.deal, id: "d-9999")
    deal.staticTexts["This deal isn’t here"].firstMatch.waited(30)
    Output.shoot("state-deal-missing")
    Audit.check(deal, "deal-missing", in: self)
    deal.terminate()
    let account = XCUIApplication.plumbline(.account, id: "a-99")
    account.buttons["Back to accounts"].firstMatch.waited(30)
    Output.shoot("state-account-missing")
    Audit.check(account, "account-missing", in: self)
    account.terminate()
    let failing = XCUIApplication.plumbline(.deal, id: "d-1002")
    let retry = failing.buttons["Try again"].firstMatch
    for _ in 0..<6 where !retry.exists { failing.swipeUp() }
    retry.waited(10)
    Output.shoot("state-activity-failed")
    Audit.check(failing, "activity-failed", in: self)
    retry.tap()
    XCTAssertFalse(failing.staticTexts["The activity didn’t load"].firstMatch.waitForExistence(timeout: 3))
  }
}
