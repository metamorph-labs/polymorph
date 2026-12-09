// Xcode's accessibility audit over every screen of the app as a launch opens
// it, as the role that has it. `FlowTests` runs the same audit at the states
// a walk reaches: a sheet, a later step of a form, a confirmation.

import XCTest

final class AuditTests: XCTestCase {
  override func setUp() {
    continueAfterFailure = true
  }

  /// The account a screen opens as: the manager for the screens only she has.
  static func account(_ screen: Screen) -> String? {
    screen == .insights || screen == .clinics || screen == .rota ? "helen" : nil
  }

  @MainActor
  func testSignIn() {
    let app = XCUIApplication.lindenDesk(nil)
    app.buttons["Continue as Priya"].waited()
    Output.shoot("audit-sign-in")
    Audit.check(app, "sign-in", in: self)
  }

  @MainActor
  func testEveryScreen() {
    for screen in Screen.allCases {
      let app = XCUIApplication.lindenDesk(screen, account: Self.account(screen))
      sleep(3)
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
        let app = XCUIApplication.lindenDesk(screen, account: Self.account(screen), state: state)
        sleep(2)
        Output.shoot("state-\(screen.rawValue)-\(state)")
        Audit.check(app, "\(screen.rawValue)-\(state)", in: self)
        app.terminate()
      }
    }
  }

  @MainActor
  func testThePractitionersScreens() {
    for screen in [Screen.today, .calendar, .patients, .more, .rota, .notyours] {
      let app = XCUIApplication.lindenDesk(screen, account: "tomas")
      sleep(3)
      Output.shoot("tomas-\(screen.rawValue)")
      Audit.check(app, "tomas-\(screen.rawValue)", in: self)
      app.terminate()
    }
  }
}
