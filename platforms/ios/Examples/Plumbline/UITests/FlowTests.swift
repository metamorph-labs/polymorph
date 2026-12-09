// A walk through each flow of the product, as a person makes it: by the
// names the members publish. Each test launches the app from the seed, so no
// test reads what another left, except the one that relaunches on purpose.

import XCTest

final class FlowTests: XCTestCase {
  override func setUp() {
    continueAfterFailure = false
  }

  /// Writes the tree the app publishes, for reading after a failure.
  @MainActor
  private func dump(_ app: XCUIApplication, _ name: String) {
    Output.write(app.debugDescription, to: "tree-\(name).txt")
  }

  private func starting(_ words: String) -> NSPredicate {
    NSPredicate(format: "label BEGINSWITH %@", words)
  }

  private func holding(_ words: String) -> NSPredicate {
    NSPredicate(format: "label CONTAINS %@", words)
  }

  /// Swipes up until the element can be pressed, six times at most.
  @MainActor
  private func reach(_ element: XCUIElement, in app: XCUIApplication) -> XCUIElement {
    for _ in 0..<6 where !(element.exists && element.isHittable) { app.swipeUp() }
    return element.waited()
  }

  // MARK: The first minute

  @MainActor
  func testANewcomerSignsInAndOpensTheDealThatNeedsThem() {
    let app = XCUIApplication.plumbline(nil)
    app.buttons.matching(starting("Continue as")).firstMatch.waited(30)
    Output.shoot("flow-sign-in")
    app.buttons.matching(starting("Tobias Lindqvist")).firstMatch.tap()
    app.buttons["Continue as Tobias"].tap()
    app.staticTexts["Good to see you, Tobias"].firstMatch.waited(30)
    Output.shoot("flow-overview-tobias")
    dump(app, "overview-tobias")
    let attention = reach(app.buttons.matching(holding("Close date passed")).firstMatch, in: app)
    attention.tap()
    app.buttons["Mark won"].firstMatch.waited()
    Output.shoot("flow-attention-deal")
  }

  // MARK: The main work

  @MainActor
  func testANewDealIsRefusedUntilWholeThenOpensOnItsPage() {
    let app = XCUIApplication.plumbline(.newDeal)
    app.buttons["Create deal"].firstMatch.waited(30).tap()
    app.staticTexts["The deal can’t be saved yet"].firstMatch.waited()
    Output.shoot("flow-new-deal-refused")
    dump(app, "new-deal-refused")
    Audit.check(app, "new-deal-refused", in: self)
    app.buttons["Account"].firstMatch.tap()
    // The open Combobox is a sheet whose search field takes focus once the sheet has settled.
    let search = app.searchFields.firstMatch.waited()
    sleep(1)
    dump(app, "new-deal-combobox")
    search.typeText("Fjord")
    app.buttons.matching(starting("Fjordline Cargo")).firstMatch.waited(15).tap()
    let name = app.textFields["Deal name"].firstMatch
    name.tap()
    name.typeText("Yard pilot\n")
    sleep(1)
    dump(app, "new-deal-named")
    // NumberInput's box takes the tap and focuses its line.
    app.otherElements.matching(NSPredicate(format: "identifier BEGINSWITH 'member:NumberInput'"))
      .firstMatch.tap()
    app.typeText("25000")
    dump(app, "new-deal-filled")
    app.buttons["Create deal"].firstMatch.tap()
    app.staticTexts["Fjordline Cargo: Yard pilot"].firstMatch.waited()
    app.staticTexts["Fjordline Cargo: Yard pilot created"].firstMatch.waited()
    Output.shoot("flow-new-deal-created")
  }

  @MainActor
  func testAWinIsUndone() {
    let app = XCUIApplication.plumbline(.win)
    app.staticTexts["Mark Fjordline Cargo: Network rollout won?"].firstMatch.waited(30)
    app.buttons["Mark won"].firstMatch.tap()
    app.staticTexts.matching(starting("Fjordline Cargo: Network rollout won for")).firstMatch.waited()
    Output.shoot("flow-won")
    app.buttons["Reopen"].firstMatch.waited()
    app.buttons["Undo"].firstMatch.tap()
    app.buttons["Mark won"].firstMatch.waited()
    XCTAssertFalse(app.buttons["Reopen"].exists)
  }

  @MainActor
  func testALossNeedsAReason() {
    let app = XCUIApplication.plumbline(.lose)
    app.staticTexts["Mark Fjordline Cargo: Network rollout lost?"].firstMatch.waited(30)
    app.buttons["Mark lost"].firstMatch.tap()
    app.staticTexts["Choose why the deal was lost."].firstMatch.waited()
    Output.shoot("flow-lose-refused")
    dump(app, "lose-refused")
    Audit.check(app, "lose-refused", in: self)
    app.buttons.matching(holding("Reason")).firstMatch.tap()
    app.buttons["Price"].firstMatch.waited().tap()
    app.buttons["Mark lost"].firstMatch.tap()
    app.staticTexts["Fjordline Cargo: Network rollout marked lost"].firstMatch.waited()
    app.buttons["Reopen"].firstMatch.waited()
    Output.shoot("flow-lost")
  }

  @MainActor
  func testADeletedDealClosesItsPageAndComesBackWithUndo() {
    let app = XCUIApplication.plumbline(.deal)
    app.buttons["More actions"].firstMatch.waited(30).tap()
    app.buttons["Delete"].firstMatch.waited().tap()
    app.staticTexts.matching(starting("Delete Fjordline Cargo")).firstMatch.waited()
    Output.shoot("flow-delete-confirm")
    app.buttons["Delete"].firstMatch.waited().tap()
    app.staticTexts["Fjordline Cargo: Network rollout deleted"].firstMatch.waited()
    XCTAssertFalse(app.buttons["Mark won"].exists, "the deleted deal's page is still open")
    Output.shoot("flow-deleted")
    app.buttons["Undo"].firstMatch.tap()
    app.staticTexts["Pipeline"].firstMatch.waited()
  }

  @MainActor
  func testAnActivityIsLoggedOnADeal() {
    let app = XCUIApplication.plumbline(.deal)
    let add = reach(app.buttons["Log activity"].firstMatch, in: app)
    add.tap()
    app.staticTexts.matching(holding("Write what happened")).firstMatch.waited()
    let entry = NSPredicate(
      format: "elementType IN %@ AND label == 'What happened'",
      [XCUIElement.ElementType.textField.rawValue, XCUIElement.ElementType.textView.rawValue])
    let text = app.descendants(matching: .any).matching(entry).firstMatch
    text.tap()
    text.typeText("Called Astrid about the rollout dates.")
    add.tap()
    app.staticTexts["Activity logged"].firstMatch.waited()
    _ = reach(app.staticTexts["Called Astrid about the rollout dates."].firstMatch, in: app)
    Output.shoot("flow-activity-logged")
  }

  @MainActor
  func testThePipelineIsSearchedAndShownAsAList() {
    let app = XCUIApplication.plumbline(.pipeline)
    let search = app.searchFields.firstMatch.exists ? app.searchFields.firstMatch : app.textFields["Search deals"].firstMatch
    search.waited(30).tap()
    search.typeText("Ostrander")
    app.staticTexts.matching(holding("of 79 deals")).firstMatch.waited()
    Output.shoot("flow-pipeline-searched")
    dump(app, "pipeline-searched")
    app.buttons["List"].firstMatch.tap()
    sleep(1)
    Output.shoot("flow-pipeline-list")
  }

  // MARK: The other pages

  @MainActor
  func testAForecastCategoryIsChanged() {
    let app = XCUIApplication.plumbline(.forecast)
    let change = reach(
      app.buttons.matching(starting("Change the forecast category of")).firstMatch, in: app)
    change.tap()
    dump(app, "forecast-menu")
    app.buttons.matching(NSPredicate(format: "label IN %@", ["Commit", "Best case", "Pipeline"]))
      .matching(NSPredicate(format: "isEnabled == true")).firstMatch.waited().tap()
    app.staticTexts.matching(holding(" is now ")).firstMatch.waited()
    Output.shoot("flow-forecast-category")
  }

  @MainActor
  func testQuotasAreSaved() {
    let app = XCUIApplication.plumbline(.quotas)
    app.staticTexts["Quarterly quotas"].firstMatch.waited(30)
    dump(app, "quotas")
    Output.shoot("flow-quotas")
    Audit.check(app, "quotas", in: self)
    app.buttons["Save quotas"].firstMatch.tap()
    app.staticTexts["Quotas saved"].firstMatch.waited()
  }

  @MainActor
  func testSearchOpensAnAccount() {
    let app = XCUIApplication.plumbline(.search)
    let field = app.searchFields.firstMatch.exists ? app.searchFields.firstMatch : app.textFields.firstMatch
    field.waited(30).tap()
    field.typeText("fjord")
    app.buttons.matching(starting("Fjordline Cargo")).element(boundBy: 0).waited()
    Output.shoot("flow-search")
    dump(app, "search")
    app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Fjordline Cargo' AND NOT (label CONTAINS ':')")).firstMatch.tap()
    app.buttons["New deal"].firstMatch.waited()
    app.staticTexts["Fjordline Cargo"].firstMatch.waited()
    Output.shoot("flow-search-account")
  }

  @MainActor
  func testSettingsChangeTheLookAndResetTheData() {
    let app = XCUIApplication.plumbline(.settings)
    app.buttons["Dark"].firstMatch.waited(30).tap()
    sleep(1)
    Output.shoot("flow-settings-dark")
    // The row and its Button are both named "Reset"; the Button is the member that takes the press.
    let button = NSPredicate(format: "label == 'Reset' AND identifier BEGINSWITH 'member:Button'")
    let reset = reach(app.buttons.matching(button).firstMatch, in: app)
    dump(app, "settings-reset-row")
    reset.tap()
    sleep(1)
    dump(app, "settings-reset")
    app.buttons["Reset the data"].firstMatch.waited().tap()
    app.staticTexts.matching(holding("data")).firstMatch.waited()
    Output.shoot("flow-settings-reset")
  }

  // MARK: Keeping what was done

  @MainActor
  func testAChangeIsKeptAcrossARelaunch() {
    let first = XCUIApplication.plumbline(.win)
    first.buttons["Mark won"].firstMatch.waited(30).tap()
    first.buttons["Reopen"].firstMatch.waited()
    sleep(2)
    first.terminate()
    let second = XCUIApplication.plumbline(.deal, fresh: false)
    second.buttons["Reopen"].firstMatch.waited(30)
    Output.shoot("flow-kept")
  }
}
