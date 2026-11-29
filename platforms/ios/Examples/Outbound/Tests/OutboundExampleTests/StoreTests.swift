import Foundation
import PolymorphUI
import XCTest

@testable import OutboundExample

@MainActor
final class StoreTests: XCTestCase {
  // MARK: Explore

  func testExploreFilters() {
    let store = ExploreStore(stays: Fixture.data.stays)
    XCTAssertEqual(store.results.count, 6)
    store.query = "reykjavik"
    XCTAssertEqual(store.results.map(\.id), ["reykjavik-harbour"])
    store.query = "  apartment "
    XCTAssertEqual(store.results.map(\.id), ["oaxaca-patio", "reykjavik-harbour"])
    store.query = ""
    store.guests = 4
    XCTAssertEqual(store.results.map(\.id), ["kyoto-machiya", "reykjavik-harbour", "queenstown-lake"])
    store.guests = nil
    store.maxPrice = 100
    XCTAssertEqual(store.results.map(\.id), ["oaxaca-patio", "marrakech-riad"])
    store.minRating = 4.8
    XCTAssertTrue(store.results.isEmpty)
    XCTAssertTrue(store.isFiltered)
    store.clearFilters()
    XCTAssertFalse(store.isFiltered)
    store.amenities = ["Pool", "Breakfast"]
    XCTAssertEqual(store.results.map(\.id), ["marrakech-riad"])
  }

  // MARK: Booking

  private func booking(_ app: AppModel, stay: String = "lisbon-tile-house") -> BookingStore {
    BookingStore(stay: app.stay(stay)!, app: app)
  }

  func testAStepRefusesWhatItRequires() {
    let app = Fixture.app()
    let store = booking(app)
    store.submit()
    XCTAssertEqual(store.step, .dates)
    XCTAssertEqual(store.datesModel.errors.map(\.label), ["Choose your dates"])
    XCTAssertEqual(store.datesModel.errors.map(\.fieldId), ["dates"])
    XCTAssertEqual(store.datesModel.datesError, "Choose your dates")

    store.datesActions.onDatesChange(PMDateRange(start: Fixture.date(10), end: Fixture.date(13)))
    XCTAssertTrue(store.datesModel.errors.isEmpty)
    store.submit()
    XCTAssertEqual(store.step, .room)

    store.submit()
    XCTAssertEqual(store.step, .room)
    XCTAssertEqual(store.roomModel.roomError, "Choose a room")
    store.roomActions.onRoomChange(.single("terrace"))
    store.submit()
    XCTAssertEqual(store.step, .details)

    store.name = "  "
    store.email = "mira@example"
    store.submit()
    XCTAssertFalse(store.detailsModel.confirming)
    XCTAssertEqual(
      store.detailsModel.errors.map(\.label),
      ["Enter your full name", "Enter an email address like name@example.com"])
    store.detailsActions.onNameChange("Mira Okafor")
    store.detailsActions.onEmailChange("mira@example.com")
    XCTAssertTrue(store.detailsModel.errors.isEmpty)
    store.submit()
    XCTAssertTrue(store.detailsModel.confirming)
  }

  func testAStayWithOneRoomHasItChosen() {
    let app = Fixture.app()
    let store = booking(app, stay: "kyoto-machiya")
    XCTAssertTrue(store.faults(in: .room).isEmpty)
    XCTAssertEqual(store.guests, 2)
    XCTAssertEqual(booking(app, stay: "marrakech-riad").guests, 2)
  }

  func testEmailAddresses() {
    for good in ["a@b.co", " name@example.com ", "x.y@sub.example.org"] {
      XCTAssertTrue(BookingStore.isEmail(good), good)
    }
    for bad in ["", "name", "name@", "@example.com", "name@example", "a@b@c.com", "a@b .com", "a@.com"] {
      XCTAssertFalse(BookingStore.isEmail(bad), bad)
    }
  }

  func testConfirmingAddsTheTrip() {
    let app = Fixture.app()
    app.router.open(.stay("lisbon-tile-house"))
    app.router.open(.book("lisbon-tile-house"))
    let store = booking(app)
    // The summary names the stay and the guests from the start, and each choice once it is made.
    XCTAssertEqual(store.summary.map(\.term), ["Stay", "Guests", "Total"])
    store.dates = PMDateRange(start: Fixture.date(10), end: Fixture.date(13))
    store.room = "terrace"
    store.extras = ["airport-pickup", "breakfast"]
    store.guests = 2
    // 3 nights at 118 + 32, a pickup at 35 and breakfast at 9 a night.
    XCTAssertEqual(store.cost, 450 + 35 + 27)
    XCTAssertEqual(
      store.summary.map(\.term), ["Stay", "Dates", "Nights", "Guests", "Room", "Extras", "Total"])
    XCTAssertTrue(store.detailsModel.confirmBody.hasPrefix("Total "))
    store.submit()
    store.submit()
    store.submit()
    store.confirm()

    XCTAssertEqual(app.trips.count, 5)
    let trip = app.trips[4]
    XCTAssertEqual(trip.id, "trip-booked-1")
    XCTAssertEqual(trip.title, "The Tile House, Lisbon")
    XCTAssertEqual(trip.status, .confirmed)
    XCTAssertEqual([trip.startInDays, trip.nights, trip.guests], [10, 3, 2])
    XCTAssertEqual(trip.budgetGBP, 1100)
    XCTAssertEqual(trip.items.map(\.title), ["Check in at The Tile House"])
    XCTAssertEqual(trip.items[0].detail, "Terrace room, 3 nights")
    XCTAssertEqual(trip.items[0].time, "15:00")
    XCTAssertEqual(trip.spending.map(\.amountGBP), [512])
    XCTAssertEqual(trip.spending.map(\.category), ["Stay"])
    XCTAssertEqual(trip.spending.map(\.day), [-10])
    XCTAssertEqual(BookingStore.budget(for: 500), 1000)
    XCTAssertEqual(app.notice?.title, "Booked. It is in your trips.")
    XCTAssertEqual(app.router.tab, .trips)
    XCTAssertTrue(app.router.explore.isEmpty)
    XCTAssertFalse(store.detailsModel.confirming)
  }

  func testBackWalksTheStepsThenLeaves() {
    let app = Fixture.app()
    app.router.open(.book("kyoto-machiya"))
    let store = booking(app, stay: "kyoto-machiya")
    store.dates = PMDateRange(start: Fixture.date(1), end: Fixture.date(2))
    store.submit()
    store.submit()
    XCTAssertEqual(store.step, .details)
    store.back()
    XCTAssertEqual(store.step, .room)
    store.back()
    store.back()
    XCTAssertTrue(app.router.explore.isEmpty)
  }

  // MARK: Trips

  func testTripsLoadThenFilter() async {
    let app = Fixture.app()
    let store = TripsStore(app: app, wait: {})
    XCTAssertEqual(store.status, .loading)
    await store.load()
    XCTAssertEqual(store.status, .ready)
    XCTAssertEqual(store.rows.map(\.id), ["trip-lisbon", "trip-kyoto"])
    XCTAssertEqual(store.rows[0].statusLabel, "Delayed")
    XCTAssertEqual(store.rows[0].place, "The Tile House, Lisbon")
    store.choose(.past)
    XCTAssertEqual(store.rows.map(\.id), ["trip-reykjavik", "trip-oaxaca"])
    XCTAssertEqual(store.emptyState.title, "No past trips")
    store.open(store.rows[0])
    XCTAssertEqual(app.router.trips, [.itinerary("trip-reykjavik")])
  }

  func testAFilterWithNoTripsIsEmpty() async {
    var data = Fixture.data
    data.trips.removeAll(where: \.isUpcoming)
    let app = AppModel(data: data, clock: Fixture.clock)
    let store = TripsStore(app: app, wait: {})
    await store.load()
    XCTAssertEqual(store.status, .empty)
    XCTAssertEqual(store.emptyState.title, "No upcoming trips")
    XCTAssertNotNil(store.emptyState.action)
    store.choose(.past)
    XCTAssertEqual(store.status, .ready)
  }

  // MARK: The app's records

  func testCancellingABookingRemovesItsItem() {
    let app = Fixture.app()
    app.cancelBooking("li-3", in: "trip-lisbon")
    XCTAssertEqual(app.trip("trip-lisbon")?.items.map(\.id), ["li-1", "li-2", "li-4", "li-5", "li-6"])
    app.cancelBooking("li-3", in: "trip-lisbon")
    XCTAssertEqual(app.trip("trip-lisbon")?.items.count, 5)
  }

  func testThePairingAndTheMode() {
    let app = Fixture.app()
    XCTAssertEqual(app.theme.name, "plain/neutral")
    XCTAssertNil(app.colorScheme)
    app.pairing = "terminal_petrol"
    XCTAssertEqual(app.theme.name, "terminal/petrol")
    XCTAssertEqual(app.colorScheme, .dark)
    app.mode = .light
    XCTAssertEqual(app.colorScheme, .light)
    app.currencyCode = "JPY"
    XCTAssertEqual(app.money.currency.perGBP, 190)
  }

  func testSettingsWriteThrough() {
    let app = Fixture.app()
    app.signIn()
    let store = SettingsStore(app: app)
    XCTAssertEqual(store.model.modeOptions.map(\.label), ["System", "Light", "Dark"])
    XCTAssertGreaterThanOrEqual(store.model.pairingOptions.count, 4)
    store.actions.onNameCommit("Mira O.")
    store.actions.onModeChange("dark")
    store.actions.onCurrencyChange("EUR")
    store.actions.onNotifyOffersChange(true)
    XCTAssertEqual(app.name, "Mira O.")
    XCTAssertEqual(app.mode, .dark)
    XCTAssertEqual(app.currencyCode, "EUR")
    XCTAssertTrue(app.notifyOffers)
    store.actions.onSignOut()
    XCTAssertTrue(store.model.signingOut)
    store.actions.onConfirmSignOut()
    XCTAssertFalse(app.signedIn)
  }

  // MARK: Sign in

  func testSignIn() {
    let app = Fixture.app()
    let store = SignInStore(app: app)
    store.sendCode()
    XCTAssertEqual(store.step, .phone)
    XCTAssertNotNil(store.phoneModel.phoneError)
    store.phoneActions.onPhoneChange("+442079460958")
    XCTAssertNil(store.phoneModel.phoneError)
    store.sendCode()
    XCTAssertEqual(store.step, .code)
    store.codeActions.onCodeChange("12345")
    store.verify()
    XCTAssertFalse(app.signedIn)
    XCTAssertNotNil(store.codeModel.codeError)
    store.codeActions.onCodeChange("123456")
    store.codeActions.onCodeComplete("123456")
    XCTAssertTrue(app.signedIn)
  }

  func testAProviderSignsInAtOnce() {
    let app = Fixture.app()
    SignInStore(app: app).phoneActions.onGoogle()
    XCTAssertTrue(app.signedIn)
  }
}
