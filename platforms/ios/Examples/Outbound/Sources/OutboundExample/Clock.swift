// The day the app was launched on, and the arithmetic that turns the data's
// day offsets into moments. `data.json` holds no date: a trip starts
// `startInDays` from today and an itinerary item is on a `day` of its trip at
// a wall-clock `time`, so nothing in the app is ever stale.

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

  /// The start of the day `days` from today.
  func day(_ days: Int) -> Date {
    calendar.date(byAdding: .day, value: days, to: today) ?? today
  }

  /// `time` ("07:40") on the day `days` from today. A time that does not parse is midnight.
  func moment(inDays days: Int, time: String) -> Date {
    let parts = time.split(separator: ":").compactMap { Int($0) }
    guard parts.count == 2 else { return day(days) }
    return calendar.date(bySettingHour: parts[0], minute: parts[1], second: 0, of: day(days))
      ?? day(days)
  }

  /// When an item of `trip` happens.
  func moment(of item: Trip.Item, in trip: Trip) -> Date {
    moment(inDays: trip.startInDays + item.day, time: item.time)
  }

  /// The trip's departure: its first item, or the start of its first day.
  func departure(of trip: Trip) -> Date {
    trip.items.map { moment(of: $0, in: trip) }.min() ?? day(trip.startInDays)
  }

  /// Whole days from today to `date`.
  func days(until date: PMCalendarDate) -> Int {
    calendar.dateComponents([.day], from: today, to: self.date(date)).day ?? 0
  }

  /// A calendar date as the start of its day.
  func date(_ value: PMCalendarDate) -> Date {
    let parts = DateComponents(year: Int(value.year), month: Int(value.month), day: Int(value.day))
    return calendar.date(from: parts) ?? today
  }

  /// The calendar date `days` from today.
  func calendarDate(inDays days: Int) -> PMCalendarDate {
    let parts = calendar.dateComponents([.year, .month, .day], from: day(days))
    return PMCalendarDate(
      year: Double(parts.year ?? 1), month: Double(parts.month ?? 1), day: Double(parts.day ?? 1))
  }

  /// The nights between a range's two dates.
  func nights(in range: PMDateRange) -> Int {
    calendar.dateComponents([.day], from: date(range.start), to: date(range.end)).day ?? 0
  }

  /// A moment as the ISO 8601 text RelativeTime and Countdown read.
  static func iso(_ date: Date) -> String {
    date.formatted(.iso8601)
  }

  /// A day as the date-only ISO 8601 text RelativeTime reads as a calendar
  /// date, so it counts whole days from today: "2026-12-05".
  func isoDay(_ date: Date) -> String {
    let parts = calendar.dateComponents([.year, .month, .day], from: date)
    return String(
      format: "%04d-%02d-%02d", parts.year ?? 1, parts.month ?? 1, parts.day ?? 1)
  }

  /// A trip's first and last day: "Sat 5 Dec to Wed 9 Dec".
  func range(from start: Date, nights: Int) -> String {
    let end = calendar.date(byAdding: .day, value: nights, to: start) ?? start
    return "\(plainDay(start)) to \(plainDay(end))"
  }

  /// A day with no comma: "Sat 5 Dec".
  private func plainDay(_ date: Date) -> String {
    let day = style.weekday(.abbreviated)
    return "\(date.formatted(day)) \(shortDayLabel(date))"
  }

  /// What is left until `moment` while more than a day is left: "5 days 16
  /// hours". Nil in the last day and after it, when a Countdown shows the
  /// seconds.
  func daysAndHours(until moment: Date, from now: Date = Date()) -> String? {
    let left = calendar.dateComponents([.day, .hour], from: now, to: moment)
    guard let days = left.day, let hours = left.hour, days >= 1 else { return nil }
    let dayWords = "\(days) \(days == 1 ? "day" : "days")"
    return hours == 0 ? dayWords : "\(dayWords) \(hours) \(hours == 1 ? "hour" : "hours")"
  }

  /// A day as text: "Sat, 5 Dec".
  func dayLabel(_ date: Date) -> String {
    date.formatted(style.weekday(.abbreviated).day().month(.abbreviated))
  }

  /// A day as the few characters a chart's axis has room for: "5 Dec".
  func shortDayLabel(_ date: Date) -> String {
    date.formatted(style.day().month(.abbreviated))
  }

  private var style: Date.FormatStyle {
    var style = Date.FormatStyle()
    style.calendar = calendar
    style.timeZone = calendar.timeZone
    return style
  }
}
