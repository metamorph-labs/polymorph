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
    let app = XCUIApplication.fernlight(nil)
    app.buttons["Continue"].waited(30)
    Output.shoot("audit-sign-in")
    Audit.check(app, "sign-in", in: self)
  }

  @MainActor
  func testEveryScreen() {
    for screen in Screen.allCases {
      let app = XCUIApplication.fernlight(screen)
      sleep(4)
      Output.shoot("audit-\(screen.rawValue)")
      Audit.check(app, screen.rawValue, in: self)
      app.terminate()
    }
  }

  @MainActor
  func testEveryPartOfAnEpisode() {
    for part in ["notes", "transcript", "takes", "release"] {
      let app = XCUIApplication.fernlight(.episode, part: part)
      sleep(4)
      Output.shoot("audit-episode-\(part)")
      Audit.check(app, "episode-\(part)", in: self)
      app.terminate()
    }
  }

  @MainActor
  func testEveryHeldState() {
    for state in ["loading", "empty", "failed"] {
      for screen in [Screen.home, .library, .albums, .album, .episodes, .episode, .settings] {
        let app = XCUIApplication.fernlight(screen, state: state)
        sleep(2)
        Output.shoot("state-\(screen.rawValue)-\(state)")
        Audit.check(app, "\(screen.rawValue)-\(state)", in: self)
        app.terminate()
      }
    }
  }

  @MainActor
  func testTheMissingRecordsAndTheFlakyEpisode() {
    for (screen, id) in [(Screen.photo, "no-such-picture"), (.album, "gone"), (.episode, "gone")] {
      let missing = XCUIApplication.fernlight(screen, id: id)
      missing.staticTexts["There is nothing here"].firstMatch.waited(30)
      Output.shoot("state-\(screen.rawValue)-missing")
      Audit.check(missing, "\(screen.rawValue)-missing", in: self)
      missing.terminate()
    }
    let lost = XCUIApplication.fernlight(.photo, id: "harbour-crane")
    lost.staticTexts["The file is missing"].firstMatch.waited(30)
    Output.shoot("state-photo-lost")
    Audit.check(lost, "photo-lost", in: self)
    lost.terminate()
    let flaky = XCUIApplication.fernlight(.episode, id: "fog-signal")
    flaky.buttons["Try again"].firstMatch.waited(30)
    Output.shoot("state-episode-flaky")
    Audit.check(flaky, "episode-flaky", in: self)
    flaky.buttons["Try again"].firstMatch.tap()
    flaky.buttons["Play"].firstMatch.waited(20)
    Output.shoot("state-episode-flaky-retried")
  }
}
