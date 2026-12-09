// Xcode's accessibility audit over every screen of the app as a launch opens
// it, and over each data screen held in its loading, empty and failed states.
// `FlowTests` runs the same audit at the states a walk reaches.

import XCTest

final class AuditTests: XCTestCase {
  override func setUp() {
    continueAfterFailure = true
  }

  @MainActor
  func testEveryScreen() {
    for screen in Screen.chosen() {
      let app = XCUIApplication.fennel(screen)
      sleep(3)
      Output.shoot(screen.rawValue)
      Audit.check(app, screen.rawValue, in: self)
      app.terminate()
    }
  }

  @MainActor
  func testANewAccountsScreens() {
    for screen in Screen.chosen([.home, .invoices, .clients, .plan, .account]) {
      let app = XCUIApplication.fennel(screen, account: "new")
      sleep(3)
      Output.shoot("new-\(screen.rawValue)")
      Audit.check(app, "new-\(screen.rawValue)", in: self)
      app.terminate()
    }
  }

  @MainActor
  func testEveryLoadState() {
    let screens: [Screen] = [.home, .invoices, .invoice, .clients, .plan]
    for state in ["loading", "empty", "failed"] {
      for screen in Screen.chosen(screens) {
        let app = XCUIApplication.fennel(screen, state: state)
        sleep(3)
        Output.shoot("\(screen.rawValue)-\(state)")
        Audit.check(app, "\(screen.rawValue)-\(state)", in: self)
        app.terminate()
      }
    }
  }
}
