import XCTest

@testable import PolymorphUI

/// `PMCalendarDate`, `PMDateRange` and `PMTime` to Foundation's `Date` and back,
/// in a calendar's time zone, as the web's `@internationalized/date` converts.
final class DateBridgeTests: XCTestCase {
  private var tokyo: Calendar {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(identifier: "Asia/Tokyo")!
    return calendar
  }

  /// 2026-12-04 23:30 UTC, which is the 5th in Tokyo.
  private let moment = Date(timeIntervalSince1970: 1_796_427_000)

  func testADateIsTheDayItFallsOnInTheCalendarsZone() {
    let day = PMCalendarDate(moment, calendar: tokyo)
    XCTAssertEqual([day.year, day.month, day.day], [2026, 12, 5])
    XCTAssertNil(day.hour)
    let timed = PMCalendarDate(moment, calendar: tokyo, time: true)
    XCTAssertEqual(timed.hour, 8)
    XCTAssertEqual(timed.minute, 30)
  }

  func testACalendarDateIsTheMomentItStartsAndRoundTrips() {
    let day = PMCalendarDate(year: 2026, month: 12, day: 5)
    let start = day.date(in: tokyo)
    XCTAssertEqual(start.map { tokyo.dateComponents([.hour, .minute], from: $0) }?.hour, 0)
    XCTAssertEqual(start.map { PMCalendarDate($0, calendar: tokyo).day }, 5)
    XCTAssertNil(PMCalendarDate(year: 2026, month: 2, day: 30).date(in: tokyo))
  }

  func testARangeIsTheDaysTwoMomentsFallOn() {
    let range = PMDateRange(start: moment, end: moment.addingTimeInterval(4 * 86_400), calendar: tokyo)
    XCTAssertEqual(range.start.day, 5)
    XCTAssertEqual(range.end.day, 9)
  }

  func testATimeIsTheTimeOfDayAndPutsItOnADay() {
    let time = PMTime(moment, calendar: tokyo)
    XCTAssertEqual([time.hour, time.minute, time.second], [8, 30, 0])
    let back = time.date(on: moment, calendar: tokyo)
    XCTAssertEqual(back, moment)
  }
}
