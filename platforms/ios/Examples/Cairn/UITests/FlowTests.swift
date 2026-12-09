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

  // MARK: The first minute

  @MainActor
  func testSignInLandsOnMyWork() {
    let app = XCUIApplication.cairn(nil)
    app.buttons["Sign in"].waited()
    dump(app, "sign-in")
    Output.shoot("flow-sign-in")
    app.buttons["Sign in"].tap()
    app.staticTexts["Good to see you, Ines"].waited()
    Output.shoot("flow-my-work")
    // The most pressing open issue opens from home.
    app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", "See all in Issues")).firstMatch.waited()
  }

  // MARK: Issues

  @MainActor
  func testSearchFindsAnIssueAndOpensIt() {
    let app = XCUIApplication.cairn(.issues)
    let search = app.searchFields["Search issues"].waited()
    search.tap()
    search.typeText("passkey")
    Output.shoot("flow-issues-search")
    app.staticTexts["Sign in with a passkey"].waited().tap()
    app.staticTexts["Description"].waited()
    dump(app, "issue")
  }

  @MainActor
  func testANoMatchSearchOffersToClear() {
    let app = XCUIApplication.cairn(.issues)
    let search = app.searchFields["Search issues"].waited()
    search.tap()
    search.typeText("zzzz")
    app.staticTexts["No issue matches these filters"].waited()
    Output.shoot("flow-issues-empty")
    Audit.check(app, "issues-no-match", in: self)
    app.buttons["Clear filters"].firstMatch.tap()
    app.staticTexts["220 issues"].waited()
  }

  // MARK: Create

  @MainActor
  func testCreateRefusesThenWritesAnIssue() {
    let app = XCUIApplication.cairn(.newIssue)
    app.buttons["Create issue"].waited().tap()
    app.staticTexts["Give the issue a title"].firstMatch.waited()
    Output.shoot("flow-new-issue-refused")
    dump(app, "new-issue-refused")
    Audit.check(app, "new-issue-refused", in: self)
    let title = app.textFields["Title"].waited()
    title.tap()
    title.typeText("Pairing screen forgets the meter serial")
    app.buttons["Project"].tap()
    app.buttons["Mobile app"].waited().tap()
    app.buttons["Create issue"].tap()
    app.staticTexts["Pairing screen forgets the meter serial"].waited()
    Output.shoot("flow-issue-created")
  }

  // MARK: Edit, delete and undo

  @MainActor
  func testDeleteAsksAndUndoBringsItBack() {
    let app = XCUIApplication.cairn(.issue)
    app.staticTexts["Rework onboarding so a household can finish without a meter"].waited()
    app.buttons["More actions"].firstMatch.tap()
    app.buttons["Delete…"].waited().tap()
    app.buttons["Delete issue"].waited()
    Output.shoot("flow-delete-confirm")
    Audit.check(app, "delete-confirm", in: self)
    app.buttons["Delete issue"].tap()
    app.buttons["Undo"].waited().tap()
    app.staticTexts.matching(NSPredicate(format: "label BEGINSWITH 'Undone'")).firstMatch.waited()
  }

  @MainActor
  func testACommentWithAMentionSaysWhoIsTold() {
    let app = XCUIApplication.cairn(.issue)
    app.staticTexts["Description"].waited()
    // Textarea with `autosize` is a vertical-axis text field.
    let field = app.textFields["Add a comment"]
    for _ in 0..<8 where !field.exists || !field.isHittable { app.swipeUp() }
    field.tap()
    field.typeText("Looks right to me, @Tomasz")
    app.buttons["Comment"].tap()
    app.staticTexts.matching(NSPredicate(format: "label CONTAINS 'Tomasz'")).firstMatch.waited()
    Output.shoot("flow-commented")
  }

  // MARK: States

  @MainActor
  func testAFlakyIssueFailsThenLoadsOnRetry() {
    let app = XCUIApplication.cairn(.issue, extra: ["-cairn.issue", "API-249"])
    app.buttons["Try again"].waited().tap()
    app.staticTexts["Description"].waited()
  }

  @MainActor
  func testAMissingIssueSaysSo() {
    let app = XCUIApplication.cairn(.issue, extra: ["-cairn.issue", "MOB-999"])
    app.staticTexts["No issue at this address"].waited()
    Audit.check(app, "issue-missing", in: self)
    app.buttons["See all issues"].tap()
    app.staticTexts["220 issues"].waited()
  }

  // MARK: Inbox and persistence

  @MainActor
  func testTheInboxIsReadAndStaysReadAfterARelaunch() {
    let app = XCUIApplication.cairn(.inbox)
    app.buttons["Mark all read"].waited().tap()
    app.staticTexts["You are all caught up."].waited()
    app.terminate()
    let again = XCUIApplication.cairn(.inbox, fresh: false)
    again.staticTexts["You are all caught up."].waited()
  }

  // MARK: Settings

  @MainActor
  func testResetPutsTheSeedBack() {
    let app = XCUIApplication.cairn(.settings)
    app.buttons["Reset"].waited().tap()
    app.buttons["Reset everything"].waited()
    Audit.check(app, "reset-confirm", in: self)
    app.buttons["Reset everything"].tap()
    app.staticTexts.matching(NSPredicate(format: "label CONTAINS 'back to how it started'")).firstMatch.waited()
  }

  @MainActor
  func testSignOutReturnsToSignIn() {
    let app = XCUIApplication.cairn(.settings)
    let signOut = app.buttons["Sign out"].firstMatch.waited()
    for _ in 0..<3 { app.swipeUp() }
    Output.shoot("flow-settings-bottom")
    // The row sits just above the tab bar, where XCUITest reports it not hittable; the press
    // goes to its middle.
    signOut.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
    app.staticTexts["Sign out of Cairn?"].waited()
    Output.shoot("flow-sign-out-confirm")
    // The dialog's confirm is the system's button, not the row's member.
    app.buttons.matching(NSPredicate(format: "label == 'Sign out' AND NOT (identifier BEGINSWITH 'member:')"))
      .firstMatch.tap()
    app.staticTexts["Welcome to Cairn"].waited()
  }

  // MARK: A project

  @MainActor
  func testAProjectOpensItsBoardAndACardMoves() {
    let app = XCUIApplication.cairn(.project)
    app.buttons["Board"].waited().tap()
    app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Actions for'")).firstMatch.waited()
      .tap()
    Output.shoot("flow-board-menu")
    dump(app, "board-menu")
    app.buttons["Done"].firstMatch.waited().tap()
    app.staticTexts.matching(NSPredicate(format: "label CONTAINS 'moved to Done'")).firstMatch
      .waited()
  }
}
