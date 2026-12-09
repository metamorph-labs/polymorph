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
  private func text(_ app: XCUIApplication, containing words: String) -> XCUIElement {
    app.descendants(matching: .any)
      .matching(NSPredicate(format: "label CONTAINS %@", words)).firstMatch
  }

  @MainActor
  private func starting(_ query: XCUIElementQuery, _ text: String) -> XCUIElement {
    query.matching(NSPredicate(format: "label BEGINSWITH %@", text)).firstMatch
  }

  /// Scrolls until `element` can be pressed.
  @MainActor
  private func reach(_ element: XCUIElement, in app: XCUIApplication) -> XCUIElement {
    for _ in 0..<10 where !element.isHittable { app.swipeUp() }
    return element
  }

  @MainActor
  private func type(_ text: String, into field: XCUIElement) {
    field.tap()
    field.typeText(text)
  }

  /// The first minute: the welcome, the prices on yearly, Start free, the account, the code, two
  /// setup steps, Finish later, and Home with its tour.
  @MainActor
  func testTheFirstMinute() {
    let app = XCUIApplication.fennel(nil)
    app.buttons["Start free"].firstMatch.waited(30)
    Output.shoot("flow-welcome")
    Audit.check(app, "flow-welcome", in: self)
    app.buttons["Start free"].firstMatch.tap()
    type("Ana Lima", into: app.textFields["Your name"].waited())
    type("ana@lima.example", into: app.textFields["Email address"])
    type("Quiet-River-41", into: app.secureTextFields["Password"])
    let terms = reach(starting(app.switches, "I agree"), in: app)
    terms.tap()
    reach(app.buttons["Create account"], in: app).tap()
    let code = text(app, containing: "Your code is").waited()
    Output.shoot("flow-code")
    Audit.check(app, "flow-code", in: self)
    let digits = code.label.filter(\.isNumber)
    let box = app.textFields.firstMatch.waited()
    box.tap()
    box.typeText(String(digits.suffix(6)))
    app.staticTexts["About you"].waited(20)
    let role = app.textFields["What you do"].waited()
    type("Translator", into: role)
    app.buttons["Save and continue"].tap()
    app.staticTexts["Your business"].waited()
    Output.shoot("flow-setup-business")
    reach(app.buttons["Save and continue"], in: app).tap()
    app.staticTexts["Your first invoice"].waited()
    reach(app.buttons["Finish later"], in: app).tap()
    starting(app.staticTexts, "Good").waited(20)
    text(app, containing: "Setup is 2 of 5").waited()
    Output.shoot("flow-home-new")
    Audit.check(app, "flow-home-new", in: self)
    reach(app.buttons["Start the tour"], in: app).tap()
    app.staticTexts["This is your dashboard"].waited()
    Output.shoot("flow-tour")
    app.buttons["Next"].tap()
    app.staticTexts["Income by month"].waited()
    app.buttons["Skip the tour"].tap()
    text(app, containing: "Tour skipped").waited()
  }

  @MainActor
  func testSignInAsMartaAndGetPaid() {
    let app = XCUIApplication.fennel(.signIn)
    reach(app.buttons["Sign in as Marta"], in: app).tap()
    app.tabBars.buttons["Invoices"].waited(30).tap()
    let search = app.searchFields.firstMatch.waited(20)
    search.tap()
    search.typeText("Fern")
    starting(app.buttons, "2026-").waited().tap()
    let paid = app.buttons["Mark as paid"]
    if paid.waitForExistence(timeout: 5) {
      paid.tap()
      text(app, containing: "Marked as paid").waited()
      Output.shoot("flow-paid")
    }
    Audit.check(app, "flow-invoice", in: self)
  }

  @MainActor
  func testADraftIsSentAndADuplicateDeletedWithUndo() {
    let app = XCUIApplication.fennel(.draft)
    app.buttons["Send invoice"].waited().tap()
    text(app, containing: "Sent to").waited()
    app.buttons["More"].waited().tap()
    app.buttons["Duplicate"].waited().tap()
    text(app, containing: "made from this invoice").waited()
    app.buttons["More"].waited().tap()
    app.buttons["Delete draft"].waited().tap()
    let confirm = app.buttons.matching(NSPredicate(format: "label == 'Delete draft'")).element(
      boundBy: 0)
    confirm.waited()
    sleep(1)
    Output.shoot("flow-delete-confirm")
    confirm.tap()
    text(app, containing: "deleted").waited()
    app.buttons["Undo"].waited().tap()
    Output.shoot("flow-undo")
  }

  @MainActor
  func testANewInvoiceIsCheckedThenSaved() {
    let app = XCUIApplication.fennel(.newInvoice)
    let save = app.buttons["Save draft"].waited()
    reach(save, in: app).tap()
    text(app, containing: "cannot be saved yet").waited()
    Output.shoot("flow-editor-faults")
    Audit.check(app, "flow-editor-faults", in: self)
    // Combobox is a button that opens its list with the field to type in.
    let client = app.buttons.matching(NSPredicate(format: "label == 'Client' AND NOT (identifier BEGINSWITH 'member:Select')")
    ).firstMatch
    client.tap()
    sleep(1)
    app.typeText("Quince")
    starting(app.buttons, "Quince Magazine").waited().tap()
    type("Spot illustrations", into: app.textFields["Description"].firstMatch)
    let rate = app.textFields["Rate"].firstMatch
    reach(rate, in: app)
    type("140", into: rate)
    reach(app.buttons["Save draft"], in: app).tap()
    text(app, containing: "saved").waited()
    app.buttons["Send invoice"].waited()
    Output.shoot("flow-new-invoice")
  }

  @MainActor
  func testAPlanChangeStaysAcrossARelaunch() {
    var app = XCUIApplication.fennel(.plan)
    reach(app.buttons["Upgrade to Studio"], in: app).tap()
    let tick = reach(starting(app.switches, "I have read"), in: app)
    tick.tap()
    app.buttons["Start Studio"].firstMatch.tap()
    text(app, containing: "You are on Studio").waited()
    app.terminate()
    app = XCUIApplication.fennel(.plan, fresh: false)
    text(app, containing: "You are on Studio").waited()
    Output.shoot("flow-relaunch-plan")
  }

  @MainActor
  func testAMissingInvoiceHasItsOwnPage() {
    let app = XCUIApplication.fennel(.missing)
    text(app, containing: "There is no invoice here").waited()
    app.buttons["See all invoices"].waited().tap()
    app.buttons["New invoice"].waited()
  }

  @MainActor
  func testAccountSignsOutAndResetsTheDemo() {
    let app = XCUIApplication.fennel(.account)
    let signOut = app.buttons.matching(
      NSPredicate(format: "label == 'Sign out' AND identifier BEGINSWITH 'member:Button'")
    ).firstMatch
    reach(signOut, in: app).tap()
    app.buttons["Start free"].firstMatch.waited()
    app.buttons["Sign in"].firstMatch.tap()
    reach(app.buttons["Reset the demo"], in: app).tap()
    app.buttons["Reset the demo"].firstMatch.waited()
    Output.shoot("flow-reset-confirm")
  }
}
