// How Plumbline writes money, shares and days (`apps/sales/src/format.ts`).
// Corvane sells in US dollars, so the formats are fixed to US English, as the
// web's are.

import Foundation

enum Format {
  static let locale = "en-US"
  private static let dash = "–"
  private static let us = Locale(identifier: "en_US")

  /// Money in full: `$48,500`.
  static func money(_ value: Double?) -> String {
    guard let value else { return dash }
    return value.formatted(.currency(code: "USD").precision(.fractionLength(0)).locale(us))
  }

  /// Money short enough for a stat: `$1.2M`.
  static func short(_ value: Double?) -> String {
    guard let value else { return dash }
    let size = abs(value)
    let sign = value < 0 ? "-" : ""
    func one(_ number: Double, _ unit: String) -> String {
      let rounded = (number * 10).rounded() / 10
      let text =
        rounded.truncatingRemainder(dividingBy: 1) == 0
        ? String(Int(rounded)) : String(format: "%.1f", rounded)
      return "\(sign)$\(text)\(unit)"
    }
    if size >= 1e9 { return one(size / 1e9, "B") }
    if size >= 1e6 { return one(size / 1e6, "M") }
    if size >= 1e3 { return one(size / 1e3, "K") }
    return "\(sign)$\(Int(size.rounded()))"
  }

  static func count(_ value: Int) -> String {
    value.formatted(.number.locale(us))
  }

  /// A share from 0 to 1: `42%`.
  static func percent(_ ratio: Double?) -> String {
    guard let ratio else { return dash }
    return "\(Int((ratio * 100).rounded()))%"
  }

  private static func style(_ format: String) -> DateFormatter {
    let formatter = DateFormatter()
    formatter.locale = us
    formatter.timeZone = TimeZone(identifier: "UTC")
    formatter.dateFormat = format
    return formatter
  }

  private static let long = style("MMM d, yyyy")
  private static let shortDay = style("MMM d")
  private static let monthYear = style("MMMM yyyy")
  private static let monthName = style("MMM")

  /// A day with its year: `Dec 4, 2026`.
  static func day(_ day: Int?) -> String {
    guard let day else { return dash }
    return long.string(from: Days.date(day))
  }

  /// `Dec 4`.
  static func dayShort(_ day: Int) -> String { shortDay.string(from: Days.date(day)) }

  /// `December 2026`.
  static func month(_ day: Int) -> String { monthYear.string(from: Days.date(day)) }

  /// A month's short name: `Oct`.
  static func monthShort(_ day: Int) -> String { monthName.string(from: Days.date(day)) }

  /// A range of days: `Oct 1 – Dec 31, 2026`.
  static func range(_ range: DayRange) -> String {
    let start = Days.parts(range.start)
    let end = Days.parts(range.end)
    return start.year == end.year
      ? "\(dayShort(range.start)) – \(day(range.end))" : "\(day(range.start)) – \(day(range.end))"
  }
}
