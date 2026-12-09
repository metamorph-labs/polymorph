// The day the app was launched on, and the arithmetic over days and moments.
// The seed holds no date: a day is a whole number of days from today and a
// moment a number of minutes from the start of today, which this resolves
// while the seed is decoded, so the workspace is never stale.

import Foundation
import PolymorphUI

struct Clock: Sendable {
  /// The start of the day the app was launched on.
  let today: Date
  let calendar: Calendar

  init(now: Date = Date(), calendar: Calendar = .current) {
    self.calendar = calendar
    today = calendar.startOfDay(for: now)
  }

  /// The key a decoder's `userInfo` holds the clock under.
  static let key = CodingUserInfoKey(rawValue: "cairn.clock")!

  /// A decoder that reads a moment as minutes from today or as ISO 8601 text,
  /// and a day as days from today or as ISO text.
  func decoder() -> JSONDecoder {
    let decoder = JSONDecoder()
    decoder.userInfo[Clock.key] = self
    let today = today
    decoder.dateDecodingStrategy = .custom { decoder in
      let value = try decoder.singleValueContainer()
      if let minutes = try? value.decode(Double.self) {
        return today.addingTimeInterval(minutes * 60)
      }
      let text = try value.decode(String.self)
      guard let date = try? Date(text, strategy: .iso8601) else {
        throw DecodingError.dataCorruptedError(
          in: value, debugDescription: "\(text) is not an ISO 8601 moment.")
      }
      return date
    }
    return decoder
  }

  /// An encoder for the session file: moments as ISO 8601 text.
  static func encoder() -> JSONEncoder {
    let encoder = JSONEncoder()
    encoder.dateEncodingStrategy = .iso8601
    return encoder
  }

  // MARK: Days

  /// Today as a day.
  var todayDay: Day { day(of: today) }

  /// The day `days` from today.
  func day(_ days: Int) -> Day {
    day(of: calendar.date(byAdding: .day, value: days, to: today) ?? today)
  }

  /// The day a moment falls on, where the person is.
  func day(of date: Date) -> Day {
    let parts = calendar.dateComponents([.year, .month, .day], from: date)
    return Day(
      String(format: "%04d-%02d-%02d", parts.year ?? 1, parts.month ?? 1, parts.day ?? 1))
  }

  /// The start of a day.
  func date(_ day: Day) -> Date {
    let parts = day.iso.split(separator: "-").compactMap { Int($0) }
    guard parts.count == 3 else { return today }
    return calendar.date(from: DateComponents(year: parts[0], month: parts[1], day: parts[2]))
      ?? today
  }

  /// The day `days` after `day`.
  func adding(_ days: Int, to day: Day) -> Day {
    self.day(of: calendar.date(byAdding: .day, value: days, to: date(day)) ?? date(day))
  }

  /// Whole days from `from` to `to`, negative when `to` is earlier.
  func days(from: Day, to: Day) -> Int {
    calendar.dateComponents([.day], from: date(from), to: date(to)).day ?? 0
  }

  /// The Monday of the week a day is in.
  func monday(of day: Day) -> Day {
    let weekday = calendar.component(.weekday, from: date(day))
    // Sunday is 1 in the Gregorian calendar; Monday is 2.
    return adding(-((weekday + 5) % 7), to: day)
  }

  /// A day as DatePicker holds it.
  func calendarDate(_ day: Day) -> PMCalendarDate {
    let parts = day.iso.split(separator: "-").compactMap { Double($0) }
    guard parts.count == 3 else { return PMCalendarDate(year: 2026, month: 1, day: 1) }
    return PMCalendarDate(year: parts[0], month: parts[1], day: parts[2])
  }

  /// A DatePicker's value as a day.
  func day(_ value: PMCalendarDate) -> Day {
    Day(String(format: "%04d-%02d-%02d", Int(value.year), Int(value.month), Int(value.day)))
  }

  // MARK: Words

  /// A day as a person reads it: "Wed 9 Dec".
  func label(_ day: Day) -> String {
    date(day).formatted(style.weekday(.abbreviated).day().month(.abbreviated))
  }

  /// A day with no weekday, for a chart's axis: "9 Dec".
  func short(_ day: Day) -> String {
    date(day).formatted(style.day().month(.abbreviated))
  }

  /// A day as the date-only ISO text RelativeTime reads as a calendar date.
  func iso(_ day: Day) -> String { day.iso }

  /// A moment as the ISO 8601 text RelativeTime reads.
  static func iso(_ date: Date) -> String {
    date.formatted(.iso8601)
  }

  private var style: Date.FormatStyle {
    var style = Date.FormatStyle()
    style.calendar = calendar
    style.timeZone = calendar.timeZone
    return style
  }
}
