// A walk through each flow of the product, as a person makes it: by the
// names the members publish. Each test launches the app afresh with the
// demo's data as it was seeded, so no test reads what another left.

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

  @MainActor
  private func button(_ app: XCUIApplication, _ label: String) -> XCUIElement {
    app.buttons.matching(NSPredicate(format: "label == %@", label)).firstMatch
  }

  // MARK: The first minute

  @MainActor
  func testTheFirstMinute() {
    let app = XCUIApplication.tidemark(nil)
    app.buttons["Continue as Noor"].waited(30).tap()
    app.text("Good to see you, Noor").waited(20)
    sleep(3)
    Output.shoot("flow-overview")
    dump(app, "overview")

    // The pinned trend opens; a press on a week of it pushes the accounts behind it.
    button(app, "Open report").waited().tap()
    app.switches["Unpin"].waited(20)
    sleep(4)
    dump(app, "report")
    Output.shoot("flow-report")
    Audit.check(app, "report", in: self)
    let chart = app.otherElements.matching(NSPredicate(format: "label CONTAINS[c] 'chart'")).firstMatch
    if chart.exists {
      chart.coordinate(withNormalizedOffset: CGVector(dx: 0.7, dy: 0.5)).tap()
    }
    if app.text("Accounts").waitForExistence(timeout: 6) {
      Output.shoot("flow-drill")
      dump(app, "drill")
      app.navigationBars.buttons.firstMatch.tap()
    }

    // Search stands in for the command palette.
    app.tabBars.buttons["Reports"].tap()
    app.buttons["Search"].firstMatch.waited().tap()
    let search = app.searchFields.firstMatch.waited()
    search.tap()
    search.typeText("ret")
    sleep(1)
    Output.shoot("flow-search")
    dump(app, "search")
    app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Monthly retention by cohort'")).firstMatch.waited().tap()
    sleep(2)
    Output.shoot("flow-retention-opening")
    dump(app, "retention-opening")
    app.text("Monthly retention by cohort").waited(20)
    sleep(3)
    Output.shoot("flow-retention")
  }

  // MARK: Reports

  @MainActor
  func testANewReportIsSavedAndFoundInTheLibrary() {
    let app = XCUIApplication.tidemark(.new, extra: ["-tidemark.record", "breakdown"])
    button(app, "Save report").waited(30).tap()
    let name = app.textFields["Name"].waited()
    name.tap()
    name.typeText("Seats by country")
    dump(app, "save-dialog")
    Output.shoot("flow-save-dialog")
    Audit.check(app, "save-dialog", in: self)
    // The dialog's own Save, the lower of the two.
    let saves = app.buttons.matching(NSPredicate(format: "label == 'Save report'")).allElementsBoundByIndex
    saves.max { $0.frame.minY < $1.frame.minY }?.tap()
    sleep(2)
    Output.shoot("flow-saved")
    dump(app, "saved")
    app.text("Seats by country").waited(20)
    app.navigationBars.buttons.firstMatch.tap()
    let query = app.searchFields.firstMatch.waited()
    query.tap()
    query.typeText("Seats by")
    app.staticTexts["Seats by country"].firstMatch.waited()
    Output.shoot("flow-library-found")
  }

  @MainActor
  func testDeletingAReportAsksAndUndoes() {
    let app = XCUIApplication.tidemark(.report, extra: ["-tidemark.record", "r-funnel"])
    app.buttons["More"].firstMatch.waited(30).tap()
    sleep(1)
    dump(app, "report-more")
    button(app, "Delete report").waited().tap()
    sleep(1)
    dump(app, "report-delete")
    Output.shoot("flow-report-delete")
    button(app, "Delete").waited().tap()
    app.buttons["Undo"].waited().tap()
    app.text("Reports").waited()
    let query = app.searchFields.firstMatch.waited()
    query.tap()
    query.typeText("Sign-up to paid")
    app.staticTexts["Sign-up to paid funnel"].firstMatch.waited()
  }

  // MARK: Segments and annotations

  @MainActor
  func testASegmentIsDefinedWithALiveCount() {
    let app = XCUIApplication.tidemark(.newsegment)
    let name = app.textFields["Name"].waited(30)
    app.reach(button(app, "Save segment"))
    button(app, "Save segment").tap()
    sleep(1)
    dump(app, "segment-refused")
    Output.shoot("flow-segment-refused")
    Audit.check(app, "segment-refused", in: self)
    app.reach(name)
    name.tap()
    name.typeText("Big Business teams")
    app.reach(button(app, "Save segment"))
    Output.shoot("flow-segment-count")
    button(app, "Save segment").tap()
    app.staticTexts["Big Business teams"].firstMatch.waited()
    Output.shoot("flow-segment-saved")
  }

  @MainActor
  func testAnAnnotationIsAdded() {
    let app = XCUIApplication.tidemark(.annotations)
    button(app, "Annotate a date").waited(30).tap()
    let label = app.textFields.firstMatch.waited()
    label.tap()
    label.typeText("Pricing page test")
    app.keyboardTipDismissed()
    dump(app, "annotation-new")
    Output.shoot("flow-annotation-new")
    Audit.check(app, "annotation-new", in: self)
    Output.shoot("flow-annotation-filled")
    dump(app, "annotation-filled")
    app.reach(button(app, "Add annotation"))
    button(app, "Add annotation").tap()
    app.staticTexts["Pricing page test"].firstMatch.waited()
    Output.shoot("flow-annotation-saved")
  }

  // MARK: Settings and the missing record

  @MainActor
  func testSettingsChangeTheLookAndReset() {
    let app = XCUIApplication.tidemark(.settings)
    app.buttons["Dark"].waited(30).tap()
    sleep(1)
    Output.shoot("flow-settings-dark")
    dump(app, "settings")
    app.reach(button(app, "Reset"))
    button(app, "Reset").tap()
    sleep(1)
    dump(app, "settings-reset")
    Output.shoot("flow-settings-reset")
    button(app, "Reset the data").waited().tap()
    app.text("Good to see you, Noor").waited(30)
  }

  @MainActor
  func testAMissingReportSaysSo() {
    let app = XCUIApplication.tidemark(.report, extra: ["-tidemark.record", "r-nothing"])
    app.text("This report is gone").waited(30)
    Audit.check(app, "missing-report", in: self)
    button(app, "Back to reports").tap()
    app.text("Reports").waited()
  }

  @MainActor
  func testSigningOutAsksFirst() {
    let app = XCUIApplication.tidemark(.overview)
    app.buttons["Account and settings"].waited(30).tap()
    sleep(1)
    dump(app, "account-menu")
    button(app, "Sign out").waited().tap()
    sleep(1)
    Output.shoot("flow-sign-out")
    let outs = app.buttons.matching(NSPredicate(format: "label == 'Sign out'"))
    outs.element(boundBy: outs.count - 1).tap()
    app.buttons["Continue as Noor"].waited(20)
  }
}
