// The one place a number is computed (`apps/analytics/src/logic/query.ts`). A page asks for a
// measure over a range, with filters, a segment, a grain and a breakdown, and every page asks the
// same functions, so one filter gives one answer everywhere.

import Foundation

struct Measure: Sendable {
  let key: MeasureKey
  let unit: ValueUnit
  /// The dimensions it can be broken down by. Only a feature use has a feature.
  let dims: [Dim]
  /// Whether a rise is bad news, so a page tones its change the other way.
  let lowerIsBetter: Bool
  /// A balance at the end of a period, not something that happened in it.
  let stock: Bool
}

/// Keeps the events whose value of `dim` is one of `values`.
struct Filter: Hashable, Sendable {
  var dim: Dim
  var values: [String]
}

/// One rule of a segment. `value` is a key of the field's list, or a number written as text.
struct Rule: Hashable, Sendable {
  var field: RuleField
  var op: RuleOp
  var value: String
}

struct Segment: Hashable, Sendable, Identifiable {
  var id: String
  var name: String
  var description: String
  var match: Match
  var rules: [Rule]
}

/// The workspace's calendar: the day a week starts on and the zone's offset.
struct WorkspaceClock: Hashable, Sendable {
  var weekStart: WeekStart
  /// Minutes the workspace's zone is ahead of UTC.
  var zoneOffset: Int
}

/// What a query reads: the stream, the segments a scope can name, and the workspace's calendar.
protocol QueryContext: Sendable {
  var data: Dataset { get }
  var segments: [Segment] { get }
  var workspace: WorkspaceClock { get }
}

/// A query context with nothing more than a query reads.
struct DataContext: QueryContext {
  let data: Dataset
  var segments: [Segment]
  var workspace: WorkspaceClock
}

/// The days, the filters and the segment a number is read over.
struct Scope: Hashable, Sendable {
  var range: DayRange
  var filters: [Filter] = []
  var segmentId: String? = nil
}

/// What one group did in one bucket: enough to state any measure.
final class Cell {
  /// How many events of each type.
  var counts = [Int](repeating: 0, count: 6)

  /// Revenue moved, in US cents.
  var money = 0

  /// The accounts that used a feature.
  var active: AccountSet

  init(accounts: Int = 0) {
    active = AccountSet(capacity: accounts)
  }

  func merge(_ from: Cell) {
    for index in 0..<6 { counts[index] += from.counts[index] }
    money += from.money
    active.formUnion(from.active)
  }
}

struct QueryGroup: Sendable {
  /// The value's key in its dimension, `all` with no breakdown, `other` for the folded rest.
  let key: String
  let label: String
  /// One value a bucket. Nil is a bucket with nothing to state, never a zero.
  let values: [Double?]
  /// The measure over the whole range.
  let total: Double?
}

struct Series: Sendable {
  /// Each bucket's first day.
  let buckets: [Int]
  /// The groups, largest total first, with `other` last.
  let groups: [QueryGroup]
  let total: Double?
}

struct Part: Hashable, Sendable {
  var key: String
  var label: String
  var value: Double?
  /// The parts of this part, by the second dimension.
  var parts: [Part]? = nil
}

/// Sorts largest first by a value, nil as the smallest, keeping the order of equal values.
func sortedDescending<T>(_ items: [T], by value: (T) -> Double?) -> [T] {
  let keyed = items.enumerated().map { (offset: $0.offset, key: value($0.element) ?? -.infinity, item: $0.element) }
  return keyed.sorted { one, other in
    if one.key != other.key && !(one.key.isNaN || other.key.isNaN) { return one.key > other.key }
    return one.offset < other.offset
  }.map(\.item)
}

enum Query {
  static let other = "other"
  static let all = "all"

  private static let accountDims: [Dim] = [.plan, .country, .channel, .device]
  private static let allDims: [Dim] = accountDims + [.feature]

  static let measures: [MeasureKey: Measure] = [
    .signups: Measure(key: .signups, unit: .count, dims: accountDims, lowerIsBetter: false, stock: false),
    .activations: Measure(key: .activations, unit: .count, dims: accountDims, lowerIsBetter: false, stock: false),
    .activationRate: Measure(key: .activationRate, unit: .percent, dims: accountDims, lowerIsBetter: false, stock: false),
    .activeAccounts: Measure(key: .activeAccounts, unit: .count, dims: allDims, lowerIsBetter: false, stock: false),
    .featureUses: Measure(key: .featureUses, unit: .count, dims: allDims, lowerIsBetter: false, stock: false),
    .usesPerActive: Measure(key: .usesPerActive, unit: .decimal, dims: allDims, lowerIsBetter: false, stock: false),
    .upgrades: Measure(key: .upgrades, unit: .count, dims: accountDims, lowerIsBetter: false, stock: false),
    .churned: Measure(key: .churned, unit: .count, dims: accountDims, lowerIsBetter: true, stock: false),
    .netMrr: Measure(key: .netMrr, unit: .money, dims: accountDims, lowerIsBetter: false, stock: false),
    .mrr: Measure(key: .mrr, unit: .money, dims: accountDims, lowerIsBetter: false, stock: true),
  ]

  static func measure(_ key: MeasureKey) -> Measure { measures[key]! }

  /// The measure a key names, or nil when Tidemark has no such measure.
  static func measureOf(_ key: String) -> MeasureKey? { MeasureKey(rawValue: key) }

  /// The values of a dimension, in the order the data indexes them.
  static func dimValues(_ dim: Dim) -> [any Labelled] {
    switch dim {
    case .plan: Catalog.plans
    case .country: Catalog.countries
    case .channel: Catalog.channels
    case .device: Catalog.devices
    case .feature: Catalog.features
    }
  }

  static func indexOfKey(_ dim: Dim, _ key: String) -> Int {
    dimValues(dim).firstIndex { $0.key == key } ?? -1
  }

  /// A filter's values as the indexes the data holds. A filter with no value keeps everything.
  private static func indexSets(_ filters: [Filter]) -> [Dim: [Bool]] {
    var sets: [Dim: [Bool]] = [:]
    for filter in filters {
      if filter.values.isEmpty { continue }
      var set = sets[filter.dim] ?? [Bool](repeating: false, count: dimValues(filter.dim).count + 1)
      for key in filter.values {
        let index = indexOfKey(filter.dim, key)
        // A key the list lacks keeps nothing, as an index of -1 matches no event.
        if index >= 0 { set[index] = true }
      }
      sets[filter.dim] = set
    }
    return sets
  }

  private static func keeps(_ set: [Bool]?, _ index: Int) -> Bool {
    guard let set else { return true }
    return index >= 0 && index < set.count && set[index]
  }

  private static func ruleHolds(_ rule: Rule, _ account: Account, _ data: Dataset) -> Bool {
    let number = jsNumber(rule.value)
    func compare(_ actual: Double) -> Bool {
      switch rule.op {
      case .atLeast: actual >= number
      case .atMost: actual <= number
      case .is: actual == number
      case .isNot: actual != number
      }
    }
    func among(_ dim: Dim, _ actual: Int) -> Bool {
      let same = actual == indexOfKey(dim, rule.value)
      return rule.op == .isNot ? !same : same
    }
    switch rule.field {
    case .plan: return among(.plan, account.plan)
    case .country: return among(.country, account.country)
    case .channel: return among(.channel, account.channel)
    case .device: return among(.device, account.device)
    case .feature:
      let index = indexOfKey(.feature, rule.value)
      let used = index >= 0 && data.usedFeature[index].contains(account.index)
      return rule.op == .isNot ? !used : used
    case .seats: return compare(Double(account.seats))
    case .mrr: return compare(Double(account.mrr) / 100)
    case .tenure: return compare(Double(data.lastDay - floorDiv(account.signupMinute, dayMinutes)))
    case .activated:
      let yes = account.activatedMinute != nil
      return (rule.value == "yes") == (rule.op == .isNot ? !yes : yes)
    case .churned:
      return (rule.value == "yes") == (rule.op == .isNot ? !account.churned : account.churned)
    }
  }

  /// The accounts a set of rules holds for, as they stand on the last day of data, by index.
  static func accountsMatching(_ data: Dataset, _ match: Match, _ rules: [Rule]) -> AccountSet {
    var found = AccountSet(capacity: data.accounts.count)
    for account in data.accounts {
      let holds =
        rules.isEmpty
        || (match == .all
          ? rules.allSatisfy { ruleHolds($0, account, data) }
          : rules.contains { ruleHolds($0, account, data) })
      if holds { found.insert(account.index) }
    }
    return found
  }

  /// A segment's accounts, or nil for no segment. A segment that no longer exists holds nobody.
  static func segmentAccounts(_ context: any QueryContext, _ segmentId: String?) -> AccountSet? {
    guard let segmentId else { return nil }
    guard let segment = context.segments.first(where: { $0.id == segmentId }) else { return AccountSet() }
    let key =
      "\(segment.match.rawValue):"
      + segment.rules.map { "\($0.field.rawValue),\($0.op.rawValue),\($0.value)" }.joined(separator: ";")
    return context.data.segment(key) { accountsMatching(context.data, segment.match, segment.rules) }
  }

  /// A measure's value for a cell. Nil where it has none: a rate over nothing.
  static func valueOf(_ measure: MeasureKey, _ cell: Cell?) -> Double? {
    func count(_ type: Int) -> Int { cell?.counts[type] ?? 0 }
    switch measure {
    case .signups: return Double(count(EventType.signup))
    case .activations: return Double(count(EventType.activate))
    case .activationRate:
      return count(EventType.signup) == 0
        ? nil : Double(count(EventType.activate)) / Double(count(EventType.signup))
    case .activeAccounts: return Double(cell?.active.count ?? 0)
    case .featureUses: return Double(count(EventType.feature))
    case .usesPerActive:
      let active = cell?.active.count ?? 0
      return active == 0 ? nil : Double(count(EventType.feature)) / Double(active)
    case .upgrades: return Double(count(EventType.upgrade))
    case .churned: return Double(count(EventType.churn))
    case .netMrr, .mrr: return Double(cell?.money ?? 0) / 100
    }
  }

  /// What one pass over the events found, by bucket and by group.
  private final class Collected {
    /// How many buckets and groups the cells are laid out for. With no grain there is one bucket.
    let bucketCount: Int
    let groupCount: Int
    let accounts: Int

    /// By bucket, then by group.
    var cells: [Cell?]

    /// Each group over the whole range, and the order the groups were first met in.
    var groups: [Cell?]
    var groupOrder: [Int] = []

    /// Everything over the whole range.
    let all: Cell

    /// Revenue before the range, by group, in US cents: where a balance starts.
    var opening: [Int]
    var hasOpening: [Bool]
    var openingOrder: [Int] = []
    var openingAll = 0

    init(bucketCount: Int, groupCount: Int, accounts: Int) {
      self.bucketCount = bucketCount
      self.groupCount = groupCount
      self.accounts = accounts
      cells = [Cell?](repeating: nil, count: bucketCount * groupCount)
      groups = [Cell?](repeating: nil, count: groupCount)
      opening = [Int](repeating: 0, count: groupCount)
      hasOpening = [Bool](repeating: false, count: groupCount)
      all = Cell(accounts: accounts)
    }

    func cell(_ bucket: Int, _ group: Int) -> Cell? { cells[bucket * groupCount + group] }

    func cellAt(_ bucket: Int, _ group: Int) -> Cell {
      let at = bucket * groupCount + group
      if let found = cells[at] { return found }
      let made = Cell(accounts: accounts)
      cells[at] = made
      return made
    }

    func groupAt(_ group: Int) -> Cell {
      if let found = groups[group] { return found }
      let made = Cell(accounts: accounts)
      groups[group] = made
      groupOrder.append(group)
      return made
    }

    func addOpening(_ group: Int, _ cents: Int) {
      openingAll += cents
      // A group outside the dimension's list, such as no plan, counts towards the whole only.
      if group < 0 || group >= groupCount { return }
      if !hasOpening[group] {
        hasOpening[group] = true
        openingOrder.append(group)
      }
      opening[group] += cents
    }

    /// The groups that have anything, events or an opening balance, in the order first met.
    func present() -> [Int] {
      var seen = [Bool](repeating: false, count: groupCount)
      var found: [Int] = []
      for group in groupOrder + openingOrder where !seen[group] {
        seen[group] = true
        found.append(group)
      }
      return found
    }
  }

  /// Reads the events once. Every event in the range that the filters and the segment keep is
  /// added to its bucket and group. With `stock`, the events before the range are read too, for
  /// the balance the range opens with.
  private static func collect(
    _ context: any QueryContext, _ scope: Scope, _ grain: Grain?, _ dim: Dim?, _ stock: Bool
  ) -> Collected {
    let data = context.data
    let workspace = context.workspace
    let events = data.events
    let sets = indexSets(scope.filters)
    let segment = segmentAccounts(context, scope.segmentId)
    let plans = sets[.plan]
    let countries = sets[.country]
    let channels = sets[.channel]
    let devices = sets[.device]
    let features = sets[.feature]
    let offset = workspace.zoneOffset
    let range = scope.range
    let startMinute = range.start * dayMinutes - offset
    let endMinute = (range.end + 1) * dayMinutes - offset
    let from = stock ? 0 : events.firstAt(startMinute)
    let to = max(from, events.firstAt(endMinute))

    // Each day of the range as the index of its bucket.
    var dayBucket = [Int](repeating: 0, count: max(0, range.length))
    var bucketCount = 1
    if let grain, range.length > 0 {
      let buckets = Time.bucketsOf(range, grain, workspace.weekStart)
      var bucket = 0
      for day in range.start...range.end {
        while bucket + 1 < buckets.count && buckets[bucket + 1] <= day { bucket += 1 }
        dayBucket[day - range.start] = bucket
      }
      bucketCount = max(1, buckets.count)
    }
    let groupCount = dim.map { dimValues($0).count } ?? 1
    let collected = Collected(bucketCount: bucketCount, groupCount: groupCount, accounts: data.accounts.count)
    let withCells = grain != nil

    let t = events.t
    let a = events.a
    let type = events.type
    let plan = events.plan
    let fromPlan = events.fromPlan
    let device = events.device
    let feature = events.feature
    let amount = events.amount
    let prev = events.prev
    let country = data.accountCountry
    let channel = data.accountChannel

    func groupOf(_ index: Int, _ account: Int) -> Int {
      switch dim {
      case nil: 0
      case .plan: Int(plan[index])
      case .country: Int(country[account])
      case .channel: Int(channel[account])
      case .device: Int(device[index])
      case .feature: Int(feature[index])
      }
    }

    for index in from..<to {
      let account = Int(a[index])
      if let segment, !segment.contains(account) { continue }
      if countries != nil && !keeps(countries, Int(country[account])) { continue }
      if channels != nil && !keeps(channels, Int(channel[account])) { continue }
      if devices != nil && !keeps(devices, Int(device[index])) { continue }
      let used = Int(feature[index])
      if features != nil && !keeps(features, used) { continue }
      if dim == .feature && used < 0 { continue }

      let minute = Int(t[index])
      let before = minute < startMinute
      let bucket = before || !withCells ? 0 : dayBucket[Time.dayOfMinute(minute, offset) - range.start]
      let planKept = keeps(plans, Int(plan[index]))
      let fromKept = keeps(plans, Int(fromPlan[index]))

      // Revenue moves between plans: an upgrade takes the old amount from the old plan and gives
      // the new amount to the new one. Grouped or filtered by plan, each plan gets its own leg.
      func addMoney(_ group: Int, _ cents: Int) {
        if cents == 0 { return }
        if before {
          collected.addOpening(group, cents)
          return
        }
        collected.all.money += cents
        // A group outside the dimension's list, such as no plan, counts towards the whole only.
        if group < 0 || group >= collected.groupCount { return }
        if withCells { collected.cellAt(bucket, group).money += cents }
        collected.groupAt(group).money += cents
      }
      let moved = Int(amount[index])
      let previous = Int(prev[index])
      if dim == .plan || plans != nil {
        if planKept { addMoney(dim == .plan ? Int(plan[index]) : groupOf(index, account), moved + previous) }
        if fromKept { addMoney(dim == .plan ? Int(fromPlan[index]) : groupOf(index, account), -previous) }
      } else {
        addMoney(groupOf(index, account), moved)
      }

      if before || !planKept { continue }
      let group = groupOf(index, account)
      let kind = Int(type[index])
      let isFeature = kind == EventType.feature
      if withCells {
        let cell = collected.cellAt(bucket, group)
        cell.counts[kind] += 1
        if isFeature { cell.active.insert(account) }
      }
      let whole = collected.groupAt(group)
      whole.counts[kind] += 1
      if isFeature { whole.active.insert(account) }
      collected.all.counts[kind] += 1
      if isFeature { collected.all.active.insert(account) }
    }
    return collected
  }

  /// A measure over a range as one number.
  static func total(_ context: any QueryContext, _ measure: MeasureKey, _ scope: Scope) -> Double? {
    let stock = Query.measure(measure).stock
    let collected = collect(context, scope, nil, nil, stock)
    let value = valueOf(measure, collected.all)
    if stock, let value { return value + Double(collected.openingAll) / 100 }
    return value
  }

  /// A measure over time: one value a bucket for each group of the breakdown.
  static func series(
    _ context: any QueryContext, _ scope: Scope, _ measureKey: MeasureKey, _ grain: Grain, _ dim: Dim?,
    keep: Int = 6, otherLabel: String = Words.Report.other
  ) -> Series {
    let measure = Query.measure(measureKey)
    let by = dim.flatMap { measure.dims.contains($0) ? $0 : nil }
    let collected = collect(context, scope, grain, by, measure.stock)
    let buckets = Time.bucketsOf(scope.range, grain, context.workspace.weekStart)

    func state(_ cells: [Cell?], _ opening: Int) -> [Double?] {
      if !measure.stock { return cells.map { valueOf(measureKey, $0) } }
      var balance = Double(opening) / 100
      return cells.map {
        balance += Double($0?.money ?? 0) / 100
        return balance
      }
    }
    func totalOf(_ whole: Cell?, _ opening: Int) -> Double? {
      let value = valueOf(measureKey, whole)
      if measure.stock, let value { return value + Double(opening) / 100 }
      return value
    }

    let names: [any Labelled]? = by.map(dimValues)
    struct Ranked {
      let index: Int
      let whole: Cell
      let opening: Int
      let total: Double?
    }
    let ranked = sortedDescending(
      collected.present().filter { $0 >= 0 }.map { group -> Ranked in
        let whole = collected.groups[group]
        let opening = collected.opening[group]
        return Ranked(index: group, whole: whole ?? Cell(), opening: opening, total: totalOf(whole, opening))
      },
      by: \.total)

    let fold = ranked.count > keep + 1
    let kept = fold ? Array(ranked.prefix(keep)) : ranked
    let folded = fold ? Array(ranked.dropFirst(keep)) : []
    var result: [QueryGroup] = []
    let bucketIndexes = 0..<(buckets.isEmpty ? 0 : collected.bucketCount)
    for group in kept {
      let cells = bucketIndexes.map { collected.cell($0, group.index) }
      let name = names.flatMap { group.index < $0.count ? $0[group.index] : nil }
      result.append(
        QueryGroup(
          key: name?.key ?? (by == nil ? all : String(group.index)),
          label: name?.label ?? "",
          values: state(cells, group.opening),
          total: group.total))
    }
    if !folded.isEmpty {
      let whole = Cell()
      var opening = 0
      for group in folded {
        whole.merge(group.whole)
        opening += group.opening
      }
      let cells: [Cell?] = bucketIndexes.map { bucket in
        let cell = Cell()
        for group in folded {
          if let found = collected.cell(bucket, group.index) { cell.merge(found) }
        }
        return cell
      }
      result.append(QueryGroup(key: other, label: otherLabel, values: state(cells, opening), total: totalOf(whole, opening)))
    }
    if by == nil && result.isEmpty {
      result.append(
        QueryGroup(
          key: all, label: "", values: state(buckets.map { _ in nil }, collected.openingAll),
          total: totalOf(nil, collected.openingAll)))
    }
    return Series(buckets: buckets, groups: result, total: totalOf(collected.all, collected.openingAll))
  }

  /// A measure over a range, split by one dimension, largest first. With `then`, each part is split
  /// again by the second, which reads the events once more for each part.
  static func breakdown(
    _ context: any QueryContext, _ measure: MeasureKey, _ dim: Dim, _ scope: Scope, then: Dim? = nil
  ) -> [Part] {
    let stock = Query.measure(measure).stock
    let collected = collect(context, scope, nil, dim, stock)
    let names = dimValues(dim)
    let parts = sortedDescending(
      collected.present().filter { $0 >= 0 }.map { group -> Part in
        let value = valueOf(measure, collected.groups[group])
        let opening = Double(collected.opening[group]) / 100
        let name = group < names.count ? names[group] : nil
        return Part(
          key: name?.key ?? String(group),
          label: name?.label ?? "",
          value: stock ? value.map { $0 + opening } : value)
      },
      by: \.value)
    guard let then, then != dim else { return parts }
    return parts.map { part in
      var split = part
      var narrowed = scope
      narrowed.filters = scope.filters.filter { $0.dim != dim } + [Filter(dim: dim, values: [part.key])]
      split.parts = breakdown(context, measure, then, narrowed, then: nil)
      return split
    }
  }

  /// Which events count towards a measure, by type.
  private static func counted(_ measure: MeasureKey) -> [Int] {
    switch measure {
    case .signups, .activationRate: [EventType.signup]
    case .activations: [EventType.activate]
    case .activeAccounts, .featureUses, .usesPerActive: [EventType.feature]
    case .upgrades: [EventType.upgrade]
    case .churned: [EventType.churn]
    case .netMrr, .mrr: [EventType.signup, EventType.upgrade, EventType.downgrade, EventType.churn]
    }
  }

  /// The accounts behind a number, by index: every account with an event in the scope that the
  /// measure counts. For a revenue measure that is an event that moved revenue.
  static func accountsBehind(_ context: any QueryContext, _ measure: MeasureKey, _ scope: Scope) -> [Int] {
    let data = context.data
    let events = data.events
    let sets = indexSets(scope.filters)
    let segment = segmentAccounts(context, scope.segmentId)
    var countedTypes = [Bool](repeating: false, count: 6)
    for type in counted(measure) { countedTypes[type] = true }
    let money = Query.measure(measure).unit == .money
    let startMinute = scope.range.start * dayMinutes - context.workspace.zoneOffset
    let endMinute = (scope.range.end + 1) * dayMinutes - context.workspace.zoneOffset
    let plans = sets[.plan]
    let countries = sets[.country]
    let channels = sets[.channel]
    let devices = sets[.device]
    let features = sets[.feature]
    let country = data.accountCountry
    let channel = data.accountChannel
    var seen = AccountSet(capacity: data.accounts.count)
    var found: [Int] = []
    let from = events.firstAt(startMinute)
    let to = max(from, events.firstAt(endMinute))
    for index in from..<to {
      if !countedTypes[Int(events.type[index])] { continue }
      if money && events.amount[index] == 0 { continue }
      let account = Int(events.a[index])
      if let segment, !segment.contains(account) { continue }
      if !keeps(countries, Int(country[account])) { continue }
      if !keeps(channels, Int(channel[account])) { continue }
      if !keeps(devices, Int(events.device[index])) { continue }
      if features != nil && !keeps(features, Int(events.feature[index])) { continue }
      if plans != nil && !keeps(plans, Int(events.plan[index]))
        && !(money && keeps(plans, Int(events.fromPlan[index])))
      {
        continue
      }
      if !seen.contains(account) {
        seen.insert(account)
        found.append(account)
      }
    }
    return found
  }

  /// The accounts a scope's filters and segment keep, read as accounts and not as events: an
  /// account is kept by its plan and device as they stand, and by a feature filter when it has
  /// used one of the features. Only accounts that had signed up by the end of the range are kept.
  static func accountsIn(_ context: any QueryContext, _ scope: Scope) -> [Account] {
    let data = context.data
    let sets = indexSets(scope.filters)
    let segment = segmentAccounts(context, scope.segmentId)
    let used = data.usedFeature
    let endMinute = (scope.range.end + 1) * dayMinutes - context.workspace.zoneOffset
    let features = sets[.feature]
    return data.accounts.filter { account in
      if account.signupMinute >= endMinute { return false }
      if let segment, !segment.contains(account.index) { return false }
      if !keeps(sets[.plan], account.plan) { return false }
      if !keeps(sets[.country], account.country) { return false }
      if !keeps(sets[.channel], account.channel) { return false }
      if !keeps(sets[.device], account.device) { return false }
      if let features {
        var any = false
        for feature in 0..<features.count
        where features[feature] && feature < used.count && used[feature].contains(account.index) {
          any = true
        }
        if !any { return false }
      }
      return true
    }
  }

  static func metricUnit(_ metric: MetricKey) -> ValueUnit { metric == .mrr ? .money : .count }

  /// One number about one account over a range. Nil where the account has none: an account that
  /// never finished setting up has no days to activate, and one that used nothing in the range has
  /// no uses, active days or features.
  static func metricOf(_ context: any QueryContext, _ metric: MetricKey, _ account: Account, _ range: DayRange) -> Double? {
    let data = context.data
    let offset = context.workspace.zoneOffset
    switch metric {
    case .seats:
      return Double(account.seats)
    case .mrr:
      return Double(account.mrr) / 100
    case .tenure:
      return Double(max(0, range.end - Time.dayOfMinute(account.signupMinute, offset)))
    case .daysToActivate:
      return account.activatedMinute.map {
        Double(Time.dayOfMinute($0, offset) - Time.dayOfMinute(account.signupMinute, offset))
      }
    case .uses, .activeDays, .features:
      let events = data.events
      var uses = 0
      // An account's events are oldest first, so its days come in order and a new day is a change.
      var days = 0
      var lastDay = Int.min
      var features = 0
      for index in data.byAccount[account.index] {
        let at = Int(index)
        if Int(events.type[at]) != EventType.feature { continue }
        let day = Time.dayOfMinute(Int(events.t[at]), offset)
        if day < range.start || day > range.end { continue }
        uses += 1
        if day != lastDay {
          days += 1
          lastDay = day
        }
        features |= 1 << Int(events.feature[at])
      }
      // An account that did nothing in the range has no value: it is not a reading of zero use,
      // and most accounts are quiet in any one range, so counting them would bury the rest.
      if uses == 0 { return nil }
      if metric == .uses { return Double(uses) }
      if metric == .activeDays { return Double(days) }
      return Double(features.nonzeroBitCount)
    }
  }
}
