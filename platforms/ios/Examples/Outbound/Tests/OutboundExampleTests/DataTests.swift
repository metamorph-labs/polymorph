import Foundation
import PolymorphUI
import XCTest

@testable import OutboundExample

final class DataTests: XCTestCase {
  func testTheBundledFileDecodes() {
    let data = Fixture.data
    XCTAssertEqual(data.product.name, "Outbound")
    XCTAssertEqual(data.words.tabs, ["Explore", "Trips", "Assistant", "Settings"])
    XCTAssertEqual(data.stays.count, 6)
    XCTAssertEqual(data.trips.map(\.id), ["trip-lisbon", "trip-kyoto", "trip-reykjavik", "trip-oaxaca"])
    XCTAssertEqual(data.assistant.turns.keys.sorted(), ["delay", "dinner", "fallback", "sintra"])
    XCTAssertEqual(data.trips[0].items[0].delay?.minutes, 55)
  }

  func testEveryTripNamesAStayTheFileHolds() {
    let stays = Set(Fixture.data.stays.map(\.id))
    for trip in Fixture.data.trips { XCTAssertTrue(stays.contains(trip.stayId), trip.id) }
  }

  func testEverySuggestionHasATurn() {
    let script = Fixture.data.assistant
    for suggestion in script.suggestions { XCTAssertNotNil(script.turns[suggestion.id]) }
  }

  func testDayOffsetsResolveFromToday() {
    let clock = Fixture.clock
    let lisbon = Fixture.data.trips[0]
    let parts = clock.calendar.dateComponents(
      [.year, .month, .day, .hour, .minute], from: clock.departure(of: lisbon))
    XCTAssertEqual([parts.year, parts.month, parts.day, parts.hour, parts.minute], [2031, 3, 16, 7, 40])
    XCTAssertEqual(clock.calendarDate(inDays: 22).month, 4)
    XCTAssertEqual(clock.calendarDate(inDays: 22).day, 1)
    XCTAssertEqual(clock.days(until: clock.calendarDate(inDays: 48)), 48)
    XCTAssertEqual(
      clock.nights(in: PMDateRange(start: Fixture.date(3), end: Fixture.date(8))), 5)
  }

  func testATripIsUpcomingUntilItsLastNight() {
    let trips = Fixture.data.trips
    XCTAssertEqual(trips.filter(\.isUpcoming).map(\.id), ["trip-lisbon", "trip-kyoto"])
    var ending = trips[2]
    ending.startInDays = -ending.nights
    XCTAssertTrue(ending.isUpcoming)
    ending.startInDays -= 1
    XCTAssertFalse(ending.isUpcoming)
  }

  func testMoneyConvertsAtTheFilesRates() {
    let currencies = Fixture.data.currencies
    let locale = Locale(identifier: "en_GB")
    func text(_ code: String, _ pounds: Double) -> String {
      Money(currency: currencies.first { $0.code == code }!).text(pounds, locale: locale)
    }
    XCTAssertEqual(text("GBP", 118), "£118")
    XCTAssertEqual(text("EUR", 100), "€117")
    XCTAssertEqual(text("USD", 100), "US$127")
    XCTAssertEqual(text("JPY", 118), "JP¥22,420")
  }

  func testBudgetFigures() {
    let figures = BudgetFigures(Fixture.data.trips[0])
    XCTAssertEqual(figures.spent, 834)
    XCTAssertEqual(figures.remaining, 566)
    XCTAssertEqual(figures.perDay, 208.5)
    XCTAssertEqual(figures.categories.map(\.name), ["Travel", "Stay", "Activities", "Other", "Food"])
    XCTAssertEqual(figures.categories.map(\.pounds), [275, 472, 18, 29, 40])
    XCTAssertEqual(figures.days.map(\.day), [-20, -12, -3, -1])
    XCTAssertEqual(figures.days.map(\.pounds), [736, 29, 29, 40])
    let none = BudgetFigures(Fixture.data.trips[3])
    XCTAssertEqual(none.spent, 0)
    XCTAssertTrue(none.categories.isEmpty)
  }
}
