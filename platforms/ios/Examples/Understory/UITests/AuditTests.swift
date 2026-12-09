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
    let app = XCUIApplication.understory(nil)
    app.buttons["Continue"].waited(20)
    Output.shoot("audit-sign-in")
    Audit.check(app, "sign-in", in: self)
  }

  @MainActor
  func testEveryScreen() {
    for screen in Screen.allCases {
      let app = XCUIApplication.understory(screen)
      sleep(3)
      Output.shoot("audit-\(screen.rawValue)")
      Audit.check(app, screen.rawValue, in: self)
      app.terminate()
    }
  }

  @MainActor
  func testEveryHeldState() {
    for state in ["loading", "empty", "failed"] {
      for screen in [Screen.projects, .project, .chat, .artifact, .source, .artifacts, .history] {
        let app = XCUIApplication.understory(screen, state: state)
        sleep(1)
        Output.shoot("state-\(screen.rawValue)-\(state)")
        Audit.check(app, "\(screen.rawValue)-\(state)", in: self)
        app.terminate()
      }
    }
  }

  @MainActor
  func testTheMissingRecordsAndTheFlakySource() {
    for screen in [Screen.project, .chat, .artifact, .source] {
      let missing = XCUIApplication.understory(screen, id: "no-such-record")
      sleep(2)
      Output.shoot("state-\(screen.rawValue)-missing")
      Audit.check(missing, "\(screen.rawValue)-missing", in: self)
      missing.terminate()
    }
    let flaky = XCUIApplication.understory(.source, id: "lifecycle-paper")
    flaky.buttons["Try again"].firstMatch.waited(20)
    Output.shoot("state-source-flaky")
    Audit.check(flaky, "source-flaky", in: self)
    flaky.buttons["Try again"].firstMatch.tap()
    flaky.staticTexts["Paragraph 1"].firstMatch.waited()
  }
}
