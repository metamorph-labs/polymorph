// A walk through each flow of the product, as a person makes it: by the
// names the members publish. Each test launches the app afresh, so no test
// reads what another left.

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

  // MARK: Sign in

  @MainActor
  func testSignInWithACode() {
    let app = XCUIApplication.outbound(nil)
    app.buttons["Send code"].waited()
    dump(app, "sign-in-phone")
    Audit.check(app, "sign-in-phone", in: self)
    Output.shoot("flow-sign-in")

    // A press with no number is refused, with the reason on the field.
    app.buttons["Send code"].tap()
    app.staticTexts["Enter your phone number"].waited()

    let phone = app.textFields["Phone number"].waited()
    phone.tap()
    phone.typeText("2079460958")
    Output.shoot("flow-sign-in-keyboard")
    app.buttons["Send code"].tap()

    app.buttons["Verify"].waited()
    dump(app, "sign-in-code")
    Audit.check(app, "sign-in-code", in: self)
    app.buttons["Verify"].tap()
    app.staticTexts["Enter the six-digit code"].waited()

    let code = app.textFields.firstMatch.waited()
    code.tap()
    app.typeText("123456")
    // The sixth digit completes the code, which signs in.
    app.tabBars.buttons["Explore"].waited()
    Output.shoot("flow-signed-in")
  }

  @MainActor
  func testSignInWithAProvider() {
    let app = XCUIApplication.outbound(nil)
    app.buttons["Continue with Google"].waited().tap()
    app.tabBars.buttons["Explore"].waited()
  }

  // MARK: Explore and a stay

  @MainActor
  func testExploreFiltersAndOpensAStay() {
    let app = XCUIApplication.outbound(.explore)
    app.staticTexts["6 of 6"].waited()

    let search = app.searchFields["Search stays"].waited()
    search.tap()
    search.typeText("Kyoto")
    app.staticTexts["1 of 6"].waited()
    Output.shoot("flow-explore-search-keyboard")

    search.typeText("zzz")
    app.staticTexts["No stays match"].waited()
    Output.shoot("flow-explore-empty")
    dump(app, "explore-empty")
    Audit.check(app, "explore-empty", in: self)
    app.buttons["Clear filters"].firstMatch.tap()
    app.staticTexts["6 of 6"].waited()

    // The filters open in a sheet, and one narrows the results.
    app.buttons["Filters"].firstMatch.tap()
    app.buttons["Rating"].firstMatch.waited()
    Output.shoot("flow-explore-filters")
    dump(app, "explore-filters")
    Audit.check(app, "explore-filters", in: self)
    app.buttons["Rating"].firstMatch.tap()
    app.buttons["4.8 or more"].firstMatch.waited().tap()
    // The sheet closes on a tap above it.
    app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.06)).tap()
    app.staticTexts["2 of 6"].waited()
    Output.shoot("flow-explore-filtered")
  }

  @MainActor
  func testAStayShowsItsPartsAndItsPhotos() {
    let app = XCUIApplication.outbound(.explore)
    let link = app.descendants(matching: .any)
      .matching(NSPredicate(format: "label == 'The Tile House'")).firstMatch.waited()
    link.tap()
    app.buttons["Book"].waited()

    app.buttons["Next photo"].tap()
    app.buttons["Amenities"].tap()
    Output.shoot("flow-stay-amenities")
    app.buttons["Reviews"].tap()
    Output.shoot("flow-stay-reviews")
    dump(app, "stay-reviews")
    Audit.check(app, "stay-reviews", in: self)

    // A press on the picture in view opens it in the Lightbox.
    app.buttons.matching(NSPredicate(format: "identifier BEGINSWITH 'member:Image'"))
      .allElementsBoundByIndex.first { $0.isHittable }?.tap()
    sleep(1)
    dump(app, "stay-lightbox")
    Audit.check(app, "stay-lightbox", in: self)
    Output.shoot("flow-stay-lightbox")
    // Its controls are inside the safe area: under the status bar, above the home indicator.
    let close = app.buttons["Close"].firstMatch.waited()
    let screen = app.windows.firstMatch.frame
    XCTAssertGreaterThan(close.frame.minY, screen.minY + 44, "the close Button is under the status bar")
    let position = app.staticTexts.matching(NSPredicate(format: "label ENDSWITH ' of 3'")).firstMatch
      .waited()
    XCTAssertLessThan(position.frame.maxY, screen.maxY - 21, "the position is on the home indicator")
    close.tap()

    // The bar's way back returns to Explore.
    app.navigationBars.buttons.firstMatch.tap()
    app.staticTexts["6 of 6"].waited()
  }

  /// The edge swipe goes back from a pushed page, each of which is under the
  /// system's navigation bar.
  @MainActor
  func testTheEdgeSwipeGoesBackUnderTheBar() {
    let app = XCUIApplication.outbound(.stay)
    app.buttons["Book"].waited()
    edgeSwipe(app)
    app.staticTexts["6 of 6"].waited()
  }

  @MainActor
  private func edgeSwipe(_ app: XCUIApplication) {
    let from = app.coordinate(withNormalizedOffset: CGVector(dx: 0.01, dy: 0.5))
    let to = app.coordinate(withNormalizedOffset: CGVector(dx: 0.9, dy: 0.5))
    from.press(forDuration: 0.05, thenDragTo: to)
  }

  // MARK: Book

  @MainActor
  func testBookingAddsATrip() {
    let app = XCUIApplication.outbound(.book)
    let next = app.buttons["Continue"].waited()

    // Step one refuses a press with no dates, and says why in a summary.
    next.tap()
    app.staticTexts["Check this step"].waited()
    Output.shoot("flow-book-refused")
    dump(app, "book-refused")
    Audit.check(app, "book-refused", in: self)

    app.buttons["Show calendar"].tap()
    app.buttons["Next month"].waited().tap()
    day(app, 10).waited().tap()
    day(app, 14).waited().tap()
    Output.shoot("flow-book-calendar")
    if app.buttons["Next month"].exists {
      app.otherElements["PopoverDismissRegion"].firstMatch.tap()
    }
    XCTAssertFalse(app.staticTexts["Check this step"].exists)
    next.tap()

    // Step two refuses a press with no room.
    named(app, "Courtyard room").waited()
    dump(app, "book-room")
    Audit.check(app, "book-room", in: self)
    app.buttons["Continue"].tap()
    app.staticTexts["Check this step"].waited()
    named(app, "Terrace room").tap()
    named(app, "Breakfast each morning").tap()
    Output.shoot("flow-book-room")
    app.buttons["Continue"].tap()

    // Step three starts from the person's details, and refuses a bad email.
    let email = app.textFields["Email"].waited()
    dump(app, "book-details")
    Audit.check(app, "book-details", in: self)
    email.tap()
    email.typeText("x")
    Output.shoot("flow-book-details-keyboard")
    let name = app.textFields["Full name"]
    name.tap()
    name.typeText(" Jr")
    app.swipeUp()
    let notes = app.textViews["Notes for the host"]
    if notes.waitForExistence(timeout: 2) {
      notes.tap()
      notes.typeText("Arriving late.")
      Output.shoot("flow-book-notes-keyboard")
    }
    confirmBooking(app)
    app.buttons["Confirm"].waited().tap()

    // The booking is announced, and it is in Trips.
    app.staticTexts["Booked. It is in your trips."].waited()
    Output.shoot("flow-book-booked")
    dump(app, "book-booked")
    Audit.check(app, "book-booked", in: self)
    app.tabBars.buttons["Trips"].tap()
    named(app, "The Tile House, Lisbon").waited()
    Output.shoot("flow-trips-with-booking")
  }

  /// Presses the submit of step three, which may be under the keyboard.
  @MainActor
  private func confirmBooking(_ app: XCUIApplication) {
    let submit = app.buttons["Confirm booking"]
    if !submit.isHittable { app.swipeUp() }
    submit.waited().tap()
  }

  @MainActor
  private func day(_ app: XCUIApplication, _ day: Int) -> XCUIElement {
    app.buttons.matching(NSPredicate(format: "label MATCHES %@", ".*, \(day) [A-Za-z]+ [0-9]{4}"))
      .firstMatch
  }

  /// The action of the system's confirmation, which shares its words with the
  /// member's Button that opened it.
  @MainActor
  private func confirmation(_ app: XCUIApplication, _ label: String) -> XCUIElement {
    app.buttons.matching(
      NSPredicate(format: "label == %@ AND NOT (identifier BEGINSWITH 'member:')", label)
    ).firstMatch
  }

  /// The first element a person can press that carries a name.
  @MainActor
  private func named(_ app: XCUIApplication, _ name: String) -> XCUIElement {
    app.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH %@", name))
      .firstMatch
  }

  // MARK: Trips, an itinerary and a budget

  @MainActor
  func testTripsFilterAndOpenAnItinerary() {
    let app = XCUIApplication.outbound(.trips)
    app.buttons["Past"].waited().tap()
    sleep(1)
    Output.shoot("flow-trips-past")
    dump(app, "trips-past")
    Audit.check(app, "trips-past", in: self)
    app.buttons["Upcoming"].tap()

    named(app, "Lisbon in spring")
      .waited().tap()
    app.buttons["Budget"].waited()

    // A day opens its events and its bookings.
    app.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS 'LHR to LIS'"))
      .firstMatch.tap()
    app.buttons["Show ticket"].firstMatch.waited()
    Output.shoot("flow-itinerary-day")
    dump(app, "itinerary-day")
    Audit.check(app, "itinerary-day", in: self)

    app.buttons["Show ticket"].firstMatch.tap()
    app.staticTexts["OB214-MIRA-14C"].firstMatch.waited()
    Output.shoot("flow-itinerary-ticket")
    app.buttons["Close"].firstMatch.tap()

    // Cancelling asks first, then the booking leaves the day.
    app.buttons["Cancel booking"].firstMatch.waited().tap()
    app.staticTexts["Cancel this booking?"].waited()
    Output.shoot("flow-itinerary-cancel")
    dump(app, "itinerary-cancel")
    Audit.check(app, "itinerary-cancel", in: self)
    confirmation(app, "Cancel booking").waited().tap()
    app.staticTexts["Booking cancelled"].waited()
    Output.shoot("flow-itinerary-cancelled")
    XCTAssertFalse(app.buttons["Show ticket"].exists)
  }

  @MainActor
  func testBudgetShowsTheTripsSpending() {
    let app = XCUIApplication.outbound(.itinerary)
    app.buttons["Budget"].waited().tap()
    app.staticTexts["Spending by category"].firstMatch.waited()
    app.swipeUp()
    Output.shoot("flow-budget-charts")
    app.swipeUp()
    app.swipeUp()
    Output.shoot("flow-budget-rows")
  }

  // MARK: Assistant

  @MainActor
  func testTheAssistantStreamsAndStops() {
    let app = XCUIApplication.outbound(.assistant)
    // A suggested prompt fills the field, and the person sends it.
    app.buttons["Plan a day trip to Sintra"].waited().tap()
    app.buttons["Send"].waited().tap()
    app.buttons["Stop"].waited(3)
    Output.shoot("flow-assistant-streaming")
    dump(app, "assistant-streaming")
    Audit.check(app, "assistant-streaming", in: self)
    app.buttons["Book it"].waited(40)
    Output.shoot("flow-assistant-approval")
    app.buttons["Book it"].tap()
    sleep(1)
    Output.shoot("flow-assistant-approved")
    dump(app, "assistant-approved")
    Audit.check(app, "assistant-approved", in: self)

    // A second turn is stopped part of the way through.
    // A suggested prompt, typed, plays its turn too.
    let composer = app.textFields["Message the assistant"].firstMatch
    composer.tap()
    composer.typeText("My flight is delayed. What changes?")
    Output.shoot("flow-assistant-keyboard")
    app.buttons["Send"].tap()
    app.buttons["Stop"].waited(3).tap()
    app.buttons["Send"].waited(3)
    Output.shoot("flow-assistant-stopped")

    // The thread is dragged down to put the keyboard away, as in Messages.
    app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.3))
      .press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.98)))
    XCTAssertFalse(app.keyboards.firstMatch.waitForExistence(timeout: 2), "the keyboard is still up")
    Output.shoot("flow-assistant-keyboard-away")

    // What the approval booked is in the trip.
    app.tabBars.buttons["Trips"].tap()
    named(app, "Lisbon in spring")
      .waited().tap()
    app.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS 'Pena Palace'"))
      .firstMatch.waited()
  }

  // MARK: Settings

  @MainActor
  func testSettingsChangeTheAppAndSignOut() {
    let app = XCUIApplication.outbound(.settings)
    app.staticTexts["Appearance"].firstMatch.waited()
    dump(app, "settings")
    Audit.check(app, "settings", in: self)
    app.buttons["Dark"].tap()
    sleep(1)
    Output.shoot("flow-settings-dark")

    // Another pairing redraws the app at once. A row's control is one stop, named by the row.
    app.buttons["Theme"].firstMatch.tap()
    dump(app, "settings-theme-open")
    Audit.check(app, "settings-theme-open", in: self)
    app.buttons["Terminal, petrol"].firstMatch.waited().tap()
    sleep(1)
    Output.shoot("flow-settings-terminal-dark")
    app.buttons["Light"].tap()

    // The currency changes every price.
    app.buttons["Currency"].firstMatch.tap()
    app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'EUR'")).firstMatch.waited().tap()
    app.tabBars.buttons["Explore"].tap()
    app.staticTexts.matching(NSPredicate(format: "label CONTAINS '€'")).firstMatch.waited()
    Output.shoot("flow-explore-euro-terminal")
    app.tabBars.buttons["Settings"].tap()

    // The name is edited in place.
    app.buttons["Edit Name"].waited().tap()
    dump(app, "settings-name-edit")
    Audit.check(app, "settings-name-edit", in: self)
    let field = app.textFields.firstMatch.waited()
    field.typeText(" B\n")
    Output.shoot("flow-settings-name")

    app.swipeUp()
    app.buttons["Sign out"].waited().tap()
    app.staticTexts["Sign out of Outbound?"].waited()
    Output.shoot("flow-settings-sign-out")
    confirmation(app, "Sign out").waited().tap()
    app.buttons["Send code"].waited()
  }
}
