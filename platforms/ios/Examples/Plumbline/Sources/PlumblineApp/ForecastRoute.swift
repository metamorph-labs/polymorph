// The forecast (`screens/ForecastPage.tsx`): the emitted Dashboard's model and
// actions (`Screens/forecast.json`). It reads the quarter the person picks,
// this one or the next, and ignores the overview's period.
//
// A deal's category changes from a menu in its row, and the change says so
// with Undo, as everywhere else.

import PolymorphUI
import SwiftUI

/// The forecast's fixed words.
struct ForecastWords {
  var title = Words.ForecastPage.title
  var quarter = Words.ForecastPage.quarter
  var monthsTitle = Words.ForecastPage.monthsTitle
  var monthsLabel = Words.ForecastPage.monthsLabel
  var monthsX = Words.ForecastPage.monthsX
  var monthsMeasure = Words.ForecastPage.monthsMeasure
  var monthsQuota = Words.ForecastPage.monthsQuota
  var dealsTitle = Words.ForecastPage.dealsTitle
  var dealsLabel = Words.ForecastPage.dealsLabel
  var pages = Words.ForecastPage.pages
  var repsTitle = Words.ForecastPage.repsTitle
  var repsLabel = Words.ForecastPage.repsLabel
  var quotaTitle = Words.ForecastPage.quotaTitle
  var historyTitle = Words.ForecastPage.historyTitle
  var historyLabel = Words.ForecastPage.historyLabel
  var historyX = Words.ForecastPage.historyX
  var historyMeasure = Words.ForecastPage.historyMeasure
}

/// One open deal closing in the quarter.
struct ForecastDealRow: Hashable, Sendable {
  var deal: Deal
  var owner: String
  var id: String { deal.id }
}

/// One rep's forecast for the quarter.
struct RepForecastRow: Hashable, Sendable {
  var id: String
  var name: String
  var quota: Double
  var closed: Double
  var commit: Double
  var best: Double

  /// Closed and committed, against the quota.
  var share: Double { quota == 0 ? 0 : (closed + commit) / quota }
}

/// One line of the quota panel.
struct QuotaLine: Hashable, Sendable {
  var key: String
  var label: String
  var text: String
  var meterLabel: String
  var value: Double
}

struct ForecastRoute: View {
  @Environment(AppModel.self) private var app
  @State private var refreshing = false
  @State private var page = 1

  private static let key = "forecast"
  private static let pageSize = 8
  /// The order deals stand in: the surest first.
  private static let order: [Forecast] = [.commit, .best, .pipeline]

  var body: some View {
    ForecastView(model: model, actions: actions)
      .task { await app.visit(Self.key) }
  }

  private var model: ForecastModel {
    typealias W = Words.ForecastPage
    let state = app.state
    let today = app.today
    let fiscal = state.settings.fiscalStart
    let current = Periods.quarter(of: today, fiscalStart: fiscal)
    let quarter =
      state.forecast == .this
      ? current : Periods.quarter(of: Days.addMonths(current.start, 3), fiscalStart: fiscal)
    let held = app.forced == .empty
    let deals = held ? [] : state.deals
    let totals = Metrics.forecastTotals(deals, quarter)
    let quota = state.reps.reduce(0) { $0 + $1.quota }
    let commit = totals.closed + totals.commit
    let best = commit + totals.best
    let all = best + totals.pipeline
    let left = quota - totals.closed
    let openValue = totals.commit + totals.best + totals.pipeline
    let named = Periods.name(of: quarter, fiscalStart: fiscal)
    let loading = app.shown(Self.key, .ready) == .loading || refreshing

    func stat(_ label: String, _ value: Double, _ description: String) -> PMStatProps {
      PMStatProps(
        label: label, value: Format.short(value), numeric: true, description: description,
        loading: loading, loadingLabel: Words.Common.loading)
    }

    let open = Metrics.forecastDeals(deals, quarter).sorted { a, b in
      let left = Self.order.firstIndex(of: a.forecast) ?? 0
      let right = Self.order.firstIndex(of: b.forecast) ?? 0
      return left != right ? left < right : a.value > b.value
    }
    let pageCount = max(1, (open.count + Self.pageSize - 1) / Self.pageSize)
    let at = min(page, pageCount)

    let gap =
      commit >= quota ? W.over(Format.short(commit - quota)) : W.gap(Format.short(quota - commit))
    let coverage =
      left <= 0 ? W.covered : W.coverage(String(format: "%.1f×", openValue / left))

    return ForecastModel(
      loadStatus: app.shown(Self.key, .ready) == .loading ? .ready : app.shown(Self.key, .ready),
      words: ForecastWords(),
      description: W.description(
        Words.Common.quarter(named.quarter, named.year, fiscal: fiscal != 0), Format.range(quarter)),
      refreshing: refreshing,
      quarters: ForecastQuarter.allCases.map {
        PMSegmentedControlOption(value: $0.rawValue, label: W.quarter($0))
      },
      quarter: state.forecast.rawValue,
      stats: [
        stat(W.closed, totals.closed, W.closedOf(Format.percent(quota == 0 ? nil : totals.closed / quota))),
        stat(W.commit, commit, W.commitHelp),
        stat(W.best, best, W.bestHelp),
        stat(W.pipeline, all, W.pipelineHelp),
      ],
      months: all == 0
        ? []
        : Metrics.forecastByMonth(deals, quarter).map { month, row in
          [
            "month": .text(isoDay(month)), "closed": .number(row.closed),
            "commit": .number(row.commit), "best": .number(row.best),
            "pipeline": .number(row.pipeline),
          ]
        },
      monthsSeries: [
        PMChartSeries(key: "closed", label: W.closed),
        PMChartSeries(key: "commit", label: Words.forecast(.commit)),
        PMChartSeries(key: "best", label: Words.forecast(.best)),
        PMChartSeries(key: "pipeline", label: Words.forecast(.pipeline)),
      ],
      monthQuota: (quota / 3).rounded(),
      monthsLoading: loading,
      monthsNote: W.monthsNote(Format.short(quota / 3)),
      deals: open.dropFirst((at - 1) * Self.pageSize).prefix(Self.pageSize).map {
        ForecastDealRow(deal: $0, owner: app.name($0.ownerId))
      },
      dealColumns: dealColumns,
      dealsEmpty: PMEmptyStateProps(
        title: W.dealsEmptyTitle, icon: .calendar, description: W.dealsEmptyBody),
      hasPages: pageCount > 1,
      page: Double(at),
      pageCount: Double(pageCount),
      reps: held
        ? []
        : state.reps.map { rep in
          let mine = Metrics.forecastTotals(deals.filter { $0.ownerId == rep.id }, quarter)
          return RepForecastRow(
            id: rep.id, name: rep.name, quota: rep.quota, closed: mine.closed,
            commit: mine.commit, best: mine.best)
        },
      repColumns: repColumns,
      repsEmpty: PMEmptyStateProps(
        title: Words.Team.emptyTitle, icon: .team, description: Words.Team.emptyBody),
      quota: [
        ("closed", W.closed, totals.closed), ("commit", W.commit, commit), ("best", W.best, best),
      ].map { key, label, value in
        QuotaLine(
          key: key, label: label, text: W.quotaOf(Format.short(value), Format.short(quota)),
          meterLabel: "\(label): \(W.quotaLabel)",
          value: quota == 0 ? 0 : min(100, (value / quota * 100).rounded()))
      },
      quotaNote: "\(gap) \(coverage)",
      history: held
        ? []
        : Metrics.pipelineHistory(state.deals, today: today, weeks: 12).map { day, row in
          var point: [String: PMChartValue?] = ["date": .text(isoDay(day))]
          for stage in Stage.open { point[stage.rawValue] = .number(row[stage] ?? 0) }
          return point
        },
      historySeries: Stage.open.map { PMChartSeries(key: $0.rawValue, label: Words.stage($0)) })
  }

  private var dealColumns: [PMDataTableColumn<ForecastDealRow>] {
    typealias W = Words.ForecastPage
    let app = app
    return [
      PMDataTableColumn(key: "deal", header: W.deal, value: { $0.deal.name }, width: .fill),
      PMDataTableColumn(key: "owner", header: W.owner, value: { $0.owner }, hideOrder: 1),
      PMDataTableColumn(
        key: "stage", header: W.stage, value: { Words.stage($0.deal.stage) },
        cell: { AnyView(StageBadge(stage: $0.deal.stage)) }, hideOrder: 2),
      PMDataTableColumn(
        key: "close", header: W.close, value: { Format.dayShort($0.deal.close) }, hideOrder: 3),
      PMDataTableColumn(
        key: "value", header: W.value, value: { Format.money($0.deal.value) }, numeric: true,
        hideOrder: 4),
      PMDataTableColumn(
        key: "category", header: W.category, value: { Words.forecast($0.deal.forecast) },
        cell: { row in
          let deal = row.deal
          return AnyView(
            PMInline(gap: .s2, align: .center) {
              ForecastBadge(forecast: deal.forecast)
              PMMenu(
                trigger: {
                  PMButton(
                    label: W.categoryFor(deal.name), appearance: .ghostNeutral, size: .sm,
                    icon: .edit, iconOnly: true)
                },
                items: [.label(PMMenuLabelEntry(label: W.category))]
                  + Forecast.allCases.map { value in
                    .item(
                      PMMenuItemEntry(
                        label: Words.forecast(value), icon: value == deal.forecast ? .confirm : nil,
                        disabled: value == deal.forecast,
                        onSelect: { app.setForecast(deal, value) }))
                  }, align: .end)
            })
        }),
    ]
  }

  private var repColumns: [PMDataTableColumn<RepForecastRow>] {
    typealias W = Words.ForecastPage
    return [
      PMDataTableColumn(key: "rep", header: W.rep, value: { $0.name }),
      PMDataTableColumn(
        key: "quota", header: W.quota, value: { Format.money($0.quota) }, numeric: true, hideOrder: 2),
      PMDataTableColumn(
        key: "closed", header: W.closed, value: { Format.money($0.closed) }, numeric: true,
        hideOrder: 4),
      PMDataTableColumn(
        key: "commit", header: W.commit, value: { Format.money($0.commit) }, numeric: true,
        hideOrder: 3),
      PMDataTableColumn(
        key: "best", header: W.best, value: { Format.money($0.best) }, numeric: true, hideOrder: 1),
      PMDataTableColumn(
        key: "attainment", header: W.attainment, value: { Format.percent($0.share) },
        cell: { row in
          AnyView(
            PMMeter(
              label: W.attainmentLabel(row.name), value: (row.share * 100).rounded(),
              valueText: Format.percent(row.share)))
        }, width: .sm),
    ]
  }

  private var actions: ForecastActions {
    ForecastActions(
      onRetry: { app.retry() },
      onRefresh: {
        Task {
          refreshing = true
          await app.refresh()
          refreshing = false
        }
      },
      onQuarterChange: { value in
        guard let quarter = ForecastQuarter(rawValue: value) else { return }
        app.dispatch(.forecastQuarter(quarter))
        page = 1
      },
      getDealId: { $0.deal.id },
      getDealName: { $0.deal.name },
      onOpenDeal: { app.router.open(.deal($0.deal.id)) },
      onPageChange: { page = Int($0) },
      getRepId: { $0.id },
      getRepName: { $0.name })
  }
}
