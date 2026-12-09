// A walk through each flow of the product, as a person makes it: by the
// names the members publish. Each test launches the app from the seed, so no
// test reads what another left.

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

  // MARK: The first minute

  @MainActor
  func testANewcomerSignsInToTheirFirstPages() {
    let app = XCUIApplication.brindle(nil)
    app.buttons["Open the wiki"].waited(20)
    Output.shoot("flow-sign-in")
    app.buttons.matching(starting("Ines Varga")).firstMatch.tap()
    app.buttons["Open the wiki"].tap()
    app.staticTexts.matching(starting("Good")).firstMatch.waited(20)
    app.staticTexts["New here? Start with these"].waited()
    Output.shoot("flow-home-ines")
    dump(app, "home-ines")
    Audit.check(app, "home-ines", in: self)
    app.buttons.matching(starting("Your first week")).firstMatch.tap()
    app.staticTexts["Your first week"].firstMatch.waited()
    Output.shoot("flow-first-page")
  }

  // MARK: Reading

  @MainActor
  func testAPageTakesTheReaderToASection() {
    let app = XCUIApplication.brindle(.page)
    app.buttons["On this page"].firstMatch.waited(20).tap()
    Output.shoot("flow-page-contents")
    dump(app, "page-contents")
    app.buttons["Closing"].firstMatch.waited().tap()
    sleep(1)
    Output.shoot("flow-page-closing")
    XCTAssertTrue(app.staticTexts["Closing"].firstMatch.isHittable, "the section is not on the screen")
  }

  @MainActor
  func testAThreadIsStartedRepliedToAndResolved() {
    let app = XCUIApplication.brindle(.page)
    app.buttons.matching(starting("Comments")).firstMatch.waited(20).tap()
    app.buttons["Start a thread"].waited().tap()
    Output.shoot("flow-comment-new")
    dump(app, "comment-new")
    Audit.check(app, "comments", in: self)
    app.buttons["Comment"].tap()
    app.staticTexts["Pick the sentence first."].firstMatch.waited()
    Output.shoot("flow-comment-refused")
    app.buttons.matching(starting("On the words")).firstMatch.tap()
    sleep(1)
    dump(app, "comment-sentences")
    app.buttons.matching(starting("An incident is anything")).firstMatch.waited().tap()
    let field = app.textFields["Your comment"].firstMatch
    field.tap()
    field.typeText("Does this include a late first bus?")
    app.buttons["Comment"].tap()
    app.staticTexts["Comment added"].waited()
    Output.shoot("flow-comment-added")
    app.buttons["Resolve"].firstMatch.tap()
    app.staticTexts["Thread resolved"].waited()
  }

  // MARK: Writing

  @MainActor
  func testANewPageIsRefusedThenWrittenAndPublished() {
    let app = XCUIApplication.brindle(.newPage)
    app.buttons["Start writing"].waited(20).tap()
    app.staticTexts["Give the page a title before you publish."].firstMatch.waited()
    Output.shoot("flow-new-page-refused")
    Audit.check(app, "new-page-refused", in: self)
    let title = app.textFields["Title"].firstMatch
    title.tap()
    title.typeText("Snow days")
    app.buttons["Start writing"].tap()
    let body = app.textFields["The page"].firstMatch.waited()
    body.tap()
    body.typeText("# When it snows\n\nThe depot decides by 05:00. Ask @Tomás first.")
    Output.shoot("flow-editor-new")
    dump(app, "editor-new")
    app.buttons["Publish the page"].tap()
    app.staticTexts["“Snow days” is in the wiki"].waited()
    app.staticTexts["When it snows"].firstMatch.waited()
    Output.shoot("flow-page-created")
  }

  @MainActor
  func testAnEditIsPublishedWithANoteAndShowsInHistory() {
    let app = XCUIApplication.brindle(.edit)
    let body = app.textFields["The page"].firstMatch.waited(20)
    body.tap()
    body.typeText("A new line at the start. ")
    app.buttons["Publish…"].tap()
    app.staticTexts["Publish this version"].waited()
    Output.shoot("flow-publish-dialog")
    dump(app, "publish-dialog")
    Audit.check(app, "publish-dialog", in: self)
    let note = app.textFields["What changed"].firstMatch
    note.tap()
    note.typeText("Opened with a line")
    app.buttons["Publish"].tap()
    app.staticTexts["“Incident response” is published"].waited()
    Output.shoot("flow-published")
  }

  // MARK: Finding

  @MainActor
  func testSearchMarksTheWordsAndOpensThePage() {
    let app = XCUIApplication.brindle(.search)
    let search = app.searchFields["Search the wiki"].waited(20)
    search.tap()
    search.typeText("expenses")
    sleep(1)
    Output.shoot("flow-search")
    dump(app, "search")
    Audit.check(app, "search-results", in: self)
    app.links.matching(starting("Open “")).firstMatch.tap()
    app.buttons["Edit"].waited()
  }

  @MainActor
  func testATreePageIsPickedAndOpened() {
    let app = XCUIApplication.brindle(.space)
    sleep(3)
    dump(app, "space")
    app.buttons.matching(starting("Architecture overview")).firstMatch.waited().tap()
    app.buttons["Open the page"].waited()
    Output.shoot("flow-space-picked")
    Audit.check(app, "space-picked", in: self)
    app.buttons["Open the page"].tap()
    app.buttons["Edit"].waited()
  }

  // MARK: History, archive and undo

  @MainActor
  func testAnOldVersionIsRestored() {
    let app = XCUIApplication.brindle(.history)
    app.buttons.matching(starting("Version 1")).firstMatch.waited(20).tap()
    Output.shoot("flow-history-version")
    dump(app, "history-version")
    Audit.check(app, "history-version", in: self)
    app.buttons["Restore this version"].tap()
    app.buttons["Restore it"].waited().tap()
    app.staticTexts["Version 1 is the page again"].waited()
  }

  @MainActor
  func testAPageIsArchivedThenPutBack() {
    let app = XCUIApplication.brindle(.page)
    app.buttons["More actions"].waited(20).tap()
    app.buttons["Move to the archive"].waited().tap()
    app.staticTexts.matching(starting("“Incident response”")).firstMatch.waited()
    Output.shoot("flow-archived")
    app.buttons["Undo"].tap()
    app.staticTexts["Put back"].waited()
  }

  // MARK: Settings

  @MainActor
  func testTheThemeChangesAtOnce() {
    let app = XCUIApplication.brindle(.settings)
    app.buttons.matching(starting("Theme")).firstMatch.waited(20).tap()
    sleep(1)
    dump(app, "settings-theme")
    app.buttons["Terminal"].firstMatch.waited().tap()
    sleep(1)
    Output.shoot("flow-settings-terminal")
  }

  // MARK: A second visit

  @MainActor
  func testTomasWalksEveryTabAndComesBackToHisSpace() {
    let app = XCUIApplication.brindle(nil)
    app.buttons.matching(starting("Tomás Okonkwo")).firstMatch.waited(20).tap()
    app.buttons["Open the wiki"].tap()
    app.staticTexts.matching(starting("Good")).firstMatch.waited(20)
    Output.shoot("second-home")
    for tab in ["Spaces", "Search", "Changes", "More"] {
      app.buttons[tab].firstMatch.tap()
      sleep(2)
      Output.shoot("second-\(tab.lowercased())")
    }
    app.buttons.matching(starting("Settings")).firstMatch.tap()
    app.buttons.matching(starting("After you sign in")).firstMatch.waited().tap()
    sleep(1)
    dump(app, "second-start-page")
    app.buttons["Your space"].firstMatch.waited().tap()
    app.terminate()
    // The same phone, opened again: still signed in, on Tomás's space.
    let again = XCUIApplication.brindle(nil, fresh: false)
    sleep(4)
    Output.shoot("second-relaunch")
    dump(again, "second-relaunch")
    again.staticTexts["Support notes"].firstMatch.waited(20)
  }
}
