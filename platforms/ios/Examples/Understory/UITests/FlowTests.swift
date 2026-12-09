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

  private func containing(_ words: String) -> NSPredicate {
    NSPredicate(format: "label CONTAINS %@", words)
  }

  // MARK: The first minute

  @MainActor
  func testANewcomerSignsInAndAsksFernForABrief() {
    let app = XCUIApplication.understory(nil)
    app.buttons["Continue"].waited(20)
    Output.shoot("flow-sign-in")
    dump(app, "sign-in")
    app.buttons.matching(starting("Noor Haddad")).firstMatch.tap()
    app.buttons["Continue"].tap()
    app.staticTexts.matching(starting("Good to see you, Noor")).firstMatch.waited(20)
    Output.shoot("flow-projects")
    app.buttons.matching(starting("Night buses after midnight")).firstMatch.tap()
    app.buttons["New conversation"].firstMatch.waited().tap()
    sleep(2)
    Output.shoot("flow-new-chat")
    dump(app, "new-chat")
    Audit.check(app, "new-chat", in: self)
    app.buttons.matching(starting("Draft a brief")).firstMatch.waited().tap()
    sleep(1)
    dump(app, "new-chat-suggested")
    app.buttons["Send"].firstMatch.tap()
    app.staticTexts.matching(containing("Thought for")).firstMatch.waited(30)
    Output.shoot("flow-reply-arriving")
    let artifact = app.links["Open Night buses: a brief for the council"].firstMatch
    if !artifact.waitForExistence(timeout: 60) { dump(app, "reply-no-card") }
    artifact.waited(1)
    let stop = app.buttons["Stop the answer"].firstMatch
    XCTAssertTrue(stop.waitForNonExistence(timeout: 90), "the reply never finished")
    Output.shoot("flow-reply-done")
    dump(app, "reply-done")
    Audit.check(app, "reply-done", in: self)
    artifact.tap()
    app.staticTexts["Version 1 of 1"].firstMatch.waited()
    Output.shoot("flow-reply-artifact")
  }

  // MARK: Projects

  @MainActor
  func testAProjectIsRefusedThenCreatedAndKeptAcrossALaunch() {
    let app = XCUIApplication.understory(.projects)
    app.buttons["New project"].firstMatch.waited(20).tap()
    app.buttons["Create project"].waited().tap()
    app.staticTexts["A project needs a name."].firstMatch.waited()
    Output.shoot("flow-new-project-refused")
    Audit.check(app, "new-project-refused", in: self)
    let name = app.textFields["Name"].firstMatch
    name.tap()
    name.typeText("Ferry timetables")
    app.buttons["Create project"].tap()
    app.staticTexts["\"Ferry timetables\" created"].firstMatch.waited()
    app.staticTexts["Ferry timetables"].firstMatch.waited()
    Output.shoot("flow-new-project-created")
    app.terminate()

    let again = XCUIApplication.understory(nil, fresh: false)
    again.staticTexts["Projects"].firstMatch.waited(20)
    again.buttons.matching(starting("Ferry timetables")).firstMatch.waited()
    Output.shoot("flow-new-project-kept")
  }

  @MainActor
  func testAProjectIsDeletedAfterAConfirmAndPutBackByUndo() {
    let app = XCUIApplication.understory(.projects)
    app.buttons["Actions for Night buses after midnight"].firstMatch.waited(20).tap()
    app.buttons["Delete project"].firstMatch.waited().tap()
    sleep(1)
    Output.shoot("flow-delete-confirm")
    dump(app, "delete-confirm")
    Audit.check(app, "delete-confirm", in: self)
    app.buttons["Delete project"].firstMatch.waited().tap()
    app.buttons["Undo"].firstMatch.waited()
    XCTAssertFalse(app.buttons.matching(starting("Night buses after midnight")).firstMatch.exists)
    Output.shoot("flow-delete-undo")
    app.buttons["Undo"].firstMatch.tap()
    app.buttons.matching(starting("Night buses after midnight")).firstMatch.waited()
    app.staticTexts.matching(starting("Put back")).firstMatch.waited()
    Output.shoot("flow-delete-put-back")
  }

  // MARK: Reading the evidence

  @MainActor
  func testACitationOpensTheParagraphItRestsOn() {
    let app = XCUIApplication.understory(.chat, id: "council-brief")
    let citation = app.links.matching(
      NSPredicate(format: "identifier BEGINSWITH 'understory://source/'")
    )
    .firstMatch.waited(20)
    let address = citation.identifier
    citation.tap()
    app.staticTexts.matching(starting("The cited passage")).firstMatch.waited()
    Output.shoot("flow-citation-source")
    dump(app, "citation-source")
    XCTAssertTrue(address.contains("#"), "the citation names no paragraph")
  }

  // MARK: History

  @MainActor
  func testHistoryFindsAConversationAndArchivesIt() {
    let app = XCUIApplication.understory(.history)
    let search =
      app.searchFields.firstMatch.exists ? app.searchFields.firstMatch : app.textFields.firstMatch
    search.waited(20).tap()
    search.typeText("intercept")
    sleep(1)
    Output.shoot("flow-history-search")
    dump(app, "history-search")
    app.buttons.matching(starting("Actions for Intercept survey")).firstMatch.waited().tap()
    app.buttons["Archive"].firstMatch.waited().tap()
    app.staticTexts.matching(starting("\"Intercept survey")).firstMatch.waited()
    Output.shoot("flow-history-archived")
    app.buttons["Archived"].firstMatch.tap()
    app.buttons.matching(starting("Intercept survey")).firstMatch.waited()
    Output.shoot("flow-history-archived-list")
  }

  // MARK: Artifacts

  @MainActor
  func testAnArtifactIsEditedByHandAndCompared() {
    let app = XCUIApplication.understory(.artifact, id: "art-council-brief-r0")
    app.buttons["Artifact actions"].firstMatch.waited(20).tap()
    app.buttons["Edit by hand"].firstMatch.waited().tap()
    sleep(2)
    dump(app, "artifact-edit-open")
    let field =
      app.textViews.firstMatch.exists ? app.textViews.firstMatch : app.textFields.firstMatch
    field.waited()
    field.tap()
    field.typeText("A closing line. ")
    sleep(1)
    Output.shoot("flow-artifact-edit")
    dump(app, "artifact-edit")
    app.buttons.matching(starting("Save as version")).firstMatch.tap()
    app.staticTexts["Version 4 of 4"].firstMatch.waited()
    app.buttons["Compare"].firstMatch.tap()
    sleep(1)
    Output.shoot("flow-artifact-compare")
    dump(app, "artifact-compare")
    Audit.check(app, "artifact-compare", in: self)
  }

  @MainActor
  func testAFormArtifactHandsItsAnswersToFern() {
    let app = XCUIApplication.understory(.artifact, id: "art-intercept-survey-r0")
    app.staticTexts["Version 2 of 2"].firstMatch.waited(20)
    Output.shoot("flow-form-artifact")
    dump(app, "form-artifact")
    let consent = app.descendants(matching: .any)["They agreed to their answers being kept"]
      .firstMatch
    for _ in 0..<8 where !consent.isHittable { app.swipeUp(velocity: .slow) }
    consent.tap()
    let record = app.buttons["Record this answer"].firstMatch
    for _ in 0..<4 where !record.isHittable { app.swipeUp(velocity: .slow) }
    record.tap()
    let send = app.buttons["Send these to Fern"].firstMatch
    for _ in 0..<6 where !send.isHittable { app.swipeUp(velocity: .slow) }
    Output.shoot("flow-form-answers")
    Audit.check(app, "form-answers", in: self)
    send.tap()
    app.staticTexts.matching(starting("Sent to Fern")).firstMatch.waited()
    Output.shoot("flow-form-sent")
    app.buttons["Open its conversation"].firstMatch.waited().tap()
    app.staticTexts.matching(starting("Form answers from")).firstMatch.waited()
    Output.shoot("flow-form-in-chat")
  }

  // MARK: Settings

  @MainActor
  func testSettingsChangeTheLookAndResetTheData() {
    let app = XCUIApplication.understory(.settings)
    app.buttons["Dark"].firstMatch.waited(20).tap()
    sleep(1)
    Output.shoot("flow-settings-dark")
    app.swipeUp()
    app.swipeUp()
    app.buttons.matching(identifier: "member:Button size=md tone=danger variant=outline").firstMatch
      .waited().tap()
    sleep(1)
    Output.shoot("flow-settings-reset-confirm")
    dump(app, "settings-reset")
    app.buttons["Reset everything"].firstMatch.waited().tap()
    app.staticTexts["The demo data is back as it started"].firstMatch.waited()
    Output.shoot("flow-settings-reset-done")
  }
}
