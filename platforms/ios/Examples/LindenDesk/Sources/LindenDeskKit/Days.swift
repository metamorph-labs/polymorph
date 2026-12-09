// Days, weeks and months as the clinics count them. A day is an ISO string
// (`2026-12-09`) and a time is a minute of that day on the clinics' clock, so
// a visit at 09:30 is at 09:30 whatever zone the phone is in. Calendar
// arithmetic counts whole days and never goes through seconds, so a day that
// is 23 or 25 hours long is still one day. An instant is worked out only where
// two clocks meet: now, and the length of a day the clocks change on.

import Foundation

enum Days {
  /// The zone every clinic keeps.
  static let zone = TimeZone(identifier: "Europe/London")!

  // MARK: Days as numbers

  /// The days since 1970-01-01 of an ISO day.
  static func number(_ day: String) -> Int {
    let parts = day.split(separator: "-").compactMap { Int($0) }
    guard parts.count == 3 else { return 0 }
    return fromCivil(year: parts[0], month: parts[1], day: parts[2])
  }

  /// The ISO day of a count of days since 1970-01-01.
  static func day(_ number: Int) -> String {
    let (year, month, day) = toCivil(number)
    return String(format: "%04d-%02d-%02d", year, month, day)
  }

  // Howard Hinnant's days-from-civil and civil-from-days, on the proleptic Gregorian calendar.
  private static func fromCivil(year: Int, month: Int, day: Int) -> Int {
    let y = month <= 2 ? year - 1 : year
    let era = (y >= 0 ? y : y - 399) / 400
    let yoe = y - era * 400
    let mp = (month + 9) % 12
    let doy = (153 * mp + 2) / 5 + day - 1
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy
    return era * 146097 + doe - 719468
  }

  private static func toCivil(_ number: Int) -> (Int, Int, Int) {
    let z = number + 719468
    let era = (z >= 0 ? z : z - 146096) / 146097
    let doe = z - era * 146097
    let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100)
    let mp = (5 * doy + 2) / 153
    let day = doy - (153 * mp + 2) / 5 + 1
    let month = mp < 10 ? mp + 3 : mp - 9
    return (yoe + era * 400 + (month <= 2 ? 1 : 0), month, day)
  }

  // MARK: Arithmetic

  static func add(_ day: String, _ days: Int) -> String {
    Self.day(number(day) + days)
  }

  /// Whole days from `from` to `to`, negative when `to` is earlier.
  static func between(_ from: String, _ to: String) -> Int {
    number(to) - number(from)
  }

  /// The weekday, Sunday 0.
  static func weekday(_ day: String) -> Int {
    // 1970-01-01 was a Thursday.
    ((number(day) % 7) + 7 + 4) % 7
  }

  /// The month a day is in, as `YYYY-MM`.
  static func month(of day: String) -> String {
    String(day.prefix(7))
  }

  static func addMonths(_ month: String, _ months: Int) -> String {
    let parts = month.split(separator: "-").compactMap { Int($0) }
    guard parts.count == 2 else { return month }
    let index = parts[0] * 12 + (parts[1] - 1) + months
    return String(format: "%04d-%02d", index / 12, index % 12 + 1)
  }

  static func daysInMonth(_ month: String) -> Int {
    between("\(month)-01", "\(addMonths(month, 1))-01")
  }

  /// Every day of a month, in order.
  static func monthDays(_ month: String) -> [String] {
    (0..<daysInMonth(month)).map { add("\(month)-01", $0) }
  }

  /// The first day of the week a day is in, for a week that starts on `first`.
  static func startOfWeek(_ day: String, first: Int) -> String {
    add(day, -((weekday(day) - first + 7) % 7))
  }

  /// The seven days of the week a day is in.
  static func week(_ day: String, first: Int) -> [String] {
    let start = startOfWeek(day, first: first)
    return (0..<7).map { add(start, $0) }
  }

  /// A month as whole weeks, each seven days, the first and last holding days of the months beside it.
  static func monthWeeks(_ month: String, first: Int) -> [[String]] {
    let last = add("\(month)-01", daysInMonth(month) - 1)
    var weeks: [[String]] = []
    var start = startOfWeek("\(month)-01", first: first)
    while start <= last {
      weeks.append(week(start, first: first))
      start = add(start, 7)
    }
    return weeks
  }

  /// A whole number of years between a date of birth and a day.
  static func age(born: String, on day: String) -> Int {
    let b = born.split(separator: "-").compactMap { Int($0) }
    let d = day.split(separator: "-").compactMap { Int($0) }
    guard b.count == 3, d.count == 3 else { return 0 }
    let had = d[1] > b[1] || (d[1] == b[1] && d[2] >= b[2])
    return d[0] - b[0] - (had ? 0 : 1)
  }

  /// Whether two spans of one day share a minute.
  static func overlaps(_ aStart: Int, _ aEnd: Int, _ bStart: Int, _ bEnd: Int) -> Bool {
    aStart < bEnd && bStart < aEnd
  }

  // MARK: Instants

  private static var calendar: Calendar = {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = zone
    return calendar
  }()

  /// The instant of a minute of a day on the clinics' clock. A wall time the
  /// clocks skip is read as the time after the change, as the web's date
  /// library does.
  static func instant(_ day: String, _ minute: Int) -> Date {
    let parts = day.split(separator: "-").compactMap { Int($0) }
    var components = DateComponents()
    components.year = parts[0]
    components.month = parts[1]
    components.day = parts[2]
    components.hour = minute / 60
    components.minute = minute % 60
    return calendar.date(from: components) ?? Date(timeIntervalSince1970: 0)
  }

  /// The clinics' day and minute at an instant.
  static func clinicTime(_ instant: Date) -> (day: String, minute: Int) {
    let c = calendar.dateComponents([.year, .month, .day, .hour, .minute], from: instant)
    let day = String(format: "%04d-%02d-%02d", c.year ?? 1970, c.month ?? 1, c.day ?? 1)
    return (day, (c.hour ?? 0) * 60 + (c.minute ?? 0))
  }

  /// An instant as JavaScript's `toISOString` writes it, which the seed's history uses.
  static func iso(_ instant: Date) -> String {
    isoFormatter.string(from: instant)
  }

  static func date(iso: String) -> Date? {
    isoFormatter.date(from: iso)
  }

  private static let isoFormatter: ISO8601DateFormatter = {
    let formatter = ISO8601DateFormatter()
    formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    formatter.timeZone = TimeZone(identifier: "UTC")
    return formatter
  }()

  /// How many minutes a day lasts on the clinics' clock: 1440, or 1380 and 1500 when clocks change.
  static func length(_ day: String) -> Int {
    Int(instant(add(day, 1), 0).timeIntervalSince(instant(day, 0)) / 60)
  }

  /// The clock change on a day: whether the clocks go back, and the minute they move at.
  static func clockChange(_ day: String) -> (back: Bool, at: Int)? {
    let length = length(day)
    guard length != 1440 else { return nil }
    for hour in 0..<23 {
      let here = zone.secondsFromGMT(for: instant(day, hour * 60))
      let next = zone.secondsFromGMT(for: instant(day, (hour + 1) * 60))
      if here != next { return (length > 1440, (hour + 1) * 60) }
    }
    return (length > 1440, 0)
  }
}
