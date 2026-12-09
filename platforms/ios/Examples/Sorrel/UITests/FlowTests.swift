// A walk through each flow of the product, as a person makes it: by the
// names the members publish. Each test launches the app from the seed, so no
// test reads what another left, but for the one that relaunches on purpose.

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

  /// The first element whose label starts with `text`.
  @MainActor
  private func starting(_ query: XCUIElementQuery, _ text: String) -> XCUIElement {
    query.matching(NSPredicate(format: "label BEGINSWITH %@", text)).firstMatch
  }

  @MainActor
  private func text(_ app: XCUIApplication, containing words: String) -> XCUIElement {
    app.descendants(matching: .any)
      .matching(NSPredicate(format: "label CONTAINS %@", words)).firstMatch
  }

  // MARK: Signing in and reading

  @MainActor
  func testSignInOpensTheInboxAndAThread() {
    let app = XCUIApplication.sorrel(nil)
    app.buttons["Open the mailbox"].waited().tap()
    app.tabBars.buttons["Mail"].waited()
    let row = starting(app.buttons, "Kitchen extension: revised drawings").waited(10)
    Output.shoot("flow-inbox")
    dump(app, "inbox")
    Audit.check(app, "flow-inbox", in: self)
    row.tap()
    app.buttons["Reply"].waited()
    app.buttons["Show 4 earlier messages"].waited().tap()
    Output.shoot("flow-thread-unfolded")
    Audit.check(app, "flow-thread", in: self)
  }

  @MainActor
  func testThePersonalMailboxOfTheSecondAccount() {
    let app = XCUIApplication.sorrel(nil)
    starting(app.buttons, "Theo Lindqvist").waited().tap()
    app.buttons["Open the mailbox"].tap()
    app.tabBars.buttons["Mail"].waited()
    Output.shoot("flow-theo-inbox")
  }

  // MARK: Triage

  @MainActor
  func testArchiveFromTheThreadMovesOnAndUndoes() {
    let app = XCUIApplication.sorrel(.thread)
    app.buttons["Archive"].waited().tap()
    text(app, containing: "Archived").waited()
    Output.shoot("flow-archived-toast")
    app.buttons["Undo"].waited().tap()
    text(app, containing: "Undone").waited()
  }

  @MainActor
  func testALongPressOffersEveryAct() {
    let app = XCUIApplication.sorrel(.inbox)
    let row = starting(app.buttons, "Site survey notes").waited(10)
    row.press(forDuration: 1.2)
    // The menu's own entry, not a button of the same name the page may hold under it.
    let snooze = app.buttons.matching(
      NSPredicate(format: "identifier == 'member:Menu part=item' AND label == 'Snooze'")
    ).firstMatch.waited()
    Output.shoot("flow-row-menu")
    dump(app, "row-menu")
    snooze.tap()
    app.staticTexts["Snooze until"].waited()
    Output.shoot("flow-snooze-dialog")
    Audit.check(app, "flow-snooze-dialog", in: self)
    app.buttons["Snooze"].firstMatch.tap()
    text(app, containing: "Snoozed until").waited()
  }

  @MainActor
  func testSelectSeveralAndArchiveThem() {
    let app = XCUIApplication.sorrel(.inbox)
    app.buttons["Select"].waited(10).tap()
    starting(app.buttons, "Kitchen extension").waited().tap()
    starting(app.buttons, "Site survey notes").waited().tap()
    app.staticTexts["2 selected"].waited()
    Output.shoot("flow-selection")
    Audit.check(app, "flow-selection", in: self)
    app.buttons["Archive"].firstMatch.tap()
    text(app, containing: "2 conversations archived").waited()
  }

  // MARK: Writing

  @MainActor
  func testAReplyIsSentAfterItsUndoWindow() {
    let app = XCUIApplication.sorrel(.thread)
    app.buttons["Reply"].waited().tap()
    let body = app.textFields["Message"].waited()
    body.tap()
    body.typeText("Thanks, Dana. Rev C it is.")
    Output.shoot("flow-reply-keyboard")
    Audit.check(app, "flow-reply", in: self)
    app.buttons["Send"].firstMatch.tap()
    text(app, containing: "Sending").waited()
    // Dana answers a few seconds after the message leaves, and her Toast replaces "Message sent".
    text(app, containing: "New mail from Dana").waited(30)
  }

  @MainActor
  func testUndoSendBringsTheDraftBack() {
    let app = XCUIApplication.sorrel(.reply)
    let body = app.textFields["Message"].waited()
    body.tap()
    body.typeText("One more thing.")
    app.buttons["Send"].firstMatch.tap()
    app.buttons["Undo"].waited().tap()
    text(app, containing: "Your draft is back").waited()
    app.textFields["Message"].waited()
  }

  @MainActor
  func testANewMessageSaysWhatStopsIt() {
    let app = XCUIApplication.sorrel(.compose)
    app.buttons["Send"].firstMatch.waited().tap()
    text(app, containing: "Add at least one person").waited()
    Output.shoot("flow-compose-problem")
    Audit.check(app, "flow-compose-problem", in: self)
    app.buttons["Discard"].tap()
    app.buttons["Discard draft"].waited().tap()
    text(app, containing: "Draft discarded").waited()
  }

  // MARK: Search

  @MainActor
  func testSearchFindsAndOpens() {
    let app = XCUIApplication.sorrel(.search)
    let field = app.searchFields.firstMatch.exists
      ? app.searchFields.firstMatch : app.textFields.firstMatch
    field.waited().tap()
    field.typeText("kitchen")
    text(app, containing: "conversations found").waited()
    Output.shoot("flow-search-results")
    Audit.check(app, "flow-search-results", in: self)
    field.typeText(" zzqqx")
    app.staticTexts["Nothing found"].waited()
    Output.shoot("flow-search-empty")
  }

  // MARK: Contacts

  @MainActor
  func testAddAContact() {
    let app = XCUIApplication.sorrel(.contacts)
    app.buttons["New contact"].firstMatch.waited(10).tap()
    app.buttons["Add contact"].waited().tap()
    text(app, containing: "Give them a name").waited()
    Output.shoot("flow-contact-errors")
    Audit.check(app, "flow-contact-errors", in: self)
    let name = app.textFields["Name"].waited()
    name.tap()
    name.typeText("Priya Raman")
    let email = app.textFields["Email address"]
    email.tap()
    email.typeText("priya@example.com")
    app.buttons["Add contact"].tap()
    text(app, containing: "Priya Raman is in your contacts").waited()
  }

  @MainActor
  func testDeleteAContactAndUndo() {
    let app = XCUIApplication.sorrel(.contact)
    app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'More for'")).firstMatch
      .waited(10).tap()
    app.buttons["Delete contact"].waited().tap()
    app.buttons["Delete contact"].waited().tap()
    let undo = app.buttons["Undo"].waited()
    undo.tap()
    text(app, containing: "back in your contacts").waited()
  }

  // MARK: Settings

  @MainActor
  func testSettingsChangeTheLookAndReset() {
    let app = XCUIApplication.sorrel(.settings)
    app.buttons["Dark"].waited(10).tap()
    Output.shoot("flow-settings-dark")
    Audit.check(app, "flow-settings-dark", in: self)
    let reset = app.buttons["Reset the mailbox"].firstMatch
    for _ in 0..<6 where !reset.isHittable { app.swipeUp() }
    reset.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
    // The confirmation's own button is the system's, so it carries no member's identifier.
    let confirm = app.buttons.matching(
      NSPredicate(format: "label == 'Reset the mailbox' AND NOT (identifier BEGINSWITH 'member:')")
    ).firstMatch.waited()
    Output.shoot("flow-reset-confirm")
    confirm.tap()
    text(app, containing: "back as it started").waited()
  }

  @MainActor
  func testMakeALabel() {
    let app = XCUIApplication.sorrel(.labels)
    app.buttons["New label"].firstMatch.waited(10).tap()
    let name = app.textFields.firstMatch.waited()
    name.tap()
    name.typeText("Holidays")
    Output.shoot("flow-label-dialog")
    Audit.check(app, "flow-label-dialog", in: self)
    app.buttons["Create label"].tap()
    text(app, containing: "Label Holidays created").waited()
  }

  // MARK: Keeping state

  @MainActor
  func testAnArchiveSurvivesARelaunch() {
    let app = XCUIApplication.sorrel(.thread)
    app.buttons["Archive"].waited().tap()
    text(app, containing: "Archived").waited()
    // The store writes a moment after a change.
    sleep(2)
    app.terminate()
    let again = XCUIApplication()
    again.launchArguments = ["-sorrel.screen", "inbox"]
    again.launch()
    starting(again.buttons, "Site survey notes").waited(10)
    XCTAssertFalse(starting(again.buttons, "Kitchen extension: revised drawings").exists)
  }
}
