// Xcode's accessibility audit over every screen of the app as a launch opens
// it, and over each data screen held in its loading, empty and failed states.
// `FlowTests` runs the same audit at the states a walk reaches.

import XCTest

final class AuditTests: XCTestCase {
  override func setUp() {
    continueAfterFailure = true
  }

  @MainActor
  func testSignIn() {
    let app = XCUIApplication.nightjar(nil)
    app.buttons["Continue as Imani Okoro"].waited(30)
    Output.shoot("sign-in")
    Audit.check(app, "sign-in", in: self)
  }

  @MainActor
  func testEveryScreen() {
    for screen in Screen.chosen() {
      let app = XCUIApplication.nightjar(screen)
      sleep(3)
      Output.shoot(screen.rawValue)
      Audit.check(app, screen.rawValue, in: self)
      app.terminate()
    }
  }

  @MainActor
  func testEveryLoadState() {
    let screens: [Screen] = [
      .overview, .services, .service, .deploys, .deploy, .incidents, .incident, .logs, .rules,
      .rule, .access, .token, .audit, .event, .settings,
    ]
    for state in ["loading", "empty", "failed"] {
      for screen in Screen.chosen(screens) {
        let app = XCUIApplication.nightjar(screen, state: state)
        sleep(3)
        Output.shoot("\(screen.rawValue)-\(state)")
        Audit.check(app, "\(screen.rawValue)-\(state)", in: self)
        app.terminate()
      }
    }
  }
}
