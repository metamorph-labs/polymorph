// The overview (`screens/OverviewPage.tsx`): the emitted Dashboard's model and
// actions (`Screens/overview.json`). Every figure follows the one period the
// app holds, so the period chosen here is the period Team opens in.
//
// On a phone the web's Treemap of the pipeline becomes one bar a stage, and
// its Heatmap of wins by rep and week becomes one bar a rep beside the rep's
// quota for the period: small cells are too narrow to read or press.

import PolymorphUI
import SwiftUI

/// The overview's fixed words.
struct OverviewWords {
  var period = Words.Period.label
  var range = Words.Period.range
  var compare = Words.Period.compare
  var emptyTitle = Words.Overview.emptyTitle
  var emptyBody = Words.Overview.emptyBody
  var emptyAction = Words.Overview.emptyAction
  var trendTitle = Words.Overview.trendTitle
  var trendLabel = Words.Overview.trendLabel
  var trendX = Words.Overview.trendX
  var trendMeasure = Words.Overview.trendMeasure
  var trendTarget = Words.Overview.trendTarget
  var stagesTitle = Words.Overview.stagesTitle
  var stagesLabel = Words.Overview.stagesLabel
  var stagesSeries = Words.Overview.stagesSeries
  var stagesX = Words.Overview.stagesX
  var stagesOpen = Words.Overview.stagesOpen
  var funnelTitle = Words.Overview.funnelTitle
  var funnelLabel = Words.Overview.funnelLabel
  var repsTitle = Words.Overview.repsTitle
  var repsLabel = Words.Overview.repsLabel
  var repsSeries = Words.Overview.repsSeries
  var repsQuota = Words.Overview.repsQuota
  var repsX = Words.Overview.repsX
  var repsAll = Words.Overview.repsAll
  var regionsTitle = Words.Overview.regionsTitle
  var regionsLabel = Words.Overview.regionsLabel
  var regionsEmpty = Words.Overview.regionsEmpty
  var attentionTitle = Words.Overview.attentionTitle
  var attentionLabel = Words.Overview.attentionLabel
  var attentionNone = Words.Overview.attentionNone
  var quotaTitle = Words.Overview.quotaTitle
  var quotaLabel = Words.Overview.quotaLabel
  var winsTitle = Words.Overview.winsTitle
  var winsLabel = Words.Overview.winsLabel
  var winsNone = Words.Overview.winsNone
}

/// One deal that needs someone today.
struct AttentionRow: Hashable, Sendable {
  var id: String
  var title: String
  var description: String
  var meta: String
}

/// What a chart reads to write money on its axis and in its readout.
let moneyFormat = PMValueFormat(
  style: .currency, currency: "USD", currencyDisplay: .narrowSymbol, maximumFractionDigits: 0)

func number(_ value: Double?) -> PMChartValue? { value.map { .number($0) } }

struct OverviewRoute: View {
  @Environment(AppModel.self) private var app
  @State private var refreshing = false

  private static let key = "overview"
  private static let attentionShown = 6
  private static let winsShown = 5

  var body: some View {
    OverviewView(model: model, actions: actions)
      .task { await app.visit(Self.key) }
  }

  private var model: OverviewModel {
    let state = app.state
    let today = app.today
    let period = state.period
    let range = app.range
    let done = Periods.elapsed(range, today: today)
    let before = Periods.previous(range, period.preset)
    // A held empty state draws the screen as a company with no deals would see it.
    let held = app.forced == .empty
    let deals = held ? [] : state.deals
    let now = Metrics.headline(deals, done)
    let then = Metrics.headline(deals, Periods.matching(range, before: before, today: today))
    let target = Periods.quota(state.reps.reduce(0) { $0 + $1.quota }, over: range, period.preset)
    let quiet =
      held || (now.won + now.lost == 0 && !deals.contains { range.contains($0.created) })
    let beforeName = Words.Period.before(period.preset)

    func stat(_ label: String, _ value: String, _ change: Double?, _ primary: String) -> PMStatProps {
      let compared = period.compare && change != nil
      let said: @MainActor (PMStatDeltaFacts) -> String = { facts in
        Words.Overview.against(facts.value, up: facts.direction == .up, beforeName)
      }
      return PMStatProps(
        label: label, value: value, numeric: true,
        delta: compared
          ? PMStatDelta(
            value: Format.percent(abs(change ?? 0)), direction: (change ?? 0) >= 0 ? .up : .down)
          : nil,
        deltaLabel: compared ? said : nil,
        footer: PMStatFooter(
          primary: primary,
          secondary: !period.compare
            ? Format.range(range)
            : change == nil ? Words.Overview.noCompare : Words.Overview.compared(beforeName)),
        loading: refreshing, loadingLabel: Words.Common.loading)
    }

    let stats = [
      stat(
        Words.Overview.revenue, Format.short(now.revenue), Metrics.change(now.revenue, from: then.revenue),
        Words.Overview.revenueOf(
          Format.percent(target == 0 ? nil : now.revenue / target), Format.short(target))),
      stat(
        Words.Overview.pipeline, Format.short(now.pipeline),
        Metrics.change(now.pipeline, from: then.pipeline), Words.Overview.pipelineOf(now.openDeals)),
      stat(
        Words.Overview.winRate, Format.percent(now.winRate),
        Metrics.change(now.winRate, from: then.winRate), Words.Overview.winRateOf(now.won, now.lost)),
      stat(
        Words.Overview.average, Format.short(now.averageDeal),
        Metrics.change(now.averageDeal, from: then.averageDeal), Words.Overview.averageOf(now.won)),
    ]

    let trend = Metrics.revenueTrend(
      deals, range, before: period.compare ? before : nil, today: today)
    var series = [PMChartSeries(key: "revenue", label: Words.Overview.trendSeries)]
    if period.compare {
      series.append(PMChartSeries(key: "before", label: Words.Overview.trendBefore, slot: .slot3))
    }
    let gap = abs(target - now.revenue)

    let stages = Metrics.byStage(deals.filter(\.isOpen))
    let conversion = Metrics.conversion(deals, done)
    let funnelNames = Stage.open.map(Words.stage) + [Words.stage(.won)]
    let reps = Metrics.repRows(deals, reps: state.reps, done)
      .sorted { $0.revenue > $1.revenue }
    let regions = Metrics.byRegion(deals, accounts: state.accounts, done)
    let wonTotal = regions.reduce(0) { $0 + $1.1 }
    let needs = Metrics.attention(
      deals, state.activities, today: today, stalledDays: state.settings.stalledDays)
    let wins = Metrics.won(deals, in: done)
      .sorted { $0.close != $1.close ? $0.close > $1.close : $0.value > $1.value }
      .prefix(Self.winsShown)
    let passed = min(1, Double(done.days) / Double(max(range.days, 1)))

    return OverviewModel(
      loadStatus: app.shown(Self.key, .ready),
      words: OverviewWords(),
      title: Words.Overview.title(app.me?.first ?? ""),
      description: Words.Overview.description(Format.range(range)),
      refreshing: refreshing,
      periods: Preset.allCases.map {
        PMSegmentedControlOption(value: $0.rawValue, label: Words.Period.preset($0))
      },
      period: period.preset.rawValue,
      isCustom: period.preset == .custom,
      range: PMDateRange(start: calendarDate(range.start), end: calendarDate(range.end)),
      compare: period.compare,
      stats: stats,
      isEmpty: quiet,
      trend: trend.map { point in
        [
          "day": .text(isoDay(point.day)), "revenue": number(point.revenue),
          "before": number(point.before),
        ]
      },
      trendSeries: series,
      target: target,
      trendNote: Words.Overview.trendNote(
        Format.short(now.revenue), Format.short(target), Format.short(gap),
        ahead: now.revenue >= target),
      stages: stages.map { ["stage": .text(Words.stage($0.stage)), "value": .number($0.value)] },
      funnel: zip(funnelNames, conversion).enumerated().map { index, pair in
        PMFunnelStage(key: "step-\(index)", label: pair.0, value: Double(pair.1))
      },
      funnelNote: Words.Overview.funnelNote(Format.range(done)),
      reps: reps.map { row in
        [
          "name": .text(row.person.first), "won": .number(row.revenue),
          "quota": .number(Periods.quota(row.person.quota, over: range, period.preset)),
        ]
      },
      hasRegions: !held && wonTotal > 0,
      regions: regions.enumerated().map { index, pair in
        PMDonutSegment(
          key: pair.0.rawValue, label: Words.region(pair.0), value: pair.1,
          slot: PMChartSlot(rawValue: index + 1))
      },
      regionsCenter: PMDonutCenter(value: Format.short(wonTotal), label: Words.Overview.regionsCenter),
      hasAttention: !held && !needs.isEmpty,
      attention: needs.prefix(Self.attentionShown).map { item in
        AttentionRow(
          id: item.deal.id, title: item.deal.name,
          description: "\(Words.Overview.badge(item.reason)) · \(Words.Overview.reason(item.reason, item.days))",
          meta: Format.short(item.deal.value))
      },
      attentionAll: Words.Overview.attentionAll(needs.count),
      quotaValue: min(now.revenue, max(target, 1)),
      quotaMax: max(target, 1),
      quotaText: Words.Overview.quotaOf(Format.short(now.revenue), Format.short(target)),
      quotaPace: Words.Overview.pace(Format.percent(passed)),
      hasWins: !held && !wins.isEmpty,
      wins: wins.map { deal in
        PMTimelineEvent(
          title: deal.name, time: Format.day(deal.close),
          detail: Words.Overview.winBy(app.name(deal.ownerId), Format.money(deal.value)),
          icon: .success, tone: .success,
          onSelect: { app.router.open(.deal(deal.id)) })
      })
  }

  private var actions: OverviewActions {
    OverviewActions(
      onRetry: { app.retry() },
      onRefresh: {
        Task {
          refreshing = true
          await app.refresh()
          refreshing = false
        }
      },
      onPeriodChange: { value in
        guard let preset = Preset(rawValue: value) else { return }
        app.dispatch(.period { $0.preset = preset })
      },
      onRangeChange: { value in
        guard let value else { return }
        let range = DayRange(start: day(value.start), end: day(value.end))
        app.dispatch(.period { $0.custom = range })
      },
      onCompareChange: { on in app.dispatch(.period { $0.compare = on }) },
      onShowQuarter: { app.dispatch(.period { $0.preset = .quarter }) },
      onOpenPipeline: { app.router.show(.pipeline) },
      onOpenTeam: { app.router.show(.team) },
      onOpenDeal: { id in app.router.open(.deal(id)) },
      onOpenAttention: {
        app.dispatch(
          .pipeline { view in
            view = PipelineView(layout: .table, health: .attention)
          })
        app.router.show(.pipeline)
      })
  }
}

// MARK: Days as the members hold them

/// A day as DatePicker and DateRangePicker hold it.
func calendarDate(_ day: Int) -> PMCalendarDate {
  let parts = Days.parts(day)
  return PMCalendarDate(year: Double(parts.year), month: Double(parts.month), day: Double(parts.day))
}

/// A picker's value as a day.
func day(_ value: PMCalendarDate) -> Int {
  Days.of(year: Int(value.year), month: Int(value.month), day: Int(value.day))
}

/// A day as the ISO text a chart's time axis reads.
func isoDay(_ day: Int) -> String {
  let parts = Days.parts(day)
  return String(format: "%04d-%02d-%02d", parts.year, parts.month, parts.day)
}
