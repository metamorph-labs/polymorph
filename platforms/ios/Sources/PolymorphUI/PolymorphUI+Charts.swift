// The chart members' shared parts (`docs/charts.md`): the rows and their
// cells, the colours a series takes from the pairing's chart roles, the
// formatting every printed value goes through, the scale arithmetic Swift
// Charts does not do the web's way, the frame with its three states, the
// legend, the readout, the table twin, the axes, the annotations, the reading
// position a person walks, and the polar geometry RadarChart draws with.
//
// Swift Charts draws the marks, the axes and their gridlines, and lays out the
// plot. What it computes differently from the web's engine is ported here from
// `packages/engine/src/charts/`, so a chart on iOS shows the same numbers as on
// the web: the series' slots (`series.ts`), the stacks (`stackSegments`), the
// nice'd domains and their ticks (d3's `ticks` and `nice`), the histogram's
// bins (`binSample`), the heatmap's quantisation (`binOf`, `signedBinOf`), the
// funnel's shares, steps and fitting (`funnel-chart.ts`, with `thinLabels` and
// `estimateTextWidth`), the treemap's squarified tiling, gaps, targets and
// plates (`treemap.ts`) and the sentences (`format.ts`, `messages.ts`).

import Charts
import PolymorphTokens
import SwiftUI

// MARK: - Rows

/// A chart row's cell, written as a literal: `["channel": "Email", "tickets": 214]`.
extension PMChartValue: ExpressibleByStringLiteral, ExpressibleByIntegerLiteral,
  ExpressibleByFloatLiteral
{
  public init(stringLiteral value: String) { self = .text(value) }
  public init(integerLiteral value: Int) { self = .number(Double(value)) }
  public init(floatLiteral value: Double) { self = .number(value) }
}

extension PMChartValue {
  /// The cell as a measure; `nil` for text and for a value that is not finite.
  var measure: Double? {
    if case .number(let value) = self, value.isFinite { return value }
    return nil
  }

  /// The cell as written: text as it is, a number in the shortest form that
  /// reads it back, as JavaScript's `String(n)` does.
  var written: String {
    switch self {
    case .text(let text): text
    case .number(let value):
      value.rounded() == value && abs(value) < 1e15 ? String(Int(value)) : String(value)
    }
  }
}

/// A chart row, the web's `ChartDatum`: each field a cell, `nil` a gap.
typealias PMChartRow = [String: PMChartValue?]

extension Dictionary where Key == String, Value == PMChartValue? {
  /// The cell at `key`; `nil` when the row has no such field or it is a gap.
  func pmCell(_ key: String) -> PMChartValue? { self[key] ?? nil }

  /// The measure at `key`; `nil` for a gap, which is never a zero.
  func pmMeasure(_ key: String) -> Double? { pmCell(key)?.measure }
}

// MARK: - Measures

/// The chart recipes' and the chart engine's numbers, which no pairing varies:
/// the web writes them as literals, so they are `PMRecipe`'s, read from there.
enum PMChartMetrics {
  /// A line's stroke, a band's edge and a polygon's (`line-chart.md`): 2px.
  static let stroke = PMRecipe.chartStroke
  /// A hairline: a gridline, the zero rule, an annotation (`bar-chart.md`).
  static let hairline = PMRecipe.chartHairline
  /// The surface gap between touching marks, never a stroke: 2px.
  static let gap = PMRecipe.chartGap
  /// A marker's radius, `MARKER_RADIUS`: an 8px dot.
  static let marker = PMRecipe.chartMarker
  static var markerDiameter: CGFloat { marker * 2 }
  /// The gap between a line's endpoint marker and its end label, `END_LABEL_GAP`.
  static let endLabelGap = PMRecipe.chartEndLabelGap
  /// The gap between a reference line and its label, `RULE_LABEL_GAP`.
  static let ruleLabelGap = PMRecipe.chartRuleLabelGap
  /// Sparkline's end dot's radius (`sparkline.md`): a 6-point dot on the current value.
  static let endDot = PMRecipe.chartEndDot
  /// The surface ring around a marker, and its width while it is read.
  static let ring = PMRecipe.chartRing
  static let ringActive = PMRecipe.chartRingActive
  /// The data end's rounding, `BAR_END_RADIUS`.
  static let barEnd = PMRecipe.chartBarEnd
  /// The least hit area of a mark, `HIT_TARGET_MIN`, and a bubble's largest diameter.
  static let hitMinimum = PMRecipe.chartHitMinimum
  /// The dash of a reference line (`bar-chart.md`): 4 on, 4 off.
  static let dash: [CGFloat] = [PMRecipe.chartDash, PMRecipe.chartDash]
  /// A wash under a line or a band, in the series' paint.
  static let wash = PMRecipe.chartWash
  /// An annotation band's wash in `chart.other`.
  static let bandWash = PMRecipe.chartBandWash
  /// The opacity a mark eases to while another is read.
  static let lift = PMRecipe.chartLift
  /// The opacity of the previous frame while it refetches.
  static let refetch = PMRecipe.chartRefetch
  /// The share of a band a bar group may take; the rest, the engine's inner
  /// padding, stays empty.
  static var bandFill: CGFloat { 1 - PMRecipe.chartBandPadding }

  /// The frame's height (`chart-frame.module.css`): `PMRecipe.chartHeight…`
  /// `space-10` steps and one `space-8`, `space-7` or `space-8` more, which
  /// density scales.
  static func height(_ size: PMControlSize, _ space: PMSpace) -> CGFloat {
    switch size {
    case .sm: space.s10 * PMRecipe.chartHeightSm + space.s8
    case .md: space.s10 * PMRecipe.chartHeightMd + space.s7
    case .lg: space.s10 * PMRecipe.chartHeightLg + space.s8
    }
  }
}

// MARK: - Paint

/// A series as the chart paints it: the engine's `ResolvedSeries`.
struct PMChartPaint: Identifiable {
  let key: String
  let label: String
  var paint: PMDynamicColor
  let slot: PMChartSlot?
  let tone: PMSeriesTone?
  let icon: PMIconRole?
  /// Past the eighth seat, drawn in `chart.other`.
  let folded: Bool

  var id: String { key }
}

/// The pairing's chart roles, by the names the grammar uses.
enum PMChartPalette {
  static func slot(_ slot: PMChartSlot, _ chart: PMChart) -> PMDynamicColor {
    switch slot {
    case .slot1: chart.chart1
    case .slot2: chart.chart2
    case .slot3: chart.chart3
    case .slot4: chart.chart4
    case .slot5: chart.chart5
    case .slot6: chart.chart6
    case .slot7: chart.chart7
    case .slot8: chart.chart8
    }
  }

  /// A status-toned series takes the status family's solid fill.
  static func tone(_ tone: PMSeriesTone, _ colors: PMColors) -> PMDynamicColor {
    switch tone {
    case .success: colors.successSolid
    case .danger: colors.dangerSolid
    case .warning: colors.warningSolid
    case .info: colors.infoSolid
    }
  }

  /// A sequential step, 1 (nearest the surface) to 7.
  static func sequential(_ step: Int, _ chart: PMChart) -> PMDynamicColor {
    switch min(7, max(1, step)) {
    case 1: chart.seq1
    case 2: chart.seq2
    case 3: chart.seq3
    case 4: chart.seq4
    case 5: chart.seq5
    case 6: chart.seq6
    default: chart.seq7
    }
  }

  /// A diverging arm, `signedBinOf`'s signed step: `-3…-1` below zero, `0`
  /// for exactly zero (the mid), `1…3` above.
  static func diverging(_ arm: Int, _ chart: PMChart) -> PMDynamicColor {
    switch max(-3, min(3, arm)) {
    case -3: chart.neg3
    case -2: chart.neg2
    case -1: chart.neg1
    case 1: chart.pos1
    case 2: chart.pos2
    case 3: chart.pos3
    default: chart.mid
    }
  }

  /// The engine's `resolveSeries`: an explicit slot is honoured and reserves
  /// its seat, the rest take the free seats in declaration order, a tone wins
  /// over a slot, and a series past the eighth seat folds to `chart.other`.
  /// Colour follows the series, so hiding one never repaints another.
  static func series(_ series: [PMChartSeries], _ theme: PMTheme) -> [PMChartPaint] {
    var taken = Set(series.compactMap { $0.tone == nil ? $0.slot : nil })
    var next = PMChartSlot.allCases.makeIterator()
    func free() -> PMChartSlot? {
      while let slot = next.next() {
        if !taken.contains(slot) {
          taken.insert(slot)
          return slot
        }
      }
      return nil
    }
    return series.map { entry in
      if let tone = entry.tone {
        return PMChartPaint(
          key: entry.key, label: entry.label, paint: Self.tone(tone, theme.colors), slot: nil,
          tone: tone, icon: entry.icon, folded: false)
      }
      guard let slot = entry.slot ?? free() else {
        return PMChartPaint(
          key: entry.key, label: entry.label, paint: theme.chart.other, slot: nil, tone: nil,
          icon: entry.icon, folded: true)
      }
      return PMChartPaint(
        key: entry.key, label: entry.label, paint: Self.slot(slot, theme.chart), slot: slot,
        tone: nil, icon: entry.icon, folded: false)
    }
  }

  /// The engine's `emphasised`: one series keeps its paint and the rest take
  /// `chart.other`; a status-toned series keeps its colour, because reserved
  /// meaning is never greyed out.
  static func emphasised(_ series: [PMChartPaint], _ emphasis: String?, _ chart: PMChart)
    -> [PMChartPaint]
  {
    guard let emphasis else { return series }
    return series.map { entry in
      var entry = entry
      if entry.key != emphasis && entry.tone == nil { entry.paint = chart.other }
      return entry
    }
  }

  /// The engine's `divergingArms`: each series of a Likert stack takes an arm
  /// by its side of zero (from its first signed value) and its rank on that
  /// side in declaration order, clamped at arm 3. `nil` for a series with no
  /// signed value.
  static func arms(_ rows: [PMChartRow], _ keys: [String]) -> [Int?] {
    var positives = 0
    var negatives = 0
    return keys.map { key in
      guard let first = rows.lazy.compactMap({ $0.pmMeasure(key) }).first(where: { $0 != 0 })
      else { return nil }
      if first > 0 {
        positives += 1
        return min(3, positives)
      }
      negatives += 1
      return -min(3, negatives)
    }
  }
}

// MARK: - Text

/// Every string a chart prints, through one formatter, so the axis, the
/// readout, the spoken reading and the twin agree (the engine's `format.ts`).
/// Numbers and dates are the locale's; the quarter, which no formatter
/// writes, is the catalog's. The catalog's sentences are main-actor closures,
/// as every closure a member is handed is.
@MainActor
struct PMChartText {
  let locale: Locale
  let messages: PMChartMessages

  /// A number by a `ValueFormat`: `decimal` to three fraction digits, `compact`
  /// to one, `percent` (of a ratio) to none, `currency` the currency's own,
  /// unless `maximumFractionDigits` says otherwise.
  func number(_ value: Double, _ format: PMValueFormat?) -> String {
    Self.number(value, format, locale)
  }

  /// `number(_:_:)` off the main actor, for the audio graph's descriptions.
  /// A half rounds away from zero (`toNearestOrAwayFromZero`), as `Intl`
  /// rounds on the web, where Foundation's own default rounds a half to even:
  /// £208.50 is £209 on both.
  nonisolated static func number(_ value: Double, _ format: PMValueFormat?, _ locale: Locale)
    -> String
  {
    guard value.isFinite else { return "" }
    let digits = format?.maximumFractionDigits.map { max(0, Int($0)) }
    let half = FloatingPointRoundingRule.toNearestOrAwayFromZero
    switch format?.style {
    case .compact:
      return value.formatted(
        .number.locale(locale).notation(.compactName).precision(.fractionLength(0...(digits ?? 1)))
          .rounded(rule: half))
    case .percent:
      return value.formatted(
        .percent.locale(locale).precision(.fractionLength(0...(digits ?? 0))).rounded(rule: half))
    case .currency:
      let currency = FloatingPointFormatStyle<Double>.Currency(
        code: format?.currency ?? PMChartText.defaultCurrency, locale: locale
      ).presentation(presentation(format?.currencyDisplay)).rounded(rule: half)
      return digits.map { value.formatted(currency.precision(.fractionLength($0))) }
        ?? value.formatted(currency)
    default:
      return value.formatted(
        .number.locale(locale).precision(.fractionLength(0...(digits ?? 3))).rounded(rule: half))
    }
  }

  /// `currencyDisplay` as Foundation's presentation: the locale's symbol by
  /// default, as `Intl`'s `symbol` is. NumberInput writes its currency by it too.
  nonisolated static func presentation(_ display: PMValueFormatCurrencyDisplay?)
    -> CurrencyFormatStyleConfiguration.Presentation
  {
    switch display {
    case .narrowSymbol: .narrow
    case .code: .isoCode
    case .name: .fullName
    case .symbol, .none: .standard
    }
  }

  /// The currency a `currency` format without one names, as the web defaults it.
  nonisolated static let defaultCurrency = "USD"

  /// A cell as printed: a number by `format`; text as written, or as a date
  /// when the format's style is `date`. A gap is empty.
  func value(_ value: PMChartValue?, _ format: PMValueFormat?) -> String {
    switch value {
    case .none: return ""
    case .number(let number): return self.number(number, format)
    case .text(let text):
      guard format?.style == .date, let date = PMChartTime.parse(text) else { return text }
      return self.date(date, format?.granularity ?? .day)
    }
  }

  /// A date at a granularity; a quarter in the catalog's notation.
  func date(_ date: Date, _ granularity: PMDateGranularity) -> String {
    switch granularity {
    case .day, .week: date.formatted(.dateTime.month(.abbreviated).day().locale(locale))
    case .month: date.formatted(.dateTime.month(.abbreviated).locale(locale))
    case .year: date.formatted(.dateTime.year().locale(locale))
    case .quarter:
      messages.quarter(Double(Self.quarter(of: date)))
    }
  }

  /// The quarter a date falls in, 1 to 4: the whole number the catalog's
  /// `quarter` is handed, as the engine's `formatDate` hands it.
  nonisolated static func quarter(of date: Date, calendar: Calendar = Calendar(identifier: .gregorian))
    -> Int
  {
    (calendar.component(.month, from: date) - 1) / 3 + 1
  }

  /// The summary the plot speaks at rest: the catalog's sentence, then the
  /// activation hint when the chart has an `onSelect` (`spokenSummary`).
  func spoken(_ summary: String, selectable: Bool) -> String {
    selectable ? "\(summary) \(messages.activationHint)" : summary
  }
}

/// ISO-8601 values on a `time` axis.
enum PMChartTime {
  /// An ISO string as an instant. A date-only string is a calendar date, read
  /// at local midnight, never at UTC midnight, which would put every label a
  /// day early west of Greenwich; a timestamp keeps its offset.
  static func parse(_ text: String) -> Date? {
    let parts = text.split(separator: "-")
    if text.count == 10, parts.count == 3, let year = Int(parts[0]), let month = Int(parts[1]),
      let day = Int(parts[2])
    {
      return Calendar(identifier: .gregorian).date(
        from: DateComponents(year: year, month: month, day: day))
    }
    let precise = ISO8601DateFormatter()
    precise.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    return precise.date(from: text) ?? ISO8601DateFormatter().date(from: text) ?? local(text)
  }

  /// A date and a time with no offset, `2026-07-01T09:30`, read in local time,
  /// as the engine's `parseIso` reads it (through JavaScript's `Date`).
  private static func local(_ text: String) -> Date? {
    let halves = text.split(separator: "T", omittingEmptySubsequences: false)
    guard halves.count == 2, halves[0].count == 10 else { return nil }
    let day = halves[0].split(separator: "-").compactMap { Int($0) }
    let time = halves[1].split(separator: ":")
    guard day.count == 3, (2...3).contains(time.count), let hour = Int(time[0]),
      let minute = Int(time[1])
    else { return nil }
    let seconds = time.count == 3 ? Double(time[2]) : 0
    guard let seconds, (0..<61).contains(seconds), (0..<24).contains(hour), (0..<60).contains(minute)
    else { return nil }
    let whole = Int(seconds.rounded(.down))
    return Calendar(identifier: .gregorian).date(
      from: DateComponents(
        year: day[0], month: day[1], day: day[2], hour: hour, minute: minute, second: whole,
        nanosecond: Int(((seconds - Double(whole)) * 1e9).rounded())))
  }

  /// The granularity a tick step implies (`granularityFor`): each threshold
  /// sits below its unit's length, so a 28-day step is a month.
  static func granularity(step: TimeInterval) -> PMDateGranularity {
    let days = step / 86_400
    if days >= 300 { return .year }
    if days >= 80 { return .quarter }
    if days >= 27 { return .month }
    if days >= 6 { return .week }
    return .day
  }
}

// MARK: - Scales

/// d3's tick arithmetic (`d3-array`'s `ticks`, `tickIncrement` and `nice`),
/// which the engine's scales are built on: Swift Charts picks its own ticks,
/// so a domain and its gridlines are computed here and handed to it, and a
/// chart shows the web's ticks.
enum PMChartScale {
  private static let e10 = 50.0.squareRoot()
  private static let e5 = 10.0.squareRoot()
  private static let e2 = 2.0.squareRoot()

  private static func spec(_ start: Double, _ stop: Double, _ count: Double) -> (Double, Double, Double) {
    let step = (stop - start) / max(0, count)
    let power = (log10(step)).rounded(.down)
    let error = step / pow(10, power)
    let factor: Double = error >= e10 ? 10 : error >= e5 ? 5 : error >= e2 ? 2 : 1
    var i1: Double
    var i2: Double
    var increment: Double
    if power < 0 {
      increment = pow(10, -power) / factor
      i1 = (start * increment).rounded()
      i2 = (stop * increment).rounded()
      if i1 / increment < start { i1 += 1 }
      if i2 / increment > stop { i2 -= 1 }
      increment = -increment
    } else {
      increment = pow(10, power) * factor
      i1 = (start / increment).rounded()
      i2 = (stop / increment).rounded()
      if i1 * increment < start { i1 += 1 }
      if i2 * increment > stop { i2 -= 1 }
    }
    if i2 < i1 && 0.5 <= count && count < 2 { return spec(start, stop, count * 2) }
    return (i1, i2, increment)
  }

  /// The step between ticks; negative for a step under one, as d3 writes it.
  static func increment(_ start: Double, _ stop: Double, _ count: Double) -> Double {
    spec(start, stop, count).2
  }

  /// About `count` clean values from `start` to `stop`.
  static func ticks(_ start: Double, _ stop: Double, _ count: Double) -> [Double] {
    guard count > 0, start.isFinite, stop.isFinite else { return [] }
    if start == stop { return [start] }
    let (low, high) = start < stop ? (start, stop) : (stop, start)
    let (i1, i2, increment) = spec(low, high, count)
    guard i2 >= i1, increment.isFinite else { return [] }
    let values = stride(from: i1, through: i2, by: 1).map {
      increment < 0 ? $0 / -increment : $0 * increment
    }
    return start < stop ? values : values.reversed()
  }

  /// The domain widened to clean ends, as a linear scale's `nice()`: at most
  /// ten passes, kept only once the step stops changing, else the domain as
  /// given, as d3 keeps it.
  static func nice(_ start: Double, _ stop: Double, _ count: Double) -> (Double, Double) {
    let reversed = stop < start
    var low = reversed ? stop : start
    var high = reversed ? start : stop
    var previous: Double?
    for _ in 0..<10 {
      let step = increment(low, high, count)
      if step == previous {
        return reversed ? (high, low) : (low, high)
      } else if step > 0 {
        low = (low / step).rounded(.down) * step
        high = (high / step).rounded(.up) * step
      } else if step < 0 {
        low = (low * step).rounded(.up) / step
        high = (high * step).rounded(.down) / step
      } else {
        break
      }
      previous = step
    }
    return (start, stop)
  }

  /// A value axis's domain and ticks (the engine's `valueDomain` with
  /// `continuousScale`): the values' extent, anchored at zero when `zero`,
  /// nice'd to about `count` ticks. A flat or empty extent widens so a single
  /// value still has a position: with `zero` only the top moves, to 1 for a
  /// zero; otherwise both ends move by the value's size, or by 1 for a zero,
  /// so the value sits in the middle.
  static func value(_ values: [Double], zero: Bool, count: Double) -> PMChartDomain {
    let (low, high) = extent(values, zero: zero)
    let (start, stop) = nice(low, high, count)
    return PMChartDomain(lower: start, upper: stop, ticks: ticks(start, stop, count))
  }

  /// The engine's `valueDomain`: the extent of the finite values before `nice`.
  static func extent(_ values: [Double], zero: Bool) -> (Double, Double) {
    let finite = values.filter(\.isFinite)
    guard var low = finite.min(), var high = finite.max() else { return (0, 1) }
    if zero {
      low = min(0, low)
      high = max(0, high)
    }
    guard low == high else { return (low, high) }
    if !zero {
      let pad = low == 0 ? 1 : abs(low)
      return (low - pad, high + pad)
    }
    return high == 0 ? (0, 1) : (min(0, low), max(0, high))
  }

  /// The engine's `binSample` (`d3-array`'s `bin`): Sturges' count (⌈log₂ n⌉ + 1)
  /// or `target`, thresholds on clean steps over the nice'd extent, every bin
  /// half-open but the last, which is closed, so the maximum falls in it.
  static func bins(_ sample: [Double], target: Double?) -> [(from: Double, to: Double, count: Int)] {
    let values = sample.filter(\.isFinite)
    guard let minimum = values.min(), let maximum = values.max() else { return [] }
    let count =
      target.map { max(1, $0.rounded(.down)) }
      ?? max(1, (log(Double(values.count)) / log(2)).rounded(.up) + 1)
    var (x0, x1) = nice(minimum, maximum, count)
    var thresholds = ticks(x0, x1, count)
    if let last = thresholds.last, last >= x1 {
      if maximum >= x1 {
        let step = increment(x0, x1, count)
        if step.isFinite && step > 0 {
          x1 = ((x1 / step).rounded(.down) + 1) * step
        } else if step.isFinite && step < 0 {
          x1 = ((x1 * -step).rounded(.up) + 1) / -step
        }
      } else {
        thresholds.removeLast()
      }
    }
    thresholds = thresholds.filter { $0 > x0 && $0 <= x1 }
    let edges = [x0] + thresholds + [x1]
    var counts = Array(repeating: 0, count: edges.count - 1)
    for value in values where value >= x0 && value <= x1 {
      let index = thresholds.filter { $0 <= value }.count
      counts[min(counts.count - 1, index)] += 1
    }
    return counts.indices.map { (edges[$0], edges[$0 + 1], counts[$0]) }
  }

  /// The bubble's radius (`sqrtRadiusScale`, d3's `scaleSqrt`): it runs with
  /// the square root of the value across the extent, a negative value's root
  /// taken with its sign, from the range's least radius to its largest; a flat
  /// extent puts every value at the largest.
  static func sqrtRadius(
    _ value: Double, extent: (Double, Double), range: (CGFloat, CGFloat)
  ) -> CGFloat {
    let (low, high) = extent
    guard high > low else { return range.1 }
    let root = { (value: Double) in value < 0 ? -(-value).squareRoot() : value.squareRoot() }
    let t = (root(value) - root(low)) / (root(high) - root(low))
    return range.0 + CGFloat(t) * (range.1 - range.0)
  }

  /// The heatmap's sequential step (`binOf`): equal-width bins over the extent,
  /// 0 to `count - 1`; a flat extent puts every value in the top bin.
  static func bin(_ value: Double, _ low: Double, _ high: Double, count: Int) -> Int {
    guard count > 1 else { return 0 }
    guard high > low else { return count - 1 }
    return min(count - 1, max(0, Int(((value - low) / (high - low) * Double(count)).rounded(.down))))
  }

  /// The diverging arm of a signed value (`signedBinOf`): three equal bins per
  /// side of a symmetric range, `0` for exactly zero, arm 1 for a value near it.
  static func signedBin(_ value: Double, amplitude: Double, arms: Int = 3) -> Int {
    guard value != 0, amplitude > 0, arms >= 1 else { return 0 }
    let share = min(1, abs(value) / amplitude)
    let step = min(arms, Int((share * Double(arms)).rounded(.down)) + 1)
    return value > 0 ? step : -step
  }
}

/// d3's time scale (`d3-scale`'s `scaleTime` over `d3-time`'s local
/// intervals), which the engine's time axis is built on (`continuousScale`):
/// the interval a span's ticks fall on, the domain widened to it (`nice`) and
/// the ticks, each on a boundary of the local calendar (a day's midnight, a
/// Sunday, the first of a month or a quarter, a year). Swift Charts picks
/// dates of its own, so the domain and the ticks are computed here and handed
/// to it, and a time axis shows the web's dates. Times are epoch milliseconds,
/// as the engine counts them.
enum PMChartTimeScale {
  enum Unit { case millisecond, second, minute, hour, day, week, month, year }

  /// Every `step` of a unit: `day` × 2 is every other day of the month.
  struct Interval: Equatable {
    let unit: Unit
    let step: Int
  }

  /// `d3-time`'s durations, in whole milliseconds; its month and year are
  /// 30 and 365 days.
  private static let second = 1000
  private static let minute = 60 * second
  private static let hour = 60 * minute
  private static let day = 24 * hour

  /// `d3-time`'s tick intervals and their lengths, shortest first.
  private static let intervals: [(Unit, Int, Double)] = {
    let table: [(Unit, Int, Int)] = [
      (.second, 1, second), (.second, 5, 5 * second), (.second, 15, 15 * second),
      (.second, 30, 30 * second), (.minute, 1, minute), (.minute, 5, 5 * minute),
      (.minute, 15, 15 * minute), (.minute, 30, 30 * minute), (.hour, 1, hour),
      (.hour, 3, 3 * hour), (.hour, 6, 6 * hour), (.hour, 12, 12 * hour), (.day, 1, day),
      (.day, 2, 2 * day), (.week, 1, 7 * day), (.month, 1, 30 * day), (.month, 3, 90 * day),
      (.year, 1, 365 * day),
    ]
    return table.map { ($0.0, $0.1, Double($0.2)) }
  }()

  /// `d3-array`'s `tickStep`: the distance between about `count` clean values.
  private static func tickStep(_ start: Double, _ stop: Double, _ count: Double) -> Double {
    let reversed = stop < start
    let increment =
      reversed ? PMChartScale.increment(stop, start, count) : PMChartScale.increment(start, stop, count)
    return (reversed ? -1 : 1) * (increment < 0 ? 1 / -increment : increment)
  }

  /// The interval about `count` ticks from `start` to `stop` fall on (`tickInterval`).
  static func interval(_ start: Double, _ stop: Double, _ count: Double) -> Interval? {
    let target = abs(stop - start) / count
    let index = intervals.firstIndex { $0.2 > target } ?? intervals.count
    if index == intervals.count {
      let year = Double(365 * day)
      let step = tickStep(start / year, stop / year, count).rounded(.down)
      return step.isFinite && step > 0 ? Interval(unit: .year, step: Int(step)) : nil
    }
    if index == 0 {
      let step = max(tickStep(start, stop, count), 1).rounded(.down)
      return step.isFinite && step > 0 ? Interval(unit: .millisecond, step: Int(step)) : nil
    }
    let (before, after) = (intervals[index - 1], intervals[index])
    let chosen = target / before.2 < after.2 / target ? before : after
    return Interval(unit: chosen.0, step: chosen.1)
  }

  /// The domain widened to the interval's boundaries (`scale.nice(count)`).
  static func nice(_ start: Double, _ stop: Double, _ count: Double, _ calendar: Calendar)
    -> (Double, Double)
  {
    let (low, high) = start <= stop ? (start, stop) : (stop, start)
    guard let interval = interval(low, high, count) else { return (start, stop) }
    let (floored, ceiled) = (floor(low, interval, calendar), ceil(high, interval, calendar))
    return start <= stop ? (floored, ceiled) : (ceiled, floored)
  }

  /// About `count` ticks from `start` to `stop`, both ends included (`timeTicks`).
  static func ticks(_ start: Double, _ stop: Double, _ count: Double, _ calendar: Calendar)
    -> [Double]
  {
    let reversed = stop < start
    let (low, high) = reversed ? (stop, start) : (start, stop)
    guard let interval = interval(low, high, count) else { return [] }
    let values = range(low, high + 1, interval, calendar)
    return reversed ? values.reversed() : values
  }

  /// Every boundary of `interval` from `start` up to, not including, `stop` (`interval.range`).
  static func range(_ start: Double, _ stop: Double, _ interval: Interval, _ calendar: Calendar)
    -> [Double]
  {
    var at = ceil(start, interval, calendar)
    guard at < stop else { return [] }
    var values: [Double] = []
    var previous: Double
    repeat {
      values.append(at)
      previous = at
      at = floor(offset(at, interval, by: 1, calendar), interval, calendar)
    } while previous < at && at < stop
    return values
  }

  /// The boundary at or before `time` (`interval.floor`).
  static func floor(_ time: Double, _ interval: Interval, _ calendar: Calendar) -> Double {
    switch (interval.unit, interval.step) {
    case (.millisecond, let k): return k > 1 ? (time / Double(k)).rounded(.down) * Double(k) : time
    case (.year, let k) where k > 1:
      let date = Date(timeIntervalSince1970: time / 1000)
      let year = calendar.component(.year, from: date)
      let start = Int((Double(year) / Double(k)).rounded(.down)) * k
      return milliseconds(calendar.date(from: DateComponents(year: start, month: 1, day: 1)), time)
    case (let unit, let k):
      var at = unitFloor(time, unit, calendar)
      if k > 1 {
        while let field = field(at, unit, calendar), field % k != 0 {
          at = unitFloor(at - 1, unit, calendar)
        }
      }
      return at
    }
  }

  /// The boundary at or after `time` (`interval.ceil`).
  static func ceil(_ time: Double, _ interval: Interval, _ calendar: Calendar) -> Double {
    floor(offset(floor(time - 1, interval, calendar), interval, by: 1, calendar), interval, calendar)
  }

  /// `time` moved by `count` of the interval (`interval.offset`).
  static func offset(_ time: Double, _ interval: Interval, by count: Int, _ calendar: Calendar)
    -> Double
  {
    switch (interval.unit, interval.step) {
    case (.millisecond, let k): return time + Double(count * k)
    case (.year, let k) where k > 1: return unitOffset(time, .year, count * k, calendar)
    case (let unit, let k) where k > 1:
      var at = time
      for _ in 0..<abs(count) {
        repeat {
          at = unitOffset(at, unit, count < 0 ? -1 : 1, calendar)
        } while (field(at, unit, calendar) ?? 0) % k != 0
      }
      return at
    case (let unit, _): return unitOffset(time, unit, count, calendar)
    }
  }

  /// The start of the unit `time` falls in, in the calendar's time zone.
  private static func unitFloor(_ time: Double, _ unit: Unit, _ calendar: Calendar) -> Double {
    let date = Date(timeIntervalSince1970: time / 1000)
    switch unit {
    case .millisecond: return time
    case .second: return (time / Double(second)).rounded(.down) * Double(second)
    case .minute: return milliseconds(calendar.dateInterval(of: .minute, for: date)?.start, time)
    case .hour: return milliseconds(calendar.dateInterval(of: .hour, for: date)?.start, time)
    case .day: return milliseconds(calendar.startOfDay(for: date), time)
    case .week:
      // The Sunday on or before the day, at its midnight (`timeSunday`).
      let weekday = calendar.component(.weekday, from: date) - 1
      return milliseconds(
        calendar.date(byAdding: .day, value: -weekday, to: calendar.startOfDay(for: date)), time)
    case .month:
      let parts = calendar.dateComponents([.year, .month], from: date)
      return milliseconds(calendar.date(from: DateComponents(year: parts.year, month: parts.month, day: 1)), time)
    case .year:
      let year = calendar.component(.year, from: date)
      return milliseconds(calendar.date(from: DateComponents(year: year, month: 1, day: 1)), time)
    }
  }

  /// `time` moved by `count` units, the time of day kept for a day or longer.
  private static func unitOffset(_ time: Double, _ unit: Unit, _ count: Int, _ calendar: Calendar)
    -> Double
  {
    let date = Date(timeIntervalSince1970: time / 1000)
    switch unit {
    case .millisecond: return time + Double(count)
    case .second: return time + Double(count * second)
    case .minute: return time + Double(count * minute)
    case .hour: return time + Double(count * hour)
    case .day: return milliseconds(calendar.date(byAdding: .day, value: count, to: date), time)
    case .week: return milliseconds(calendar.date(byAdding: .day, value: 7 * count, to: date), time)
    case .month: return milliseconds(calendar.date(byAdding: .month, value: count, to: date), time)
    case .year: return milliseconds(calendar.date(byAdding: .year, value: count, to: date), time)
    }
  }

  /// The number a stepped interval counts by (`d3-time`'s `field`): the second
  /// of the minute, the minute of the hour, the hour, the day of the month less
  /// one, the month less one; `nil` for a week, which is only ever every one.
  private static func field(_ time: Double, _ unit: Unit, _ calendar: Calendar) -> Int? {
    let date = Date(timeIntervalSince1970: time / 1000)
    switch unit {
    case .second: return calendar.component(.second, from: date)
    case .minute: return calendar.component(.minute, from: date)
    case .hour: return calendar.component(.hour, from: date)
    case .day: return calendar.component(.day, from: date) - 1
    case .month: return calendar.component(.month, from: date) - 1
    case .year: return calendar.component(.year, from: date)
    case .millisecond, .week: return nil
    }
  }

  private static func milliseconds(_ date: Date?, _ fallback: Double) -> Double {
    date.map { ($0.timeIntervalSince1970 * 1000).rounded() } ?? fallback
  }
}

/// A time axis: its nice'd domain and its ticks, as dates (`continuousScale('time', …)`).
struct PMChartTimeAxis {
  let lower: Date
  let upper: Date
  let ticks: [Date]
  /// The distance between ticks, in seconds, or the domain's span when there
  /// is one tick: the step the labels' granularity is read from.
  let step: TimeInterval

  var range: ClosedRange<Date> { lower...max(upper, lower) }

  /// The axis over a time extent in epoch milliseconds, with about `count` ticks.
  init(extent: (Double, Double), count: Double, calendar: Calendar = Calendar(identifier: .gregorian)) {
    let (low, high) = PMChartTimeScale.nice(extent.0, extent.1, count, calendar)
    let ticks = PMChartTimeScale.ticks(low, high, count, calendar)
    lower = Date(timeIntervalSince1970: low / 1000)
    upper = Date(timeIntervalSince1970: high / 1000)
    self.ticks = ticks.map { Date(timeIntervalSince1970: $0 / 1000) }
    step = (ticks.count > 1 ? ticks[1] - ticks[0] : high - low) / 1000
  }

  /// The engine's `timeDomain`: the extent of the dates, in epoch milliseconds,
  /// one millisecond wide for a single date and `0…1` for none.
  static func extent(_ dates: [Date]) -> (Double, Double) {
    let times = dates.map { ($0.timeIntervalSince1970 * 1000).rounded() }
    guard let low = times.min(), let high = times.max() else { return (0, 1) }
    return low == high ? (low, low + 1) : (low, high)
  }

  /// The ticks a stated granularity asks for when the axis sets no count: the
  /// span in that unit, at least two, so five ticks across a month are not
  /// five labels of the same month (the engine's `GRANULARITY_MS`).
  static func count(extent: (Double, Double), x: PMChartXAxis) -> Double {
    guard x.ticks == nil, let granularity = x.format?.granularity else { return x.ticks ?? 5 }
    let days: Double =
      switch granularity {
      case .day: 1
      case .week: 7
      case .month: Double(PMRecipe.chartMonthDays)
      case .quarter: Double(PMRecipe.chartQuarterDays)
      case .year: Double(PMRecipe.chartYearDays)
      }
    return max(2, ((extent.1 - extent.0) / (days * 86_400_000)).rounded())
  }
}

/// A value axis: its nice'd domain and the ticks its gridlines sit at.
struct PMChartDomain {
  let lower: Double
  let upper: Double
  let ticks: [Double]

  var range: ClosedRange<Double> { lower...max(upper, lower) }

  /// Whether the zero rule falls inside the plot.
  var holdsZero: Bool { lower <= 0 && upper >= 0 }

  /// A value's place along an axis `length` points long: measured down from
  /// the upper end on a vertical axis, along from the lower end on a
  /// horizontal one.
  func place(_ value: Double, length: CGFloat, vertical: Bool = true) -> CGFloat {
    let span = upper - lower
    guard span > 0 else { return vertical ? length : 0 }
    let share = CGFloat((value - lower) / span)
    return (vertical ? 1 - share : share) * length
  }
}

// MARK: - Stacks

/// One segment of a stack: its bounds in value space, and whether its source
/// value is present. A gap adds nothing to the total and draws nothing.
struct PMChartSegment {
  let from: Double
  let to: Double
  let present: Bool
}

/// The engine's `stackSegments`, over d3's offsets: `stacked` sums upward from
/// zero in declaration order, `percent` normalises each row to one
/// (`stackOffsetExpand`), and `diverging` stacks each sign outward from zero
/// (`stackOffsetDiverging`, the Likert form). Per series, per row.
enum PMChartStack {
  enum Mode { case stacked, percent, diverging }

  static func segments(_ rows: [PMChartRow], _ keys: [String], _ mode: Mode) -> [[PMChartSegment]] {
    var layers = Array(repeating: [PMChartSegment](), count: keys.count)
    for row in rows {
      let values = keys.map { row.pmMeasure($0) ?? 0 }
      let total = values.reduce(0, +)
      var positive = 0.0
      var negative = 0.0
      for (index, key) in keys.enumerated() {
        let present = row.pmMeasure(key) != nil
        var value = values[index]
        // A row that sums to zero is left as it is, as d3's `stackOffsetExpand` leaves it.
        if mode == .percent && total != 0 { value /= total }
        let segment: PMChartSegment
        switch mode {
        case .stacked, .percent:
          segment = PMChartSegment(from: positive, to: positive + value, present: present)
          positive += value
        case .diverging:
          if value > 0 {
            segment = PMChartSegment(from: positive, to: positive + value, present: present)
            positive += value
          } else if value < 0 {
            segment = PMChartSegment(from: negative + value, to: negative, present: present)
            negative += value
          } else {
            segment = PMChartSegment(from: 0, to: 0, present: present)
          }
        }
        layers[index].append(segment)
      }
    }
    return layers
  }

  /// Whether the series hold values on both sides of zero (`hasMixedSigns`).
  static func mixedSigns(_ rows: [PMChartRow], _ keys: [String]) -> Bool {
    let values = rows.flatMap { row in keys.compactMap { row.pmMeasure($0) } }
    return values.contains { $0 > 0 } && values.contains { $0 < 0 }
  }
}

// MARK: - The x axis

/// What a cartesian member's x axis holds, read from its rows by its scale.
enum PMChartAxisKind {
  case band
  case time
  case linear
}

extension PMChartXAxis {
  /// The scale the axis takes: the prop's, or `fallback`, the member's default.
  func kind(_ fallback: PMChartAxisKind = .band) -> PMChartAxisKind {
    switch scale {
    case .band: .band
    case .time: .time
    case .linear: .linear
    case .none: fallback
    }
  }
}

/// The bands of an x axis, in first-seen order: the rows render in the order
/// given, and the chart never reorders.
enum PMChartBands {
  static func of(_ rows: [PMChartRow], _ key: String) -> [String] {
    var seen = Set<String>()
    return rows.compactMap { row in
      let band = row.pmCell(key)?.written ?? ""
      return seen.insert(band).inserted ? band : nil
    }
  }
}

// MARK: - Continuous x

extension PMChartXAxis {
  /// The scale the axis takes when the prop names none (`inferScale`): `time`
  /// when every value is an ISO date, `band` otherwise.
  func kind(inferredFrom rows: [PMChartRow]) -> PMChartAxisKind {
    if let scale { return kind(scale == .time ? .time : scale == .linear ? .linear : .band) }
    let texts = rows.compactMap { row -> String? in
      if case .text(let text) = row.pmCell(key) { return text }
      return nil
    }
    return !texts.isEmpty && texts.allSatisfy({ PMChartTime.parse($0) != nil }) ? .time : .band
  }
}

/// A cartesian member's x values, read once from its rows by the axis's
/// scale: each row's band, date or number, its printed label, and its
/// x-domain value, which the brush sorts by and the sync registry broadcasts.
@MainActor
struct PMChartXValues {
  let kind: PMChartAxisKind
  let bands: [String]
  let dates: [Date?]
  let numbers: [Double?]
  /// Each row's x as the readout, the spoken reading and the twin print it.
  let labels: [String]
  /// Seconds since 1970 on a time axis, the value on a linear one, the row's
  /// index on a band.
  let domainValues: [Double?]
  /// The date granularity of the labels on a time axis: the format's, or the
  /// one the axis's tick step implies (`granularityFor`), for the ticks and
  /// every row's label alike.
  let granularity: PMDateGranularity
  /// A time axis's nice'd domain and ticks; `nil` on a band or linear axis.
  let time: PMChartTimeAxis?

  /// `countsGranularity`: whether a stated granularity sets the tick count
  /// when the axis sets none, as LineChart's and AreaChart's do.
  init(
    rows: [PMChartRow], x: PMChartXAxis, kind: PMChartAxisKind, text: PMChartText,
    countsGranularity: Bool = false
  ) {
    let cells = rows.map { $0.pmCell(x.key) }
    self.kind = kind
    bands = cells.map { $0?.written ?? "" }
    dates = cells.map { cell in
      if case .text(let value) = cell { return PMChartTime.parse(value) }
      return nil
    }
    numbers = cells.map { $0?.measure }
    if kind == .time {
      let extent = PMChartTimeAxis.extent(dates.compactMap { $0 })
      let time = PMChartTimeAxis(
        extent: extent,
        count: countsGranularity ? PMChartTimeAxis.count(extent: extent, x: x) : x.ticks ?? 5)
      self.time = time
      granularity = x.format?.granularity ?? PMChartTime.granularity(step: time.step)
    } else {
      time = nil
      granularity = x.format?.granularity ?? .day
    }
    switch kind {
    case .band:
      labels = cells.map { text.value($0, x.format) }
      domainValues = rows.indices.map { Double($0) }
    case .time:
      let granularity = granularity
      labels = zip(cells, dates).map { cell, date in
        date.map { text.date($0, granularity) } ?? text.value(cell, x.format)
      }
      domainValues = dates.map { $0?.timeIntervalSince1970 }
    case .linear:
      labels = cells.map { text.value($0, x.format) }
      domainValues = numbers
    }
  }

  /// Each row's x in a plot `width` points wide, as Swift Charts places it:
  /// a band's centre, or its value's place in a time axis's nice'd domain or
  /// in `linear`; `nil` for a row with no x.
  func positions(width: CGFloat, linear: PMChartDomain) -> [CGFloat?] {
    switch kind {
    case .band:
      let count = CGFloat(max(1, domainValues.count))
      return domainValues.indices.map { (CGFloat($0) + 0.5) * width / count }
    case .time:
      guard let time else { return domainValues.map { _ in nil } }
      let domain = PMChartDomain(
        lower: time.lower.timeIntervalSince1970, upper: time.upper.timeIntervalSince1970, ticks: [])
      return domainValues.map { $0.map { domain.place($0, length: width, vertical: false) } }
    case .linear:
      return domainValues.map { $0.map { linear.place($0, length: width, vertical: false) } }
    }
  }

  /// An annotation's x in a plot `width` points wide, as `positions` places a
  /// row's; `nil` for one the axis cannot place (`categoryAt`).
  func position(of value: PMChartValue, width: CGFloat, linear: PMChartDomain) -> CGFloat? {
    switch (kind, value) {
    case (.band, _):
      let count = CGFloat(max(1, bands.count))
      return bands.firstIndex(of: value.written).map { (CGFloat($0) + 0.5) * width / count }
    case (.time, .text(let text)):
      guard let time, let date = PMChartTime.parse(text) else { return nil }
      let domain = PMChartDomain(
        lower: time.lower.timeIntervalSince1970, upper: time.upper.timeIntervalSince1970, ticks: [])
      return domain.place(date.timeIntervalSince1970, length: width, vertical: false)
    case (.linear, .number(let number)):
      return linear.place(number, length: width, vertical: false)
    default: return nil
    }
  }

  /// The row whose x-domain value is nearest `value` (`syncIndexOf`).
  func nearest(_ value: Double) -> Int? {
    domainValues.indices
      .compactMap { index in domainValues[index].map { (index, abs($0 - value)) } }
      .min { $0.1 < $1.1 }?.0
  }

  /// The two rows a brush spans, sorted by their x-domain values, as the web
  /// reports them (`brushValues`): the rows' own ISO strings on a time axis,
  /// their numbers on a linear one.
  func range(_ anchor: Int, _ edge: Int, rows: [PMChartRow], key: String) -> PMChartBrushRange? {
    guard rows.indices.contains(anchor), rows.indices.contains(edge),
      domainValues.indices.contains(anchor), domainValues.indices.contains(edge)
    else { return nil }
    let sorted = [anchor, edge].sorted { (domainValues[$0] ?? 0) < (domainValues[$1] ?? 0) }
    let (low, high) = (sorted[0], sorted[1])
    switch kind {
    case .time:
      return .time((rows[low].pmCell(key)?.written ?? "", rows[high].pmCell(key)?.written ?? ""))
    case .linear:
      return .linear((numbers[low] ?? 0, numbers[high] ?? 0))
    case .band:
      return nil
    }
  }
}

/// The registry `syncId` links sibling charts through (`sync.ts`): no
/// provider; a chart that reads sends its x-domain value, never a row index,
/// to the other charts in its group, so a daily and a weekly chart share a
/// reading, and each moves its own reading to its nearest row. `nil` clears
/// the group's readings. The registry holds a group only while a chart in it
/// is on screen, so a chart that appears later starts with no reading.
@MainActor
@Observable
final class PMChartSync {
  static let shared = PMChartSync()

  /// One reading sent to a group: who sent it, its value, and its place in
  /// the order of everything sent, so the same value sent twice is two messages.
  struct Message: Equatable {
    let sender: UUID
    let value: Double?
    let serial: Int
  }

  private var messages: [String: Message] = [:]
  @ObservationIgnored private var members: [String: Int] = [:]
  @ObservationIgnored private var serial = 0

  func message(_ group: String) -> Message? { messages[group] }

  func publish(_ group: String, from sender: UUID, _ value: Double?) {
    serial += 1
    messages[group] = Message(sender: sender, value: value, serial: serial)
  }

  func join(_ group: String) { members[group, default: 0] += 1 }

  func leave(_ group: String) {
    let left = (members[group] ?? 1) - 1
    members[group] = left > 0 ? left : nil
    if left <= 0 { messages[group] = nil }
  }
}

/// A chart in a `syncId` group: it joins while on screen and hears what the
/// other charts in the group send (`createSyncMember`), never its own.
struct PMChartSyncMember: ViewModifier {
  let group: String?
  let id: UUID
  let receive: (Double?) -> Void

  func body(content: Content) -> some View {
    content
      .onAppear { if let group { PMChartSync.shared.join(group) } }
      .onDisappear { if let group { PMChartSync.shared.leave(group) } }
      .onChange(of: group) { previous, now in
        if let previous { PMChartSync.shared.leave(previous) }
        if let now { PMChartSync.shared.join(now) }
      }
      .onChange(of: group.flatMap { PMChartSync.shared.message($0) }) { _, message in
        guard let message, message.sender != id else { return }
        receive(message.value)
      }
  }
}

/// The brush (`brush.ts`): the row it started from, the row it reaches while
/// Shift and an arrow extend it, whether it is committed, and the row count it
/// was built on. A committed range stays on the plot until Escape or the next
/// range; a range built on other rows is no range.
struct PMChartBrush: Equatable {
  var anchor: Int
  var edge: Int
  var committed = false
  var rows = 0

  /// The brush, when it was built on `count` rows.
  func live(_ count: Int) -> PMChartBrush? { rows == count ? self : nil }
}

// MARK: - Reading

/// Where a reader is: a position along the chart's walk, and the series at
/// it. `onSeries` is set once the reader walks the series at a position, so
/// what they hear leads with that series' mark.
struct PMChartReading: Equatable {
  var index: Int
  var series: Int = 0
  var onSeries = false
}

/// A key a reader presses on the plot, or the adjustment VoiceOver makes.
enum PMChartKey {
  /// Right and Left, Down and Up.
  case next, previous, up, down
  /// Home and End.
  case first, last
  /// Shift with an arrow: extend the brush.
  case extendNext, extendPrevious
  /// Return, which commits a brush before it activates.
  case enter
  /// Space, and VoiceOver's activation.
  case activate
  case escape
  /// VoiceOver's swipe up and down on the plot, which walk every position in
  /// reading order: a one-dimensional walk, where the arrows have two.
  case increment, decrement
}

/// The plot as one focus stop (`docs/charts.md`, reading position): one
/// element named by the chart's label, whose value is the reading where the
/// reader is, and the summary sentence when they are nowhere. Arrow keys,
/// Home and End and VoiceOver's adjustments walk it, Return or Space and
/// VoiceOver's activation call `onSelect` at it, Escape clears it. Each member
/// decides what a key does and says whether the key was the chart's
/// (`handle`, the engine's `reading.key`): a key that is not, such as Escape
/// with nothing read or Space without `onSelect`, is left to the page. A plot
/// without positions takes no keys.
struct PMChartPlotSurface: ViewModifier {
  let label: String
  let spoken: String
  let selectable: Bool
  let interactive: Bool
  let descriptor: PMChartDescriptor?
  var blurred: (() -> Void)?
  let handle: (PMChartKey) -> Bool

  func body(content: Content) -> some View {
    PMChartPlotFocus(interactive: interactive, handle: handle, blurred: blurred) {
      content.modifier(PMChartAudioGraph(descriptor: descriptor))
    }
    .accessibilityElement(children: .ignore)
    .accessibilityLabel(Text(label))
    .accessibilityValue(Text(spoken))
    .accessibilityAddTraits(.isImage)
    .modifier(PMChartAdjustable(interactive: interactive, selectable: selectable, handle: handle))
  }
}

/// The plot's keyboard focus, its ring and its keys. It is a view, not a
/// modifier, because SwiftUI reads a `FocusState` only in a view's body.
private struct PMChartPlotFocus<Plot: View>: View {
  @Environment(\.pmTheme) private var theme
  @FocusState private var focused: Bool
  let interactive: Bool
  let handle: (PMChartKey) -> Bool
  /// Called when keyboard focus leaves the plot: the web's blur.
  var blurred: (() -> Void)?
  @ViewBuilder let plot: () -> Plot

  var body: some View {
    plot()
      .focusable(interactive)
      .focused($focused)
      .focusEffectDisabled()
      .pmFocusRing(focused, cornerRadius: theme.radius.md)
      .onKeyPress(phases: .down) { press in
        guard interactive, let key = PMChartKey(press) else { return .ignored }
        return handle(key) ? .handled : .ignored
      }
      .onChange(of: focused) { _, now in
        if !now { blurred?() }
      }
  }
}

extension PMChartKey {
  /// The key a press is, as the web's `reading.key` names them; `nil` for a
  /// key the plot never takes.
  init?(_ press: KeyPress) {
    self.init(key: press.key, shift: press.modifiers.contains(.shift))
  }

  init?(key: KeyEquivalent, shift: Bool) {
    switch key {
    case .rightArrow: self = shift ? .extendNext : .next
    case .leftArrow: self = shift ? .extendPrevious : .previous
    case .upArrow: self = .up
    case .downArrow: self = .down
    case .home: self = .first
    case .end: self = .last
    case .escape: self = .escape
    case .return: self = .enter
    case .space: self = .activate
    default: return nil
    }
  }
}

/// VoiceOver's half of the reading: a swipe up or down walks it, a double tap
/// activates it when the chart has an `onSelect`, and the escape gesture
/// clears it.
private struct PMChartAdjustable: ViewModifier {
  let interactive: Bool
  let selectable: Bool
  let handle: (PMChartKey) -> Bool

  func body(content: Content) -> some View {
    if interactive {
      content
        .accessibilityAdjustableAction { direction in
          switch direction {
          case .increment: _ = handle(.increment)
          case .decrement: _ = handle(.decrement)
          @unknown default: break
          }
        }
        .accessibilityAction(.escape) { _ = handle(.escape) }
        .modifier(PMChartActivation(selectable: selectable, handle: handle))
    } else {
      content
    }
  }
}

/// The audio graph, when the chart has data to play.
private struct PMChartAudioGraph: ViewModifier {
  let descriptor: PMChartDescriptor?

  func body(content: Content) -> some View {
    if let descriptor {
      content.accessibilityChartDescriptor(descriptor)
    } else {
      content
    }
  }
}

private struct PMChartActivation: ViewModifier {
  let selectable: Bool
  let handle: (PMChartKey) -> Bool

  func body(content: Content) -> some View {
    if selectable {
      content.accessibilityAction { _ = handle(.activate) }
    } else {
      content
    }
  }
}

extension View {
  /// Makes the view the chart's plot: one focus stop the reader walks.
  /// `blurred` runs when keyboard focus leaves it.
  func pmChartPlot(
    label: String, spoken: String, selectable: Bool, interactive: Bool,
    descriptor: PMChartDescriptor? = nil, blurred: (() -> Void)? = nil,
    handle: @escaping (PMChartKey) -> Bool
  ) -> some View {
    modifier(
      PMChartPlotSurface(
        label: label, spoken: spoken, selectable: selectable, interactive: interactive,
        descriptor: descriptor, blurred: blurred, handle: handle))
  }
}

extension PMChartReading {
  /// The walk along one axis of `count` positions (the engine's `reading.key`):
  /// the first press lands on an end, the first position going forward and the
  /// last going back, and the walk stops at both ends unless it `wraps`, as a
  /// radar's spokes do. The walked series stays walked.
  static func step(_ reading: PMChartReading?, by delta: Int, count: Int, wraps: Bool = false)
    -> PMChartReading?
  {
    guard count > 0 else { return nil }
    guard var reading else { return PMChartReading(index: delta < 0 ? count - 1 : 0) }
    reading.index =
      wraps
      ? ((reading.index + delta) % count + count) % count
      : min(count - 1, max(0, reading.index + delta))
    return reading
  }

  /// Home and End: the first or the last position, the walked series kept.
  static func end(_ reading: PMChartReading?, last: Bool, count: Int) -> PMChartReading? {
    guard count > 0 else { return nil }
    var moved = reading ?? PMChartReading(index: 0)
    moved.index = last ? count - 1 : 0
    return moved
  }

  /// The walk across `count` series at the same position, which Up and Down
  /// make once something is read. A reading of a whole band (`onSeries`
  /// false) starts from no series when `wholeFirst`, as BarChart's does, so the
  /// first Down lands on the first series and the first Up on the last; the
  /// other members' readings always hold a series, the first to begin with.
  /// `nil` when the walk is not the chart's: nothing read, or one series.
  static func walkSeries(
    _ reading: PMChartReading?, by delta: Int, count: Int, wholeFirst: Bool = false
  ) -> PMChartReading? {
    guard count > 1, let reading else { return nil }
    let series =
      wholeFirst && !reading.onSeries
      ? (delta > 0 ? 0 : count - 1)
      : min(count - 1, max(0, reading.series + delta))
    return PMChartReading(index: reading.index, series: series, onSeries: true)
  }
}

// MARK: - The audio graph

/// The chart as an audio graph (`AXChartDescriptorRepresentable`), which
/// VoiceOver plays as tones and reads point by point: the series' values over
/// the chart's axes, each printed as the twin prints it.
struct PMChartDescriptor: AXChartDescriptorRepresentable {
  struct Series {
    let name: String
    /// A line or an area is continuous; bars and points are not.
    let continuous: Bool
    /// Each point's band (for a band axis) or position, and its value.
    let points: [(band: String?, x: Double, y: Double)]
  }

  let title: String
  let summary: String
  let xTitle: String
  /// The bands in order, for a band axis; `nil` on a continuous one.
  let bands: [String]?
  let xRange: ClosedRange<Double>
  let xFormat: PMValueFormat?
  let yTitle: String
  let yRange: ClosedRange<Double>
  let yFormat: PMValueFormat?
  let locale: Locale
  let series: [Series]

  func makeChartDescriptor() -> AXChartDescriptor {
    let (locale, xFormat, yFormat) = (locale, xFormat, yFormat)
    let xAxis: any AXDataAxisDescriptor =
      bands.map { AXCategoricalDataAxisDescriptor(title: xTitle, categoryOrder: $0) }
      ?? AXNumericDataAxisDescriptor(title: xTitle, range: xRange, gridlinePositions: []) {
        PMChartText.number($0, xFormat, locale)
      }
    let yAxis = AXNumericDataAxisDescriptor(title: yTitle, range: yRange, gridlinePositions: []) {
      PMChartText.number($0, yFormat, locale)
    }
    return AXChartDescriptor(
      title: title, summary: summary, xAxis: xAxis, yAxis: yAxis, additionalAxes: [],
      series: series.map { entry in
        AXDataSeriesDescriptor(
          name: entry.name, isContinuous: entry.continuous,
          dataPoints: entry.points.map { point in
            point.band.map { AXDataPoint(x: $0, y: point.y) } ?? AXDataPoint(x: point.x, y: point.y)
          })
      })
  }
}

// MARK: - The frame

/// What the frame shows (the engine's `chartState`): the marks, the previous
/// frame dimmed or a quiet skeleton while loading, or the member's sentence
/// when there is no data. Loading wins over empty.
enum PMChartState: String {
  case ready, loading, empty

  init(empty: Bool, loading: Bool?) {
    self = loading == true ? .loading : empty ? .empty : .ready
  }
}

/// The frame every chart member but Sparkline draws (`chart-frame.module.css`):
/// chromeless, because a Card or a Dashboard panel is the surface; the plot
/// region at the size's height, which includes the x axis, so a chart never
/// scrolls; the legend below it; the twin's toggle at the end. The root
/// carries the member's identity and contains the plot, the legend's keys and
/// the twin.
struct PMChartFrame<Plot: View, Legend: View>: View {
  @Environment(\.pmTheme) private var theme
  let member: String
  let label: String
  let size: PMControlSize
  let state: PMChartState
  let attributes: [String: String]
  /// The sentence an empty plot shows.
  let empty: String
  /// The chart's summary sentence, which an empty plot says before its own
  /// sentence, as the web's visually hidden summary stays beside it.
  var summary = ""
  let twin: PMChartTwinModel
  let messages: PMChartMessages
  @ViewBuilder let plot: () -> Plot
  @ViewBuilder let legend: () -> Legend
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  var body: some View {
    let space = theme.defaultDensity.space
    VStack(alignment: .leading, spacing: space.s4) {
      ZStack {
        switch state {
        case .empty:
          Text(empty)
            .pmTextStyle(theme.text.sm)
            .foregroundStyle(theme.colors.textMuted.color)
            .multilineTextAlignment(.center)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(Text(label))
            .accessibilityValue(Text(summary.isEmpty ? empty : "\(summary) \(empty)"))
        case .loading, .ready:
          plot()
            .opacity(state == .loading ? PMChartMetrics.refetch : 1)
            // Reduced motion shows the state at once (`docs/charts.md`, motion).
            .animation(
              reduceMotion
                ? nil
                : theme.defaultMotion.easing.enter.animation(
                  duration: theme.defaultMotion.duration.surface),
              value: state)
        }
      }
      .frame(maxWidth: .infinity)
      .frame(height: PMChartMetrics.height(size, space))
      legend()
      PMChartTwin(label: label, model: twin, messages: messages)
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    .accessibilityElement(children: .contain)
    .accessibilityLabel(Text(label))
    .pmMember(member, frameAttributes)
  }

  private var frameAttributes: [String: String] {
    var found = attributes
    found["size"] = size.rawValue
    if state != .ready { found["state"] = state.rawValue }
    return found
  }
}

/// The quiet first load: a skeleton the plot's size, as the frame holds the
/// layout until the marks arrive.
struct PMChartSkeleton: View {
  var body: some View {
    PMSkeleton(props: PMSkeletonProps(shape: .rect, width: .full))
      .frame(maxWidth: .infinity, maxHeight: .infinity)
  }
}

// MARK: - The legend

/// The legend (`chart-legend.module.css`), derived, never a prop: two or more
/// series get one, below the plot. Each key matches the mark: a square for a
/// fill, a short line for a stroke. With `onToggle`, each key is a button that
/// hides and shows its series, selected while the series shows (the web's
/// `aria-pressed`); a hidden key is hollow, a ring in `chart.other` with its
/// label muted, so its state is shown by shape, not colour alone.
struct PMChartLegend: View {
  @Environment(\.pmTheme) private var theme
  enum Shape { case rect, line }

  let series: [PMChartPaint]
  let shape: Shape
  /// The series drawn as lines in a plot of fills (BarChart's `lines`): their keys are lines.
  var lineKeys: Set<String> = []
  var hidden: Set<String> = []
  var onToggle: ((String) -> Void)?

  var body: some View {
    let space = theme.defaultDensity.space
    // A key that is a button is a hit target tall, which already parts its
    // line from the next by more than the legend's `space-3`.
    PMFlowLayout(spacing: space.s5, lineSpacing: onToggle == nil ? space.s3 : space.s0) {
      ForEach(series) { entry in
        let shown = !hidden.contains(entry.key)
        if let onToggle {
          Button {
            onToggle(entry.key)
          } label: {
            key(entry, shown: shown).pmHitTarget()
          }
          .buttonStyle(.plain)
          .fixedSize()
          .accessibilityElement(children: .ignore)
          .accessibilityLabel(Text(entry.label))
          .accessibilityAddTraits(shown ? [.isButton, .isSelected] : .isButton)
          .pmMember("ChartLegend", ["part": "key", "pressed": String(shown)])
        } else {
          key(entry, shown: true).fixedSize()
        }
      }
    }
  }

  private func key(_ entry: PMChartPaint, shown: Bool) -> some View {
    let space = theme.defaultDensity.space
    return HStack(spacing: space.s2) {
      Group {
        switch lineKeys.contains(entry.key) ? .line : shape {
        case .rect:
          RoundedRectangle(cornerRadius: theme.radius.sm)
            .fill(shown ? entry.paint.color : .clear)
            .overlay {
              if !shown {
                RoundedRectangle(cornerRadius: theme.radius.sm)
                  .strokeBorder(theme.chart.other.color, lineWidth: PMChartMetrics.hairline)
              }
            }
            .frame(width: space.s3, height: space.s3)
        case .line:
          Capsule()
            .fill(shown ? entry.paint.color : .clear)
            .overlay {
              if !shown {
                Capsule().strokeBorder(theme.chart.other.color, lineWidth: PMChartMetrics.hairline)
              }
            }
            .frame(width: space.s4, height: PMChartMetrics.stroke)
        }
      }
      .accessibilityHidden(true)
      if let icon = entry.icon {
        PMIconView(icon, size: .sm).foregroundStyle(theme.colors.textMuted.color)
      }
      Text(entry.label)
        .foregroundStyle(shown ? theme.colors.textSecondary.color : theme.colors.textMuted.color)
    }
    .pmTextStyle(theme.text.sm)
  }
}

// MARK: - The readout

/// One row of the readout: the series' key, its value and its label.
struct PMChartReadoutRow: Identifiable {
  let key: String
  let label: String
  let value: String
  let paint: PMDynamicColor

  var id: String { key }
}

/// How the readout is drawn (`ChartTooltipConfig`): on with dots by default;
/// `.off` removes the visual layer only, so the spoken reading and the twin stay.
struct PMChartTooltipStyle {
  let visible: Bool
  let indicator: PMTooltipIndicator
  let hideLabel: Bool

  init(_ tooltip: PMChartTooltip?) {
    switch tooltip {
    case .off:
      (visible, indicator, hideLabel) = (false, .dot, false)
    case .config(let config):
      (visible, indicator, hideLabel) = (true, config.indicator ?? .dot, config.hideLabel ?? false)
    case .none:
      (visible, indicator, hideLabel) = (true, .dot, false)
    }
  }
}

/// The readout at the reading position (`chart-tooltip.module.css`): inside
/// the plot, not an overlay, and hidden from assistive technology, because the
/// plot's value says the same. The header names the position; each row leads
/// with the value in `text.primary`, then the series in `text.secondary`. A
/// position with no row to show, as when every series is hidden, shows none.
struct PMChartReadout: View {
  @Environment(\.pmTheme) private var theme
  let header: String?
  let rows: [PMChartReadoutRow]
  let style: PMChartTooltipStyle

  var body: some View {
    if !rows.isEmpty { card }
  }

  @ViewBuilder private var card: some View {
    let space = theme.defaultDensity.space
    let shape = RoundedRectangle(cornerRadius: theme.radius.md)
    VStack(alignment: .leading, spacing: space.s2) {
      if let header, !style.hideLabel {
        Text(header)
          .pmTextStyle(theme.text.xs)
          .foregroundStyle(theme.colors.textSecondary.color)
      }
      VStack(alignment: .leading, spacing: space.s1) {
        ForEach(rows) { row in
          HStack(alignment: .firstTextBaseline, spacing: space.s2) {
            Group {
              switch style.indicator {
              case .dot:
                Circle().fill(row.paint.color).frame(width: space.s2, height: space.s2)
              case .line:
                Rectangle().fill(row.paint.color)
                  .frame(width: space.s3, height: PMChartMetrics.stroke)
              }
            }
            .alignmentGuide(.firstTextBaseline) { $0[VerticalAlignment.center] }
            Text(row.value)
              .foregroundStyle(theme.colors.textPrimary.color)
              .pmTabularFigures(theme.numeric.tabular)
            Text(row.label)
              .foregroundStyle(theme.colors.textSecondary.color)
          }
          .pmTextStyle(theme.text.sm)
        }
      }
    }
    .fixedSize()
    .padding(space.s3)
    .background(theme.colors.bgOverlay.color, in: shape)
    .overlay { shape.strokeBorder(theme.colors.borderDefault.color, lineWidth: PMChartMetrics.hairline) }
    .pmShadow(theme.shadows.transient)
    .accessibilityHidden(true)
  }
}

/// Places a readout beside a point, opening toward the point's leading or
/// trailing side and centred on it vertically, then kept inside the space it
/// is offered, so a readout by a mark near an edge slides in rather than
/// leaving the chart.
struct PMChartAnchor: Layout {
  let point: CGPoint
  let opensLeading: Bool

  func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
    proposal.replacingUnspecifiedDimensions()
  }

  func placeSubviews(
    in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()
  ) {
    guard let view = subviews.first else { return }
    let size = view.sizeThatFits(.unspecified)
    let x = bounds.minX + (opensLeading ? point.x - size.width : point.x)
    let y = bounds.minY + point.y - size.height / 2
    view.place(
      at: CGPoint(
        x: min(max(bounds.minX, x), max(bounds.minX, bounds.maxX - size.width)),
        y: min(max(bounds.minY, y), max(bounds.minY, bounds.maxY - size.height))),
      anchor: .topLeading, proposal: ProposedViewSize(size))
  }
}

/// What a reader hears at a position (`announcement`, `seriesAnnouncement`):
/// a sentence, not the readout's layout.
enum PMChartSpoken {
  static func reading(_ header: String, _ rows: [PMChartReadoutRow]) -> String {
    guard !rows.isEmpty else { return "" }
    let values = rows.map { "\($0.label) \($0.value)" }.joined(separator: ", ")
    return header.isEmpty ? values : "\(header): \(values)"
  }

  /// One mark, first, and its band last, for a reader walking the series.
  static func mark(_ header: String, _ row: PMChartReadoutRow) -> String {
    let lead = "\(row.label): \(row.value)"
    return header.isEmpty ? lead : "\(lead) — \(header)"
  }
}

// MARK: - The twin

/// The twin's columns and rows, every cell formatted as the readout prints it.
struct PMChartTwinModel {
  struct Column {
    let label: String
    var numeric = false
  }

  let columns: [Column]
  let rows: [[String]]
}

/// The table twin (`chart-twin.module.css`): mandatory anatomy, the relief
/// channel the palette laws rely on. A ghost icon-only button at the frame's
/// end shows and hides a real `Table` of every value, so nothing is reachable
/// only by touch. The chart owns whether it is open, because that is the
/// reader's choice. An absent value shows an em dash, never a blank.
struct PMChartTwin: View {
  @Environment(\.pmTheme) private var theme
  @State private var open = false
  let label: String
  let model: PMChartTwinModel
  let messages: PMChartMessages

  var body: some View {
    let name = messages.tableLabel(label)
    VStack(alignment: .trailing, spacing: theme.defaultDensity.space.s3) {
      PMButton(
        props: PMButtonProps(
          label: open ? messages.hideTable(label) : messages.showTable(label),
          appearance: .ghostNeutral, size: .sm, icon: .table, iconOnly: true,
          onClick: { open.toggle() }))
      if open {
        PMTable(
          props: PMTableProps(
            caption: name,
            label: name,
            children: AnyView(
              Group {
                PMTable.Row(
                  props: PMTableRowProps(
                    children: AnyView(
                      ForEach(Array(model.columns.enumerated()), id: \.offset) { _, column in
                        PMTable.Header(
                          props: PMTableHeaderProps(
                            numeric: column.numeric, children: AnyView(Text(column.label))))
                      })))
                ForEach(Array(model.rows.enumerated()), id: \.offset) { _, row in
                  PMTable.Row(
                    props: PMTableRowProps(
                      children: AnyView(
                        ForEach(Array(row.enumerated()), id: \.offset) { at, cell in
                          PMTable.Cell(
                            props: PMTableCellProps(
                              numeric: model.columns.indices.contains(at)
                                && model.columns[at].numeric,
                              children: AnyView(Text(cell.isEmpty ? "—" : cell))))
                        })))
                }
              })))
        .frame(maxWidth: .infinity, alignment: .leading)
      }
    }
    .frame(maxWidth: .infinity, alignment: .trailing)
  }
}

extension PMChartTwinModel {
  /// A series chart's twin (`twinColumns`, `twinRows`): the x column, then one
  /// per series, every series whether shown or hidden, because the twin never
  /// hides data.
  @MainActor
  static func series(
    x: PMChartXAxis, categories: [String], rows: [PMChartRow], series: [PMChartPaint],
    format: PMValueFormat?, text: PMChartText
  ) -> PMChartTwinModel {
    PMChartTwinModel(
      columns: [Column(label: x.label ?? columnName(x.key))]
        + series.map { Column(label: $0.label, numeric: true) },
      rows: rows.enumerated().map { index, row in
        [categories.indices.contains(index) ? categories[index] : ""]
          + series.map { entry in row.pmMeasure(entry.key).map { text.number($0, format) } ?? "" }
      })
  }

  /// A field name as a heading when the axis has no label (`columnName`):
  /// `firstResponse` is `First response`. The fix is a label on the axis.
  static func columnName(_ key: String) -> String {
    var spaced = ""
    var previous: Character?
    for character in key {
      if character == "_" || character == "-" {
        // A run of separators is one space.
        if previous != "_" && previous != "-" { spaced.append(" ") }
      } else {
        if character.isUppercase, let previous, previous.isLowercase || previous.isNumber {
          spaced.append(" ")
        }
        spaced.append(character)
      }
      previous = character
    }
    let lowered = spaced.lowercased()
    return lowered.prefix(1).uppercased() + lowered.dropFirst()
  }
}

// MARK: - Axes

/// A tick's text (`chart-axis.module.css`): `text.xs`, `text.muted`, tabular
/// figures, so a column of figures lines up.
struct PMChartTick: View {
  @Environment(\.pmTheme) private var theme
  let text: String

  init(_ text: String) {
    self.text = text
  }

  var body: some View {
    Text(text)
      .pmTextStyle(theme.text.xs)
      .foregroundStyle(theme.colors.textMuted.color)
      .pmTabularFigures(theme.numeric.tabular)
      .lineLimit(1)
      .fixedSize()
  }
}

enum PMChartAxes {
  /// The value axis: a hairline gridline in `chart.grid` at each tick, and the
  /// tick's figure, at the plot's leading edge when the values run up it, as
  /// the web's y column does. The axis draws no line; the zero rule is a mark.
  /// On a plot `length` long, labels that would collide are left out at an
  /// even stride, the first and the last kept, and every tick and gridline
  /// stays: along the bottom as a continuous x's are (`crowded`), and up the
  /// side where two labels' centres come nearer than a label's line at the
  /// text size, `scale` times the estimate (`stacked`), as Compose's are.
  static func value(
    _ domain: PMChartDomain, _ grid: PMDynamicColor, vertical: Bool = true,
    length: CGFloat? = nil, scale: CGFloat = 1, label: @escaping (Double) -> String
  ) -> some AxisContent {
    let quiet =
      vertical
      ? stacked(domain.ticks, span: domain.range, length: length, scale: scale)
      : crowded(domain.ticks, span: domain.range, length: length, scale: scale, label: label)
    return AxisMarks(position: vertical ? .leading : .bottom, values: domain.ticks) { value in
      AxisGridLine(stroke: StrokeStyle(lineWidth: PMChartMetrics.hairline))
        .foregroundStyle(grid.color)
      if !quiet.contains(value.index) {
        AxisValueLabel(anchor: vertical ? nil : edge(value)) {
          if let number = value.as(Double.self) { PMChartTick(label(number)) }
        }
      }
    }
  }

  /// The labels not drawn up a value axis `length` long over `span`: where two
  /// neighbours' centres would come nearer than a label's line (the engine's
  /// line estimate, `scale` times its text estimate), labels are left out at
  /// an even stride, the first and the last kept. Nothing gives way before
  /// the plot is measured.
  static func stacked(
    _ ticks: [Double], span: ClosedRange<Double>, length: CGFloat?, scale: CGFloat
  ) -> Set<Int> {
    guard let length, length > 0, ticks.count >= 3, span.upperBound > span.lowerBound else {
      return []
    }
    let pitch = PMRecipe.chartTextEstimate * scale * PMRecipe.chartLineEstimate
    let at = { (index: Int) in
      CGFloat((ticks[index] - span.lowerBound) / (span.upperBound - span.lowerBound)) * length
    }
    func clear(_ kept: [Int]) -> Bool {
      zip(kept, kept.dropFirst()).allSatisfy { abs(at($1) - at($0)) >= pitch }
    }
    let every = Array(ticks.indices)
    if clear(every) { return [] }
    var drawn = [0]
    for most in stride(from: ticks.count - 1, through: 2, by: -1) {
      let strided = PMChartThinning.kept(ticks.count, capacity: most)
      if clear(strided) {
        drawn = strided
        break
      }
    }
    return Set(every).subtracting(drawn)
  }

  /// The anchor of a label along the bottom of a continuous axis (`anchorAtEnds`):
  /// the ticks at its two ends are the plot's ends, so their labels start and
  /// end there rather than centre past the edge; the rest centre under their tick.
  static func edge(_ value: AxisValue) -> UnitPoint {
    value.index == 0 ? .topLeading : value.index == value.count - 1 ? .topTrailing : .top
  }

  /// A band axis: each band's label, centred on it, never rotated; labels
  /// that would collide are thinned, as the web's `thinLabels` does.
  ///
  /// On a vertical band axis (a horizontal BarChart's names, a heatmap's rows)
  /// the labels sit in the leading gutter when `gutter` is set; otherwise Swift
  /// Charts may set each above its band inside the plot when the names are
  /// long, which keeps a long name whole on a phone's width.
  static func band(
    _ bands: [String], vertical: Bool = true, gutter: Bool = false,
    anchors: [String: UnitPoint] = [:], label: @escaping (String) -> String
  ) -> some AxisContent {
    AxisMarks(
      preset: gutter ? .aligned : .automatic, position: vertical ? .bottom : .leading, values: bands
    ) { value in
      AxisValueLabel(
        anchor: value.as(String.self).flatMap { anchors[$0] }, collisionResolution: .greedy,
        orientation: .horizontal
      ) {
        if let band = value.as(String.self) { PMChartTick(label(band)) }
      }
    }
  }

  /// The anchors of band labels along the bottom of a plot `length` long
  /// (`anchorAtEnds`): a label wider than the room beside its band at either
  /// end starts on the first band's centre or ends on the last's, where
  /// centred it would lie past the plot's edge; the rest centre on their band.
  static func bandAnchors(
    _ bands: [String], kept: [String], length: CGFloat?, label: (String) -> String
  ) -> [String: UnitPoint] {
    var seen = Set<String>()
    let distinct = bands.filter { seen.insert($0).inserted }
    guard let length, length > 0, !distinct.isEmpty else { return [:] }
    let step = length / CGFloat(distinct.count)
    var anchors: [String: UnitPoint] = [:]
    for band in kept {
      guard let index = distinct.firstIndex(of: band) else { continue }
      let centre = (CGFloat(index) + 0.5) * step
      let half = PMChartMetrics.estimate(label(band), size: PMRecipe.chartTextEstimate) / 2
      if centre - half < 0 {
        anchors[band] = .topLeading
      } else if centre + half > length {
        anchors[band] = .topTrailing
      }
    }
    return anchors
  }

  /// A continuous x axis, by its own ticks and no gridlines: x is not a value
  /// axis. Each label is centred under its tick, as the web's are, and a tick
  /// whose label repeats the one before it is dropped.
  static func continuous(
    _ ticks: [Double], span: ClosedRange<Double>? = nil, length: CGFloat? = nil,
    label: @escaping (Double) -> String
  ) -> some AxisContent {
    let kept = distinct(ticks, label: label)
    let quiet = crowded(kept, span: span, length: length, label: label)
    return AxisMarks(values: kept) { value in
      if !quiet.contains(value.index) {
        AxisValueLabel(anchor: edge(value), collisionResolution: .greedy, orientation: .horizontal) {
          if let number = value.as(Double.self) { PMChartTick(label(number)) }
        }
      }
    }
  }

  /// The labels not drawn on an axis whose ticks the scale chose. Where two
  /// centred neighbours would come nearer than the gap the engine thins labels
  /// by, labels are left out at an even stride, the first and the last kept
  /// (`spaceLabels`); every tick stays. Then the labels beside an anchored end
  /// give way to it (`anchorAtEnds`): a label at an end of the plot starts or
  /// ends there, up to half its width nearer its neighbour, and the nearest
  /// drawn label is left out when the two would come nearer than the gap,
  /// where they would read as one. Positions are on a plot `length` long over
  /// `span`, the widths the engine's estimates at `scale` times its text
  /// size; nothing gives way before the plot is measured.
  static func crowded(
    _ ticks: [Double], span: ClosedRange<Double>?, length: CGFloat?, scale: CGFloat = 1,
    label: (Double) -> String
  ) -> Set<Int> {
    guard let span, let length, length > 0, ticks.count >= 3, span.upperBound > span.lowerBound
    else { return [] }
    let widths = ticks.map {
      PMChartMetrics.estimate(label($0), size: PMRecipe.chartTextEstimate * scale)
    }
    func at(_ index: Int) -> CGFloat {
      CGFloat((ticks[index] - span.lowerBound) / (span.upperBound - span.lowerBound)) * length
    }
    func place(_ index: Int) -> (start: CGFloat, end: CGFloat, anchored: Bool) {
      let at = at(index)
      let width = widths[index]
      if at - width / 2 < 0 { return (at, at + width, true) }
      if at + width / 2 > length { return (at - width, at, true) }
      return (at - width / 2, at + width / 2, false)
    }
    func clear(_ kept: [Int]) -> Bool {
      zip(kept, kept.dropFirst()).allSatisfy { before, index in
        (at(index) - widths[index] / 2) - (at(before) + widths[before] / 2)
          >= PMRecipe.chartLabelGap
      }
    }
    let every = Array(ticks.indices)
    var drawn = every
    if !clear(every) {
      drawn = [0]
      for most in stride(from: ticks.count - 1, through: 2, by: -1) {
        let strided = PMChartThinning.kept(ticks.count, capacity: most)
        if clear(strided) {
          drawn = strided
          break
        }
      }
    }
    var quiet = Set(every).subtracting(drawn)
    let last = ticks.count - 1
    let second = drawn.dropFirst().first ?? last
    let penultimate = drawn.last == last ? drawn.dropLast().last ?? 0 : 0
    if second < last, place(0).anchored,
      place(second).start - place(0).end < PMRecipe.chartLabelGap
    {
      quiet.insert(second)
    }
    if penultimate > 0, place(last).anchored,
      place(last).start - place(penultimate).end < PMRecipe.chartLabelGap
    {
      quiet.insert(penultimate)
    }
    return quiet
  }

  /// A time axis: the scale's own ticks, each labelled at the axis's
  /// granularity, a tick whose label repeats the one before it dropped
  /// (`dropRepeats`), as the web's are. `grid` draws a gridline at each, as a
  /// scatter's x, which is a value axis, does.
  static func time(
    _ axis: PMChartTimeAxis, grid: PMDynamicColor? = nil, length: CGFloat? = nil,
    label: @escaping (Date) -> String
  ) -> some AxisContent {
    let kept = distinct(axis.ticks, label: label)
    let quiet = crowded(
      kept.map(\.timeIntervalSince1970),
      span: axis.lower.timeIntervalSince1970...axis.range.upperBound.timeIntervalSince1970,
      length: length
    ) { label(Date(timeIntervalSince1970: $0)) }
    return AxisMarks(values: kept) { value in
      if let grid {
        AxisGridLine(stroke: StrokeStyle(lineWidth: PMChartMetrics.hairline))
          .foregroundStyle(grid.color)
      }
      if !quiet.contains(value.index) {
        AxisValueLabel(anchor: edge(value), collisionResolution: .greedy, orientation: .horizontal) {
          if let date = value.as(Date.self) { PMChartTick(label(date)) }
        }
      }
    }
  }

  /// The values whose label differs from the label before it.
  static func distinct<Value>(_ values: [Value], label: (Value) -> String) -> [Value] {
    var kept: [Value] = []
    var last: String?
    for value in values {
      let text = label(value)
      if text != last { kept.append(value) }
      last = text
    }
    return kept
  }

  /// The bands whose labels are drawn along a band axis `length` long
  /// (`cartesianGeometry`'s `thinLabels` over `labelCapacity`): labels side by
  /// side across the plot fit by the widest label's estimated width, labels
  /// stacked down it by a line box each, and whole labels drop at an even
  /// stride with the first and the last kept. Every band before the plot is
  /// measured.
  static func thinned(
    _ bands: [String], length: CGFloat?, across: Bool, label: (String) -> String
  ) -> [String] {
    var seen = Set<String>()
    let distinct = bands.filter { seen.insert($0).inserted }
    guard let length else { return distinct }
    let each =
      across
      ? distinct.map { PMChartMetrics.estimate(label($0), size: PMRecipe.chartTextEstimate) }.max() ?? 0
      : PMRecipe.chartTextEstimate * PMRecipe.chartLineEstimate
    let capacity = PMChartThinning.capacity(length, each: each, gap: PMRecipe.chartLabelGap)
    return PMChartThinning.kept(distinct.count, capacity: capacity).map { distinct[$0] }
  }

  /// The value gridlines on both axes of a scatter, whose two axes are both value axes.
  static func both(
    _ ticks: [Double], _ grid: PMDynamicColor, vertical: Bool, span: ClosedRange<Double>? = nil,
    length: CGFloat? = nil, label: @escaping (Double) -> String
  ) -> some AxisContent {
    let quiet = vertical ? [] : crowded(ticks, span: span, length: length, label: label)
    return AxisMarks(position: vertical ? .leading : .bottom, values: ticks) { value in
      AxisGridLine(stroke: StrokeStyle(lineWidth: PMChartMetrics.hairline))
        .foregroundStyle(grid.color)
      if !quiet.contains(value.index) {
        AxisValueLabel(
          anchor: vertical ? nil : edge(value), collisionResolution: .greedy,
          orientation: .horizontal
        ) {
          if let number = value.as(Double.self) { PMChartTick(label(number)) }
        }
      }
    }
  }
}

// MARK: - Marks the members share

/// A marker (`line-chart.md`): an 8pt dot in the series' paint inside a 2pt
/// ring of `bg.surface`, so it stays legible where lines cross; the ring
/// thickens while the marker is read.
struct PMChartMarker: View {
  @Environment(\.pmTheme) private var theme
  let paint: PMDynamicColor
  var diameter: CGFloat = PMChartMetrics.markerDiameter
  var active = false

  var body: some View {
    let ring = active ? PMChartMetrics.ringActive : PMChartMetrics.ring
    Circle()
      .fill(paint.color)
      .frame(width: diameter, height: diameter)
      .padding(ring)
      .background(Circle().fill(theme.colors.bgSurface.color))
  }
}

/// What a member draws of its data, in the plot's points, which a line's or a
/// band's label keeps clear of (`DataInk`): its marks' boxes, the strokes
/// through its points (`nil` at a gap), and its filled areas down to their
/// floors, drawn along `curve`.
struct PMChartDataInk {
  enum Curve { case linear, monotone, step }

  var boxes: [CGRect] = []
  var strokes: [[CGPoint?]] = []
  var fills: [(tops: [CGPoint?], floors: [CGFloat])] = []
  var curve: Curve = .linear

  /// The box a marker or a point `diameter` across covers, its ring
  /// included (`dotBox`).
  static func dot(_ point: CGPoint, diameter: CGFloat) -> CGRect {
    let reach = diameter / 2 + PMChartMetrics.ring
    return CGRect(x: point.x - reach, y: point.y - reach, width: reach * 2, height: reach * 2)
  }

  /// The box a marker at `point` covers.
  static func marker(_ point: CGPoint) -> CGRect {
    dot(point, diameter: PMChartMetrics.markerDiameter)
  }

  /// Whether a label's box would be drawn over the data (`overData`): over a
  /// mark's box, within the surface gap of a stroke, or over a fill. A stroke
  /// and a fill are measured over the box's own width, so a label beside
  /// where a line rises is clear of it.
  func covers(_ box: CGRect) -> Bool {
    if boxes.contains(where: { !PMChartAnnotationLayer.apart(box, $0) }) { return true }
    let near = box.insetBy(dx: -PMChartMetrics.gap, dy: -PMChartMetrics.gap)
    func reaches(_ points: [CGPoint?], _ index: Int, floors: [CGFloat]) -> Bool {
      guard index > 0, let from = points[index - 1], let to = points[index],
        let (low, high) = span(from, to, near.minX, near.maxX)
      else { return false }
      // Touching counts: a flat stroke covers a range with no height.
      return !(near.maxY < (floors + [low]).min()! || (floors + [high]).max()! < near.minY)
    }
    let stroked = strokes.contains { stroke in
      stroke.indices.contains { reaches(stroke, $0, floors: []) }
    }
    return stroked
      || fills.contains { fill in
        fill.tops.indices.contains { index in
          let floors = index > 0 ? [fill.floors[index - 1], fill.floors[index]] : []
          return reaches(fill.tops, index, floors: floors)
        }
      }
  }

  /// The y range the curve from `from` to `to` covers between `x0` and `x1`,
  /// or `nil` where it does not reach them (`curveSpan`). A step holds its
  /// first y until it turns at the next point; a monotone curve strays from
  /// its chord by at most a quarter of its rise, inside its two points' range.
  private func span(_ from: CGPoint, _ to: CGPoint, _ x0: CGFloat, _ x1: CGFloat)
    -> (CGFloat, CGFloat)?
  {
    let low = max(x0, min(from.x, to.x))
    let high = min(x1, max(from.x, to.x))
    guard low <= high else { return nil }
    let bottom = min(from.y, to.y)
    let top = max(from.y, to.y)
    if curve == .step { return to.x >= low && to.x <= high ? (bottom, top) : (from.y, from.y) }
    guard from.x != to.x else { return (bottom, top) }
    let at = { (x: CGFloat) in from.y + (to.y - from.y) * (x - from.x) / (to.x - from.x) }
    let stray = curve == .monotone ? (top - bottom) / 4 : 0
    return (max(min(at(low), at(high)) - stray, bottom), min(max(at(low), at(high)) + stray, top))
  }
}

/// The annotation layer (`chart-annotations.module.css`): a line is a dashed
/// hairline in `chart.axis` with its label in `text.xs` `text.muted` in clear
/// space; a band is washed in `chart.other` at 0.08 between hairline edges; a
/// point is a marker in `chart.axis` with its label above it. An annotation
/// never moves the centre of the diverging colours.
struct PMChartAnnotationLayer {
  let annotations: [PMChartAnnotation]
  let theme: PMTheme
  /// The axis the values are on: `y` for a vertical value axis, `x` for a horizontal one.
  var horizontalValues = false
  /// The measured plot and the value axis's domain, which place a line's or a
  /// band's label as the engine does (`annotationLayers`); before the plot is
  /// measured every label sits above its rule at the plot's end.
  var plot: CGSize? = nil
  var domain: PMChartDomain? = nil
  /// What the member draws of its data, which a line's or a band's label keeps clear of.
  var data = PMChartDataInk()

  /// Where a line's or a band's label sits: above its rule or below it, at
  /// the plot's end or at its start.
  struct Placement {
    var below = false
    var leading = false
  }

  /// The labels placed, their boxes, and the annotations whose label has no clear place.
  private struct Placed {
    var placements: [Int: Placement] = [:]
    var boxes: [CGRect] = []
    var unlabelled: [Int] = []
  }

  /// Where each line's and band's label sits, by the annotation's position: a
  /// label absent here is not drawn.
  func placements() -> [Int: Placement] { placed().placements }

  /// The boxes of the line and band labels the layer draws, in the plot's
  /// points: what a LineChart's end labels keep clear of (`endLabelsClearOf`).
  /// Empty before the plot is measured.
  func drawnLabelBoxes() -> [CGRect] { placed().boxes }

  /// The readout's rows for each line and band whose label has no clear
  /// place, read at every reading after the series (`annotationNotes`); none
  /// before the plot is measured.
  @MainActor
  func notes(format: PMValueFormat?, text: PMChartText) -> [PMChartReadoutRow] {
    placed().unlabelled.compactMap { index in
      let key = "annotation-\(index)"
      switch annotations[index] {
      case .line(let line):
        return line.label.map {
          PMChartReadoutRow(
            key: key, label: $0, value: text.number(line.value, format), paint: theme.chart.axis)
        }
      case .band(let band):
        let low = text.number(min(band.from, band.to), format)
        let high = text.number(max(band.from, band.to), format)
        return band.label.map {
          PMChartReadoutRow(key: key, label: $0, value: "\(low)–\(high)", paint: theme.chart.axis)
        }
      case .point: return nil
      }
    }
  }

  /// Whether two estimated label boxes share no area, as the engine decides it.
  static func apart(_ left: CGRect, _ right: CGRect) -> Bool {
    left.maxX <= right.minX || right.maxX <= left.minX || left.maxY <= right.minY
      || right.maxY <= left.minY
  }

  /// A line's or a band's labelled value: a band's label sits on its edge
  /// nearer the plot's top, or its leading edge when the values run across.
  private func labelled(_ annotation: PMChartAnnotation) -> (Double, String)? {
    switch annotation {
    case .line(let line): return line.label.map { (line.value, $0) }
    case .band(let band):
      return band.label.map {
        (horizontalValues ? min(band.from, band.to) : max(band.from, band.to), $0)
      }
    case .point: return nil
    }
  }

  /// Each line's label, then each band's, at the first of its places that is
  /// inside the plot and clear of the data and of every label placed before
  /// it (`annotationLayers`). On a vertical value axis the places are the
  /// plot's end above the rule, its end below, its start above and its start
  /// below; on a horizontal one the rule's top, ending on it or starting past
  /// it. A label with none is not drawn, and the readout says it instead.
  private func placed() -> Placed {
    var result = Placed()
    let rules = annotations.indices.filter {
      if case .line = annotations[$0] { return true }
      return false
    }
    let bands = annotations.indices.filter {
      if case .band = annotations[$0] { return true }
      return false
    }
    let estimate = PMRecipe.chartTextEstimate
    let line = estimate * PMRecipe.chartLabelLine
    let gap = PMChartMetrics.ruleLabelGap
    for index in rules + bands {
      guard let (value, text) = labelled(annotations[index]) else { continue }
      guard let plot, let domain, domain.upper > domain.lower else {
        result.placements[index] = Placement()
        continue
      }
      let width = PMChartMetrics.estimate(text, size: estimate)
      let box = { (x: CGFloat, baseline: CGFloat) in
        CGRect(x: x, y: baseline - line, width: width, height: line)
      }
      var candidates: [(Placement, CGRect)]
      if horizontalValues {
        let at = domain.place(value, length: plot.width, vertical: false)
        candidates = [
          (Placement(), box(at - width, estimate)),
          (Placement(leading: true), box(at + gap, estimate)),
        ]
      } else {
        let at = domain.place(value, length: plot.height)
        let above = at - gap
        let below = at + gap + estimate
        candidates = [
          (Placement(), box(plot.width - width, above)),
          (Placement(below: true), box(plot.width - width, below)),
          (Placement(leading: true), box(0, above)),
          (Placement(below: true, leading: true), box(0, below)),
        ]
      }
      let clear = candidates.first { _, box in
        box.minX >= 0 && box.maxX <= plot.width && box.maxY - estimate >= 0
          && box.maxY <= plot.height && !data.covers(box)
          && !result.boxes.contains { !Self.apart(box, $0) }
      }
      if let (placement, box) = clear {
        result.placements[index] = placement
        result.boxes.append(box)
      } else {
        result.unlabelled.append(index)
      }
    }
    return result
  }

  @ChartContentBuilder
  func wash() -> some ChartContent {
    ForEach(Array(annotations.enumerated()), id: \.offset) { _, annotation in
      if case .band(let band) = annotation {
        if horizontalValues {
          RectangleMark(xStart: .value(band.label ?? "", band.from), xEnd: .value(band.label ?? "", band.to))
            .foregroundStyle(theme.chart.other.color.opacity(PMChartMetrics.bandWash))
        } else {
          RectangleMark(yStart: .value(band.label ?? "", band.from), yEnd: .value(band.label ?? "", band.to))
            .foregroundStyle(theme.chart.other.color.opacity(PMChartMetrics.bandWash))
        }
      }
    }
  }

  @ChartContentBuilder
  func ink() -> some ChartContent {
    let placed = placements()
    ForEach(Array(annotations.enumerated()), id: \.offset) { index, annotation in
      if case .line(let line) = annotation {
        rule(
          line.value, label: placed[index] != nil ? line.label : nil,
          at: placed[index] ?? Placement(), dashed: true)
      } else if case .band(let band) = annotation {
        // The label sits on the edge nearer the plot's top, or its leading
        // edge when the values run across (`annotationLayers`).
        let labelled = horizontalValues ? min(band.from, band.to) : max(band.from, band.to)
        let other = labelled == band.to ? band.from : band.to
        rule(other, label: nil, at: Placement(), dashed: false)
        rule(
          labelled, label: placed[index] != nil ? band.label : nil,
          at: placed[index] ?? Placement(), dashed: false)
      }
    }
  }

  /// The point annotations, each at its place: `x` maps the annotation's x
  /// through the member's own axis (the band axis, which runs down a
  /// horizontal BarChart), and a point it cannot place is not drawn.
  @ChartContentBuilder
  func points<X: Plottable>(_ x: @escaping (PMChartValue) -> X?) -> some ChartContent {
    ForEach(Array(annotations.enumerated()), id: \.offset) { _, annotation in
      if case .point(let point) = annotation, let at = x(point.x) {
        if horizontalValues {
          PointMark(x: .value(point.label, point.y), y: .value(point.label, at))
            .symbol { PMChartMarker(paint: theme.chart.axis) }
            .annotation(position: .top, alignment: .center) {
              PMChartAnnotationLabel(text: point.label)
            }
        } else {
          PointMark(x: .value(point.label, at), y: .value(point.label, point.y))
            .symbol { PMChartMarker(paint: theme.chart.axis) }
            .annotation(position: .top, alignment: .center) {
              PMChartAnnotationLabel(text: point.label)
            }
        }
      }
    }
  }

  @ChartContentBuilder
  private func rule(_ value: Double, label: String?, at placement: Placement, dashed: Bool)
    -> some ChartContent
  {
    let style = StrokeStyle(
      lineWidth: PMChartMetrics.hairline, dash: dashed ? PMChartMetrics.dash : [])
    let alignment: Alignment = placement.leading ? .leading : .trailing
    if horizontalValues {
      RuleMark(x: .value(label ?? "", value))
        .lineStyle(style)
        .foregroundStyle(theme.chart.axis.color)
        .annotation(position: .top, alignment: alignment) {
          if let label {
            PMChartAnnotationLabel(text: label)
              .padding(.leading, placement.leading ? PMChartMetrics.ruleLabelGap : 0)
          }
        }
    } else {
      RuleMark(y: .value(label ?? "", value))
        .lineStyle(style)
        .foregroundStyle(theme.chart.axis.color)
        .annotation(
          position: placement.below ? .bottom : .top, alignment: alignment,
          spacing: PMChartMetrics.ruleLabelGap
        ) {
          if let label { PMChartAnnotationLabel(text: label) }
        }
    }
  }
}

/// An annotation's or a baseline's label: `text.xs`, `text.muted`, tabular
/// figures (`chart-annotations.module.css`).
struct PMChartAnnotationLabel: View {
  @Environment(\.pmTheme) private var theme
  let text: String

  var body: some View {
    Text(text)
      .pmTextStyle(theme.text.xs)
      .foregroundStyle(theme.colors.textMuted.color)
      .pmTabularFigures(theme.numeric.tabular)
      .lineLimit(1)
      .fixedSize()
  }
}

/// A line's end label (`line-chart.module.css`): `text.xs`, `text.secondary`,
/// tabular figures, so it reads as the series' value rather than a tick.
struct PMChartEndLabel: View {
  @Environment(\.pmTheme) private var theme
  let text: String

  var body: some View {
    Text(text)
      .pmTextStyle(theme.text.xs)
      .foregroundStyle(theme.colors.textSecondary.color)
      .pmTabularFigures(theme.numeric.tabular)
      .lineLimit(1)
      .fixedSize()
  }
}

extension PMChartBaseline {
  /// `baseline` is shorthand for a line annotation, and its first consumer.
  var annotation: PMChartAnnotation { .line(PMChartLineAnnotation(value: value, label: label)) }
}

// MARK: - Text that fits

extension PMChartMetrics {
  /// A run of text's width, estimated as the engine estimates it
  /// (`estimateTextWidth`): a tabular figure's advance for every UTF-16 unit,
  /// as JavaScript counts a string. A word is over-estimated, which drops a
  /// label rather than overlap two.
  static func estimate(_ text: String, size: CGFloat) -> CGFloat {
    CGFloat(text.utf16.count) * size * PMRecipe.chartTextAdvance
  }
}

/// The engine's `labelCapacity` and `thinLabels`: how many labels fit along a
/// length, and which are kept when fewer fit than there are. Labels are never
/// shrunk and never overlap, so whole labels drop at an even stride, the first
/// and the last always kept.
enum PMChartThinning {
  /// How many labels `each` long, `gap` apart, fit along `length`; at least one.
  static func capacity(_ length: CGFloat, each: CGFloat, gap: CGFloat = 0) -> Int {
    let step = each + gap
    guard step > 0, length.isFinite else { return 1 }
    return max(1, Int((length / step).rounded(.down)))
  }

  /// The positions kept of `count`, when `capacity` fit.
  static func kept(_ count: Int, capacity: Int) -> [Int] {
    guard count > 0 else { return [] }
    guard capacity > 1 else { return [0] }
    let stride = max(1, Int((Double(count) / Double(capacity)).rounded(.up)))
    var kept = (0..<count).filter { $0 % stride == 0 }
    // The last keeps its label even off the stride, in the place of the one before it.
    let last = count - 1
    if last % stride != 0 {
      if kept.count > 1 { kept.removeLast() }
      kept.append(last)
    }
    return kept
  }
}

// MARK: - The funnel

/// FunnelChart's figures (the engine's `funnel-chart.ts`): each stage's share
/// of the first stage, the share of the stage before that reached it, the words
/// the plot, the readout and the twin print, and what the plot has room for at
/// a measured size. A share or a step is `nil` where it would divide by zero or
/// a value is not a count, so nothing prints `NaN`. The stages are taken as
/// given: a stage that rises is drawn at its own length against the largest.
@MainActor
struct PMFunnel {
  /// The plot at a measured size (`FunnelPlot`), in points from its leading
  /// edge and its top.
  struct Layout {
    let width: CGFloat
    let height: CGFloat
    /// Each row's height: the plot's, shared by the stages.
    let row: CGFloat
    /// Each stage's row centre.
    let positions: [CGFloat]
    /// The label column's width, which a longer label ends in an ellipsis at.
    let labelWidth: CGFloat
    /// Where every bar starts: past the label column and its gap.
    let start: CGFloat
    /// How far the largest stage's bar runs.
    let run: CGFloat
    let thickness: CGFloat
    /// Each stage's bar length; zero for a stage that draws none.
    let lengths: [CGFloat]
    /// The stages whose label, and value when values are shown, the plot draws.
    let kept: [Int]
    let valuesShown: Bool
    let stepsShown: Bool

    /// A stage's bar end.
    func end(_ index: Int) -> CGFloat { start + (lengths.indices.contains(index) ? lengths[index] : 0) }

    /// The stage whose row holds a point `y` down the plot.
    func stage(at y: CGFloat) -> Int? {
      guard row > 0, !positions.isEmpty else { return nil }
      return min(positions.count - 1, max(0, Int((y / row).rounded(.down))))
    }
  }

  /// A share and a step: a percentage of a count, to one decimal place.
  static let share = PMValueFormat(style: .percent, maximumFractionDigits: 1)

  let stages: [PMFunnelStage]
  let format: PMValueFormat?
  let text: PMChartText
  /// Each stage's share of the first stage.
  let shares: [Double?]
  /// The share of the stage before that reached each stage; `nil` for the first.
  let rates: [Double?]

  init(stages: [PMFunnelStage], format: PMValueFormat?, text: PMChartText) {
    let first = stages.first?.value ?? 0
    self.stages = stages
    self.format = format
    self.text = text
    self.shares = stages.map { Self.ratio($0.value, first) }
    self.rates = stages.indices.map { $0 == 0 ? nil : Self.ratio(stages[$0].value, stages[$0 - 1].value) }
  }

  /// Whether a value is a count a bar can draw: finite, zero or more.
  static func counts(_ value: Double) -> Bool { value.isFinite && value >= 0 }

  /// `part` over `whole`, or `nil` when there is no ratio to state.
  static func ratio(_ part: Double, _ whole: Double) -> Double? {
    counts(part) && counts(whole) && whole > 0 ? part / whole : nil
  }

  /// The largest count, which the longest bar stands for.
  var largest: Double { max(0, stages.map(\.value).filter(Self.counts).max() ?? 0) }

  /// A stage's value as printed; empty for a value that is not a number.
  func value(_ index: Int) -> String { text.number(stages[index].value, format) }

  /// A stage's value and its share as one line, "1,180 · 95.2%"; an em dash
  /// stands for a value that is not a number.
  func amount(_ index: Int) -> String {
    let printed = value(index)
    let shown = printed.isEmpty ? "—" : printed
    guard let share = shares[index] else { return shown }
    return "\(shown) · \(text.number(share, Self.share))"
  }

  /// The step into a stage in the catalog's words ("62% continued"); `nil`
  /// for the first stage and after a stage of zero.
  func step(_ index: Int) -> String? {
    rates[index].map { text.messages.continued(text.number($0, Self.share)) }
  }

  /// What a reader hears at a stage: its label and value, its share and its step.
  func announcement(_ index: Int) -> String {
    let printed = value(index)
    var parts = ["\(stages[index].label): \(printed.isEmpty ? "—" : printed)"]
    if let share = shares[index] { parts.append(text.number(share, Self.share)) }
    if let step = step(index) { parts.append(step) }
    return parts.joined(separator: ", ")
  }

  /// What `onSelect` reports at a stage; `nil` for a value that is not a number.
  func selection(_ index: Int) -> PMFunnelSelection? {
    guard stages.indices.contains(index), stages[index].value.isFinite else { return nil }
    let stage = stages[index]
    return PMFunnelSelection(index: Double(index), key: stage.key, label: stage.label, value: stage.value)
  }

  /// The twin's rows: stage, value, share and step, a cell empty where there is none.
  var twinRows: [[String]] {
    stages.indices.map { index in
      [
        stages[index].label, value(index),
        shares[index].map { text.number($0, Self.share) } ?? "",
        rates[index].map { text.number($0, Self.share) } ?? "",
      ]
    }
  }

  /// The plot at `width` × `height`, its words estimated at the type `size`
  /// and laid in lines `line` tall, its bars at most `cap` thick (`funnelChartModel`).
  ///
  /// Every row is one line or more, so a label and its value are drawn whole or
  /// not at all; when the rows are shorter than a line, whole labels drop at an
  /// even stride. The bars run from the label column to where the longest value
  /// still fits after the longest bar; a plot too narrow for both leaves the
  /// values to the readout and the twin. The step rates take a line between two
  /// bars, so they are drawn only when every row has room for a line and the
  /// thinnest bar, and all of them or none are.
  func layout(width: CGFloat, height: CGFloat, size: CGFloat, line: CGFloat, cap: CGFloat) -> Layout? {
    guard width > 0 else { return nil }
    let widest = stages.map { PMChartMetrics.estimate($0.label, size: size) }.max() ?? 0
    let labelWidth = min(width * PMRecipe.funnelLabelShare, max(0, widest))
    let start = labelWidth > 0 ? labelWidth + PMRecipe.funnelTextGap : 0
    return layout(
      region: width - start, height: height, start: start, labelWidth: labelWidth, size: size,
      line: line, cap: cap)
  }

  /// The plot whose bars' region, past the label column, is `region` wide:
  /// the rest of `layout(width:…)`, for a plot whose label column is laid out
  /// by its words' own widths rather than their estimate. `start` and
  /// `labelWidth` place the region in the plot, zero when the caller places it.
  func layout(
    region: CGFloat, height: CGFloat, start: CGFloat = 0, labelWidth: CGFloat = 0, size: CGFloat,
    line: CGFloat, cap: CGFloat
  ) -> Layout? {
    guard height > 0, !stages.isEmpty else { return nil }
    let count = stages.count
    let row = height / CGFloat(count)
    let positions = (0..<count).map { row * (CGFloat($0) + 0.5) }
    let kept = PMChartThinning.kept(count, capacity: PMChartThinning.capacity(height, each: line))
    let width = start + region
    let amountWidth = max(
      0, stages.indices.map { PMChartMetrics.estimate(amount($0), size: size) }.max() ?? 0)
    let withValues = region - PMRecipe.funnelTextGap - amountWidth
    let valuesShown = withValues >= PMRecipe.funnelMinRun
    let run = max(0, valuesShown ? withValues : region)
    let largest = largest
    let lengths = stages.map { stage -> CGFloat in
      largest > 0 && Self.counts(stage.value) ? CGFloat(stage.value / largest) * run : 0
    }
    let stepWidth = stages.indices.map { PMChartMetrics.estimate(step($0) ?? "", size: size) }.max() ?? 0
    let stepsShown =
      count > 1 && row - line >= PMRecipe.funnelMinBar && max(0, stepWidth) <= region
    let thickness = min(
      cap,
      max(PMGeometry.hairline, stepsShown ? row - line : row * (1 - PMRecipe.funnelRowSpacing)))
    return Layout(
      width: width, height: height, row: row, positions: positions, labelWidth: labelWidth,
      start: start, run: run, thickness: thickness, lengths: lengths, kept: kept,
      valuesShown: valuesShown, stepsShown: stepsShown)
  }
}

// MARK: - The treemap

/// The squarified treemap layout (`squarify`; Bruls, Huizing and van Wijk):
/// one rectangle per value, each with an area proportional to its value, that
/// together tile `box` with no gap and no overlap. The values are laid out in
/// the order given, largest first, each above zero. A row of rectangles runs
/// along the box's shorter side and grows while the next value keeps its worst
/// aspect ratio from rising; the last rectangle of a row and the last row take
/// what remains, so rounding leaves no sliver uncovered. The same values and
/// box always give the same rectangles.
enum PMSquarify {
  static func tiles(_ values: [Double], in box: CGRect) -> [CGRect] {
    guard !values.isEmpty else { return [] }
    let total = values.reduce(0, +)
    let size = box.size
    guard total > 0, size.width > 0, size.height > 0 else {
      return values.map { _ in CGRect(origin: box.origin, size: .zero) }
    }
    let scale = Double(size.width * size.height) / total
    let areas = values.map { $0 * scale }
    var tiles: [CGRect] = []
    var x = Double(box.origin.x)
    var y = Double(box.origin.y)
    var width = Double(size.width)
    var height = Double(size.height)
    var start = 0
    while start < areas.count {
      let side = min(width, height)
      var end = start + 1
      while end < areas.count, worst(areas, start, end + 1, side) <= worst(areas, start, end, side) {
        end += 1
      }
      let row = areas[start..<end].reduce(0, +)
      let last = end == areas.count
      if width >= height {
        // A column at the left, across the box's height.
        let thickness = last ? width : row / height
        var at = y
        for index in start..<end {
          let length = index == end - 1 ? y + height - at : areas[index] / thickness
          tiles.append(CGRect(x: x, y: at, width: thickness, height: length))
          at += length
        }
        x += thickness
        width -= thickness
      } else {
        // A row at the top, across the box's width.
        let thickness = last ? height : row / width
        var at = x
        for index in start..<end {
          let length = index == end - 1 ? x + width - at : areas[index] / thickness
          tiles.append(CGRect(x: at, y: y, width: length, height: thickness))
          at += length
        }
        y += thickness
        height -= thickness
      }
      start = end
    }
    return tiles
  }

  /// The worst aspect ratio of the areas from `from` up to `to`, laid along a
  /// side `side` long: the measure the layout keeps as low as it can.
  private static func worst(_ areas: [Double], _ from: Int, _ to: Int, _ side: Double) -> Double {
    var sum = 0.0
    for index in from..<to { sum += areas[index] }
    let side2 = side * side
    let sum2 = sum * sum
    return max((side2 * areas[from]) / sum2, sum2 / (side2 * areas[to - 1]))
  }
}

/// Treemap's tiling and words (the engine's `treemap.ts`): which items take
/// area and in what order, each tile's rectangle, its painted inset and its
/// pointer target, the plates that fit, the readout's words, the selection and
/// the twin. Two levels are drawn: an item with children is a group whose
/// children tile its rectangle, an item deeper than two levels is summed into
/// its ancestor at the second, and an item at the top level is a group of one.
/// An item with no positive value takes no area; the twin lists it and the
/// summary counts it.
@MainActor
struct PMTreemapTiling {
  /// An item that takes area, in reading order: by group, largest first, then
  /// by item, largest first (`TreemapLeaf`).
  struct Leaf {
    /// Unique in the chart: the item's key, after its group's for an item in a group.
    let id: String
    let key: String
    let label: String
    /// The value drawn: the item's own, or its children's sum.
    let value: Double
    /// The group's label, for an item in a group.
    let group: String?
    /// The position of the top-level item it belongs to, whose colour it takes.
    let top: Int
  }

  /// A label drawn on its tile: the item's label over its value, on a plate
  /// of the surface, its top leading corner at `x`, `y` and its room `width`.
  struct Plate: Equatable {
    let label: String
    let value: String
    let x: CGFloat
    let y: CGFloat
    let width: CGFloat
  }

  /// One item's rectangle (`TreemapTile`).
  struct Tile {
    let index: Int
    /// The layout's rectangle; the tiles cover the plot with no overlap.
    let rect: CGRect
    /// The painted rectangle: the layout's less the gap, never under the least paint.
    let paint: CGRect
    /// The pointer target: the layout's rectangle grown to the least hit area, inside the plot.
    let hit: CGRect
    let plate: Plate?
  }

  /// How the words are estimated and the parts measured.
  struct Metrics {
    /// The type size the widths are estimated at.
    let size: CGFloat
    /// One line of a plate.
    let line: CGFloat
    /// A plate's padding across.
    let padding: CGFloat
  }

  /// A share of the whole, to one decimal place.
  static let share = PMValueFormat(style: .percent, maximumFractionDigits: 1)

  let items: [PMTreemapItem]
  let format: PMValueFormat?
  let text: PMChartText
  /// Whether any top-level item has children: then colour names the group.
  let grouped: Bool
  let leaves: [Leaf]
  /// The total of the values that take area, which every share divides by.
  let total: Double
  /// The top-level items that take area, largest first.
  private let order: [Int]

  init(items: [PMTreemapItem], format: PMValueFormat?, text: PMChartText) {
    self.items = items
    self.format = format
    self.text = text
    grouped = items.contains(where: Self.hasChildren)
    let order = Self.largestFirst(items.map(Self.drawn)).filter { Self.drawn(items[$0]) > 0 }
    var leaves: [Leaf] = []
    for index in order {
      let top = items[index]
      guard let children = top.children, !children.isEmpty else {
        leaves.append(
          Leaf(
            id: top.key, key: top.key, label: top.label, value: Self.drawn(top), group: nil,
            top: index))
        continue
      }
      for at in Self.largestFirst(children.map(Self.drawn)) where Self.drawn(children[at]) > 0 {
        let child = children[at]
        leaves.append(
          Leaf(
            id: "\(top.key)/\(child.key)", key: child.key, label: child.label,
            value: Self.drawn(child), group: top.label, top: index))
      }
    }
    self.order = order
    self.leaves = leaves
    self.total = leaves.reduce(0) { $0 + $1.value }
  }

  /// Whether a value takes area: a finite number above zero.
  static func takesArea(_ value: Double) -> Bool { value.isFinite && value > 0 }

  static func hasChildren(_ item: PMTreemapItem) -> Bool { !(item.children ?? []).isEmpty }

  /// The value an item draws: its own for a leaf, its children's sum at any
  /// depth for an item with children; nothing for a value that takes no area.
  static func drawn(_ item: PMTreemapItem) -> Double {
    guard let children = item.children, !children.isEmpty else {
      return takesArea(item.value) ? item.value : 0
    }
    return children.reduce(0) { $0 + drawn($1) }
  }

  /// The positions of `values` from largest to smallest; equal values keep their order.
  static func largestFirst(_ values: [Double]) -> [Int] {
    values.indices.sorted { values[$0] > values[$1] || (values[$0] == values[$1] && $0 < $1) }
  }

  /// An item's value as printed: the sum it draws for an item with children.
  func value(_ item: PMTreemapItem) -> String {
    text.number(Self.hasChildren(item) ? Self.drawn(item) : item.value, format)
  }

  /// A value's share of the whole as printed; empty for one that takes no area.
  func shareText(_ value: Double) -> String {
    total > 0 && Self.takesArea(value) ? text.number(value / total, Self.share) : ""
  }

  /// The twin's rows, every item in the order given: group, item, value and
  /// share with groups; item, value and share with one level.
  var twinRows: [[String]] {
    items.flatMap { item -> [[String]] in
      if grouped, let children = item.children, !children.isEmpty {
        return children.map { [item.label, $0.label, value($0), shareText(Self.drawn($0))] }
      }
      return [(grouped ? [item.label] : []) + [item.label, value(item), shareText(Self.drawn(item))]]
    }
  }

  /// The facts the summary sentence states: the items listed, the groups and
  /// the items that take no area.
  func facts(label: String) -> PMTreemapSummaryFacts {
    let listed = twinRows.count
    return PMTreemapSummaryFacts(
      label: label, items: Double(listed), groups: grouped ? Double(items.count) : 0,
      absent: Double(listed - leaves.count))
  }

  /// A leaf's value and its share, "180 · 28.3%".
  func amount(_ index: Int) -> String {
    let leaf = leaves[index]
    return "\(text.number(leaf.value, format)) · \(text.number(total > 0 ? leaf.value / total : 0, Self.share))"
  }

  /// A leaf's value and its share as a reader hears them, "180, 28.3%".
  func spoken(_ index: Int) -> String {
    let leaf = leaves[index]
    let share = text.number(total > 0 ? leaf.value / total : 0, Self.share)
    return "\(text.number(leaf.value, format)), \(share)"
  }

  /// What a reader hears at a tile: the group, the item, its value and its share.
  func announcement(_ index: Int) -> String {
    let leaf = leaves[index]
    return "\(leaf.group.map { "\($0), " } ?? "")\(leaf.label): \(spoken(index))"
  }

  /// What `onSelect` reports at a tile: the item, the value it draws and its share.
  func selection(_ index: Int) -> PMDonutSelection? {
    guard leaves.indices.contains(index) else { return nil }
    let leaf = leaves[index]
    return PMDonutSelection(
      key: leaf.key, label: leaf.label, value: leaf.value, share: total > 0 ? leaf.value / total : 0)
  }

  /// The tiles at `width` × `height`, in reading order: the groups laid out by
  /// their sums, then each group's items inside its rectangle, so every item's
  /// area is its share of the whole.
  func tiles(width: CGFloat, height: CGFloat, metrics: Metrics) -> [Tile] {
    guard width > 0, height > 0 else { return [] }
    let whole = CGRect(x: 0, y: 0, width: width, height: height)
    let groups = PMSquarify.tiles(order.map { Self.drawn(items[$0]) }, in: whole)
    var tiles: [Tile] = []
    for (at, index) in order.enumerated() {
      let top = items[index]
      let rect = groups[at]
      let placed: [(rect: CGRect, group: CGRect?)]
      if let children = top.children, !children.isEmpty {
        let kept = Self.largestFirst(children.map(Self.drawn)).filter {
          Self.drawn(children[$0]) > 0
        }
        placed = PMSquarify.tiles(kept.map { Self.drawn(children[$0]) }, in: rect).map { ($0, rect) }
      } else {
        placed = [(rect, nil)]
      }
      for (tile, group) in placed {
        let leaf = leaves[tiles.count]
        let paint = Self.inset(tile, group: grouped ? (group ?? tile) : nil)
        tiles.append(
          Tile(
            index: tiles.count, rect: tile, paint: paint,
            hit: Self.hitArea(tile, width: width, height: height),
            plate: Self.plate(
              paint, label: leaf.label, value: text.number(leaf.value, format), metrics: metrics)))
      }
    }
    return tiles
  }

  /// A rectangle less its gap: each side in by half the gap between items,
  /// or, with groups, a side on its group's edge by half the gap between
  /// groups. A tile the gap would erase keeps the least paint, centred.
  static func inset(_ rect: CGRect, group: CGRect?) -> CGRect {
    // An edge within a hundredth of a point of its group's is on it, as the engine reads it.
    let near = { (a: CGFloat, b: CGFloat) in abs(a - b) < 0.01 }
    let half = { (edge: Bool) in (group != nil && edge ? PMRecipe.treemapGroupGap : PMChartMetrics.gap) / 2 }
    let origin = rect.origin
    let size = rect.size
    let left = half(group.map { near(origin.x, $0.origin.x) } ?? false)
    let top = half(group.map { near(origin.y, $0.origin.y) } ?? false)
    let right = half(
      group.map { near(origin.x + size.width, $0.origin.x + $0.size.width) } ?? false)
    let bottom = half(
      group.map { near(origin.y + size.height, $0.origin.y + $0.size.height) } ?? false)
    func fit(_ start: CGFloat, _ length: CGFloat, _ before: CGFloat, _ after: CGFloat)
      -> (at: CGFloat, size: CGFloat)
    {
      let inner = length - before - after
      if inner >= PMRecipe.treemapMinPaint { return (start + before, inner) }
      return (start + (length - PMRecipe.treemapMinPaint) / 2, PMRecipe.treemapMinPaint)
    }
    let across = fit(origin.x, size.width, left, right)
    let down = fit(origin.y, size.height, top, bottom)
    return CGRect(x: across.at, y: down.at, width: across.size, height: down.size)
  }

  /// The rectangle grown to the least hit area each way, kept inside the plot.
  static func hitArea(_ rect: CGRect, width: CGFloat, height: CGFloat) -> CGRect {
    func grow(_ start: CGFloat, _ length: CGFloat, _ limit: CGFloat) -> (at: CGFloat, size: CGFloat) {
      let grown = min(limit, max(length, PMChartMetrics.hitMinimum))
      return (min(limit - grown, max(0, start - (grown - length) / 2)), grown)
    }
    let across = grow(rect.origin.x, rect.size.width, width)
    let down = grow(rect.origin.y, rect.size.height, height)
    return CGRect(x: across.at, y: down.at, width: across.size, height: down.size)
  }

  /// The plate for a painted tile, or `nil` when the label and the value do
  /// not both fit inside it by their estimated widths and two lines.
  static func plate(_ paint: CGRect, label: String, value: String, metrics: Metrics) -> Plate? {
    let inset = PMRecipe.treemapPlateInset
    let room = paint.size.width - inset - inset
    let needs =
      max(
        PMChartMetrics.estimate(label, size: metrics.size),
        PMChartMetrics.estimate(value, size: metrics.size)) + metrics.padding + metrics.padding
    let tall = metrics.line + metrics.line + PMRecipe.treemapPlatePadding + PMRecipe.treemapPlatePadding
    guard room >= needs, paint.size.height - inset - inset >= tall else { return nil }
    return Plate(
      label: label, value: value, x: paint.origin.x + inset, y: paint.origin.y + inset, width: room)
  }
}

// MARK: - Polar geometry

/// The engine's `polar.ts`: angles run clockwise from 12 o'clock, and a point
/// at angle θ and radius r lies at `(sin θ · r, −cos θ · r)` from the centre,
/// the frame the donut's ring uses too.
enum PMPolar {
  /// The bearing of axis `index` of `count`, in radians.
  static func angle(_ index: Int, of count: Int) -> Double {
    count <= 0 ? 0 : Double.pi * 2 * Double(index) / Double(count)
  }

  static func point(_ angle: Double, _ radius: CGFloat, around center: CGPoint) -> CGPoint {
    CGPoint(
      x: center.x + CGFloat(sin(angle)) * radius, y: center.y - CGFloat(cos(angle)) * radius)
  }

  /// A ring through the spokes, a polygon, never a circle: the scale exists
  /// only on the spokes (`ringPath`).
  static func ring(_ count: Int, _ radius: CGFloat, around center: CGPoint) -> Path {
    var path = Path()
    guard count > 0, radius > 0 else { return path }
    for index in 0..<count {
      let at = point(angle(index, of: count), radius, around: center)
      if index == 0 { path.move(to: at) } else { path.addLine(to: at) }
    }
    path.closeSubpath()
    return path
  }

  /// A series' profile (`profilePath`): its vertices joined spoke to spoke
  /// with straight lines. A gap breaks the polygon at that vertex; the closing
  /// edge is drawn only when both its ends exist.
  static func profile(_ points: [CGPoint?]) -> Path {
    var path = Path()
    guard points.count >= 2 else { return path }
    if points.allSatisfy({ $0 != nil }) {
      for (index, point) in points.enumerated() {
        guard let point else { continue }
        if index == 0 { path.move(to: point) } else { path.addLine(to: point) }
      }
      path.closeSubpath()
      return path
    }
    var drawing = false
    for point in points + [points[0]] {
      guard let point else {
        drawing = false
        continue
      }
      if drawing { path.addLine(to: point) } else { path.move(to: point) }
      drawing = true
    }
    return path
  }
}

// MARK: - A figure as a chart writes it

extension PMValueFormat {
  /// `value` as a chart with this format writes it in `locale`: the same text
  /// the web's `ValueFormat` writes for the same locale, a half rounded away
  /// from zero as `Intl` rounds it. An app that writes a figure beside a chart
  /// (a Stat's value, a total) formats it here, so the two agree. The format's
  /// `date` style writes no number: a date is text, which a chart formats from
  /// its ISO string.
  public func string(_ value: Double, locale: Locale = .autoupdatingCurrent) -> String {
    PMChartText.number(value, self, locale)
  }
}
