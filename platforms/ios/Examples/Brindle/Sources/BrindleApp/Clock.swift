// The day the app was launched on, and the arithmetic over days and moments.
// The seed holds no date: a moment is a number of minutes from the start of
// today and a day a whole number of days from today, which this resolves
// while the seed is decoded, so the wiki is always a few days, weeks or months
// old, whenever it is opened.

import Foundation

struct Clock: Sendable {
  /// The start of the day the app was launched on.
  let today: Date
  /// The moment the app was launched.
  let now: Date
  let calendar: Calendar

  init(now: Date = Date(), calendar: Calendar = .current) {
    self.calendar = calendar
    self.now = now
    today = calendar.startOfDay(for: now)
  }

  /// The key a decoder's `userInfo` holds the clock under.
  static let key = CodingUserInfoKey(rawValue: "brindle.clock")!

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

  /// Whole days from a moment to now, never negative.
  func daysSince(_ date: Date) -> Int {
    max(0, Int(now.timeIntervalSince(date) / 86_400))
  }

  /// The hour of the day now, for the greeting.
  var hour: Int { calendar.component(.hour, from: now) }

  // MARK: Words

  /// A moment as a day: "3 Dec 2026".
  func dayText(_ date: Date) -> String {
    date.formatted(style.day().month(.abbreviated).year())
  }

  /// A day as a person reads it: "3 Dec 2026".
  func dayText(_ day: Day) -> String { dayText(date(day)) }

  /// A month and a year: "March 2025".
  func monthText(_ day: Day) -> String {
    date(day).formatted(style.month(.wide).year())
  }

  /// A moment in full: "Thu 3 Dec 2026, 14:05".
  func fullTime(_ date: Date) -> String {
    date.formatted(
      style.weekday(.abbreviated).day().month(.abbreviated).year().hour().minute())
  }

  /// A moment as the ISO 8601 text RelativeTime reads.
  static func iso(_ date: Date) -> String {
    date.formatted(.iso8601)
  }

  /// A moment as words relative to now: "3 days ago". A moment after the
  /// launch's `now`, such as a page published since, reads as "now".
  func ago(_ date: Date) -> String {
    let formatter = RelativeDateTimeFormatter()
    formatter.unitsStyle = .full
    formatter.locale = Locale(identifier: "en_GB")
    formatter.calendar = calendar
    if date >= now { return Words.justNow }
    return formatter.localizedString(for: date, relativeTo: now)
  }

  private var style: Date.FormatStyle {
    var style = Date.FormatStyle(locale: Locale(identifier: "en_GB"))
    style.calendar = calendar
    style.timeZone = calendar.timeZone
    return style
  }
}
