// Days, ranges and buckets (`apps/analytics/src/logic/time.ts`). A day is a whole number of days
// since 1 January 1970, in the workspace's time zone, so two days are compared and subtracted as
// numbers. An event carries its minute in UTC, and the zone's offset decides which day it falls on.
// The calendar is the proleptic Gregorian one, worked out in integers, so no calendar object or
// device setting takes part.

import Foundation

let dayMinutes = 1440
let dayMs = 86_400_000

/// A range of days, both ends included.
struct DayRange: Hashable, Sendable {
  var start: Int
  var end: Int

  init(_ start: Int, _ end: Int) {
    self.start = start
    self.end = end
  }

  var length: Int { end - start + 1 }
}

/// A range as a report keeps it: a preset that follows the last day of data, or two dates.
enum RangeChoice: Hashable, Sendable {
  case of(Preset)
  case dates(start: String, end: String)
}

/// A whole number divided by a positive one, rounded down.
func floorDiv(_ value: Int, _ by: Int) -> Int {
  let quotient = value / by
  return (value % by != 0 && (value < 0) != (by < 0)) ? quotient - 1 : quotient
}

/// The remainder of a division rounded down: never negative for a positive divisor.
func floorMod(_ value: Int, _ by: Int) -> Int {
  value - floorDiv(value, by) * by
}

enum Time {
  /// The day a calendar date falls on: `month` from 1 to 12, `day` from 1.
  static func dayOf(year: Int, month: Int, day: Int) -> Int {
    let y = month <= 2 ? year - 1 : year
    let era = floorDiv(y, 400)
    let yearOfEra = y - era * 400
    let monthFromMarch = month > 2 ? month - 3 : month + 9
    let dayOfYear = (153 * monthFromMarch + 2) / 5 + day - 1
    let dayOfEra = yearOfEra * 365 + yearOfEra / 4 - yearOfEra / 100 + dayOfYear
    return era * 146_097 + dayOfEra - 719_468
  }

  /// A day as its year, month (1 to 12) and day of the month.
  static func civil(_ day: Int) -> (year: Int, month: Int, day: Int) {
    let z = day + 719_468
    let era = floorDiv(z, 146_097)
    let dayOfEra = z - era * 146_097
    let yearOfEra = (dayOfEra - dayOfEra / 1460 + dayOfEra / 36524 - dayOfEra / 146_096) / 365
    let dayOfYear = dayOfEra - (365 * yearOfEra + yearOfEra / 4 - yearOfEra / 100)
    let monthFromMarch = (5 * dayOfYear + 2) / 153
    let dayOfMonth = dayOfYear - (153 * monthFromMarch + 2) / 5 + 1
    let month = monthFromMarch < 10 ? monthFromMarch + 3 : monthFromMarch - 9
    let year = yearOfEra + era * 400 + (month <= 2 ? 1 : 0)
    return (year, month, dayOfMonth)
  }

  /// The day a UTC millisecond falls on, in UTC.
  static func dayOfMs(_ ms: Int) -> Int { floorDiv(ms, dayMs) }

  /// The day a UTC minute falls on in a zone `offset` minutes ahead of UTC.
  static func dayOfMinute(_ minute: Int, _ offset: Int) -> Int { floorDiv(minute + offset, dayMinutes) }

  /// A day as a calendar date, `2026-08-04`.
  static func isoOfDay(_ day: Int) -> String {
    let date = civil(day)
    return "\(pad(date.year, 4))-\(pad(date.month, 2))-\(pad(date.day, 2))"
  }

  private static func pad(_ value: Int, _ width: Int) -> String {
    let digits = String(abs(value))
    let padded = String(repeating: "0", count: max(0, width - digits.count)) + digits
    return value < 0 ? "-" + padded : padded
  }

  /// The day a calendar date names, or nil when the text is not one. A month or day past its end
  /// rolls over, as `Date.UTC` does.
  static func dayOfIso(_ iso: String) -> Int? {
    let units = Array(iso.utf8.prefix(10))
    guard units.count == 10 else { return nil }
    func digit(_ at: Int) -> Int? {
      let unit = units[at]
      return unit >= 48 && unit <= 57 ? Int(unit) - 48 : nil
    }
    guard units[4] == 45, units[7] == 45 else { return nil }
    var parts = [0, 0, 0]
    for (part, positions) in [[0, 1, 2, 3], [5, 6], [8, 9]].enumerated() {
      for at in positions {
        guard let value = digit(at) else { return nil }
        parts[part] = parts[part] * 10 + value
      }
    }
    let months = parts[1] - 1
    let year = parts[0] + floorDiv(months, 12)
    return dayOf(year: year, month: floorMod(months, 12) + 1, day: 1) + parts[2] - 1
  }

  /// The day of the week, 0 for Sunday. 1 January 1970 was a Thursday.
  static func weekdayOf(_ day: Int) -> Int { ((day + 4) % 7 + 7) % 7 }

  /// The first day of the week a day is in.
  static func weekOf(_ day: Int, _ weekStart: WeekStart) -> Int {
    day - (weekdayOf(day) - weekStart.day + 7) % 7
  }

  /// The first day of the month a day is in.
  static func monthOf(_ day: Int) -> Int {
    let date = civil(day)
    return day - date.day + 1
  }

  /// The first day of the month `count` months after the month a day is in.
  static func addMonths(_ day: Int, _ count: Int) -> Int {
    let date = civil(day)
    let months = date.month - 1 + count
    return dayOf(year: date.year + floorDiv(months, 12), month: floorMod(months, 12) + 1, day: 1)
  }

  /// The day of the year, counted from 0.
  static func dayOfYear(_ day: Int) -> Int {
    day - dayOf(year: civil(day).year, month: 1, day: 1)
  }

  static func yearOf(_ day: Int) -> Int { civil(day).year }

  /// The first day of the bucket a day is in.
  static func bucketOf(_ day: Int, _ grain: Grain, _ weekStart: WeekStart) -> Int {
    switch grain {
    case .day: day
    case .week: weekOf(day, weekStart)
    case .month: monthOf(day)
    }
  }

  /// The first day of the bucket after the one that starts on `start`.
  static func nextBucket(_ start: Int, _ grain: Grain) -> Int {
    switch grain {
    case .day: start + 1
    case .week: start + 7
    case .month: addMonths(start, 1)
    }
  }

  /// The buckets a range touches, each by its first day. The first and the last may reach past
  /// the range.
  static func bucketsOf(_ range: DayRange, _ grain: Grain, _ weekStart: WeekStart) -> [Int] {
    var buckets: [Int] = []
    var start = bucketOf(range.start, grain, weekStart)
    while start <= range.end {
      buckets.append(start)
      start = nextBucket(start, grain)
    }
    return buckets
  }

  /// The range of the same length that ends the day before a range starts.
  static func previousRange(_ range: DayRange) -> DayRange {
    DayRange(range.start - range.length, range.start - 1)
  }

  private static func presetDays(_ preset: Preset) -> Int {
    switch preset {
    case .d7: 7
    case .d30: 30
    case .d90: 90
    case .d180: 180
    case .m12: 365
    case .ytd: 0
    }
  }

  /// The days a choice names. `last` is the last day that has data.
  static func resolveRange(_ choice: RangeChoice, _ last: Int) -> DayRange {
    switch choice {
    case .of(let preset):
      if preset == .ytd { return DayRange(dayOf(year: yearOf(last), month: 1, day: 1), last) }
      return DayRange(last - presetDays(preset) + 1, last)
    case .dates(let startText, let endText):
      let start = dayOfIso(startText) ?? last
      let end = dayOfIso(endText) ?? last
      return start <= end ? DayRange(start, end) : DayRange(end, start)
    }
  }

  /// The grain a range reads best at: a point a day up to two months, then weeks, then months.
  static func grainFor(_ range: DayRange) -> Grain {
    if range.length <= 62 { return .day }
    if range.length <= 270 { return .week }
    return .month
  }

  /// A day moved by whole months, keeping its day of the month where the month has it.
  static func shiftMonths(_ day: Int, _ count: Int) -> Int {
    let first = addMonths(day, count)
    let last = addMonths(day, count + 1) - 1
    return min(first + civil(day).day - 1, last)
  }

  /// The period a trend is compared with. By day it is the days just before. By week or month it
  /// is moved back by whole weeks or months, so each bucket is compared with a bucket of the same
  /// shape.
  static func comparisonRange(_ range: DayRange, _ grain: Grain) -> DayRange {
    switch grain {
    case .day:
      return previousRange(range)
    case .week:
      let shift = Int((Double(range.length) / 7).rounded(.up)) * 7
      return DayRange(range.start - shift, range.end - shift)
    case .month:
      let start = civil(range.start)
      let end = civil(range.end)
      let months = (end.year - start.year) * 12 + end.month - start.month + 1
      return DayRange(shiftMonths(range.start, -months), shiftMonths(range.end, -months))
    }
  }
}
