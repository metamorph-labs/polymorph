// Days and instants as the web app writes them: an instant is an ISO string in
// UTC, a day a `YYYY-MM-DD` string and a month `YYYY-MM`, so a day is the first
// ten characters of an instant and comparing two days is comparing two strings.
// Money and dates are written as the web writes them, in `en-GB`.

import Foundation

public enum Instant {
  private static let formatter: ISO8601DateFormatter = {
    let formatter = ISO8601DateFormatter()
    formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    return formatter
  }()

  private static let plain: ISO8601DateFormatter = {
    let formatter = ISO8601DateFormatter()
    formatter.formatOptions = [.withInternetDateTime]
    return formatter
  }()

  public static func text(_ date: Date) -> String { formatter.string(from: date) }

  public static func date(_ text: String) -> Date {
    formatter.date(from: text) ?? plain.date(from: text) ?? Day.date(String(text.prefix(10)))
  }
}

public enum Day {
  static let calendar: Calendar = {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(identifier: "UTC")!
    return calendar
  }()

  /// The `YYYY-MM-DD` day of a date, in UTC.
  public static func of(_ date: Date) -> String { String(Instant.text(date).prefix(10)) }

  /// The day of an instant or a day.
  public static func of(_ text: String) -> String { String(text.prefix(10)) }

  /// The `YYYY-MM` month of a day or an instant.
  public static func month(_ text: String) -> String { String(text.prefix(7)) }

  /// Midnight at the start of a day, in UTC.
  public static func date(_ day: String) -> Date {
    let parts = day.prefix(10).split(separator: "-").compactMap { Int($0) }
    guard parts.count == 3 else { return Date(timeIntervalSince1970: 0) }
    return calendar.date(from: DateComponents(year: parts[0], month: parts[1], day: parts[2]))
      ?? Date(timeIntervalSince1970: 0)
  }

  public static func add(_ day: String, _ days: Int) -> String {
    of(date(day).addingTimeInterval(Double(days) * 86_400))
  }

  /// Whole days from one day to another. Negative when `to` is earlier.
  public static func between(_ from: String, _ to: String) -> Int {
    Int(((date(to).timeIntervalSince1970 - date(from).timeIntervalSince1970) / 86_400).rounded())
  }

  /// A `YYYY-MM` month moved by a number of months.
  public static func addMonths(_ month: String, _ months: Int) -> String {
    let parts = month.split(separator: "-").compactMap { Int($0) }
    guard parts.count >= 2 else { return month }
    let index = parts[0] * 12 + (parts[1] - 1) + months
    return String(format: "%04d-%02d", index / 12, index % 12 + 1)
  }
}

/// How the app writes numbers, money and days.
public enum Format {
  static let locale = Locale(identifier: "en_GB")

  private static func dates(_ template: String) -> DateFormatter {
    let formatter = DateFormatter()
    formatter.locale = locale
    formatter.timeZone = TimeZone(identifier: "UTC")
    formatter.setLocalizedDateFormatFromTemplate(template)
    return formatter
  }

  private static let short = dates("d MMM yyyy")
  private static let long = dates("d MMMM yyyy")
  private static let monthName = dates("MMM")
  private static let monthYear = dates("MMMM yyyy")

  /// `3 Dec 2026`.
  public static func day(_ text: String) -> String { short.string(from: Day.date(Day.of(text))) }

  /// `3 December 2026`.
  public static func longDay(_ text: String) -> String {
    long.string(from: Day.date(Day.of(text)))
  }

  /// `Dec`, for a `YYYY-MM` month.
  public static func monthShort(_ month: String) -> String {
    monthName.string(from: Day.date("\(month)-01"))
  }

  /// `December 2026`, for a `YYYY-MM` month.
  public static func monthLong(_ month: String) -> String {
    monthYear.string(from: Day.date("\(month)-01"))
  }

  /// An amount of money: `€1,240.00`, or `€1,240` when `whole`.
  public static func money(_ amount: Double, _ currency: Currency, whole: Bool = false) -> String {
    let formatter = NumberFormatter()
    formatter.locale = locale
    formatter.numberStyle = .currency
    formatter.currencyCode = currency.rawValue
    formatter.minimumFractionDigits = whole ? 0 : 2
    formatter.maximumFractionDigits = whole ? 0 : 2
    return formatter.string(from: NSNumber(value: amount)) ?? "\(amount)"
  }

  public static func count(_ value: Int) -> String {
    let formatter = NumberFormatter()
    formatter.locale = locale
    formatter.numberStyle = .decimal
    return formatter.string(from: NSNumber(value: value)) ?? "\(value)"
  }

  /// A number as a field holds it: `2`, `2.5`.
  public static func plain(_ value: Double) -> String {
    value == value.rounded() ? String(Int(value)) : String(value)
  }

  /// A count with its noun: `1 invoice`, `12 invoices`.
  public static func plural(_ count: Int, _ one: String, _ many: String? = nil) -> String {
    "\(Format.count(count)) \(count == 1 ? one : (many ?? one + "s"))"
  }
}
