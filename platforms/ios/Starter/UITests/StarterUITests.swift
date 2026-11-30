// Launches each screen as `-screen` opens it, finds its title, and keeps a
// screenshot of it in the test's results. From Home, a row opens its item and
// the bar's Back returns.

import XCTest

final class StarterUITests: XCTestCase {
  @MainActor
  func testEveryScreenLaunches() {
    for (screen, title) in [("home", "Home"), ("item", "First item"), ("settings", "Settings")] {
      let app = XCUIApplication()
      app.launchArguments = ["-screen", screen]
      app.launch()
      XCTAssertTrue(app.staticTexts[title].waitForExistence(timeout: 10), screen)
      let shot = XCTAttachment(screenshot: app.screenshot())
      shot.name = screen
      shot.lifetime = .keepAlways
      add(shot)
      if screen == "home" {
        app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Second item'")).firstMatch.tap()
        XCTAssertTrue(app.staticTexts["Second item"].waitForExistence(timeout: 5))
        app.navigationBars.buttons.firstMatch.tap()
        XCTAssertTrue(app.staticTexts["Home"].waitForExistence(timeout: 5))
      }
      app.terminate()
    }
  }
}
