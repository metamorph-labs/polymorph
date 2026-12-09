// What the report page works out before it draws (`apps/analytics/src/screens/ReportPage.tsx`,
// `screens/report/Controls.tsx`, `Filters.tsx` and `ResultTable.tsx`): each control's change to a
// definition, the draft a change leaves, the table sorted and cut into pages, a cell as text, the
// file a table is shared as, a filter in words and a name a report may take. Plain functions, so
// `ReportTests` reads them without a screen.

import Foundation
import PolymorphUI

/// The dimensions an account has, which every kind but a trend or a breakdown of feature use can
/// split or filter by.
let reportAccountDims: [Dim] = [.plan, .country, .channel, .device]

// MARK: - Definitions

extension TrendDef {
  /// Measures another measure, keeping the split only where the new measure can be split by it.
  func measuring(_ key: MeasureKey) -> TrendDef {
    var next = self
    next.measure = key.rawValue
    next.dim = dim.flatMap { Query.measure(key).dims.contains($0) ? $0 : nil }
    return next
  }
}

extension BreakdownDef {
  /// Measures another measure. The split falls back to plan, and the second level is dropped,
  /// where the new measure cannot be split by them.
  func measuring(_ key: MeasureKey) -> BreakdownDef {
    let dims = Query.measure(key).dims
    var next = self
    next.measure = key.rawValue
    next.dim = dims.contains(dim) ? dim : .plan
    next.then = then.flatMap { dims.contains($0) && $0 != next.dim ? $0 : nil }
    return next
  }

  /// Splits by another dimension. A second level the same as the first is dropped.
  func splitting(by dim: Dim) -> BreakdownDef {
    var next = self
    next.dim = dim
    if then == dim { next.then = nil }
    return next
  }
}

extension FunnelDef {
  /// The most steps a funnel takes, and the fewest it runs with.
  static let mostSteps = 5
  static let fewestSteps = 2

  /// The step at `index` moved `by` places, or the funnel as it is when that leaves the list.
  func movingStep(_ index: Int, by: Int) -> FunnelDef {
    let to = index + by
    guard steps.indices.contains(index), steps.indices.contains(to) else { return self }
    var next = self
    let moved = next.steps.remove(at: index)
    next.steps.insert(moved, at: to)
    return next
  }

  /// Without the step at `index`, unless that leaves fewer steps than a funnel runs with.
  func removingStep(_ index: Int) -> FunnelDef {
    guard steps.indices.contains(index), steps.count > Self.fewestSteps else { return self }
    var next = self
    next.steps.remove(at: index)
    return next
  }

  /// With a step of any feature at the end, unless the funnel has as many as it takes.
  func addingStep() -> FunnelDef {
    guard steps.count < Self.mostSteps else { return self }
    var next = self
    next.steps.append(FunnelStep(type: .feature))
    return next
  }

  /// The step at `index` as another type. A new type starts with no feature.
  func typingStep(_ index: Int, _ type: StepType) -> FunnelDef {
    guard steps.indices.contains(index), steps[index].type != type else { return self }
    var next = self
    next.steps[index] = FunnelStep(type: type)
    return next
  }

  /// The feature the step at `index` counts, or any feature with nil.
  func featuringStep(_ index: Int, _ feature: String?) -> FunnelDef {
    guard steps.indices.contains(index) else { return self }
    var next = self
    next.steps[index].feature = feature
    return next
  }
}

extension ProfileDef {
  /// Most groups a profile draws: more would not be told apart on the chart.
  static let mostGroups = 3

  /// Compares another kind of group, starting from its first three, so the chart has something
  /// to draw at once.
  func comparing(_ by: ProfileBy, segments: [Segment]) -> ProfileDef {
    guard by != self.by else { return self }
    var next = self
    next.by = by
    switch by {
    case .segment: next.groups = Array(segments.prefix(Self.mostGroups).map(\.id))
    case .of(let dim): next.groups = Array(Query.dimValues(dim).prefix(Self.mostGroups).map(\.key))
    }
    return next
  }

  /// The measures ticked, in the order the list names them, whatever order they were ticked in.
  func measuring(_ keys: [String]) -> ProfileDef {
    var next = self
    next.axes = AxisKey.allCases.filter { keys.contains($0.rawValue) }
    return next
  }

  /// The key the compare field shows: `segment`, or a dimension's key.
  var byKey: String {
    switch by {
    case .segment: "segment"
    case .of(let dim): dim.rawValue
    }
  }

  static func by(_ key: String) -> ProfileBy? {
    key == "segment" ? .segment : Dim(rawValue: key).map(ProfileBy.of)
  }
}

extension ReportDef {
  /// Whether `fixed` can mend the definition: a trend or a breakdown of a measure Tidemark no
  /// longer has.
  var fixable: Bool {
    switch self {
    case .trend(let trend): Query.measureOf(trend.measure) == nil
    case .breakdown(let breakdown): Query.measureOf(breakdown.measure) == nil
    default: false
    }
  }

  /// The definition measuring sign-ups instead of a measure Tidemark no longer has.
  var fixed: ReportDef {
    switch self {
    case .trend(let trend) where fixable: .trend(trend.measuring(.signups))
    case .breakdown(let breakdown) where fixable: .breakdown(breakdown.measuring(.signups))
    default: self
    }
  }

  /// With `filter` in place of the one on its dimension, or added when there is none.
  func filtering(_ filter: Filter) -> ReportDef {
    var next = self
    if filters.contains(where: { $0.dim == filter.dim }) {
      next.filters = filters.map { $0.dim == filter.dim ? filter : $0 }
    } else {
      next.filters = filters + [filter]
    }
    return next
  }

  func unfiltering(_ dim: Dim) -> ReportDef {
    var next = self
    next.filters = filters.filter { $0.dim != dim }
    return next
  }

  /// With no filter and no segment: every account counts.
  var unfiltered: ReportDef {
    var next = self
    next.filters = []
    next.segmentId = nil
    return next
  }

  var narrowed: Bool { !filters.isEmpty || segmentId != nil }

  /// The dimensions a new filter can name: those no filter names yet.
  var freeDims: [Dim] {
    Dim.allCases.filter { dim in !filters.contains { $0.dim == dim } }
  }

  /// A filter on feature keeps only feature uses, so a trend or breakdown of a measure that is
  /// not one counts nothing.
  var featureFilterLosesEvents: Bool {
    guard filters.contains(where: { $0.dim == .feature }) else { return false }
    let measure: String? =
      switch self {
      case .trend(let trend): trend.measure
      case .breakdown(let breakdown): breakdown.measure
      default: nil
      }
    guard let key = measure.flatMap(Query.measureOf) else { return false }
    return !Query.measure(key).dims.contains(.feature)
  }
}

/// The draft a change leaves: none when it puts the saved definition back, so a report changed
/// and changed back reads as saved.
func reportDraft(_ next: ReportDef, saved: SavedReport?) -> ReportDef? {
  next == saved?.def ? nil : next
}

// MARK: - Dates

/// The range field's choice: a preset's key, or `custom` for two dates.
enum ReportRange {
  static let custom = "custom"

  static func key(_ range: RangeChoice) -> String {
    if case .of(let preset) = range { return preset.rawValue }
    return custom
  }

  /// The range a choice of the field makes. Custom starts from the days the range covers now.
  static func choose(_ key: String, from range: RangeChoice, lastDay: Int) -> RangeChoice? {
    if let preset = Preset(rawValue: key) { return .of(preset) }
    guard key == custom else { return nil }
    if case .dates = range { return range }
    let days = Time.resolveRange(range, lastDay)
    return .dates(start: Time.isoOfDay(days.start), end: Time.isoOfDay(days.end))
  }

  /// Two days in either order as a range of dates, earlier first.
  static func dates(_ one: Int, _ other: Int) -> RangeChoice {
    .dates(start: Time.isoOfDay(min(one, other)), end: Time.isoOfDay(max(one, other)))
  }
}

// MARK: - Filters

/// A filter's values in words: `Plan: Team, Business +1`.
func reportFilterSummary(_ filter: Filter) -> String {
  let values = Query.dimValues(filter.dim)
  let labels = filter.values.map { key in values.first { $0.key == key }?.label ?? key }
  let text = labels.prefix(2).joined(separator: ", ")
  let rest = labels.count - 2
  return Words.ReportPage.Filters.isText(Words.dimLabel(filter.dim), rest > 0 ? "\(text) +\(rest)" : text)
}

/// A filter being written in the drawer: the one on `editing`, or a new one with nil.
struct ReportFilterEdit: Hashable, Sendable {
  var editing: Dim?
  var dim: Dim
  var values: [String]

  /// The filter already on a dimension, or a new one on the first dimension no filter names.
  init(_ def: ReportDef, editing: Dim?) {
    let existing = editing.flatMap { dim in def.filters.first { $0.dim == dim } }
    self.editing = existing?.dim
    dim = existing?.dim ?? def.freeDims.first ?? .plan
    values = existing?.values ?? []
  }

  /// Another dimension for a new filter, with nothing ticked.
  func on(_ dim: Dim) -> ReportFilterEdit {
    var next = self
    next.dim = dim
    next.values = []
    return next
  }

  var filter: Filter? { values.isEmpty ? nil : Filter(dim: dim, values: values) }
}

// MARK: - Details

/// A name a report is saved or renamed with, and why it cannot be: empty, or another report's.
func reportNameError(_ name: String, among reports: [SavedReport], excluding id: String? = nil) -> String? {
  let trimmed = name.trimmingCharacters(in: .whitespacesAndNewlines)
  if trimmed.isEmpty { return Words.Details.nameError }
  let taken = reports.contains { $0.id != id && $0.name.lowercased() == trimmed.lowercased() }
  return taken ? Words.Details.nameTaken : nil
}

/// A copy's name that no report has: `Funnel (copy)`, then `Funnel (copy) (copy)`.
func reportCopyName(_ name: String, among reports: [SavedReport]) -> String {
  let taken = Set(reports.map { $0.name.lowercased() })
  var next = Words.Library.copyOf(name)
  while taken.contains(next.lowercased()) { next = Words.Library.copyOf(next) }
  return next
}

/// The folders as a tree select lists them: each branch holds the level under it.
func reportFolderItems(_ nodes: [FolderNode]) -> [PMTreeItem] {
  nodes.map { node in
    PMTreeItem(id: node.id, label: node.label, children: node.children.isEmpty ? nil : reportFolderItems(node.children))
  }
}

/// The save dialog's fields: a new report, or a copy of a saved one.
struct ReportSaveForm: Hashable, Sendable {
  enum Mode: Hashable, Sendable {
    case save, copy
  }

  var mode: Mode
  var name: String
  var description: String
  var folderId: String?
  var tags: [String]
  /// Whether saving was tried, so an error shows only after.
  var tried = false

  /// A new report starts blank; a copy starts from the saved report, named as a copy no other
  /// report is named.
  init(_ mode: Mode, from saved: SavedReport?, among reports: [SavedReport] = []) {
    self.mode = mode
    switch (mode, saved) {
    case (.copy, let saved?):
      name = reportCopyName(saved.name, among: reports)
      description = saved.description
      folderId = saved.folderId
      tags = saved.tags
    default:
      name = ""
      description = ""
      folderId = nil
      tags = []
    }
  }

  var details: ReportDetails {
    ReportDetails(
      name: name.trimmingCharacters(in: .whitespacesAndNewlines),
      description: description.trimmingCharacters(in: .whitespacesAndNewlines), folderId: folderId, tags: tags)
  }
}

// MARK: - The table

enum ReportTable {
  /// Rows on a page of the table.
  static let pageSize = 12

  /// The columns that name a period in words, `Week of 3 Aug`: the rows come oldest first, and a
  /// period sorts by when it is, not by its words.
  static let periodKeys: Set<String> = ["date", "cohort"]

  /// The rows sorted by one column. A row with no value stays last whichever way the column is
  /// sorted, and rows that tie keep their order.
  static func sorted(_ rows: [ResultRow], by sort: PMDataTableSort?) -> [ResultRow] {
    guard let sort else { return rows }
    let ascending = sort.direction == .asc
    if periodKeys.contains(sort.key) { return ascending ? rows : rows.reversed() }
    func before(_ one: CellValue, _ other: CellValue) -> Bool? {
      switch (one, other) {
      case (.empty, .empty): return nil
      case (.empty, _): return false
      case (_, .empty): return true
      case (.number(let a), .number(let b)): return a == b ? nil : (a < b) == ascending
      default:
        let a = one.text ?? one.number.map { String($0) } ?? ""
        let b = other.text ?? other.number.map { String($0) } ?? ""
        let order = a.localizedStandardCompare(b)
        return order == .orderedSame ? nil : (order == .orderedAscending) == ascending
      }
    }
    return rows.enumerated().sorted { one, other in
      before(one.element[sort.key], other.element[sort.key]) ?? (one.offset < other.offset)
    }.map(\.element)
  }

  static func pageCount(_ rows: Int) -> Int { max(1, (rows + pageSize - 1) / pageSize) }

  /// The page asked for, kept inside the pages there are, and its rows.
  static func page(_ rows: [ResultRow], _ page: Int) -> (rows: [ResultRow], page: Int, count: Int) {
    let count = pageCount(rows.count)
    let at = min(max(1, page), count)
    let start = (at - 1) * pageSize
    return (Array(rows[min(start, rows.count)..<min(start + pageSize, rows.count)]), at, count)
  }

  /// A cell as the table writes it, in its unit.
  static func text(_ row: ResultRow, _ column: ResultColumn, _ format: Format) -> String {
    switch row[column.key] {
    case .text(let text): return text
    case .number(let number):
      let unit = Reports.unitOf(row, column)
      return unit == .text ? jsString(number) : format.value(number, unit)
    case .empty:
      return Reports.unitOf(row, column) == .text ? "" : format.value(nil, .count)
    }
  }

  /// The words a row is read by: its first cell.
  static func name(_ row: ResultRow, _ table: ResultTable) -> String {
    guard let first = table.columns.first else { return row.id }
    return row[first.key].text ?? row.id
  }

  /// Whether a press on a row opens something: the accounts behind it, or one account.
  static func opens(_ table: ResultTable) -> Bool {
    !table.rows.isEmpty && table.rows.allSatisfy { $0.drill != nil || $0.accountId != nil }
  }
}

/// The file a table is shared as: the report's name in lower case, words joined by dashes.
func reportFileName(_ name: String) -> String {
  var slug = ""
  var dash = false
  for character in name.lowercased() {
    if character.isASCII && (character.isLetter || character.isNumber) {
      if dash && !slug.isEmpty { slug.append("-") }
      slug.append(character)
      dash = false
    } else {
      dash = true
    }
  }
  return "\(slug.isEmpty ? "report" : slug).csv"
}

// MARK: - The headline numbers

/// A headline's value as a stat writes it.
func reportHeadlineText(_ headline: Headline, _ format: Format) -> String {
  headline.unit == .text ? headline.text ?? "" : format.short(headline.value, headline.unit)
}

/// A headline's change against the period before, toned by whether the move is good news.
func reportHeadlineDelta(_ headline: Headline, _ format: Format) -> PMStatDelta? {
  guard let change = headline.change else { return nil }
  return PMStatDelta(
    value: format.change(change), direction: change >= 0 ? .up : .down,
    positive: headline.lowerIsBetter ? change <= 0 : change >= 0)
}

extension ReportResult {
  /// The same result with nothing in it, as a hold on the empty state draws it.
  var emptied: ReportResult {
    ReportResult(
      measure: measure, view: view, table: ResultTable(columns: table.columns, rows: []),
      headlines: headlines, empty: true, notes: [], range: range)
  }

  /// Whether a press on a mark opens what is behind it: every chart but a profile's.
  var drills: Bool {
    if empty { return false }
    if case .radar = view { return false }
    return true
  }

  /// Whether a trend's dates can be brushed to zoom.
  var brushes: Bool {
    if empty { return false }
    if case .trend(let trend) = view { return trend.type != .bar }
    return false
  }

  var scatter: Bool {
    if case .scatter = view { return true }
    return false
  }
}

/// A moment in the state, milliseconds since 1970, as the ISO instant RelativeTime reads.
func reportInstant(_ ms: Int) -> String {
  Date(timeIntervalSince1970: Double(ms) / 1000).ISO8601Format()
}

/// The annotations whose date falls in a range of days, latest first.
func reportAnnotations(_ annotations: [Annotation], in range: DayRange) -> [Annotation] {
  annotations
    .filter { annotation in
      Time.dayOfIso(annotation.date).map { $0 >= range.start && $0 <= range.end } ?? false
    }
    .sorted { $0.date > $1.date }
}
