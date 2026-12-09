// The figures every screen draws (`apps/sales/src/logic/metrics.ts`): revenue,
// pipeline, win rate, the trend against the period before, stages, conversion,
// reps, regions, what needs attention, the forecast and the accounts. Each is
// worked out from the deals as they are now, so a change to one deal moves
// every figure that reads it.

import Foundation

enum Metrics {
  private static func sum(_ deals: [Deal]) -> Double { deals.reduce(0) { $0 + $1.value } }

  static func won(_ deals: [Deal], in range: DayRange) -> [Deal] {
    deals.filter { $0.stage == .won && range.contains($0.close) }
  }

  static func lost(_ deals: [Deal], in range: DayRange) -> [Deal] {
    deals.filter { $0.stage == .lost && range.contains($0.close) }
  }

  /// The stage a deal was in on a day, or `nil` before it was created.
  static func stage(of deal: Deal, on day: Int) -> Stage? {
    var stage: Stage?
    for entry in deal.history {
      if entry.day > day { break }
      stage = entry.stage
    }
    return stage
  }

  /// The deals that were open at the end of a day.
  static func open(_ deals: [Deal], on day: Int) -> [Deal] {
    deals.filter { stage(of: $0, on: day)?.isOpen == true }
  }

  struct Headline: Equatable, Sendable {
    var revenue: Double
    var pipeline: Double
    var winRate: Double?
    var averageDeal: Double?
    var won: Int
    var lost: Int
    var openDeals: Int
  }

  /// The four figures the overview opens with, for the days of a range that have happened.
  static func headline(_ deals: [Deal], _ range: DayRange) -> Headline {
    let won = won(deals, in: range)
    let lost = lost(deals, in: range)
    let closed = won.count + lost.count
    let open = open(deals, on: range.end)
    return Headline(
      revenue: sum(won), pipeline: sum(open),
      winRate: closed == 0 ? nil : Double(won.count) / Double(closed),
      averageDeal: won.isEmpty ? nil : sum(won) / Double(won.count),
      won: won.count, lost: lost.count, openDeals: open.count)
  }

  /// A change as a share of what was before, or `nil` when there is nothing to set it against.
  static func change(_ now: Double?, from before: Double?) -> Double? {
    guard let now, let before, before != 0 else { return nil }
    return (now - before) / abs(before)
  }

  enum Grain: Sendable { case day, week, month }

  static func grain(of range: DayRange) -> Grain {
    range.days <= 45 ? .day : range.days <= 190 ? .week : .month
  }

  /// The first day of each bucket of a range. The first bucket starts where the range does.
  static func buckets(_ range: DayRange, _ grain: Grain) -> [Int] {
    var starts = [range.start]
    func step(_ day: Int) -> Int {
      switch grain {
      case .day: day + 1
      case .week: day + 7
      case .month: Days.addMonths(day, 1)
      }
    }
    var next =
      switch grain {
      case .day: range.start + 1
      case .week: Days.startOfWeek(range.start) + 7
      case .month: Days.addMonths(range.start, 1)
      }
    while next <= range.end {
      starts.append(next)
      next = step(next)
    }
    return starts
  }

  struct TrendPoint: Equatable, Sendable {
    var day: Int
    var revenue: Double?
    var before: Double?
  }

  /// Revenue as it adds up over a range, with the period before laid over it by its distance from its own start.
  static func revenueTrend(_ deals: [Deal], _ range: DayRange, before: DayRange?, today: Int)
    -> [TrendPoint]
  {
    let starts = buckets(range, grain(of: range))
    let won = won(deals, in: range)
    let wonBefore = before.map { Metrics.won(deals, in: $0) } ?? []
    return starts.enumerated().map { index, start in
      let end = (index + 1 < starts.count ? starts[index + 1] : range.end + 1) - 1
      let offset = end - range.start
      return TrendPoint(
        day: start,
        revenue: start > today ? nil : sum(won.filter { $0.close <= end }),
        before: before.map { b in sum(wonBefore.filter { $0.close - b.start <= offset }) })
    }
  }

  struct StageValue: Equatable, Sendable {
    var stage: Stage
    var value: Double
    var count: Int
  }

  /// The open deals of a list, by the stage each is in now.
  static func byStage(_ deals: [Deal]) -> [StageValue] {
    Stage.open.map { stage in
      let here = deals.filter { $0.stage == stage }
      return StageValue(stage: stage, value: sum(here), count: here.count)
    }
  }

  /// How far along a deal has been: 0 for a lead, 3 for negotiation, 4 for won.
  private static func reached(_ deal: Deal) -> Int {
    var most = 0
    for entry in deal.history {
      if entry.stage == .won {
        most = 4
      } else if entry.stage != .lost {
        most = max(most, Stage.open.firstIndex(of: entry.stage) ?? 0)
      }
    }
    return most
  }

  /// Of the deals closed in a range, how many reached each stage, then how many were won.
  static func conversion(_ deals: [Deal], _ range: DayRange) -> [Int] {
    let closed = won(deals, in: range) + lost(deals, in: range)
    return (0...4).map { step in closed.filter { reached($0) >= step }.count }
  }

  struct RepRow: Equatable, Sendable {
    var person: Person
    var revenue: Double
    var won: Int
    var lost: Int
    var winRate: Double?
    var averageDeal: Double?
    var cycle: Double?
    var pipeline: Double
    var open: Int
  }

  static func repRows(_ deals: [Deal], reps: [Person], _ range: DayRange) -> [RepRow] {
    reps.map { person in
      let mine = deals.filter { $0.ownerId == person.id }
      let won = won(mine, in: range)
      let lost = lost(mine, in: range)
      let open = mine.filter(\.isOpen)
      let closed = won.count + lost.count
      return RepRow(
        person: person, revenue: sum(won), won: won.count, lost: lost.count,
        winRate: closed == 0 ? nil : Double(won.count) / Double(closed),
        averageDeal: won.isEmpty ? nil : sum(won) / Double(won.count),
        cycle: won.isEmpty
          ? nil : Double(won.reduce(0) { $0 + ($1.close - $1.created) }) / Double(won.count),
        pipeline: sum(open), open: open.count)
    }
  }

  /// A rep's won revenue in each of the last `count` months, oldest first.
  static func monthlyRevenue(_ deals: [Deal], ownerId: String, today: Int, count: Int) -> [Double] {
    let first = Days.addMonths(Days.startOfMonth(today), -(count - 1))
    return (0..<count).map { index in
      let start = Days.addMonths(first, index)
      let range = DayRange(start: start, end: Days.addMonths(start, 1) - 1)
      return sum(won(deals, in: range).filter { $0.ownerId == ownerId })
    }
  }

  /// Won revenue in a range by the region of each deal's account.
  static func byRegion(_ deals: [Deal], accounts: [Account], _ range: DayRange) -> [(Region, Double)] {
    let regionOf = Dictionary(uniqueKeysWithValues: accounts.map { ($0.id, $0.region) })
    let won = won(deals, in: range)
    return Region.allCases.map { region in
      (region, sum(won.filter { regionOf[$0.accountId] == region }))
    }
  }

  /// The day of the newest activity on each deal. A deal with none has the day of its last stage change.
  static func lastTouch(_ deals: [Deal], _ activities: [Activity]) -> [String: Int] {
    var last: [String: Int] = [:]
    for deal in deals { last[deal.id] = deal.history.last?.day ?? deal.created }
    for activity in activities {
      if let known = last[activity.dealId], activity.day > known { last[activity.dealId] = activity.day }
    }
    return last
  }

  enum Reason: Sendable { case overdue, nextStep, stalled }

  struct Attention: Equatable, Sendable {
    var deal: Deal
    var reason: Reason
    var days: Int
  }

  /// The open deals that need someone today: past their close date, with a
  /// next step due, or with no activity for the stalled span. A deal is listed
  /// once, for the first of the three that holds, in the order of value.
  static func attention(_ deals: [Deal], _ activities: [Activity], today: Int, stalledDays: Int)
    -> [Attention]
  {
    let last = lastTouch(deals, activities)
    var found: [Attention] = []
    for deal in deals where deal.isOpen {
      let quiet = today - (last[deal.id] ?? deal.created)
      if deal.close < today {
        found.append(Attention(deal: deal, reason: .overdue, days: today - deal.close))
      } else if let step = deal.nextStepDay, step <= today {
        found.append(Attention(deal: deal, reason: .nextStep, days: today - step))
      } else if quiet >= stalledDays {
        found.append(Attention(deal: deal, reason: .stalled, days: quiet))
      }
    }
    return found.sorted { $0.deal.value > $1.deal.value }
  }

  struct ForecastTotals: Equatable, Sendable {
    var closed = 0.0
    var commit = 0.0
    var best = 0.0
    var pipeline = 0.0
  }

  enum ForecastKey: Sendable { case closed, commit, best, pipeline }

  /// Where a deal counts in a quarter's forecast, or `nil` when it does not close in it.
  static func forecastKey(_ deal: Deal, _ quarter: DayRange) -> ForecastKey? {
    guard quarter.contains(deal.close) else { return nil }
    switch deal.stage {
    case .won: return .closed
    case .lost: return nil
    default:
      switch deal.forecast {
      case .commit: return .commit
      case .best: return .best
      case .pipeline: return .pipeline
      }
    }
  }

  static func forecastTotals(_ deals: [Deal], _ quarter: DayRange) -> ForecastTotals {
    var totals = ForecastTotals()
    for deal in deals {
      switch forecastKey(deal, quarter) {
      case .closed: totals.closed += deal.value
      case .commit: totals.commit += deal.value
      case .best: totals.best += deal.value
      case .pipeline: totals.pipeline += deal.value
      case nil: break
      }
    }
    return totals
  }

  /// The forecast of each month of a quarter, by the month's first day.
  static func forecastByMonth(_ deals: [Deal], _ quarter: DayRange) -> [(Int, ForecastTotals)] {
    (0...2).map { index in
      let start = Days.addMonths(quarter.start, index)
      return (start, forecastTotals(deals, DayRange(start: start, end: Days.addMonths(start, 1) - 1)))
    }
  }

  /// The open deals closing in a quarter, largest first.
  static func forecastDeals(_ deals: [Deal], _ quarter: DayRange) -> [Deal] {
    deals.filter { $0.isOpen && quarter.contains($0.close) }.sorted { $0.value > $1.value }
  }

  /// The value open in each stage at the end of each of the last `weeks` weeks, oldest first.
  static func pipelineHistory(_ deals: [Deal], today: Int, weeks: Int) -> [(Int, [Stage: Double])] {
    (0..<weeks).map { index in
      let day = today - (weeks - 1 - index) * 7
      var row = Dictionary(uniqueKeysWithValues: Stage.open.map { ($0, 0.0) })
      for deal in deals {
        if let stage = stage(of: deal, on: day), stage.isOpen { row[stage, default: 0] += deal.value }
      }
      return (day, row)
    }
  }

  struct AccountRow: Equatable, Sendable {
    var account: Account
    var open: Int
    var pipeline: Double
    var won: Double
    var deals: Int
    /// The newest activity or stage change on any of its deals, or `nil` with no deal.
    var last: Int?
  }

  static func accountRows(_ accounts: [Account], _ deals: [Deal], _ activities: [Activity])
    -> [AccountRow]
  {
    let last = lastTouch(deals, activities)
    let byAccount = Dictionary(grouping: deals, by: \.accountId)
    return accounts.map { account in
      let mine = byAccount[account.id] ?? []
      let open = mine.filter(\.isOpen)
      return AccountRow(
        account: account, open: open.count, pipeline: sum(open),
        won: sum(mine.filter { $0.stage == .won }), deals: mine.count,
        last: mine.map { last[$0.id] ?? $0.created }.max())
    }
  }

  /// Won revenue in each of the last `count` quarters, oldest first, by each quarter's first day.
  static func quarterlyRevenue(_ deals: [Deal], _ quarter: DayRange, count: Int) -> [(Int, Double)] {
    (0..<count).map { index in
      let start = Days.addMonths(quarter.start, -3 * (count - 1 - index))
      return (start, sum(won(deals, in: DayRange(start: start, end: Days.addMonths(start, 3) - 1))))
    }
  }

  struct CyclePoint: Equatable, Sendable {
    var days: Int
    var value: Double
    var won: Bool
    var name: String
  }

  /// The closed deals of a range as points: days from created to closed against value.
  static func cyclePoints(_ deals: [Deal], _ range: DayRange) -> [CyclePoint] {
    (won(deals, in: range) + lost(deals, in: range)).map {
      CyclePoint(days: $0.close - $0.created, value: $0.value, won: $0.stage == .won, name: $0.name)
    }
  }
}
