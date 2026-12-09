// The moment the app reads the clock at, and how the product writes a moment:
// a row's time, a moment to come, a day, a file's size. A test hands the app a
// clock on a fixed day in a fixed calendar, so nothing it checks depends on
// when or where it runs.

import Foundation
import PolymorphUI

public struct MailClock: Sendable {
  /// The moment the clock was read.
  public let now: Date
  public let calendar: Calendar

  public init(now: Date = Date(), calendar: Calendar = .current) {
    self.now = now
    self.calendar = calendar
  }

  /// The same calendar, read again now.
  public func later(_ now: Date = Date()) -> MailClock {
    MailClock(now: now, calendar: calendar)
  }

  /// The start of today.
  public var today: Date { calendar.startOfDay(for: now) }

  /// The start of the day `days` from today.
  public func day(_ days: Int) -> Date {
    calendar.date(byAdding: .day, value: days, to: today) ?? today
  }

  /// A moment as the ISO 8601 text RelativeTime reads.
  public static func iso(_ date: Date) -> String {
    date.formatted(.iso8601)
  }

  /// A calendar date for a member that reads one.
  public func calendarDate(_ date: Date) -> PMCalendarDate {
    PMCalendarDate(date, calendar: calendar)
  }

  /// The start of a calendar date's day.
  public func date(_ value: PMCalendarDate) -> Date {
    value.date(in: calendar) ?? today
  }

  /// A moment as a list row writes it: the time today, the weekday this week, else the date.
  public func rowTime(_ date: Date) -> String {
    if calendar.isDate(date, inSameDayAs: now) {
      return date.formatted(style.hour(.twoDigits(amPM: .omitted)).minute(.twoDigits))
    }
    let age = now.timeIntervalSince(date)
    if age > 0, age < 6 * 86_400 {
      return date.formatted(style.weekday(.abbreviated))
    }
    if calendar.component(.year, from: date) == calendar.component(.year, from: now) {
      return date.formatted(style.day().month(.abbreviated))
    }
    return date.formatted(style.day().month(.abbreviated).year(.twoDigits))
  }

  /// A moment in full: "Thu 3 Dec 2026, 14:05".
  public func fullTime(_ date: Date) -> String {
    "\(longDay(date)) \(calendar.component(.year, from: date)), \(clockTime(date))"
  }

  /// A moment to come: "Fri 4 Dec, 08:00".
  public func whenText(_ date: Date) -> String {
    "\(longDay(date)), \(clockTime(date))"
  }

  /// A day: "Fri 4 Dec".
  public func longDay(_ date: Date) -> String {
    let weekday = date.formatted(style.weekday(.abbreviated))
    return "\(weekday) \(date.formatted(style.day())) \(date.formatted(style.month(.abbreviated)))"
  }

  /// The time of day: "08:00".
  public func clockTime(_ date: Date) -> String {
    let parts = calendar.dateComponents([.hour, .minute], from: date)
    return String(format: "%02d:%02d", parts.hour ?? 0, parts.minute ?? 0)
  }

  private var style: Date.FormatStyle {
    var style = Date.FormatStyle(locale: Locale(identifier: "en_GB"))
    style.calendar = calendar
    style.timeZone = calendar.timeZone
    return style
  }

  /// A size in bytes as a file's chip writes it.
  public static func sizeText(_ bytes: Double) -> String {
    if bytes < 1024 { return "\(Int(bytes)) B" }
    if bytes < 1024 * 1024 { return "\(Int((bytes / 1024).rounded())) KB" }
    return String(format: "%.1f MB", bytes / (1024 * 1024))
  }
}
