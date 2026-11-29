import XCTest

@testable import PolymorphUI

/// What RelativeTime counts for the same value and props on every platform:
/// the table is the one `packages/engine/src/conventions/relative-time.test.ts`
/// holds the web to. A timestamp counts the time from now, rounded to the
/// nearest unit, and a date alone counts calendar days in the reader's time
/// zone, so a moment five days and four hours away is "in 5 days" while the
/// date six days away is "in 6 days".
@MainActor
final class RelativeTimeTests: XCTestCase {
  private let zone = TimeZone(identifier: "UTC")!
  private let english = Locale(identifier: "en-US")

  private var now: Date {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = zone
    return calendar.date(from: DateComponents(year: 2026, month: 8, day: 7, hour: 12))!
  }

  private func at(_ seconds: TimeInterval) -> String {
    ISO8601DateFormatter().string(from: now.addingTimeInterval(seconds))
  }

  private func day(_ days: Int) -> String {
    let formatter = DateFormatter()
    formatter.locale = Locale(identifier: "en_US_POSIX")
    formatter.timeZone = zone
    formatter.dateFormat = "yyyy-MM-dd"
    return formatter.string(from: now.addingTimeInterval(TimeInterval(days) * 86_400))
  }

  private func phrase(_ value: String, long: Bool) -> String? {
    PMRelativePhrase(value: value, now: now, timeZone: zone, locale: english, numeric: .always)?
      .text(.relative, long: long, both: { $0 + $1 })
  }

  func testTheSameValueCountsTheSameOnEveryPlatform() {
    let (minute, hour, dayLength): (TimeInterval, TimeInterval, TimeInterval) = (60, 3_600, 86_400)
    let table: [(String, String)] = [
      (at(5 * dayLength + 4 * hour), "in 5 days"),
      (day(6), "in 6 days"),
      (at(90 * minute), "in 2 hours"),
      (at(-(59 * minute + 40)), "1 hour ago"),
      (at(45), "now"),
      (day(0), "today"),
      (at(10 * dayLength), "in 1 week"),
      (at(25 * dayLength), "in 4 weeks"),
      (at(-45 * dayLength), "1 month ago"),
      (day(-400), "1 year ago"),
    ]
    for (value, words) in table {
      XCTAssertEqual(phrase(value, long: true), words, value)
    }
  }
}
