// A report is a definition, and running it reads the events through `Query`
// (`apps/analytics/src/logic/reports.ts`). The result holds what a chart member takes and the same
// numbers as a table, so the chart and the table under it cannot disagree. The chart data is in
// this module's own types, which the app maps to the members' parameters.

import Foundation

struct FunnelStep: Hashable, Sendable {
  var type: StepType
  /// For a `feature` step: the feature's key, or nil for any feature.
  var feature: String? = nil
}

struct TrendDef: Hashable, Sendable {
  var range: RangeChoice
  var filters: [Filter]
  var segmentId: String?
  /// A measure's key. A key Tidemark no longer has is kept, and `fault` names it.
  var measure: String
  /// The grain, or nil for the one the range reads best at.
  var grain: Grain?
  var dim: Dim?
  var compare: Bool
  var display: TrendDisplay
  var annotations: Bool
}

struct FunnelDef: Hashable, Sendable {
  var range: RangeChoice
  var filters: [Filter]
  var segmentId: String?
  var steps: [FunnelStep]
  /// Days after the first step in which the rest must happen.
  var windowDays: Int
  var dim: Dim?
}

struct RetentionDef: Hashable, Sendable {
  var range: RangeChoice
  var filters: [Filter]
  var segmentId: String?
  var every: Every
  /// The first cohort's month, `2026-03`.
  var from: String
  var cohorts: Int
  /// The feature that counts as coming back, or nil for any.
  var feature: String?
}

struct BreakdownDef: Hashable, Sendable {
  var range: RangeChoice
  var filters: [Filter]
  var segmentId: String?
  var measure: String
  var dim: Dim
  var then: Dim?
  var display: BreakdownDisplay
}

struct DistributionDef: Hashable, Sendable {
  var range: RangeChoice
  var filters: [Filter]
  var segmentId: String?
  var metric: MetricKey
  var bins: Int?
}

struct ScatterDef: Hashable, Sendable {
  var range: RangeChoice
  var filters: [Filter]
  var segmentId: String?
  var x: MetricKey
  var y: MetricKey
  var size: MetricKey?
  var group: ScatterGroup
}

/// What is profiled: segments by id, or the values of one dimension by key.
enum ProfileBy: Hashable, Sendable {
  case segment
  case of(Dim)
}

struct ProfileDef: Hashable, Sendable {
  var range: RangeChoice
  var filters: [Filter]
  var segmentId: String?
  var by: ProfileBy
  var groups: [String]
  var axes: [AxisKey]
}

/// A report's definition: one of the kinds, each with its dates, its filters and its segment.
enum ReportDef: Hashable, Sendable {
  case trend(TrendDef)
  case funnel(FunnelDef)
  case retention(RetentionDef)
  case breakdown(BreakdownDef)
  case distribution(DistributionDef)
  case scatter(ScatterDef)
  case profile(ProfileDef)

  var kind: ReportKind {
    switch self {
    case .trend: .trend
    case .funnel: .funnel
    case .retention: .retention
    case .breakdown: .breakdown
    case .distribution: .distribution
    case .scatter: .scatter
    case .profile: .profile
    }
  }

  var range: RangeChoice {
    get {
      switch self {
      case .trend(let def): def.range
      case .funnel(let def): def.range
      case .retention(let def): def.range
      case .breakdown(let def): def.range
      case .distribution(let def): def.range
      case .scatter(let def): def.range
      case .profile(let def): def.range
      }
    }
    set { self = scoped(newValue, filters, segmentId) }
  }

  var filters: [Filter] {
    get {
      switch self {
      case .trend(let def): def.filters
      case .funnel(let def): def.filters
      case .retention(let def): def.filters
      case .breakdown(let def): def.filters
      case .distribution(let def): def.filters
      case .scatter(let def): def.filters
      case .profile(let def): def.filters
      }
    }
    set { self = scoped(range, newValue, segmentId) }
  }

  var segmentId: String? {
    get {
      switch self {
      case .trend(let def): def.segmentId
      case .funnel(let def): def.segmentId
      case .retention(let def): def.segmentId
      case .breakdown(let def): def.segmentId
      case .distribution(let def): def.segmentId
      case .scatter(let def): def.segmentId
      case .profile(let def): def.segmentId
      }
    }
    set { self = scoped(range, filters, newValue) }
  }

  /// The same definition with another scope.
  func scoped(_ range: RangeChoice, _ filters: [Filter], _ segmentId: String?) -> ReportDef {
    func apply<T>(_ def: T, _ path: (inout T) -> Void) -> T {
      var copy = def
      path(&copy)
      return copy
    }
    switch self {
    case .trend(let def):
      return .trend(apply(def) { $0.range = range; $0.filters = filters; $0.segmentId = segmentId })
    case .funnel(let def):
      return .funnel(apply(def) { $0.range = range; $0.filters = filters; $0.segmentId = segmentId })
    case .retention(let def):
      return .retention(apply(def) { $0.range = range; $0.filters = filters; $0.segmentId = segmentId })
    case .breakdown(let def):
      return .breakdown(apply(def) { $0.range = range; $0.filters = filters; $0.segmentId = segmentId })
    case .distribution(let def):
      return .distribution(apply(def) { $0.range = range; $0.filters = filters; $0.segmentId = segmentId })
    case .scatter(let def):
      return .scatter(apply(def) { $0.range = range; $0.filters = filters; $0.segmentId = segmentId })
    case .profile(let def):
      return .profile(apply(def) { $0.range = range; $0.filters = filters; $0.segmentId = segmentId })
    }
  }
}

struct Annotation: Hashable, Sendable, Identifiable {
  var id: String
  /// The day it marks, `2026-08-04`.
  var date: String
  var label: String
  var kind: AnnotationKind
}

/// What a mark or a table row stands for: a name for it, and the accounts behind it, by index.
struct Drill: Hashable, Sendable {
  var label: String
  var accounts: [Int]
}

struct ResultColumn: Hashable, Sendable {
  let key: String
  let header: String
  let unit: ValueUnit
}

/// What a table cell or a chart row holds: words, a number, or nothing.
enum CellValue: Hashable, Sendable {
  case text(String)
  case number(Double)
  case empty

  init(_ value: Double?) {
    self = value.map(CellValue.number) ?? .empty
  }

  init(_ value: String) {
    self = .text(value)
  }

  var number: Double? {
    if case .number(let value) = self { return value }
    return nil
  }

  var text: String? {
    if case .text(let value) = self { return value }
    return nil
  }
}

/// A table row.
struct ResultRow: Sendable, Identifiable {
  let id: String
  let cells: [String: CellValue]
  /// The accounts behind the row, found when asked for.
  var drill: (@Sendable () -> Drill?)? = nil
  /// One account the row is about.
  var accountId: String? = nil

  /// A cell by its column's key; a key the row lacks is empty.
  subscript(key: String) -> CellValue { cells[key] ?? .empty }
}

struct ResultTable: Sendable {
  let columns: [ResultColumn]
  let rows: [ResultRow]
}

struct Headline: Hashable, Sendable {
  var label: String
  var value: Double?
  var unit: ValueUnit
  var text: String? = nil
  /// The change against the previous period, as a share of it.
  var change: Double? = nil
  var lowerIsBetter = false
}

/// One row of a chart's data: words, a number or nothing by key.
typealias ChartRow = [String: CellValue]

struct ChartSeries: Hashable, Sendable {
  let key: String
  let label: String
}

/// A point a trend marks, on the row whose `date` is `x`, at the height `y`.
struct ChartPoint: Hashable, Sendable {
  let x: String
  let y: Double
  let label: String
}

struct FunnelStage: Hashable, Sendable {
  let key: String
  let label: String
  let value: Double
}

struct TreemapItem: Hashable, Sendable {
  let key: String
  let label: String
  let value: Double
  var children: [TreemapItem]? = nil
}

struct AxisLabel: Hashable, Sendable {
  let key: String
  let label: String
}

/// What a report draws: the chart's data in the shape its kind takes.
enum ReportView: Sendable {
  case trend(Trend)
  case funnel(Funnel)
  case heatmap(Heatmap)
  case bars(Bars)
  case treemap(Treemap)
  case histogram(Histogram)
  case scatter(Scatter)
  case radar(Radar)

  struct Trend: Sendable {
    /// Line, area (stacked) or bar.
    let type: TrendDisplay
    /// A line drawn with a wash under it: one series as an area.
    let wash: Bool
    let data: [ChartRow]
    let series: [ChartSeries]
    let unit: ValueUnit
    let grain: Grain
    let annotations: [ChartPoint]
    /// The accounts behind a bucket, and behind one group of it when a key is given.
    let drill: @Sendable (_ index: Int, _ key: String?) -> Drill?
  }

  struct Funnel: Sendable {
    let stages: [FunnelStage]
    let drill: @Sendable (Int) -> Drill?
  }

  /// Rows of `cohort`, `period` and `value`.
  struct Heatmap: Sendable {
    let data: [ChartRow]
    let drill: @Sendable (_ cohort: String, _ period: String) -> Drill?
  }

  /// Rows of `key`, `name` and `value`.
  struct Bars: Sendable {
    let data: [ChartRow]
    let unit: ValueUnit
    let drill: @Sendable (String) -> Drill?
  }

  struct Treemap: Sendable {
    let items: [TreemapItem]
    let unit: ValueUnit
    let drill: @Sendable (String) -> Drill?
  }

  struct Histogram: Sendable {
    let values: [Double]
    let unit: ValueUnit
    let bins: Int?
    let drill: @Sendable (_ from: Double, _ to: Double) -> Drill
  }

  /// Rows of `x`, `name`, `id`, one key a series holding `y` or nothing, and `size`.
  struct Scatter: Sendable {
    let data: [ChartRow]
    let series: [ChartSeries]
    let xLabel: String
    let yLabel: String
    let sizeLabel: String?
    let xUnit: ValueUnit
    let yUnit: ValueUnit
    let sizeUnit: ValueUnit?
  }

  /// One row an axis, holding each group's share by the group's key.
  struct Radar: Sendable {
    let data: [ChartRow]
    let series: [ChartSeries]
    let axes: [AxisLabel]
  }
}

struct ReportResult: Sendable {
  /// What the values are, in words.
  let measure: String
  let view: ReportView
  let table: ResultTable
  let headlines: [Headline]
  /// Nothing matched: the chart and the table show their empty states.
  let empty: Bool
  /// What a reader should know about how the numbers were made.
  let notes: [String]
  /// The days the report covers.
  let range: DayRange
}

/// What a report runs against: the data, the segments, the calendar, the currency's rate, the
/// annotations and how a bucket is named.
struct RunContext: QueryContext {
  let data: Dataset
  let segments: [Segment]
  let workspace: WorkspaceClock
  /// What one US dollar is in the workspace's currency.
  let rate: Double
  let annotations: [Annotation]
  /// Writes a bucket's first day: a day, a week or a month.
  let bucketLabel: @Sendable (_ day: Int, _ grain: Grain) -> String
}

enum Reports {
  /// The most points a scatter draws.
  static let scatterLimit = 600

  /// Why a definition cannot run, or nil when it can.
  static func fault(_ def: ReportDef) -> String? {
    switch def {
    case .trend(let trend) where Query.measureOf(trend.measure) == nil:
      return Words.Report.Errors.measure(trend.measure)
    case .breakdown(let breakdown) where Query.measureOf(breakdown.measure) == nil:
      return Words.Report.Errors.measure(breakdown.measure)
    case .funnel(let funnel) where funnel.steps.count < 2:
      return Words.Report.Errors.steps
    case .profile(let profile) where profile.axes.count < 3 || profile.axes.count > 6:
      return Words.Report.Errors.axes
    case .profile(let profile) where profile.groups.isEmpty:
      return Words.Report.Errors.groups
    default:
      return nil
    }
  }

  private static func scopeOf(_ filters: [Filter], _ segmentId: String?, _ range: DayRange) -> Scope {
    Scope(range: range, filters: filters, segmentId: segmentId)
  }

  private static func changeOf(_ now: Double?, _ before: Double?) -> Double? {
    guard let now, let before, before != 0 else { return nil }
    return (now - before) / abs(before)
  }

  private static func num(_ value: CellValue?) -> Double { value?.number ?? 0 }

  private static func runTrend(_ def: TrendDef, _ context: RunContext) -> ReportResult {
    let measureKey = Query.measureOf(def.measure)!
    let measure = Query.measure(measureKey)
    let asked = Time.resolveRange(def.range, context.data.lastDay)
    let grain = def.grain ?? Time.grainFor(asked)
    // A trend starts on a whole bucket, so its first point is not a part of a week or a month.
    let range = DayRange(Time.bucketOf(asked.start, grain, context.workspace.weekStart), asked.end)
    let before = Time.comparisonRange(range, grain)
    let scope = scopeOf(def.filters, def.segmentId, range)
    let dim = def.dim.flatMap { measure.dims.contains($0) ? $0 : nil }
    let money = measure.unit == .money ? context.rate : 1.0
    func scale(_ value: Double?) -> Double? { value.map { $0 * money } }
    let current = Query.series(context, scope, measureKey, grain, dim)
    let compare = def.compare && dim == nil
    var earlierScope = scope
    earlierScope.range = before
    let earlier = compare ? Query.series(context, earlierScope, measureKey, grain, nil) : nil
    let previousTotal = Query.total(context, measureKey, earlierScope)

    let chartSeries: [ChartSeries]
    if dim == nil {
      var list = [ChartSeries(key: "current", label: compare ? Words.Report.current : Words.measureLabel(measureKey))]
      if compare { list.append(ChartSeries(key: "previous", label: Words.Report.previous)) }
      chartSeries = list
    } else {
      chartSeries = current.groups.map { ChartSeries(key: $0.key, label: $0.label) }
    }

    func valueAt(_ values: [Double?]?, _ index: Int) -> Double? {
      guard let values, index < values.count else { return nil }
      return values[index]
    }
    let data: [ChartRow] = current.buckets.enumerated().map { index, bucket in
      // Bars by month are named by the app, with the year: a year of months has two Decembers.
      let named = def.display == .bar && grain == .month
      var row: ChartRow = [:]
      row["date"] = .text(named ? context.bucketLabel(bucket, grain) : Time.isoOfDay(bucket))
      if dim == nil {
        row["current"] = CellValue(scale(valueAt(current.groups.first?.values, index)))
        if let earlier { row["previous"] = CellValue(scale(valueAt(earlier.groups.first?.values, index))) }
      } else {
        for group in current.groups { row[group.key] = CellValue(scale(valueAt(group.values, index))) }
      }
      return row
    }

    let buckets = current.buckets
    let groups = current.groups
    let filters = def.filters
    let drill: @Sendable (Int, String?) -> Drill? = { index, key in
      guard index >= 0 && index < buckets.count else { return nil }
      let start = buckets[index]
      let days = DayRange(max(start, range.start), min(Time.nextBucket(start, grain) - 1, range.end))
      let group = dim != nil && key != nil && key != Query.other ? groups.first { $0.key == key } : nil
      var narrowed = scope
      narrowed.range = days
      if let dim, let group {
        narrowed.filters = filters.filter { $0.dim != dim } + [Filter(dim: dim, values: [group.key])]
      }
      let label = [Words.measureLabel(measureKey), group?.label, context.bucketLabel(start, grain)]
        .compactMap { $0 }
        .filter { !$0.isEmpty }
        .joined(separator: " · ")
      return Drill(label: label, accounts: Query.accountsBehind(context, measureKey, narrowed))
    }

    // An annotation sits on the bucket its day is in, at the height of what the chart draws there.
    var annotations: [ChartPoint] = []
    if def.annotations {
      for annotation in context.annotations {
        guard let day = Time.dayOfIso(annotation.date) else { continue }
        if day < range.start || day > range.end { continue }
        guard let index = buckets.lastIndex(where: { $0 <= day }), index < data.count else { continue }
        let row = data[index]
        var height = 0.0
        if dim == nil {
          height = num(row["current"])
        } else if def.display == .line {
          height = groups.map { num(row[$0.key]) }.max() ?? -.infinity
        } else {
          for group in groups { height += max(0, num(row[group.key])) }
        }
        annotations.append(ChartPoint(x: row["date"]?.text ?? "", y: height, label: annotation.label))
      }
    }

    var columns = [ResultColumn(key: "date", header: Words.Report.date, unit: .text)]
    if dim == nil {
      columns.append(
        ResultColumn(key: "current", header: compare ? Words.Report.current : Words.measureLabel(measureKey), unit: measure.unit))
      if compare {
        columns.append(ResultColumn(key: "previous", header: Words.Report.previous, unit: measure.unit))
        columns.append(ResultColumn(key: "change", header: Words.Report.change, unit: .percent))
      }
    } else {
      for group in groups { columns.append(ResultColumn(key: group.key, header: group.label, unit: measure.unit)) }
      if measure.unit == .count && measureKey != .activeAccounts {
        columns.append(ResultColumn(key: "total", header: Words.Report.total, unit: measure.unit))
      }
    }
    let rows = data.enumerated().map { index, row -> ResultRow in
      let start = index < buckets.count ? buckets[index] : 0
      var cells = row
      cells["date"] = .text(context.bucketLabel(start, grain))
      if compare { cells["change"] = CellValue(changeOf(row["current"]?.number, row["previous"]?.number)) }
      if dim != nil {
        var sum = 0.0
        for group in groups { sum += num(row[group.key]) }
        cells["total"] = .number(sum)
      }
      return ResultRow(id: row["date"]?.text ?? "", cells: cells, drill: { drill(index, nil) })
    }

    let headlines = [
      Headline(
        label: Words.measureLabel(measureKey), value: scale(current.total), unit: measure.unit,
        change: changeOf(current.total, previousTotal), lowerIsBetter: measure.lowerIsBetter),
      Headline(label: Words.Report.previous, value: scale(previousTotal), unit: measure.unit),
    ]
    let values = groups.flatMap(\.values)
    let empty = groups.isEmpty || values.allSatisfy { $0 == nil || $0 == 0 }
    var notes: [String] = []
    if grain != .day, let lastBucket = buckets.last, Time.nextBucket(lastBucket, grain) - 1 > range.end {
      notes.append(
        Words.Report.incomplete(grain, range.end - lastBucket + 1, Time.nextBucket(lastBucket, grain) - lastBucket))
    }
    let type: TrendDisplay = dim == nil && def.display == .area ? .line : def.display
    return ReportResult(
      measure: Words.measureLabel(measureKey),
      view: .trend(
        ReportView.Trend(
          type: type, wash: dim == nil && def.display == .area, data: data, series: chartSeries,
          unit: measure.unit, grain: grain, annotations: annotations, drill: drill)),
      table: ResultTable(columns: columns, rows: rows),
      headlines: headlines,
      empty: empty,
      notes: notes,
      range: range)
  }

  private static func matchesStep(_ step: FunnelStep, _ type: Int, _ feature: Int) -> Bool {
    switch step.type {
    case .signup: return type == EventType.signup
    case .activate: return type == EventType.activate
    case .upgrade: return type == EventType.upgrade
    case .feature:
      return type == EventType.feature
        && (step.feature == nil || (feature >= 0 && feature < Catalog.features.count && Catalog.features[feature].key == step.feature))
    }
  }

  static func stepLabel(_ step: FunnelStep) -> String {
    switch step.type {
    case .signup: return Words.Report.Steps.signup
    case .activate: return Words.Report.Steps.activate
    case .upgrade: return Words.Report.Steps.upgrade
    case .feature:
      return Catalog.features.first { $0.key == step.feature }.map { Words.Report.Steps.feature($0.label) }
        ?? Words.Report.Steps.anyFeature
    }
  }

  private static func median(_ values: [Double]) -> Double? {
    if values.isEmpty { return nil }
    let sorted = values.sorted()
    let middle = sorted.count >> 1
    return sorted.count % 2 == 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
  }

  private static func groupIndex(_ dim: Dim, _ account: Account) -> Int {
    switch dim {
    case .plan: account.plan
    case .country: account.country
    case .channel: account.channel
    default: account.device
    }
  }

  private static func runFunnel(_ def: FunnelDef, _ context: RunContext) -> ReportResult {
    let range = Time.resolveRange(def.range, context.data.lastDay)
    let offset = context.workspace.zoneOffset
    let steps = def.steps
    let dim = def.dim.flatMap { $0 != .feature ? $0 : nil }
    // The accounts that reached each step, and how long each took from the step before.
    var reached = steps.map { _ in [Int]() }
    var waits = steps.map { _ in [Double]() }
    var byGroup: [Int: [Int]] = [:]
    var groupOrder: [Int] = []
    let events = context.data.events
    let window = def.windowDays * dayMinutes

    for account in Query.accountsIn(context, scopeOf(def.filters, def.segmentId, range)) {
      var depth = 0
      var first = 0
      var last = 0
      for position in context.data.byAccount[account.index] {
        if depth >= steps.count { break }
        let step = steps[depth]
        let index = Int(position)
        let t = Int(events.t[index])
        if depth > 0 && t > first + window { break }
        if !matchesStep(step, Int(events.type[index]), Int(events.feature[index])) || (depth > 0 && t < last) {
          continue
        }
        if depth == 0 {
          let day = Time.dayOfMinute(t, offset)
          if day < range.start { continue }
          if day > range.end { break }
          first = t
        } else {
          waits[depth].append(Double(t - last))
        }
        reached[depth].append(account.index)
        last = t
        depth += 1
      }
      if let dim, depth > 0 {
        let group = groupIndex(dim, account)
        if byGroup[group] == nil {
          byGroup[group] = [Int](repeating: 0, count: steps.count)
          groupOrder.append(group)
        }
        for index in 0..<depth { byGroup[group]![index] += 1 }
      }
    }

    let stages = steps.enumerated().map { index, step in
      FunnelStage(key: "step-\(index)", label: stepLabel(step), value: Double(reached[index].count))
    }
    let firstCount = stages.first?.value ?? 0
    let lastCount = stages.last?.value ?? 0
    let reachedNow = reached
    let drill: @Sendable (Int) -> Drill? = { index in
      guard index >= 0 && index < stages.count else { return nil }
      return Drill(label: stages[index].label, accounts: reachedNow[index])
    }

    let table: ResultTable
    if let dim {
      let values = Query.dimValues(dim)
      let ordered = sortedDescending(groupOrder) { Double(byGroup[$0]![0]) }
      table = ResultTable(
        columns: [ResultColumn(key: "group", header: Words.dimLabel(dim), unit: .text)]
          + stages.map { ResultColumn(key: $0.key, header: $0.label, unit: .count) }
          + [ResultColumn(key: "conversion", header: Words.Report.conversion, unit: .percent)],
        rows: ordered.map { group in
          let counts = byGroup[group]!
          let name = group < values.count ? values[group] : nil
          var cells: [String: CellValue] = ["group": .text(name?.label ?? "")]
          for (index, stage) in stages.enumerated() { cells[stage.key] = .number(Double(counts[index])) }
          cells["conversion"] = CellValue(counts[0] == 0 ? nil : Double(counts[counts.count - 1]) / Double(counts[0]))
          return ResultRow(id: name?.key ?? String(group), cells: cells)
        })
    } else {
      table = ResultTable(
        columns: [
          ResultColumn(key: "step", header: Words.Report.step, unit: .text),
          ResultColumn(key: "accounts", header: Words.Report.accounts, unit: .count),
          ResultColumn(key: "ofFirst", header: Words.Report.ofFirst, unit: .percent),
          ResultColumn(key: "ofPrevious", header: Words.Report.ofPrevious, unit: .percent),
          ResultColumn(key: "wait", header: Words.Report.medianTime, unit: .text),
        ],
        rows: stages.enumerated().map { index, stage in
          let before = index > 0 ? stages[index - 1].value : nil
          let wait = median(waits[index])
          return ResultRow(
            id: stage.key,
            cells: [
              "step": .text(stage.label),
              "accounts": .number(stage.value),
              "ofFirst": CellValue(firstCount == 0 ? nil : stage.value / firstCount),
              "ofPrevious": CellValue(before == nil || before == 0 ? nil : stage.value / before!),
              "wait": wait.map { .text(Words.Report.minutes($0)) } ?? .empty,
            ],
            drill: { drill(index) })
        })
    }

    return ReportResult(
      measure: Words.Report.accounts,
      view: .funnel(ReportView.Funnel(stages: stages, drill: drill)),
      table: table,
      headlines: [
        Headline(label: Words.Report.conversion, value: firstCount == 0 ? nil : lastCount / firstCount, unit: .percent),
        Headline(label: stages.first?.label ?? "", value: firstCount, unit: .count),
        Headline(label: stages.last?.label ?? "", value: lastCount, unit: .count),
      ],
      empty: firstCount == 0,
      notes: [],
      range: range)
  }

  /// The first day of a month written `2026-03`, or the month eleven months before the last day
  /// of data.
  static func monthStart(_ month: String, _ lastDay: Int) -> Int {
    Time.dayOfIso("\(month)-01") ?? Time.addMonths(lastDay, -11)
  }

  private static func grainOf(_ every: Every) -> Grain { every == .month ? .month : .week }

  private static func runRetention(_ def: RetentionDef, _ context: RunContext) -> ReportResult {
    let data = context.data
    let offset = context.workspace.zoneOffset
    let first =
      def.every == .month
      ? Time.monthOf(monthStart(def.from, data.lastDay))
      : Time.weekOf(monthStart(def.from, data.lastDay) + 6, context.workspace.weekStart)
    let every = def.every
    @Sendable func step(_ start: Int, _ count: Int) -> Int {
      every == .month ? Time.addMonths(start, count) : start + count * 7
    }
    let cohorts = max(1, min(12, def.cohorts))
    let starts = (0..<cohorts).map { step(first, $0) }.filter { $0 <= data.lastDay }
    let range = DayRange(first, data.lastDay)
    let featureIndex = def.feature.map { key in Catalog.features.firstIndex { $0.key == key } ?? -1 } ?? -1

    var members = starts.map { _ in [Int]() }
    var back = starts.map { _ in [Int: [Int]]() }
    let events = data.events
    for account in Query.accountsIn(context, scopeOf(def.filters, def.segmentId, range)) {
      let signedUp = Time.dayOfMinute(account.signupMinute, offset)
      guard let cohort = starts.lastIndex(where: { $0 <= signedUp }) else { continue }
      let start = starts[cohort]
      if signedUp >= step(start, 1) { continue }
      members[cohort].append(account.index)
      var seen = Set<Int>()
      for position in data.byAccount[account.index] {
        let index = Int(position)
        if Int(events.type[index]) != EventType.feature { continue }
        if featureIndex >= 0 && Int(events.feature[index]) != featureIndex { continue }
        let day = Time.dayOfMinute(Int(events.t[index]), offset)
        var period = 0
        while step(start, period + 1) <= day { period += 1 }
        if seen.insert(period).inserted { back[cohort][period, default: []].append(account.index) }
      }
    }

    let grain = grainOf(def.every)
    let bucketLabel = context.bucketLabel
    @Sendable func label(_ start: Int) -> String { bucketLabel(start, grain) }
    let periods = Array(starts.indices)
    var chart: [ChartRow] = []
    var rows: [ResultRow] = []
    var sizeTotal = 0
    var firstPeriod: [Double] = []
    let membersNow = members
    let backNow = back
    for (cohort, start) in starts.enumerated() {
      let size = members[cohort].count
      sizeTotal += size
      var cells: [String: CellValue] = ["cohort": .text(label(start)), "size": .number(Double(size))]
      for period in periods {
        let begins = step(start, period)
        let known = begins <= data.lastDay && size > 0
        let value = known ? Double(back[cohort][period]?.count ?? 0) / Double(size) : nil
        cells["p\(period)"] = CellValue(value)
        if known {
          chart.append([
            "cohort": .text(label(start)), "period": .text(Words.Report.period(def.every, period)),
            "value": CellValue(value),
          ])
        }
        if period == 1, let value { firstPeriod.append(value) }
      }
      rows.append(
        ResultRow(
          id: String(start), cells: cells,
          drill: { Drill(label: label(start), accounts: membersNow[cohort]) }))
    }

    let drill: @Sendable (String, String) -> Drill? = { cohortLabel, periodLabel in
      guard let cohort = starts.firstIndex(where: { label($0) == cohortLabel }),
        let period = periods.first(where: { Words.Report.period(every, $0) == periodLabel })
      else { return nil }
      return Drill(label: "\(cohortLabel) · \(periodLabel)", accounts: backNow[cohort][period] ?? [])
    }
    let mean = firstPeriod.isEmpty ? nil : firstPeriod.reduce(0, +) / Double(firstPeriod.count)

    return ReportResult(
      measure: Words.Report.shareActive,
      view: .heatmap(ReportView.Heatmap(data: chart, drill: drill)),
      table: ResultTable(
        columns: [
          ResultColumn(key: "cohort", header: Words.Report.cohort, unit: .text),
          ResultColumn(key: "size", header: Words.Report.cohortSize, unit: .count),
        ] + periods.map { ResultColumn(key: "p\($0)", header: Words.Report.period(def.every, $0), unit: .percent) },
        rows: rows),
      headlines: [
        Headline(label: "\(Words.Report.period(def.every, 1)), on average", value: mean, unit: .percent),
        Headline(label: Words.Report.accounts, value: Double(sizeTotal), unit: .count),
      ],
      empty: sizeTotal == 0,
      notes: [],
      range: range)
  }

  private static func runBreakdown(_ def: BreakdownDef, _ context: RunContext) -> ReportResult {
    let measureKey = Query.measureOf(def.measure)!
    let measure = Query.measure(measureKey)
    let range = Time.resolveRange(def.range, context.data.lastDay)
    let scope = scopeOf(def.filters, def.segmentId, range)
    let dim = measure.dims.contains(def.dim) ? def.dim : .plan
    let then: Dim? =
      def.display == .treemap && def.then != nil && def.then != dim && measure.dims.contains(def.then!)
      ? def.then : nil
    let money = measure.unit == .money ? context.rate : 1.0
    func scale(_ value: Double?) -> Double? { value.map { $0 * money } }
    let parts = Query.breakdown(context, measureKey, dim, scope, then: then)
    let whole = Query.total(context, measureKey, scope)
    let additive = measure.unit == .count || measure.unit == .money
    var positive = 0.0
    for part in parts { positive += max(0, part.value ?? 0) }

    let filters = def.filters
    @Sendable func filtersFor(_ part: Part, _ sub: Part? = nil) -> [Filter] {
      var kept = filters.filter { $0.dim != dim && $0.dim != then }
      kept.append(Filter(dim: dim, values: [part.key]))
      if let sub, let then { kept.append(Filter(dim: then, values: [sub.key])) }
      return kept
    }
    let drill: @Sendable (String) -> Drill? = { key in
      for part in parts {
        if part.key == key {
          var narrowed = scope
          narrowed.filters = filtersFor(part)
          return Drill(
            label: "\(Words.measureLabel(measureKey)) · \(part.label)",
            accounts: Query.accountsBehind(context, measureKey, narrowed))
        }
        for sub in part.parts ?? [] where "\(part.key)/\(sub.key)" == key {
          var narrowed = scope
          narrowed.filters = filtersFor(part, sub)
          return Drill(
            label: "\(Words.measureLabel(measureKey)) · \(part.label) · \(sub.label)",
            accounts: Query.accountsBehind(context, measureKey, narrowed))
        }
      }
      return nil
    }

    var columns = [ResultColumn(key: "name", header: Words.dimLabel(dim), unit: .text)]
    if let then { columns.append(ResultColumn(key: "sub", header: Words.dimLabel(then), unit: .text)) }
    columns.append(ResultColumn(key: "value", header: Words.measureLabel(measureKey), unit: measure.unit))
    if additive { columns.append(ResultColumn(key: "share", header: Words.Report.share, unit: .percent)) }
    func share(_ value: Double?) -> Double? {
      guard let value, positive != 0, value >= 0 else { return nil }
      return value / positive
    }
    let rows: [ResultRow]
    if then == nil {
      rows = parts.map { part in
        ResultRow(
          id: part.key,
          cells: [
            "name": .text(part.label), "value": CellValue(scale(part.value)), "share": CellValue(share(part.value)),
          ],
          drill: { drill(part.key) })
      }
    } else {
      rows = parts.flatMap { part in
        (part.parts ?? []).map { sub in
          ResultRow(
            id: "\(part.key)/\(sub.key)",
            cells: [
              "name": .text(part.label), "sub": .text(sub.label), "value": CellValue(scale(sub.value)),
              "share": CellValue(share(sub.value)),
            ],
            drill: { drill("\(part.key)/\(sub.key)") })
        }
      }
    }

    let view: ReportView
    if def.display == .treemap {
      view = .treemap(
        ReportView.Treemap(
          items: parts.map { part in
            TreemapItem(
              key: part.key, label: part.label, value: scale(part.value) ?? 0,
              children: part.parts?.map { sub in
                TreemapItem(key: "\(part.key)/\(sub.key)", label: sub.label, value: scale(sub.value) ?? 0)
              })
          },
          unit: measure.unit, drill: drill))
    } else {
      view = .bars(
        ReportView.Bars(
          data: parts.map { ["key": .text($0.key), "name": .text($0.label), "value": CellValue(scale($0.value))] },
          unit: measure.unit, drill: drill))
    }

    return ReportResult(
      measure: Words.measureLabel(measureKey),
      view: view,
      table: ResultTable(columns: columns, rows: rows),
      headlines: [
        Headline(label: Words.measureLabel(measureKey), value: scale(whole), unit: measure.unit),
        Headline(
          label: "Largest \(Words.dimLabel(dim).lowercased())", value: nil, unit: .text,
          text: parts.first?.label ?? ""),
      ],
      empty: parts.isEmpty || parts.allSatisfy { $0.value == nil || $0.value == 0 },
      notes: [],
      range: range)
  }

  private static func quantile(_ sorted: [Double], _ share: Double) -> Double {
    let at = Double(sorted.count - 1) * share
    let low = Int(at.rounded(.down))
    let high = Int(at.rounded(.up))
    return sorted[low] + (sorted[high] - sorted[low]) * (at - Double(low))
  }

  private static func runDistribution(_ def: DistributionDef, _ context: RunContext) -> ReportResult {
    let range = Time.resolveRange(def.range, context.data.lastDay)
    let unit = Query.metricUnit(def.metric)
    let money = unit == .money ? context.rate : 1.0
    var measured: [(account: Int, value: Double)] = []
    for account in Query.accountsIn(context, scopeOf(def.filters, def.segmentId, range)) {
      if let value = Query.metricOf(context, def.metric, account, range) {
        measured.append((account.index, value * money))
      }
    }
    let sorted = measured.map(\.value).sorted()
    let mean = sorted.isEmpty ? nil : sorted.reduce(0, +) / Double(sorted.count)
    let meanUnit: ValueUnit = unit == .count ? .decimal : unit
    func stat(_ key: String, _ label: String, _ value: Double?, _ unit: ValueUnit) -> ResultRow {
      ResultRow(id: key, cells: ["statistic": .text(label), "value": CellValue(value), "unit": .text(unit.rawValue)])
    }
    typealias Stats = Words.Report.Stats
    let rows: [ResultRow] =
      sorted.isEmpty
      ? []
      : [
        stat("count", Stats.count, Double(sorted.count), .count),
        stat("mean", Stats.mean, mean, meanUnit),
        stat("min", Stats.min, sorted.first, unit),
        stat("p10", Stats.p10, quantile(sorted, 0.1), meanUnit),
        stat("p25", Stats.p25, quantile(sorted, 0.25), meanUnit),
        stat("median", Stats.median, quantile(sorted, 0.5), meanUnit),
        stat("p75", Stats.p75, quantile(sorted, 0.75), meanUnit),
        stat("p90", Stats.p90, quantile(sorted, 0.9), meanUnit),
        stat("max", Stats.max, sorted.last, unit),
      ]
    let label = Words.metricLabel(def.metric)
    let measuredNow = measured
    return ReportResult(
      measure: label,
      view: .histogram(
        ReportView.Histogram(
          values: sorted, unit: unit, bins: def.bins,
          drill: { from, to in
            Drill(
              label: "\(label) · \(jsString(from))–\(jsString(to))",
              accounts: measuredNow.filter { $0.value >= from && $0.value <= to }.map(\.account))
          })),
      table: ResultTable(
        columns: [
          ResultColumn(key: "statistic", header: Words.Report.statistic, unit: .text),
          ResultColumn(key: "value", header: label, unit: unit),
        ],
        rows: rows),
      headlines: [
        Headline(label: Stats.median, value: sorted.isEmpty ? nil : quantile(sorted, 0.5), unit: meanUnit),
        Headline(label: Stats.mean, value: mean, unit: meanUnit),
        Headline(label: Words.Report.accounts, value: Double(sorted.count), unit: .count),
      ],
      empty: sorted.isEmpty,
      notes: [],
      range: range)
  }

  private static func runScatter(_ def: ScatterDef, _ context: RunContext) -> ReportResult {
    let range = Time.resolveRange(def.range, context.data.lastDay)
    let devices = Query.dimValues(.device)
    let chartSeries: [ChartSeries]
    switch def.group {
    case .device: chartSeries = devices.map { ChartSeries(key: $0.key, label: $0.label) }
    case .paying:
      chartSeries = [
        ChartSeries(key: "paying", label: Words.Report.paying), ChartSeries(key: "free", label: Words.Report.free),
      ]
    case .none: chartSeries = [ChartSeries(key: "all", label: Words.Report.all)]
    }
    func groupOf(_ account: Account) -> String {
      switch def.group {
      case .device: account.device >= 0 && account.device < devices.count ? devices[account.device].key : "desktop"
      case .paying: account.mrr > 0 ? "paying" : "free"
      case .none: "all"
      }
    }
    func rate(_ metric: MetricKey) -> Double { Query.metricUnit(metric) == .money ? context.rate : 1.0 }

    struct Point {
      let account: Account
      let x: Double
      let y: Double
      let size: Double?
    }
    var points: [Point] = []
    for account in Query.accountsIn(context, scopeOf(def.filters, def.segmentId, range)) {
      guard let x = Query.metricOf(context, def.x, account, range) else { continue }
      guard let y = Query.metricOf(context, def.y, account, range) else { continue }
      let size = def.size.map { (Query.metricOf(context, $0, account, range) ?? 0) * rate($0) }
      points.append(Point(account: account, x: x * rate(def.x), y: y * rate(def.y), size: size))
    }
    let stride = max(1, Int((Double(points.count) / Double(scatterLimit)).rounded(.up)))
    let shown = points.enumerated().filter { $0.offset % stride == 0 }.map(\.element)

    // Pearson's r over every account, not only the ones drawn.
    var r: Double? = nil
    if points.count > 2 {
      var sumX = 0.0
      var sumY = 0.0
      for point in points {
        sumX += point.x
        sumY += point.y
      }
      let meanX = sumX / Double(points.count)
      let meanY = sumY / Double(points.count)
      var cross = 0.0
      var squareX = 0.0
      var squareY = 0.0
      for point in points {
        cross += (point.x - meanX) * (point.y - meanY)
        squareX += (point.x - meanX) * (point.x - meanX)
        squareY += (point.y - meanY) * (point.y - meanY)
      }
      r = squareX == 0 || squareY == 0 ? nil : cross / (squareX * squareY).squareRoot()
    }

    let data: [ChartRow] = shown.map { point in
      var row: ChartRow = ["x": .number(point.x), "name": .text(point.account.name), "id": .text(point.account.id)]
      let group = groupOf(point.account)
      for entry in chartSeries { row[entry.key] = entry.key == group ? .number(point.y) : .empty }
      if let size = point.size { row["size"] = .number(size) }
      return row
    }
    var columns = [ResultColumn(key: "name", header: Words.Report.account, unit: .text)]
    if def.group != .none { columns.append(ResultColumn(key: "group", header: Words.Report.group, unit: .text)) }
    columns.append(ResultColumn(key: "x", header: Words.metricLabel(def.x), unit: Query.metricUnit(def.x)))
    columns.append(ResultColumn(key: "y", header: Words.metricLabel(def.y), unit: Query.metricUnit(def.y)))
    if let size = def.size {
      columns.append(ResultColumn(key: "size", header: Words.metricLabel(size), unit: Query.metricUnit(size)))
    }
    return ReportResult(
      measure: Words.metricLabel(def.y),
      view: .scatter(
        ReportView.Scatter(
          data: data, series: chartSeries, xLabel: Words.metricLabel(def.x), yLabel: Words.metricLabel(def.y),
          sizeLabel: def.size.map(Words.metricLabel), xUnit: Query.metricUnit(def.x),
          yUnit: Query.metricUnit(def.y), sizeUnit: def.size.map(Query.metricUnit))),
      table: ResultTable(
        columns: columns,
        rows: points.map { point in
          let group = groupOf(point.account)
          return ResultRow(
            id: point.account.id,
            cells: [
              "name": .text(point.account.name),
              "group": .text(chartSeries.first { $0.key == group }?.label ?? ""),
              "x": .number(point.x),
              "y": .number(point.y),
              "size": CellValue(point.size),
            ],
            accountId: point.account.id)
        }),
      headlines: [
        Headline(label: Words.Report.correlation, value: r, unit: .decimal),
        Headline(label: Words.Report.accounts, value: Double(points.count), unit: .count),
      ],
      empty: points.isEmpty,
      notes: stride > 1 ? [Words.Report.sampled(shown.count, points.count)] : [],
      range: range)
  }

  /// One axis of a profile for a set of accounts: a share from 0 to 1, or nil over nobody.
  private static func axisValue(_ context: any QueryContext, _ axis: AxisKey, _ accounts: [Account]) -> Double? {
    let data = context.data
    let events = data.events
    if accounts.isEmpty { return nil }
    var counted = accounts.count
    var yes = 0
    for account in accounts {
      let own = data.byAccount[account.index]
      switch axis {
      case .activated:
        if account.activatedMinute != nil { yes += 1 }
      case .paying:
        if account.mrr > 0 { yes += 1 }
      case .handheld:
        if account.device != 0 { yes += 1 }
      case .multiFeature:
        var used = 0
        for index in own where events.feature[Int(index)] >= 0 { used |= 1 << Int(events.feature[Int(index)]) }
        if used.nonzeroBitCount >= 3 { yes += 1 }
      case .weeklyActive:
        let from = (data.lastDay - 6) * dayMinutes - context.workspace.zoneOffset
        if own.contains(where: { Int(events.type[Int($0)]) == EventType.feature && Int(events.t[Int($0)]) >= from }) {
          yes += 1
        }
      case .retained:
        let from = account.signupMinute + 28 * dayMinutes
        let to = from + 7 * dayMinutes
        if to > (data.lastDay + 1) * dayMinutes {
          counted -= 1
        } else if own.contains(where: {
          let index = Int($0)
          let t = Int(events.t[index])
          return Int(events.type[index]) == EventType.feature && t >= from && t < to
        }) {
          yes += 1
        }
      }
    }
    return counted == 0 ? nil : Double(yes) / Double(counted)
  }

  private static func runProfile(_ def: ProfileDef, _ context: RunContext) -> ReportResult {
    let range = Time.resolveRange(def.range, context.data.lastDay)
    let kept = Query.accountsIn(context, scopeOf(def.filters, def.segmentId, range))
    struct Grouped {
      let key: String
      let label: String
      let accounts: [Account]
    }
    var groups: [Grouped] = []
    for key in def.groups.prefix(3) {
      switch def.by {
      case .segment:
        guard let segment = context.segments.first(where: { $0.id == key }) else { continue }
        guard let members = Query.segmentAccounts(context, key) else { continue }
        groups.append(Grouped(key: key, label: segment.name, accounts: kept.filter { members.contains($0.index) }))
      case .of(let dim):
        if dim == .feature { continue }
        let index = Query.indexOfKey(dim, key)
        if index < 0 { continue }
        groups.append(
          Grouped(
            key: key, label: Query.dimValues(dim)[index].label,
            accounts: kept.filter { groupIndex(dim, $0) == index }))
      }
    }
    let axes = def.axes.map { AxisLabel(key: $0.rawValue, label: Words.Report.axis($0)) }
    let data: [ChartRow] = def.axes.map { axis in
      var row: ChartRow = [:]
      for group in groups { row[group.key] = CellValue(axisValue(context, axis, group.accounts)) }
      return row
    }
    var rows = axes.enumerated().map { index, axis -> ResultRow in
      var cells: ChartRow = ["axis": .text(axis.label)]
      cells.merge(data[index]) { _, new in new }
      return ResultRow(id: axis.key, cells: cells)
    }
    var sizes: [String: CellValue] = ["axis": .text(Words.Report.accounts), "unit": .text(ValueUnit.count.rawValue)]
    for group in groups { sizes[group.key] = .number(Double(group.accounts.count)) }
    rows.append(ResultRow(id: "size", cells: sizes))
    return ReportResult(
      measure: Words.Report.shareOfAccounts,
      view: .radar(ReportView.Radar(data: data, series: groups.map { ChartSeries(key: $0.key, label: $0.label) }, axes: axes)),
      table: ResultTable(
        columns: [ResultColumn(key: "axis", header: Words.Report.axis, unit: .text)]
          + groups.map { ResultColumn(key: $0.key, header: $0.label, unit: .percent) },
        rows: rows),
      headlines: groups.map { Headline(label: $0.label, value: Double($0.accounts.count), unit: .count) },
      empty: groups.allSatisfy { $0.accounts.isEmpty },
      notes: [],
      range: range)
  }

  /// Runs a definition. The caller checks `fault` first.
  static func run(_ def: ReportDef, _ context: RunContext) -> ReportResult {
    switch def {
    case .trend(let trend): runTrend(trend, context)
    case .funnel(let funnel): runFunnel(funnel, context)
    case .retention(let retention): runRetention(retention, context)
    case .breakdown(let breakdown): runBreakdown(breakdown, context)
    case .distribution(let distribution): runDistribution(distribution, context)
    case .scatter(let scatter): runScatter(scatter, context)
    case .profile(let profile): runProfile(profile, context)
    }
  }

  /// The unit of one cell. A row that holds one kind of number names its own unit in `unit`.
  static func unitOf(_ row: ResultRow, _ column: ResultColumn) -> ValueUnit {
    guard column.unit != .text, let own = row["unit"].text else { return column.unit }
    return ValueUnit(rawValue: own) ?? column.unit
  }

  /// A cell as text for a file: a full number with a point, never a formatted one.
  private static func plain(_ value: CellValue, _ unit: ValueUnit) -> String {
    switch value {
    case .empty: return ""
    case .text(let text): return text
    case .number(let number):
      if unit == .percent { return jsFixed(number * 100, 1) }
      if unit == .count { return jsString(jsRound(number)) }
      return jsFixed(number, 2)
    }
  }

  /// A table as text, one row a line: tab-separated to paste into a sheet, or comma-separated.
  static func tableText(_ table: ResultTable, _ separator: Character) -> String {
    func quote(_ text: String) -> String {
      if separator == "," && text.contains(where: { $0 == "\"" || $0 == "," || $0 == "\n" }) {
        return "\"\(text.replacingOccurrences(of: "\"", with: "\"\""))\""
      }
      return text
    }
    let joiner = String(separator)
    let header = table.columns.map { quote($0.unit == .percent ? "\($0.header) (%)" : $0.header) }
    let lines = table.rows.map { row in
      table.columns.map { quote(plain(row[$0.key], unitOf(row, $0))) }.joined(separator: joiner)
    }
    return ([header.joined(separator: joiner)] + lines).joined(separator: "\n")
  }

  private static func rangeText(_ range: RangeChoice) -> String {
    switch range {
    case .of(let preset): Words.presetLabel(preset).lowercased()
    case .dates(let start, let end): "\(start) to \(end)"
    }
  }

  /// A definition as text a person can read and paste into a message: what is measured, over
  /// what, for whom.
  static func describe(_ def: ReportDef, _ segments: [Segment]) -> String {
    var lines: [String] = []
    func label(_ dim: Dim?) -> String { dim.map { Words.dimLabel($0).lowercased() } ?? "null" }
    func measureText(_ key: String) -> String {
      Query.measureOf(key).map { Words.measureLabel($0).lowercased() } ?? key
    }
    switch def {
    case .trend(let trend):
      lines.append("trend of \(measureText(trend.measure))")
      lines.append("  by \(trend.grain.map { Words.grainLabel($0).lowercased() } ?? "a grain that fits the range")")
      if trend.dim != nil { lines.append("  split by \(label(trend.dim))") }
      if trend.compare && trend.dim == nil { lines.append("  against the previous period") }
    case .funnel(let funnel):
      lines.append("funnel")
      for (index, step) in funnel.steps.enumerated() { lines.append("  \(index + 1). \(stepLabel(step).lowercased())") }
      lines.append("  within \(funnel.windowDays) days of the first step")
      if funnel.dim != nil { lines.append("  compared by \(label(funnel.dim))") }
    case .retention(let retention):
      lines.append("retention of \(retention.every == .week ? "weekly" : "monthly") sign-up cohorts")
      lines.append("  \(retention.cohorts) cohorts from \(retention.from)")
      let feature =
        retention.feature.map { key in Catalog.features.first { $0.key == key }?.label ?? key } ?? "any feature"
      lines.append("  coming back means using \(feature)")
    case .breakdown(let breakdown):
      lines.append("\(measureText(breakdown.measure)) by \(label(breakdown.dim))")
      if breakdown.display == .treemap && breakdown.then != nil { lines.append("  then by \(label(breakdown.then))") }
      lines.append("  drawn as \(breakdown.display == .treemap ? "a treemap" : "bars")")
    case .distribution(let distribution):
      lines.append("distribution of \(Words.metricLabel(distribution.metric).lowercased()) per account")
    case .scatter(let scatter):
      lines.append(
        "\(Words.metricLabel(scatter.y).lowercased()) against \(Words.metricLabel(scatter.x).lowercased()), one point an account")
      if let size = scatter.size { lines.append("  sized by \(Words.metricLabel(size).lowercased())") }
      if scatter.group != .none {
        lines.append("  grouped by \(scatter.group == .device ? "main device" : "paying or free")")
      }
    case .profile(let profile):
      switch profile.by {
      case .of(let dim): lines.append("profile of \(label(dim)) values")
      case .segment: lines.append("profile of segments")
      }
      let names = profile.groups.map { key -> String in
        switch profile.by {
        case .segment: return segments.first { $0.id == key }?.name ?? key
        case .of(let dim): return Query.dimValues(dim).first { $0.key == key }?.label ?? key
        }
      }
      lines.append("  groups: \(names.joined(separator: ", "))")
      lines.append("  on: \(profile.axes.map { Words.Report.axis($0).lowercased() }.joined(separator: ", "))")
    }
    if def.kind != .retention { lines.append("over \(rangeText(def.range))") }
    for filter in def.filters {
      if filter.values.isEmpty { continue }
      let values = filter.values.map { key in Query.dimValues(filter.dim).first { $0.key == key }?.label ?? key }
      lines.append("where \(label(filter.dim)) is \(values.joined(separator: " or "))")
    }
    if let segmentId = def.segmentId {
      lines.append("for the segment \"\(segments.first { $0.id == segmentId }?.name ?? segmentId)\"")
    }
    return lines.joined(separator: "\n")
  }

  /// A new definition of a kind, with choices that show something at once.
  static func blank(_ kind: ReportKind, _ lastDay: Int) -> ReportDef {
    let range = RangeChoice.of(.d90)
    let none: [Filter] = []
    switch kind {
    case .trend:
      return .trend(
        TrendDef(
          range: range, filters: none, segmentId: nil, measure: "signups", grain: nil, dim: nil, compare: true,
          display: .line, annotations: true))
    case .funnel:
      return .funnel(
        FunnelDef(
          range: range, filters: none, segmentId: nil,
          steps: [FunnelStep(type: .signup), FunnelStep(type: .activate), FunnelStep(type: .upgrade)],
          windowDays: 30, dim: nil))
    case .retention:
      return .retention(
        RetentionDef(
          range: range, filters: none, segmentId: nil, every: .month,
          from: String(Time.isoOfDay(Time.addMonths(lastDay, -8)).prefix(7)), cohorts: 9, feature: nil))
    case .breakdown:
      return .breakdown(
        BreakdownDef(
          range: range, filters: none, segmentId: nil, measure: "signups", dim: .channel, then: nil,
          display: .bars))
    case .distribution:
      return .distribution(DistributionDef(range: range, filters: none, segmentId: nil, metric: .uses, bins: nil))
    case .scatter:
      return .scatter(
        ScatterDef(range: range, filters: none, segmentId: nil, x: .seats, y: .uses, size: nil, group: .paying))
    case .profile:
      return .profile(
        ProfileDef(
          range: range, filters: none, segmentId: nil, by: .of(.plan), groups: ["free", "starter", "team"],
          axes: [.activated, .multiFeature, .retained, .weeklyActive, .handheld]))
    }
  }
}
