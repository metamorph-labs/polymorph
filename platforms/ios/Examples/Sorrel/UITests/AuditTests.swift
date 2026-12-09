// Xcode's accessibility audit over every screen of the app as a launch opens
// it, and over each data screen held in its loading, empty and failed states.
// `FlowTests` runs the same audit at the states a walk reaches: a menu, a
// dialog, a sheet with the keyboard up.

import XCTest

final class AuditTests: XCTestCase {
  override func setUp() {
    continueAfterFailure = true
  }

  @MainActor
  func testSignIn() {
    let app = XCUIApplication.sorrel(nil)
    app.buttons["Open the mailbox"].waited()
    Output.shoot("sign-in")
    Audit.check(app, "sign-in", in: self)
  }

  @MainActor
  func testEveryScreen() {
    for screen in Screen.allCases {
      let app = XCUIApplication.sorrel(screen)
      sleep(2)
      Output.shoot(screen.rawValue)
      Audit.check(app, screen.rawValue, in: self)
      app.terminate()
    }
  }

  @MainActor
  func testEveryLoadState() {
    let screens: [Screen] = [
      .mailboxes, .inbox, .search, .contacts, .contact, .settings, .labels, .filters, .thread,
    ]
    for state in ["loading", "empty", "failed"] {
      for screen in screens {
        let app = XCUIApplication.sorrel(screen, state: state)
        sleep(2)
        Output.shoot("\(screen.rawValue)-\(state)")
        Audit.check(app, "\(screen.rawValue)-\(state)", in: self)
        app.terminate()
      }
    }
  }
}
