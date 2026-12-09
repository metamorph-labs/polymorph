// The closed sets the data, the queries, the reports and the state name (`apps/analytics/src/logic`
// and `state/state.ts`). Each case's raw value is the key the web app writes, so a stored definition
// reads the same on both.

import Foundation

/// What a measure can be split or filtered by.
enum Dim: String, CaseIterable, Sendable {
  case plan, country, channel, device, feature
}

enum Grain: String, CaseIterable, Sendable {
  case day, week, month
}

/// A range that follows the last day of data.
enum Preset: String, CaseIterable, Sendable {
  case d7 = "7d"
  case d30 = "30d"
  case d90 = "90d"
  case d180 = "180d"
  case m12 = "12m"
  case ytd
}

enum MeasureKey: String, CaseIterable, Sendable {
  case signups
  case activations
  case activationRate
  case activeAccounts
  case featureUses
  case usesPerActive
  case upgrades
  case churned
  case netMrr
  case mrr
}

/// One number about one account.
enum MetricKey: String, CaseIterable, Sendable {
  case uses
  case activeDays
  case features
  case seats
  case mrr
  case tenure
  case daysToActivate
}

/// How a value is written. `text` is a table column of words.
enum ValueUnit: String, CaseIterable, Sendable {
  case count, percent, decimal, money, text
}

enum RuleField: String, CaseIterable, Sendable {
  case plan
  case country
  case channel
  case device
  case feature
  case seats
  case mrr
  case tenure
  case activated
  case churned
}

enum RuleOp: String, CaseIterable, Sendable {
  case `is`, isNot, atLeast, atMost
}

enum ReportKind: String, CaseIterable, Sendable {
  case trend
  case funnel
  case retention
  case breakdown
  case distribution
  case scatter
  case profile
}

enum StepType: String, CaseIterable, Sendable {
  case signup, activate, feature, upgrade
}

enum TrendDisplay: String, CaseIterable, Sendable {
  case line, area, bar
}

enum BreakdownDisplay: String, CaseIterable, Sendable {
  case bars, treemap
}

enum Every: String, CaseIterable, Sendable {
  case week, month
}

enum ScatterGroup: String, CaseIterable, Sendable {
  case none, device, paying
}

enum AxisKey: String, CaseIterable, Sendable {
  case activated
  case paying
  case multiFeature
  case retained
  case weeklyActive
  case handheld
}

enum Match: String, CaseIterable, Sendable {
  case all, any
}

enum AnnotationKind: String, CaseIterable, Sendable {
  case launch, incident, campaign, note
}

enum Density: String, CaseIterable, Sendable {
  case system, compact, standard, comfortable
}

/// How long a page waits on its first visit.
enum LoadSpeed: String, CaseIterable, Sendable {
  case off, normal, slow

  var millis: Int {
    switch self {
    case .off: 0
    case .normal: 550
    case .slow: 2600
    }
  }
}

/// Light, dark, or the device's.
enum ModeChoice: String, CaseIterable, Sendable {
  case system, light, dark
}

enum Currency: String, CaseIterable, Sendable {
  case usd = "USD"
  case eur = "EUR"
  case gbp = "GBP"
  case jpy = "JPY"
}

enum NumberLocale: String, CaseIterable, Sendable {
  case enUS = "en-US"
  case enGB = "en-GB"
  case deDE = "de-DE"
  case frFR = "fr-FR"
  case enIN = "en-IN"
}

/// The day a week starts on, as `Date` counts: 0 is Sunday.
enum WeekStart: Int, CaseIterable, Sendable {
  case monday = 1
  case sunday = 0
  case saturday = 6

  var day: Int { rawValue }

  /// The key the web writes: the day as text.
  var value: String { String(rawValue) }

  static func of(_ day: Int) -> WeekStart? { WeekStart(rawValue: day) }
}
