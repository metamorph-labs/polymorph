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

  // MARK: The first minute

  @MainActor
  func testTheFirstMinute() {
    let app = XCUIApplication.lindenDesk(nil, extra: ["-lindendesk.tour", "YES"])
    app.buttons["Continue as Priya"].waited().tap()

    // The first visit to Today takes the tour, which can be skipped.
    app.staticTexts["Welcome to the desk"].waited()
    Output.shoot("flow-tour")
    dump(app, "tour")
    Audit.check(app, "tour", in: self)
    app.buttons["Skip the tour"].tap()

    // Check in the next arrival.
    let checkIn = app.named(.button, startingWith: "Check in ")
    app.reach(checkIn)
    dump(app, "today")
    let who = checkIn.label.replacingOccurrences(of: "Check in ", with: "")
    checkIn.tap()
    app.staticTexts["\(who) is checked in"].waited()
    Output.shoot("flow-checked-in")

    // Book Okafor for a physio follow-up at the first free time.
    app.swipeDown()
    app.swipeDown()
    app.buttons["Book a visit"].firstMatch.waited().tap()
    app.text("Who is the visit for?").waited()
    dump(app, "book-patient")
    app.buttons["Patient"].firstMatch.tap()
    let search = app.searchFields.firstMatch.waited()
    search.typeText("Okafor")
    Output.shoot("flow-book-patient")
    dump(app, "book-search")
    search.typeText("\n")
    XCTAssertTrue(search.waitForNonExistence(timeout: 3), "Return chooses the first match and closes the list")
    app.buttons["Next"].tap()

    app.text("What is it for?").waited()
    dump(app, "book-service")
    app.buttons["Service"].firstMatch.tap()
    app.buttons["Physio follow-up"].firstMatch.waited().tap()
    Output.shoot("flow-book-service")
    Audit.check(app, "book-service", in: self)
    app.buttons["Next"].tap()

    app.text("When?").waited()
    dump(app, "book-time")
    Output.shoot("flow-book-time")
    Audit.check(app, "book-time", in: self)
    // The first free time.
    app.buttons.matching(NSPredicate(format: "label CONTAINS ' · '")).firstMatch.tap()
    app.reach(app.buttons["Next"])
    app.buttons["Next"].tap()
    Output.shoot("flow-book-time-next")
    dump(app, "book-time-next")

    app.text("Check and book").waited()
    dump(app, "book-confirm")
    Output.shoot("flow-book-confirm")
    Audit.check(app, "book-confirm", in: self)
    app.reach(app.buttons["Book the visit"])
    app.buttons["Book the visit"].tap()

    // The new visit opens; cancel it with a reason, and offer its time.
    app.buttons["More for this visit"].waited().tap()
    app.buttons["Cancel visit"].waited().tap()
    app.staticTexts["Cancel this visit?"].waited()
    dump(app, "cancel")
    app.buttons["Cancel the visit"].tap()
    app.staticTexts["Choose why the visit is being cancelled."].waited()
    Output.shoot("flow-cancel-refused")
    Audit.check(app, "cancel", in: self)
    app.buttons["The patient asked to cancel"].tap()
    app.buttons["Cancel the visit"].tap()
    Output.shoot("flow-cancelled")
    dump(app, "after-cancel")
    let offer = app.named(.button, startingWith: "Offer the time to ")
    if offer.waitForExistence(timeout: 3) {
      Output.shoot("flow-offer")
      Audit.check(app, "offer", in: self)
      offer.tap()
      app.named(.staticText, startingWith: "").waited()
    }
    app.buttons["Put the visit back"].waited()
  }
}
