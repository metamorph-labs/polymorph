// Days and periods (`apps/sales/src/logic/days.ts`, `period.ts`). A day is a
// count of days since 1 January 1970, read as a calendar date in UTC so that
// no time zone moves it. Today is the device's own calendar day.

import Foundation

enum Days {
  static let calendar: Calendar = {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(identifier: "UTC")!
    calendar.locale = Locale(identifier: "en_US_POSIX")
    return calendar
  }()

  /// The calendar date of a day, at midnight UTC.
  static func date(_ day: Int) -> Date {
    Date(timeIntervalSince1970: Double(day) * 86_400)
  }

  /// The day a date falls on, read in UTC.
  static func of(_ date: Date) -> Int {
    Int((date.timeIntervalSince1970 / 86_400).rounded(.down))
  }

  /// The day of a year, a month from 1 and a day of the month.
  static func of(year: Int, month: Int, day: Int) -> Int {
    of(calendar.date(from: DateComponents(year: year, month: month, day: day)) ?? Date())
  }

  /// The local calendar day a moment falls on, where the person is.
  static func local(_ moment: Date, calendar local: Calendar = .current) -> Int {
    let parts = local.dateComponents([.year, .month, .day], from: moment)
    return of(year: parts.year ?? 1970, month: parts.month ?? 1, day: parts.day ?? 1)
  }

  static func parts(_ day: Int) -> (year: Int, month: Int, day: Int) {
    let parts = calendar.dateComponents([.year, .month, .day], from: date(day))
    return (parts.year ?? 1970, parts.month ?? 1, parts.day ?? 1)
  }

  static func startOfMonth(_ day: Int) -> Int {
    let p = parts(day)
    return of(year: p.year, month: p.month, day: 1)
  }

  /// The first day of the month `count` months from the month of `day`.
  static func addMonths(_ day: Int, _ count: Int) -> Int {
    let p = parts(day)
    let index = p.year * 12 + (p.month - 1) + count
    return of(year: index / 12, month: index % 12 + 1, day: 1)
  }

  /// The Monday on or before a day. 1 January 1970 was a Thursday.
  static func startOfWeek(_ day: Int) -> Int {
    day - ((day + 3) % 7 + 7) % 7
  }
}

struct DayRange: Codable, Hashable, Sendable {
  var start: Int
  var end: Int

  var days: Int { end - start + 1 }

  func contains(_ day: Int) -> Bool { day >= start && day <= end }
}

/// The periods the control offers. `custom` reads the range a person picked.
enum Preset: String, CaseIterable, Codable, Sendable {
  case month, quarter, year, custom
}

struct Period: Codable, Hashable, Sendable {
  var preset: Preset = .quarter
  /// The range a person picked, kept while another preset is chosen.
  var custom: DayRange?
  /// Whether figures are set against the period before.
  var compare = true
}

enum Periods {
  /// The average length of a quarter in days, which a custom range's target is measured against.
  private static let quarterDays = 365.25 / 4

  /// The fiscal quarter a day falls in. `fiscalStart` is the month the fiscal year begins, from 0.
  static func quarter(of day: Int, fiscalStart: Int) -> DayRange {
    let month = Days.parts(day).month - 1
    let into = (month - fiscalStart + 12) % 12
    let start = Days.addMonths(day, -(into % 3))
    return DayRange(start: start, end: Days.addMonths(start, 3) - 1)
  }

  static func year(of day: Int, fiscalStart: Int) -> DayRange {
    let p = Days.parts(day)
    let year = p.month - 1 >= fiscalStart ? p.year : p.year - 1
    let start = Days.of(year: year, month: fiscalStart + 1, day: 1)
    return DayRange(start: start, end: Days.addMonths(start, 12) - 1)
  }

  /// A quarter's number in its fiscal year, from 1, and the year that fiscal year ends in.
  static func name(of range: DayRange, fiscalStart: Int) -> (quarter: Int, year: Int) {
    let fiscal = year(of: range.start, fiscalStart: fiscalStart)
    let start = Days.parts(range.start)
    let first = Days.parts(fiscal.start)
    let months = (start.year - first.year) * 12 + start.month - first.month
    return (months / 3 + 1, Days.parts(fiscal.end).year)
  }

  /// The days a period covers. A custom period with no range yet is the last 30 days.
  static func resolve(_ period: Period, today: Int, fiscalStart: Int) -> DayRange {
    switch period.preset {
    case .month: DayRange(start: Days.startOfMonth(today), end: Days.addMonths(today, 1) - 1)
    case .quarter: quarter(of: today, fiscalStart: fiscalStart)
    case .year: year(of: today, fiscalStart: fiscalStart)
    case .custom: period.custom ?? DayRange(start: today - 29, end: today)
    }
  }

  /// The period before: the month, quarter or year before, or the same count of days before.
  static func previous(_ range: DayRange, _ preset: Preset) -> DayRange {
    let months =
      switch preset {
      case .month: 1
      case .quarter: 3
      case .year: 12
      case .custom: 0
      }
    if months == 0 { return DayRange(start: range.start - range.days, end: range.start - 1) }
    return DayRange(start: Days.addMonths(range.start, -months), end: range.start - 1)
  }

  /// The part of a range that has happened: it ends today when the range runs past today.
  static func elapsed(_ range: DayRange, today: Int) -> DayRange {
    DayRange(start: range.start, end: max(range.start - 1, min(range.end, today)))
  }

  /// The part of the period before that matches what has happened of this one.
  static func matching(_ range: DayRange, before: DayRange, today: Int) -> DayRange {
    let days = elapsed(range, today: today).end - range.start
    return DayRange(start: before.start, end: min(before.end, before.start + days))
  }

  /// What a quota for a quarter comes to over a period.
  static func quota(_ quarterly: Double, over range: DayRange, _ preset: Preset) -> Double {
    switch preset {
    case .month: quarterly / 3
    case .quarter: quarterly
    case .year: quarterly * 4
    case .custom: quarterly * Double(range.days) / quarterDays
    }
  }
}
