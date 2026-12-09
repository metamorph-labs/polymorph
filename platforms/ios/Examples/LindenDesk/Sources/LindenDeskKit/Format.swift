// How times, days, money and names are written, in the region and the clock
// the person chose in Settings (`apps/scheduler/src/format.ts`). Days and
// minutes are the clinics' own, so they are formatted in UTC from their parts
// and never shift with the phone's zone.

import Foundation

enum Region: String, Codable, Sendable, CaseIterable {
  case gb = "en-GB"
  case us = "en-US"
}

enum ClockChoice: String, Codable, Sendable, CaseIterable {
  case region
  case twelve = "12"
  case twentyFour = "24"
}

enum WeekStartChoice: String, Codable, Sendable, CaseIterable {
  case region
  case monday = "1"
  case sunday = "0"
  case saturday = "6"
}

struct Format: Sendable {
  let region: Region
  let hourCycle: Int
  /// The weekday a week starts on, Sunday 0.
  let firstDay: Int

  init(region: Region = .gb, clock: ClockChoice = .region, weekStart: WeekStartChoice = .region) {
    self.region = region
    switch clock {
    case .region: hourCycle = region == .us ? 12 : 24
    case .twelve: hourCycle = 12
    case .twentyFour: hourCycle = 24
    }
    switch weekStart {
    case .region: firstDay = region == .us ? 0 : 1
    default: firstDay = Int(weekStart.rawValue) ?? 1
    }
  }

  var locale: Locale { Locale(identifier: region.rawValue) }

  private static let utc = TimeZone(identifier: "UTC")!

  private func formatter(_ template: String) -> DateFormatter {
    let formatter = DateFormatter()
    formatter.locale = locale
    formatter.timeZone = Self.utc
    formatter.setLocalizedDateFormatFromTemplate(template)
    return formatter
  }

  private func utcDate(_ day: String) -> Date {
    Date(timeIntervalSince1970: Double(Days.number(day)) * 86_400)
  }

  private func two(_ value: Int) -> String { value < 10 ? "0\(value)" : "\(value)" }

  /// A minute of the day: "09:30", or "9:30 am".
  func time(_ minute: Int) -> String {
    let hour = minute / 60
    let past = minute % 60
    if hourCycle == 24 { return "\(two(hour)):\(two(past))" }
    let suffix = hour < 12 || hour == 24 ? (region == .us ? "AM" : "am") : (region == .us ? "PM" : "pm")
    return "\(hour % 12 == 0 ? 12 : hour % 12):\(two(past)) \(suffix)"
  }

  /// "09:30 – 09:45".
  func span(_ start: Int, _ minutes: Int) -> String {
    "\(time(start)) – \(time(start + minutes))"
  }

  /// A shift's hours in brief: "08–16:30", or "8am–4:30pm".
  func brief(_ start: Int, _ end: Int) -> String {
    func one(_ minute: Int) -> String {
      let hour = minute / 60
      let past = minute % 60
      if hourCycle == 24 { return past == 0 ? two(hour) : "\(two(hour)):\(two(past))" }
      return "\(hour % 12 == 0 ? 12 : hour % 12)\(past == 0 ? "" : ":\(two(past))")\(hour < 12 ? "am" : "pm")"
    }
    return "\(one(start))–\(one(end))"
  }

  /// "Wed 9 Dec", with the year when it is not today's.
  func day(_ day: String, today: String? = nil) -> String {
    let short = formatter("EEEdMMM").string(from: utcDate(day))
    guard let today, day.prefix(4) != today.prefix(4) else { return short }
    return region == .us ? "\(short), \(day.prefix(4))" : "\(short) \(day.prefix(4))"
  }

  /// "Wednesday 9 December 2026".
  func longDay(_ day: String) -> String {
    let formatter = DateFormatter()
    formatter.locale = locale
    formatter.timeZone = Self.utc
    formatter.dateStyle = .full
    return formatter.string(from: utcDate(day))
  }

  /// "9 Dec 2026".
  func date(_ day: String) -> String {
    let formatter = DateFormatter()
    formatter.locale = locale
    formatter.timeZone = Self.utc
    formatter.dateStyle = .medium
    return formatter.string(from: utcDate(day))
  }

  /// "December 2026".
  func month(_ month: String) -> String {
    formatter("MMMMyyyy").string(from: utcDate("\(month)-01"))
  }

  /// A weekday's name, Sunday 0: "Wed", or "Wednesday".
  func weekday(_ weekday: Int, long: Bool = false) -> String {
    // 4 January 2026 is a Sunday.
    formatter(long ? "EEEE" : "EEE").string(from: utcDate(Days.add("2026-01-04", weekday)))
  }

  func money(_ pence: Int) -> String {
    let formatter = NumberFormatter()
    formatter.locale = locale
    formatter.numberStyle = .currency
    formatter.currencyCode = "GBP"
    return formatter.string(from: NSNumber(value: Double(pence) / 100)) ?? "£\(pence / 100)"
  }

  func percent(_ share: Double) -> String {
    "\(Int((share * 100).rounded()))%"
  }

  /// An instant on the clinics' clock: "9 Dec 2026, 09:30".
  func moment(_ iso: String) -> String {
    guard let instant = Days.date(iso: iso) else { return iso }
    let at = Days.clinicTime(instant)
    return "\(date(at.day)), \(time(at.minute))"
  }

  /// A length of time: "15 min", "1 h", "1 h 30 min".
  static func duration(_ minutes: Int) -> String {
    let hours = minutes / 60
    let rest = minutes % 60
    if hours == 0 { return "\(rest) min" }
    return rest == 0 ? "\(hours) h" : "\(hours) h \(rest) min"
  }

  /// A UK number as people read it: "+44 7700 900554".
  static func phone(_ phone: String) -> String {
    guard phone.hasPrefix("+44"), phone.count == 13 else { return phone }
    let digits = Array(phone.dropFirst(3))
    return "+44 \(String(digits[0..<4])) \(String(digits[4...]))"
  }

  /// A person's first name, without their title: "Tomas" for "Dr Tomas Adeyemi".
  static func firstName(_ name: String) -> String {
    name.split(separator: " ").first { $0 != "Dr" }.map(String.init) ?? name
  }
}
