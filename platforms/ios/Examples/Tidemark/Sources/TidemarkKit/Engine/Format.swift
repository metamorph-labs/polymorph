// How the workspace writes numbers, money and dates (`apps/analytics/src/format.ts`). Settings
// changes each. The web writes with `Intl`; this file writes with Foundation's formatters, each
// given the locale the preferences name, never the device's.

import Foundation

struct Zone: Hashable, Sendable {
  let key: String
  let label: String
  /// Minutes ahead of UTC. The demo's zones keep one offset all year.
  let offset: Int
}

struct Preferences: Hashable, Sendable {
  var weekStart: WeekStart = .monday
  var currency: Currency = .usd
  var locale: NumberLocale = .enUS
  var zone: String = "utc"
}

/// How a chart writes the numbers on its axis and in its readout, as the chart members take it.
struct ChartFormat: Hashable, Sendable {
  enum Style: Sendable {
    case percent, currency, decimal, compact
  }

  var style: Style
  /// The ISO code, for `currency`.
  var currency: String? = nil
  var maximumFractionDigits: Int? = nil
}

enum Formats {
  static let zones = [
    Zone(key: "utc", label: "UTC", offset: 0),
    Zone(key: "bogota", label: "Bogotá (UTC−5)", offset: -300),
    Zone(key: "lagos", label: "Lagos (UTC+1)", offset: 60),
    Zone(key: "kolkata", label: "Kolkata (UTC+5:30)", offset: 330),
    Zone(key: "tokyo", label: "Tokyo (UTC+9)", offset: 540),
    Zone(key: "brisbane", label: "Brisbane (UTC+10)", offset: 600),
  ]

  /// What one US dollar is in each currency. Fixed: the demo calls no exchange.
  static func rate(_ currency: Currency) -> Double {
    switch currency {
    case .usd: 1.0
    case .eur: 0.92
    case .gbp: 0.79
    case .jpy: 151.0
    }
  }

  static func zoneOffset(_ zone: String) -> Int { zones.first { $0.key == zone }?.offset ?? 0 }

  static func locale(_ locale: NumberLocale) -> Locale { Locale(identifier: locale.rawValue) }
}

private let dash = "–"

/// A workspace's way of writing values. Foundation's formatters are safe to use from more than one
/// thread once they are set up, and nothing here changes after `init`.
final class Format: @unchecked Sendable {
  let preferences: Preferences
  let locale: NumberLocale
  let currency: Currency

  /// Multiplies a US dollar amount into the workspace's currency.
  let rate: Double

  private let foundationLocale: Locale
  private let whole: NumberFormatter
  private let decimal: NumberFormatter
  private let oneDigit: NumberFormatter
  private let money: NumberFormatter
  private let percents: [NumberFormatter]
  /// What the currency format writes around a number: `$` before, or ` €` after.
  private let moneyAround: (before: String, after: String)
  private let fullDate: DateFormatter
  private let shortDate: DateFormatter
  private let monthDate: DateFormatter

  init(_ preferences: Preferences) {
    self.preferences = preferences
    locale = preferences.locale
    currency = preferences.currency
    rate = Formats.rate(currency)
    let foundationLocale = Formats.locale(locale)
    self.foundationLocale = foundationLocale

    func number(_ min: Int, _ max: Int) -> NumberFormatter {
      let formatter = NumberFormatter()
      formatter.locale = foundationLocale
      formatter.numberStyle = .decimal
      formatter.minimumFractionDigits = min
      formatter.maximumFractionDigits = max
      formatter.roundingMode = .halfUp
      return formatter
    }
    whole = number(0, 0)
    decimal = number(2, 2)
    oneDigit = number(0, 1)

    let money = NumberFormatter()
    money.locale = foundationLocale
    money.numberStyle = .currency
    money.currencyCode = currency.rawValue
    money.minimumFractionDigits = 0
    money.maximumFractionDigits = 0
    money.roundingMode = .halfUp
    self.money = money
    let sample = money.string(from: 7) ?? "7"
    let seven = sample.firstIndex(of: "7") ?? sample.startIndex
    moneyAround = (String(sample[..<seven]), String(sample[sample.index(after: seven)...]))

    percents = (0...3).map { digits in
      let formatter = NumberFormatter()
      formatter.locale = foundationLocale
      formatter.numberStyle = .percent
      formatter.minimumFractionDigits = 0
      formatter.maximumFractionDigits = digits
      formatter.roundingMode = .halfUp
      return formatter
    }

    func date(_ pattern: String) -> DateFormatter {
      let formatter = DateFormatter()
      formatter.locale = foundationLocale
      formatter.timeZone = TimeZone(secondsFromGMT: 0)
      formatter.calendar = Calendar(identifier: .gregorian)
      formatter.dateFormat = pattern
      return formatter
    }
    let patterns: (full: String, short: String, month: String) =
      switch locale {
      case .enUS: ("MMM d, yyyy", "MMM d", "MMM yyyy")
      case .deDE: ("d. MMM yyyy", "d. MMM", "MMM yyyy")
      default: ("d MMM yyyy", "d MMM", "MMM yyyy")
      }
    fullDate = date(patterns.full)
    shortDate = date(patterns.short)
    monthDate = date(patterns.month)
  }

  private func write(_ formatter: NumberFormatter, _ value: Double) -> String {
    formatter.string(from: NSNumber(value: value)) ?? ""
  }

  private func percentOf(_ digits: Int) -> NumberFormatter { percents[max(0, min(3, digits))] }

  /// A number in the locale's short form: `148.6K`, `1,3 Mio.`, `1.5L`.
  private func compact(_ value: Double) -> String {
    let size = abs(value)
    let steps: [(scale: Double, suffix: String)] =
      switch locale {
      case .enUS, .enGB: [(1e12, "T"), (1e9, "B"), (1e6, "M"), (1e3, "K")]
      case .enIN: [(1e7, "Cr"), (1e5, "L"), (1e3, "K")]
      case .deDE: [(1e9, " Mrd."), (1e6, " Mio.")]
      case .frFR: [(1e9, " Md"), (1e6, " M"), (1e3, " k")]
      }
    for step in steps where size >= step.scale {
      return write(oneDigit, value / step.scale) + step.suffix
    }
    return write(whole, value)
  }

  // A number that rounds to nothing is written without a sign: `-0.00` reads as a mistake.
  private func fraction(_ value: Double) -> String {
    let rounded = jsRound(value * 100) / 100
    return write(decimal, rounded == 0 ? 0 : rounded)
  }

  /// A share from 0 to 1 as a percentage.
  func percent(_ ratio: Double?, digits: Int = 1) -> String {
    guard let ratio else { return dash }
    return write(percentOf(digits), ratio)
  }

  /// A value in its unit, in full. Nil reads as a dash.
  func value(_ value: Double?, _ unit: ValueUnit) -> String {
    guard let value else { return dash }
    switch unit {
    case .percent: return percent(value)
    case .money: return write(money, value)
    case .decimal: return fraction(value)
    default: return write(whole, value)
    }
  }

  /// A value in its unit, short enough for a stat: `148.6K`.
  func short(_ value: Double?, _ unit: ValueUnit) -> String {
    guard let value else { return dash }
    switch unit {
    case .percent:
      return percent(value)
    case .money:
      if abs(value) < 10_000 { return write(money, value) }
      return (value < 0 ? money.minusSign : "") + moneyAround.before + compact(abs(value)) + moneyAround.after
    case .decimal:
      return fraction(value)
    default:
      return abs(value) < 10_000 ? write(whole, value) : compact(value)
    }
  }

  /// A change as a signed percentage, `+12.4%`. A change that rounds to nothing has no sign.
  func change(_ ratio: Double) -> String {
    let text = write(percentOf(1), abs(ratio))
    let zero = write(percentOf(1), 0)
    if text == zero { return text }
    return ratio > 0 ? "+" + text : percentOf(1).minusSign + text
  }

  private func at(_ day: Int) -> Date { Date(timeIntervalSince1970: Double(day) * 86_400) }

  /// A day in words: `4 Aug 2026`.
  func day(_ day: Int) -> String { fullDate.string(from: at(day)) }

  /// A day and its month, without the year: `4 Aug`.
  func shortDay(_ day: Int) -> String { shortDate.string(from: at(day)) }

  /// A bucket by its first day: a day, `Week of 3 Aug`, or `Aug 2026`.
  func bucket(_ day: Int, _ grain: Grain) -> String {
    switch grain {
    case .month: monthDate.string(from: at(day))
    case .week: Words.Report.weekOf(shortDate.string(from: at(day)))
    case .day: fullDate.string(from: at(day))
    }
  }

  /// A range of days in words.
  func range(_ start: Int, _ end: Int) -> String { "\(day(start)) to \(day(end))" }

  /// The chart format for a unit.
  func chart(_ unit: ValueUnit) -> ChartFormat {
    switch unit {
    case .percent: ChartFormat(style: .percent, maximumFractionDigits: 0)
    case .money: ChartFormat(style: .currency, currency: currency.rawValue, maximumFractionDigits: 0)
    case .decimal: ChartFormat(style: .decimal, maximumFractionDigits: 2)
    default: ChartFormat(style: .compact)
    }
  }
}
