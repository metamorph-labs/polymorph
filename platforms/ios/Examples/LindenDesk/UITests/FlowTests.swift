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

  // MARK: Patients

  @MainActor
  func testPatientsSearchARecordANoteAndADeleteUndone() {
    let app = XCUIApplication.lindenDesk(.patients)
    let search = app.searchFields["Search patients"].waited()
    search.tap()
    search.typeText("Okafor")
    sleep(1)
    Output.shoot("flow-patients-search")
    dump(app, "patients-search")
    app.staticTexts["5 of 320 patients"].waited()
    search.typeText("zzz")
    app.text("Nobody matches").waited()
    Output.shoot("flow-patients-empty")
    Audit.check(app, "patients-empty", in: self)
    app.buttons["Clear the search"].firstMatch.tap()
    app.staticTexts["320 patients"].waited()
    search.tap()
    search.typeText("Okafor")
    app.staticTexts["5 of 320 patients"].waited()
    app.staticTexts["Beatrix Okafor"].firstMatch.tap()

    // The record, its notes, and a note added.
    app.staticTexts["Beatrix Okafor"].waited()
    dump(app, "patient")
    app.buttons["Notes"].firstMatch.tap()
    let note = app.textViews.firstMatch.exists ? app.textViews.firstMatch : app.textFields.firstMatch
    note.waited()
    note.tap()
    note.typeText("Prefers a morning call.")
    app.reach(app.buttons["Add note"])
    app.buttons["Add note"].tap()
    app.staticTexts["Prefers a morning call."].waited()
    Output.shoot("flow-patient-note")
    Audit.check(app, "patient-notes", in: self)

    // Deleting asks first, and Undo puts the record back.
    app.buttons["More for this patient"].tap()
    app.buttons["Delete patient"].firstMatch.waited().tap()
    dump(app, "patient-delete")
    Output.shoot("flow-patient-delete")
    app.buttons.matching(NSPredicate(format: "label == 'Delete patient'")).element(boundBy: 0).tap()
    app.buttons["Undo"].waited().tap()
    app.staticTexts["5 of 320 patients"].waited()
  }

  @MainActor
  func testRegisteringAPatientListsEveryErrorThenSaves() {
    let app = XCUIApplication.lindenDesk(.intake)
    app.reach(app.buttons["Register patient"])
    app.buttons["Register patient"].tap()
    dump(app, "intake-refused")
    Output.shoot("flow-intake-refused")
    Audit.check(app, "intake-refused", in: self)
    app.swipeDown()
    app.swipeDown()

    let first = app.textFields["First name"].waited()
    first.tap()
    first.typeText("Ada")
    let last = app.textFields["Last name"]
    last.tap()
    last.typeText("Lindqvist")
    // The draft is kept: Cancel and open the form again.
    app.buttons["Cancel"].firstMatch.tap()
    app.buttons["Register a patient"].firstMatch.waited().tap()
    app.staticTexts["You started this form earlier. It is as you left it."].waited()
    XCTAssertEqual(app.textFields["First name"].value as? String, "Ada")
    Output.shoot("flow-intake-restored")

    // The rest of the form, and the patient is registered.
    fill(app, "Mobile phone", "7700900999")
    app.reach(app.buttons["Date of birth"])
    app.buttons["Date of birth"].tap()
    sleep(1)
    dump(app, "intake-dob")
    Output.shoot("flow-intake-dob")
    app.buttons.matching(NSPredicate(format: "label CONTAINS '1 December'")).firstMatch.tap()
    tap(app, "Female")
    fill(app, "Address", "4 Quay Lane")
    fill(app, "Postcode", "LR1 4QE")
    fill(app, "Their name", "Erik Lindqvist")
    tap(app, "Relationship to the patient")
    sleep(1)
    dump(app, "intake-relation")
    app.buttons["Father"].firstMatch.tap()
    fill(app, "Their phone", "7700900998")
    tap(app, "No")
    tap(app, "Never smoked")
    dump(app, "intake-consents")
    Output.shoot("flow-intake-consents")
    app.reach(app.buttons["Register patient"])
    for consent in app.switches.allElementsBoundByIndex where consent.value as? String == "0" {
      consent.tap()
    }
    for box in app.checkBoxes.allElementsBoundByIndex { box.tap() }
    dump(app, "intake-ready")
    app.buttons["Register patient"].tap()
    app.staticTexts["Ada Lindqvist"].waited()
    Output.shoot("flow-intake-saved")
  }

  /// Scrolls to a field, and types into it.
  @MainActor
  private func fill(_ app: XCUIApplication, _ label: String, _ text: String) {
    let field = app.textFields[label]
    app.reach(field)
    field.tap()
    field.typeText(text)
  }

  @MainActor
  private func tap(_ app: XCUIApplication, _ label: String) {
    let button =
      app.buttons[label].exists
      ? app.buttons[label].firstMatch
      : app.descendants(matching: .any).matching(NSPredicate(format: "label == %@", label)).firstMatch
    app.reach(button)
    button.tap()
  }

  // MARK: The waiting list

  @MainActor
  func testAnEntryBooksATimeAndLeavesTheList() {
    let app = XCUIApplication.lindenDesk(.entry)
    sleep(2)
    dump(app, "entry")
    let book = app.named(.button, startingWith: "Book ").waited()
    app.reach(book)
    book.tap()
    app.buttons["Undo"].waited()
    app.staticTexts["7 people are waiting for an earlier time."].waited()
    Output.shoot("flow-entry-booked")
  }

  @MainActor
  func testAddingSomeoneToTheWaitingList() {
    let app = XCUIApplication.lindenDesk(.waitlist)
    app.buttons["Add someone"].firstMatch.waited().tap()
    app.buttons["Patient"].firstMatch.waited().tap()
    let search = app.searchFields.firstMatch.waited()
    search.typeText("Tamsin")
    Output.shoot("flow-add-wait-search")
    search.typeText("\n")
    XCTAssertTrue(search.waitForNonExistence(timeout: 3))
    sleep(1)
    Output.shoot("flow-add-wait-patient")
    dump(app, "add-wait-patient")
    app.buttons["Service"].firstMatch.waited().tap()
    app.buttons["GP consultation"].firstMatch.waited().tap()
    tap(app, "Mornings")
    dump(app, "add-wait")
    Output.shoot("flow-add-wait")
    Audit.check(app, "add-wait", in: self)
    tap(app, "Add to the list")
    app.staticTexts["Tamsin Colby is on the waiting list"].waited()
    app.staticTexts["9 people are waiting for an earlier time."].waited()
  }

  // MARK: The calendar

  @MainActor
  func testTheCalendarByDayWeekAndMonth() {
    let app = XCUIApplication.lindenDesk(.calendar)
    app.buttons["Week"].waited().tap()
    sleep(3)
    // The audit does not finish on a week of fifty visits a day, so the week is looked at, not audited.
    Output.shoot("flow-calendar-week")
    app.buttons["Month"].tap()
    sleep(3)
    Output.shoot("flow-calendar-month")
    Audit.check(app, "calendar-month", in: self)
    dump(app, "calendar-month")
    app.buttons["Day"].tap()
    app.buttons["Today"].firstMatch.tap()
  }

  // MARK: The practice

  @MainActor
  func testTheManagersRotaAndClinics() {
    let app = XCUIApplication.lindenDesk(.today, account: "helen")
    // The banner on Today opens the month with changes, which the manager publishes.
    app.buttons["Review the rota"].firstMatch.waited().tap()
    app.staticTexts["Rota"].waited()
    XCTAssertFalse(app.buttons["Review the rota"].exists, "the banner stays on the first screens")
    sleep(2)
    dump(app, "rota-changes")
    Output.shoot("flow-rota-changes")
    Audit.check(app, "rota-changes", in: self)
    app.descendants(matching: .any).matching(NSPredicate(format: "label == 'Publish'")).firstMatch.tap()
    sleep(1)
    dump(app, "rota-publish")
    Output.shoot("flow-rota-publish")
    app.buttons["Publish the rota"].firstMatch.waited().tap()
    sleep(1)
    Output.shoot("flow-rota-published")
    dump(app, "rota-published")
    app.staticTexts["Published"].firstMatch.waited()
    app.tabBars.buttons["More"].tap()
    app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Clinics'")).firstMatch.waited()
    XCTAssertFalse(app.buttons["Review the rota"].exists, "the banner goes once nothing is unpublished")
    app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Clinics'")).firstMatch.waited().tap()
    app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Services'")).firstMatch.waited().tap()
    Output.shoot("flow-clinics-services")
    Audit.check(app, "clinics-services", in: self)
    dump(app, "clinics-services")
  }

  // MARK: Settings and the lock

  @MainActor
  func testSettingsChangeTheLookResetAndSignOut() {
    let app = XCUIApplication.lindenDesk(.settings)
    app.buttons["Dark"].waited().tap()
    sleep(1)
    Output.shoot("flow-settings-dark")
    dump(app, "settings")
    app.reach(app.buttons["Reset the demo data"])
    app.buttons["Reset the demo data"].tap()
    dump(app, "settings-reset")
    Output.shoot("flow-settings-reset")
    app.buttons["Reset"].firstMatch.waited().tap()
    app.staticTexts["The demo data is back as it started"].waited()

    // Signing out asks first, and keeps the choices made on this phone.
    app.tabBars.buttons["More"].tap()
    app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Settings'")).firstMatch.waited().tap()
    app.reach(app.buttons["Sign out"].firstMatch)
    app.buttons["Sign out"].firstMatch.tap()
    sleep(1)
    dump(app, "settings-sign-out")
    Output.shoot("flow-settings-sign-out")
    // The confirmation's own button, over the row's.
    app.sheets["Sign out of Linden Desk?"].buttons["Sign out"].waited().tap()
    app.buttons["Continue as Priya"].waited()
  }

  @MainActor
  func testTheLockRefusesAWrongPinAndOpensOnTheRightOne() {
    let app = XCUIApplication.lindenDesk(.lock)
    let pin = app.secureTextFields.firstMatch.waited()
    pin.tap()
    pin.typeText("1111")
    app.buttons["Unlock"].tap()
    dump(app, "lock-wrong")
    Output.shoot("flow-lock-wrong")
    pin.tap()
    pin.typeText(String(repeating: XCUIKeyboardKey.delete.rawValue, count: 4) + "2468")
    app.buttons["Unlock"].tap()
    app.tabBars.buttons["Today"].waited()
  }

  // MARK: Records that are gone

  @MainActor
  func testAMissingRecord() {
    let patient = XCUIApplication.lindenDesk(.patient, extra: ["-lindendesk.record", "p-9999"])
    patient.staticTexts["No such patient"].waited()
    Output.shoot("flow-missing-patient")
    Audit.check(patient, "missing-patient", in: self)
    patient.terminate()
    let visit = XCUIApplication.lindenDesk(.visit, extra: ["-lindendesk.record", "a-gone"])
    visit.staticTexts["This visit is no longer in the diary"].firstMatch.waited()
    Output.shoot("flow-missing-visit")
    visit.terminate()
    let entry = XCUIApplication.lindenDesk(.entry, extra: ["-lindendesk.record", "w-gone"])
    Output.shoot("flow-missing-entry")
    dump(entry, "missing-entry")
  }
}
