// The team (`screens/TeamPage.tsx`): each rep's revenue against quota over
// the period, ranked, with the rep's open work a row away, and how deal size
// and sales cycle go together. Written by hand: a leaderboard row opens a
// detail drawn from the app's own members, which a screen spec has no way to
// pass, and the quota dialog edits every rep at once.
//
// The period is the one the overview holds, so a period chosen in either
// place is the period both show.

import PolymorphUI
import SwiftUI

private struct TeamRow {
  var rep: Metrics.RepRow
  var quota: Double
  var attainment: Double
  var months: [Double]
  var rank: Int
  var person: Person { rep.person }
}

/// The figures the team page shows over the period.
private struct TeamFigures {
  var rows: [TeamRow]
  var totals: Metrics.Headline
  var quota: Double
  var cycle: Double?
  var points: [Metrics.CyclePoint]

  init(_ state: AppState, today: Int, range: DayRange, held: Bool) {
    // A held empty state draws the team as it would look with no deals.
    let deals = held ? [] : state.deals
    let done = Periods.elapsed(range, today: today)
    let preset = state.period.preset
    let reps = Metrics.repRows(deals, reps: state.reps, done)
      .sorted { $0.revenue > $1.revenue }
    var rows: [TeamRow] = []
    for (index, rep) in reps.enumerated() {
      let quota = Periods.quota(rep.person.quota, over: range, preset)
      let months = Metrics.monthlyRevenue(deals, ownerId: rep.person.id, today: today, count: 6)
      rows.append(
        TeamRow(
          rep: rep, quota: quota, attainment: quota == 0 ? 0 : rep.revenue / quota, months: months,
          rank: index + 1))
    }
    self.rows = rows
    totals = Metrics.headline(deals, done)
    quota = rows.reduce(0) { $0 + $1.quota }
    let won = rows.reduce(0) { $0 + $1.rep.won }
    var days = 0.0
    for row in rows { days += (row.rep.cycle ?? 0) * Double(row.rep.won) }
    cycle = won == 0 ? nil : days / Double(won)
    points = Metrics.cyclePoints(deals, done)
  }
}

private enum TeamSort: String {
  case rep, revenue, quota, attainment, winRate, average
}

struct TeamRoute: View {
  @Environment(AppModel.self) private var app
  @State private var refreshing = false
  @State private var sort = TeamSort.revenue
  @State private var ascending = false

  private static let key = "team"

  var body: some View {
    let figures = TeamFigures(app.state, today: app.today, range: app.range, held: app.forced == .empty)
    let status = app.shown(Self.key, .ready)
    dashboard(figures, status: status, busy: status == .loading || refreshing)
      .task { await app.visit(Self.key) }
      .overlay {
        if app.editingQuotas { QuotasDialog(onClose: { app.editingQuotas = false }) }
      }
  }

  private func dashboard(_ figures: TeamFigures, status: PMLoadStatus, busy: Bool) -> some View {
    let totals = figures.totals
    let quota = figures.quota
    let ranked = figures.rows
    let points = figures.points
    let held = app.forced == .empty
    let cycle = figures.cycle
    return PMDashboard(
      loadStatus: status == .loading ? .ready : status,
      onRetry: { app.retry() },
      title: Words.Team.title,
      primary: {
        PMStack(gap: .s6) {
          PMDashboard.Panel(title: Words.Team.table) {
            PMDataTable(
              columns: columns, data: held ? [] : sorted(ranked), getRowId: { $0.person.id },
              emptyState: PMEmptyStateProps(
                title: Words.Team.emptyTitle, icon: .team, description: Words.Team.emptyBody),
              label: Words.Team.table,
              sort: PMDataTableSort(key: sort.rawValue, direction: ascending ? .asc : .desc),
              onSortChange: { next in
                if let key = TeamSort(rawValue: next.key) { sort = key }
                ascending = next.direction == .asc
              },
              getRowName: { $0.person.name },
              rowDetail: { detail in AnyView(RepDetail(row: detail.row)) },
              loading: status == .loading,
              messages: PMDataTableMessages(
                selected: { Words.Pipeline.selected(Int($0)) }, selectAll: Words.Pipeline.selectAll,
                selectRow: Words.Pipeline.selectAll,
                detailsLabel: { Words.Team.detailsFor($0 ?? "") }))
          }
          PMDashboard.Panel(title: Words.Team.cycleTitle) {
            PMStack(gap: .s3) {
              PMScatterChart(
                data: points.map { point in
                  [
                    "days": .number(Double(point.days)),
                    "won": point.won ? .number(point.value) : nil,
                    "lost": point.won ? nil : .number(point.value),
                  ]
                },
                series: [
                  PMChartSeries(key: "won", label: Words.Team.cycleWon, tone: .success),
                  PMChartSeries(key: "lost", label: Words.Team.cycleLost, tone: .danger),
                ],
                x: PMChartXAxis(key: "days", scale: .linear, label: Words.Team.cycleX),
                label: Words.Team.cycleLabel,
                y: PMChartYAxis(label: Words.Team.cycleY, format: moneyFormat, domain: .zero),
                locale: Format.locale, loading: busy)
              PMText(
                points.isEmpty ? Words.Team.cycleEmpty : Words.Team.cycleNote, size: .sm,
                tone: .secondary)
            }
          }
        }
      },
      description: Words.Team.description(Format.range(app.range)),
      actions: {
        PMStack(gap: .s3) {
          PeriodControl()
          PMInline {
            PMButton(
              label: Words.Team.editQuotas, appearance: .outlineNeutral, size: .sm, icon: .edit,
              onClick: { app.editingQuotas = true })
          }
        }
      },
      onRefresh: {
        Task {
          refreshing = true
          await app.refresh()
          refreshing = false
        }
      },
      refreshing: refreshing,
      stats: [
        stat(
          Words.Team.attainment,
          Format.percent(quota == 0 ? nil : totals.revenue / quota),
          Words.Team.attainmentOf(Format.short(totals.revenue), Format.short(quota)), busy),
        stat(Words.Team.won, Format.count(totals.won), Words.Team.wonOf(totals.lost), busy),
        stat(
          Words.Team.winRate, Format.percent(totals.winRate),
          Words.Team.winRateOf(totals.won + totals.lost), busy),
        stat(
          Words.Team.cycle, cycle.map { Words.Team.cycleDays(Int($0.rounded())) } ?? "–",
          Words.Team.cycleHelp, busy),
      ]
    )
  }

  private func stat(_ label: String, _ value: String, _ description: String, _ busy: Bool)
    -> PMStatProps
  {
    PMStatProps(
      label: label, value: value, numeric: true, description: description, loading: busy,
      loadingLabel: Words.Common.loading)
  }

  private func sorted(_ rows: [TeamRow]) -> [TeamRow] {
    func key(_ row: TeamRow) -> Double {
      switch sort {
      case .rep: 0
      case .revenue: row.rep.revenue
      case .quota: row.quota
      case .attainment: row.attainment
      case .winRate: row.rep.winRate ?? -1
      case .average: row.rep.averageDeal ?? -1
      }
    }
    return rows.sorted { a, b in
      if sort == .rep {
        return ascending ? a.person.name < b.person.name : a.person.name > b.person.name
      }
      let left = key(a)
      let right = key(b)
      if left == right { return a.rank < b.rank }
      return ascending ? left < right : left > right
    }
  }

  private var columns: [PMDataTableColumn<TeamRow>] {
    typealias W = Words.Team
    return [
      PMDataTableColumn(key: "rank", header: W.rank, value: { String($0.rank) }, numeric: true, hideOrder: 6),
      PMDataTableColumn(
        key: TeamSort.rep.rawValue, header: W.rep, value: { $0.person.name },
        cell: { row in
          AnyView(
            PMInline(gap: .s2, align: .center) {
              PMAvatar(name: row.person.name, size: .sm)
              PMStack(gap: .s0) {
                PMText(row.person.name)
                PMText(Words.region(row.person.region), size: .sm, tone: .secondary)
              }
            })
        }, sortable: true),
      PMDataTableColumn(
        key: TeamSort.revenue.rawValue, header: W.revenue, value: { Format.short($0.rep.revenue) },
        sortable: true, numeric: true),
      PMDataTableColumn(
        key: TeamSort.quota.rawValue, header: W.quota, value: { Format.money($0.quota.rounded()) },
        sortable: true, numeric: true, hideOrder: 5),
      PMDataTableColumn(
        key: TeamSort.attainment.rawValue, header: W.attainmentColumn,
        value: { Format.percent($0.attainment) },
        cell: { row in
          AnyView(
            PMMeter(
              label: W.attainmentLabel(row.person.name), value: (row.attainment * 100).rounded(),
              valueText: Format.percent(row.attainment)))
        }, sortable: true, width: .md, hideOrder: 7),
      PMDataTableColumn(
        key: TeamSort.winRate.rawValue, header: W.winRateColumn,
        value: { Format.percent($0.rep.winRate) }, sortable: true, numeric: true, hideOrder: 3),
      PMDataTableColumn(
        key: TeamSort.average.rawValue, header: W.average,
        value: { Format.short($0.rep.averageDeal) }, sortable: true, numeric: true, hideOrder: 2),
      PMDataTableColumn(
        key: "trend", header: W.trend, value: { _ in "" },
        cell: { row in AnyView(PMSparkline(data: row.months, label: W.trendLabel(row.person.name))) },
        hideOrder: 1),
    ]
  }
}

/// A rep's open work, a row away from the rep's line on the leaderboard.
private struct RepDetail: View {
  @Environment(AppModel.self) private var app
  let row: TeamRow

  private typealias W = Words.Team

  var body: some View {
    let rep = row.rep
    let open = app.state.deals.filter { $0.ownerId == row.person.id && $0.isOpen }
      .sorted { $0.value > $1.value }
    let facts: [(String, String)] = [
      (W.attainmentColumn, W.attainment(Format.percent(row.attainment), Format.money(row.quota.rounded()))),
      (W.openPipeline, Format.money(rep.pipeline)),
      (W.openDeals, Format.count(rep.open)),
      (W.cycle, rep.cycle.map { W.cycleDays(Int($0.rounded())) } ?? "–"),
      (W.won, Format.count(rep.won)),
      (W.lost, Format.count(rep.lost)),
    ]
    PMStack(gap: .s5) {
      PMDescriptionList(
        items: facts.map { PMDescriptionListItem(term: $0.0, detail: AnyView(PMText($0.1))) },
        orientation: .horizontal)
      PMStack(gap: .s2) {
        PMText(W.biggest, size: .sm, tone: .secondary)
        if open.isEmpty {
          PMText(W.noOpen)
        } else {
          PMList(label: W.biggestLabel(row.person.name)) {
            ForEach(open.prefix(3)) { deal in
              PMList.Item(
                title: deal.name, meta: Format.short(deal.value),
                onSelect: { app.router.open(.deal(deal.id)) })
            }
          }
        }
        PMInline {
          PMButton(
            label: W.see, appearance: .ghostNeutral, size: .sm, trailingIcon: .forward,
            onClick: {
              let owner = row.person.id
              app.dispatch(
                .pipeline { view in
                  view.ownerId = owner
                  view.region = nil
                  view.closing = .any
                  view.health = .any
                  view.query = ""
                })
              app.router.show(.pipeline)
            })
        }
      }
    }
  }
}

/// The period every figure follows: month, quarter, year or days a person picks.
struct PeriodControl: View {
  @Environment(AppModel.self) private var app

  var body: some View {
    let period = app.state.period
    let range = app.range
    PMStack(gap: .s3) {
      PMSegmentedControl(
        options: Preset.allCases.map {
          PMSegmentedControlOption(value: $0.rawValue, label: Words.Period.preset($0))
        },
        label: Words.Period.label, value: period.preset.rawValue,
        onChange: { value in
          guard let preset = Preset(rawValue: value) else { return }
          app.dispatch(.period { $0.preset = preset })
        }, size: .sm)
      if period.preset == .custom {
        PMDateRangePicker(
          value: PMDateRange(start: calendarDate(range.start), end: calendarDate(range.end)),
          onChange: { value in
            guard let value else { return }
            let picked = DayRange(start: day(value.start), end: day(value.end))
            app.dispatch(.period { $0.custom = picked })
          }, locale: Format.locale, ariaLabel: Words.Period.range)
      }
    }
  }
}

/// Every rep's quarterly quota at once. A quota of nothing or less is refused.
private struct QuotasDialog: View {
  @Environment(AppModel.self) private var app
  let onClose: @MainActor () -> Void
  @State private var quotas: [String: Double?] = [:]
  @State private var refused: Set<String> = []

  private static let step = 5000.0

  var body: some View {
    let reps = app.state.reps
    let total = reps.reduce(0) { $0 + ((quotas[$1.id] ?? $1.quota) ?? 0) }
    PMDialog(
      title: Words.Team.quotasTitle, open: true, onOpenChange: { if !$0 { onClose() } },
      description: Words.Team.quotasDescription,
      footer: {
        PMInline(gap: .s2, justify: .end, wrap: true) {
          PMButton(label: Words.Common.cancel, appearance: .ghostNeutral, onClick: onClose)
          PMButton(
            label: Words.Team.saveQuotas, appearance: .solidAccent,
            onClick: {
              let values = Dictionary(
                uniqueKeysWithValues: reps.map { ($0.id, (quotas[$0.id] ?? $0.quota) ?? 0) })
              refused = Set(values.filter { $0.value <= 0 }.map(\.key))
              guard refused.isEmpty else { return }
              // The dialog closes first, so the Toast is drawn over the page and not under the sheet.
              onClose()
              app.dispatch(.quotas(values))
              app.say(Words.Team.quotasSaved)
            })
        }
      }, closeLabel: Words.Common.close
    ) {
      PMStack(gap: .s4) {
        ForEach(reps) { rep in
          PMFormField(
            label: rep.name, error: refused.contains(rep.id) ? Words.Team.quotaError : nil
          ) {
            PMNumberInput(
              value: quotas[rep.id] ?? rep.quota, onChange: { quotas[rep.id] = .some($0) }, min: 0,
              step: Self.step, prefix: "$")
          }
        }
        PMText(Words.Team.total(Format.short(total)), size: .sm, tone: .secondary)
      }
    }
  }
}
