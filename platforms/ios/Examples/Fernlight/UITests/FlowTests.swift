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

  /// Any element with this name, whatever its kind: a pressed Button is a toggle.
  @MainActor
  private func named(_ app: XCUIApplication, _ label: String) -> XCUIElement {
    app.descendants(matching: .any).matching(NSPredicate(format: "label == %@", label)).firstMatch
  }

  /// Swipes up until the element is in the tree and on the screen, eight times at most.
  @MainActor
  @discardableResult
  private func reach(_ app: XCUIApplication, _ element: XCUIElement) -> XCUIElement {
    for _ in 0..<14 where !(element.exists && element.isHittable) {
      app.swipeUp()
    }
    return element.waited()
  }

  // MARK: The first minute

  @MainActor
  func testSigningInSearchingAndStarringAPicture() {
    let app = XCUIApplication.fernlight(nil)
    app.buttons["Continue"].waited(30)
    Output.shoot("flow-sign-in")
    app.buttons["Continue"].tap()
    app.staticTexts["Hello, Mara"].firstMatch.waited(30)
    Output.shoot("flow-home")
    dump(app, "home")
    app.tabBars.buttons["Library"].tap()
    let search = app.searchFields.firstMatch.waited(20)
    search.tap()
    search.typeText("sea")
    sleep(2)
    dump(app, "library-typed")
    app.descendants(matching: .any).matching(starting("6 pictures")).firstMatch.waited()
    Output.shoot("flow-library-sea")
    dump(app, "library-sea")
    named(app, "Wave bands").waited().tap()
    app.staticTexts["Wave bands"].firstMatch.waited()
    Output.shoot("flow-photo")
    dump(app, "photo")
    app.switches["Star"].firstMatch.tap()
    app.staticTexts["Starred."].firstMatch.waited()
    Output.shoot("flow-photo-starred")
    Audit.check(app, "flow-photo-starred", in: self)
  }

  // MARK: The library

  @MainActor
  func testAPictureIsDeletedAndPutBack() {
    let app = XCUIApplication.fernlight(.library)
    sleep(3)
    dump(app, "library")
    let more = app.buttons["More for Shingle, close"].firstMatch.waited(30)
    more.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
    app.buttons["Delete"].firstMatch.waited().tap()
    app.staticTexts["Moved to Recently deleted."].firstMatch.waited()
    Output.shoot("flow-deleted")
    app.buttons["Undo"].firstMatch.tap()
    app.staticTexts["Put back as it was."].firstMatch.waited()
    XCTAssertTrue(app.buttons["More for Shingle, close"].firstMatch.exists)
  }

  @MainActor
  func testSelectingPicturesAndMovingThem() {
    let app = XCUIApplication.fernlight(.library)
    named(app, "Select").waited(30).tap()
    sleep(1)
    dump(app, "selecting")
    named(app, "Select Shingle, close").waited().tap()
    Output.shoot("flow-selecting")
    dump(app, "selecting")
    app.buttons["Move"].firstMatch.tap()
    app.staticTexts["Move this picture"].firstMatch.waited()
    Output.shoot("flow-move-dialog")
    Audit.check(app, "flow-move-dialog", in: self)
    app.buttons["Move"].firstMatch.tap()
    app.staticTexts["Taken out of its album."].firstMatch.waited()
  }

  @MainActor
  func testAddingIsRefusedWithNoPicture() {
    let app = XCUIApplication.fernlight(.add)
    app.buttons["Add to the library"].firstMatch.waited(30).tap()
    app.staticTexts["Add at least one picture first."].firstMatch.waited()
    Output.shoot("flow-add-refused")
    Audit.check(app, "flow-add-refused", in: self)
  }

  // MARK: Albums

  @MainActor
  func testAnAlbumIsMade() {
    let app = XCUIApplication.fernlight(.albums)
    app.buttons["New album"].firstMatch.waited(30).tap()
    app.buttons["Make the album"].firstMatch.waited().tap()
    app.staticTexts["Give the album a name."].firstMatch.waited()
    Output.shoot("flow-album-refused")
    let name = app.textFields.firstMatch
    name.tap()
    name.typeText("Winter swims")
    app.buttons["Make the album"].firstMatch.tap()
    app.staticTexts["Winter swims"].firstMatch.waited()
    app.staticTexts["No pictures in this album yet"].firstMatch.waited()
    Output.shoot("flow-album-made")
  }

  // MARK: The show

  @MainActor
  func testAnEpisodeIsStarted() {
    let app = XCUIApplication.fernlight(.episodes)
    app.buttons["New episode"].firstMatch.waited(30).tap()
    app.buttons["Start the episode"].firstMatch.waited().tap()
    app.staticTexts["The episode cannot be started yet"].firstMatch.waited()
    Output.shoot("flow-episode-refused")
    Audit.check(app, "flow-episode-refused", in: self)
    let title = app.textFields["Title"].firstMatch
    title.tap()
    title.typeText("Seals at Blakeney")
    app.buttons["Start the episode"].firstMatch.tap()
    app.staticTexts["Seals at Blakeney"].firstMatch.waited(20)
    Output.shoot("flow-episode-started")
  }

  @MainActor
  func testAScheduledEpisodeIsPublishedAndPutBack() {
    let app = XCUIApplication.fernlight(.episode, id: "terns", part: "release")
    app.buttons["Publish now"].firstMatch.waited(30).tap()
    app.staticTexts["Published. It is out in the world."].firstMatch.waited()
    Output.shoot("flow-published")
    app.buttons["Undo"].firstMatch.tap()
    app.staticTexts["Put back as it was."].firstMatch.waited()
  }

  @MainActor
  func testAChapterIsAdded() {
    let app = XCUIApplication.fernlight(.episode, id: "storm-glass")
    reach(app, app.buttons["Add a chapter"].firstMatch).tap()
    let title = app.textFields["Title"].firstMatch.waited()
    title.tap()
    title.typeText("Coda")
    Output.shoot("flow-chapter-form")
    dump(app, "chapter-form")
    app.buttons["Add the chapter"].firstMatch.tap()
    app.staticTexts["Chapter saved."].firstMatch.waited()
  }

  @MainActor
  func testTheNotesAreWritten() {
    let app = XCUIApplication.fernlight(.episode, id: "storm-glass", part: "notes")
    app.buttons.matching(NSPredicate(format: "label IN %@", ["Write the notes", "Edit the notes"]))
      .firstMatch.waited(30).tap()
    let notes = app.descendants(matching: .any).matching(
      NSPredicate(
        format: "label == %@ AND elementType IN %@", "Show notes",
        [XCUIElement.ElementType.textView.rawValue, XCUIElement.ElementType.textField.rawValue])
    ).firstMatch.waited()
    notes.tap()
    notes.typeText("Recorded on the **sea wall**.")
    app.buttons["Save the notes"].firstMatch.tap()
    app.staticTexts["Show notes saved."].firstMatch.waited()
    Output.shoot("flow-notes")
  }

  // MARK: Settings

  @MainActor
  func testTheModeChangesAndTheDemoIsReset() {
    let app = XCUIApplication.fernlight(.settings)
    app.buttons["Dark"].firstMatch.waited(30).tap()
    sleep(1)
    Output.shoot("flow-settings-dark")
    reach(app, app.buttons["Reset the demo data"].firstMatch).tap()
    sleep(1)
    Output.shoot("flow-reset-confirm")
    dump(app, "reset-confirm")
    app.buttons["Reset"].firstMatch.waited().tap()
    app.staticTexts["The studio is back as it started."].firstMatch.waited()
  }

  @MainActor
  func testSigningOut() {
    let app = XCUIApplication.fernlight(.settings)
    app.staticTexts["Settings"].firstMatch.waited(30)
    dump(app, "settings")
    let signOut = app.buttons["Sign out"].firstMatch
    for _ in 0..<10 { app.swipeUp() }
    signOut.waited().coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
    sleep(1)
    dump(app, "sign-out-confirm")
    app.sheets.buttons["Sign out"].firstMatch.waited().tap()
    app.buttons["Continue"].firstMatch.waited(20)
  }
}
