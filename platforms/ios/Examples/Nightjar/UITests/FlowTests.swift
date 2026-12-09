// A walk through each flow of the product, as a person makes it: by the
// names the members publish. Each test launches the app from the seed, so no
// test reads what another left, but for the one that relaunches on purpose.

import XCTest

final class FlowTests: XCTestCase {
  override func setUp() {
    continueAfterFailure = false
  }

  @MainActor
  private func dump(_ app: XCUIApplication, _ name: String) {
    Output.write(app.debugDescription, to: "tree-\(name).txt")
  }

  @MainActor
  private func starting(_ query: XCUIElementQuery, _ text: String) -> XCUIElement {
    query.matching(NSPredicate(format: "label BEGINSWITH %@", text)).firstMatch
  }

  @MainActor
  private func text(_ app: XCUIApplication, containing words: String) -> XCUIElement {
    app.descendants(matching: .any)
      .matching(NSPredicate(format: "label CONTAINS %@", words)).firstMatch
  }

  @MainActor
  func testSignInOpensTheOverviewAndAService() {
    let app = XCUIApplication.nightjar(nil)
    app.buttons["Continue as Imani Okoro"].waited(30).tap()
    app.tabBars.buttons["Overview"].waited(30)
    let rates = starting(app.buttons, "rates").waited(30)
    Output.shoot("flow-overview")
    dump(app, "overview")
    Audit.check(app, "flow-overview", in: self)
    rates.tap()
    app.buttons["Deploy"].waited()
    Output.shoot("flow-service")
  }

  @MainActor
  func testAnIncidentResolvesAndUndoes() {
    let app = XCUIApplication.nightjar(.incident, extra: ["-nightjar.incident", "YES"])
    app.buttons["Resolve"].waited().tap()
    let confirm = app.buttons["Resolve incident"].waited()
    Output.shoot("flow-resolve-confirm")
    Audit.check(app, "flow-resolve-confirm", in: self)
    confirm.tap()
    text(app, containing: "resolved").waited()
    Output.shoot("flow-resolved-toast")
    app.buttons["Undo"].waited().tap()
    app.buttons["Resolve"].waited()
  }

  @MainActor
  func testATokenRevokesAndUndoes() {
    let app = XCUIApplication.nightjar(.token)
    app.buttons["Revoke"].waited().tap()
    app.buttons["Revoke token"].waited().tap()
    text(app, containing: "Revoked").waited()
    Output.shoot("flow-revoked-toast")
    app.buttons["Undo"].waited().tap()
    text(app, containing: "Restored").waited()
  }

  @MainActor
  func testANewTokenShowsItsSecretOnce() {
    let app = XCUIApplication.nightjar(.newToken)
    app.buttons["Create token"].waited().tap()
    text(app, containing: "Name the token").waited()
    Output.shoot("flow-new-token-errors")
    Audit.check(app, "flow-new-token-errors", in: self)
    let name = app.textFields["Name"].waited()
    name.tap()
    name.typeText("Nightly export")
    app.buttons["Create token"].tap()
    text(app, containing: "Nightly export is ready").waited()
    Output.shoot("flow-new-token-secret")
    Audit.check(app, "flow-new-token-secret", in: self)
    app.buttons["Done"].tap()
  }

  @MainActor
  func testARevokedTokenStaysRevokedAcrossARelaunch() {
    var app = XCUIApplication.nightjar(.token)
    app.buttons["Revoke"].waited().tap()
    app.buttons["Revoke token"].waited().tap()
    text(app, containing: "Revoked").waited()
    app.terminate()
    app = XCUIApplication.nightjar(.access, fresh: false)
    app.buttons["New token"].waited()
    sleep(2)
    XCTAssertFalse(starting(app.buttons, "Wallboard, read only").exists)
    Output.shoot("flow-relaunch-access")
  }

  @MainActor
  func testAMissingDeployHasItsOwnPage() {
    let app = XCUIApplication.nightjar(.missing)
    text(app, containing: "No such deploy").waited()
    app.buttons["Go back"].waited().tap()
    app.buttons["Start a deploy"].waited()
  }

  @MainActor
  func testSettingsResetTheDemoData() {
    let app = XCUIApplication.nightjar(.settings)
    let reset = app.buttons.matching(identifier: "member:Button size=md tone=danger variant=outline")
      .firstMatch.waited()
    for _ in 0..<6 where !reset.isHittable { app.swipeUp() }
    reset.tap()
    app.buttons["Reset the data"].waited().tap()
    text(app, containing: "back as it was seeded").waited()
    Output.shoot("flow-reset")
  }

  @MainActor
  func testSignOutReturnsToSignIn() {
    let app = XCUIApplication.nightjar(.settings)
    // The row combines its Button into one element; the Button itself is the one to press.
    app.buttons.matching(
      NSPredicate(format: "identifier BEGINSWITH 'member:Button' AND label == 'Sign out'")
    ).firstMatch.waited().tap()
    text(app, containing: "Sign out of Nightjar?").waited()
    // The dialog's own button is the one above the page.
    let named = app.buttons.matching(NSPredicate(format: "label == 'Sign out'"))
    named.allElementsBoundByIndex.first { $0.isHittable && $0.frame.minY > 440 }?.tap()
    app.buttons["Continue as Imani Okoro"].waited(30)
  }
}
