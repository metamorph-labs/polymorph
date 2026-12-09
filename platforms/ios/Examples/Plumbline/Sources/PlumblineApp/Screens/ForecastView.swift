// Emitted from a screen spec (`polymorph-screen/1`): `ForecastView`, for iOS. The view is the
// spec's tree and nothing more: it holds no state, calls nothing asynchronous and navigates
// nowhere. The app renders it from a store that owns the model, its tasks and its router, and
// supplies the actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `ForecastView` shows. `loadStatus` says which of the four load states it is in.
struct ForecastModel {
  var loadStatus: PMLoadStatus
  /// The screen's words, from `Words.ForecastPage`.
  var words: ForecastWords
  /// The quarter's name and its days.
  var description: String
  var refreshing: Bool
  /// This quarter and next.
  var quarters: [PMSegmentedControlOption]
  var quarter: String
  /// Closed, commit, best case and the whole pipeline.
  var stats: [PMStatProps]
  /// Each month of the quarter: `month`, its first day, and what is `closed`, in `commit`, `best`
  /// and `pipeline`.
  var months: [[String: PMChartValue?]]
  var monthsSeries: [PMChartSeries]
  /// A month's share of the team quota.
  var monthQuota: Double
  var monthsLoading: Bool
  var monthsNote: String
  /// This page of the open deals closing in the quarter.
  var deals: [ForecastDealRow]
  var dealColumns: [PMDataTableColumn<ForecastDealRow>]
  var dealsEmpty: PMEmptyStateProps
  var hasPages: Bool
  var page: Double
  var pageCount: Double
  /// Each rep's forecast against quota.
  var reps: [RepForecastRow]
  var repColumns: [PMDataTableColumn<RepForecastRow>]
  var repsEmpty: PMEmptyStateProps
  /// Closed, commit and best case, each against the team quota.
  var quota: [QuotaLine]
  /// The gap to quota and the pipeline's coverage of it.
  var quotaNote: String
  /// Each of the last 12 weeks: `date`, its last day, and what was open in each stage.
  var history: [[String: PMChartValue?]]
  var historySeries: [PMChartSeries]
}

/// The code the app supplies to `ForecastView`, one closure per action.
struct ForecastActions {
  /// Loads the forecast again after a failure.
  let onRetry: @MainActor () -> Void
  let onRefresh: @MainActor () -> Void
  let onQuarterChange: @MainActor (String) -> Void
  let getDealId: @MainActor (ForecastDealRow) -> String
  let getDealName: @MainActor (ForecastDealRow) -> String
  let onOpenDeal: @MainActor (ForecastDealRow) -> Void
  let onPageChange: @MainActor (Double) -> Void
  let getRepId: @MainActor (RepForecastRow) -> String
  let getRepName: @MainActor (RepForecastRow) -> String
}

/// What Corvane's team will close this quarter or next: closed, commit, best case and the whole
/// pipeline against quota, month by month, the deals closing in the quarter with their category to
/// change, each rep's forecast, and how the open pipeline moved over twelve weeks.
@MainActor
struct ForecastView: View {
  let model: ForecastModel
  let actions: ForecastActions

  var body: some View {
    PMDashboard(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: model.words.title,
        primary: AnyView(
          PMStack(
            props: .init(
              gap: .s6,
              children: AnyView(
                Group {
                  PMDashboard.Panel(
                    props: .init(
                      title: model.words.monthsTitle,
                      children: AnyView(
                        PMStack(
                          props: .init(
                            gap: .s3,
                            children: AnyView(
                              Group {
                                PMBarChart(
                                  props: .init(
                                    data: model.months,
                                    series: model.monthsSeries,
                                    x: PMChartXAxis(
                                      key: "month",
                                      label: model.words.monthsX,
                                      format: PMValueFormat(style: .date, granularity: .month)
                                    ),
                                    label: model.words.monthsLabel,
                                    y: PMChartYAxis(
                                      label: model.words.monthsMeasure,
                                      format: PMValueFormat(
                                        style: .currency,
                                        currency: "USD",
                                        currencyDisplay: .narrowSymbol,
                                        maximumFractionDigits: 0
                                      )
                                    ),
                                    mode: .stacked,
                                    size: .md,
                                    locale: "en-US",
                                    baseline: PMChartBaseline(
                                      value: model.monthQuota,
                                      label: model.words.monthsQuota
                                    ),
                                    loading: model.monthsLoading
                                  )
                                )
                                PMText(
                                  props: .init(
                                    size: .sm,
                                    tone: .secondary,
                                    children: AnyView(Text(verbatim: model.monthsNote))
                                  )
                                )
                              }
                            )
                          )
                        )
                      )
                    )
                  )
                  PMDashboard.Panel(
                    props: .init(
                      title: model.words.dealsTitle,
                      children: AnyView(
                        PMDataTable(
                          props: .init(
                            columns: model.dealColumns,
                            data: model.deals,
                            getRowId: actions.getDealId,
                            emptyState: model.dealsEmpty,
                            label: model.words.dealsLabel,
                            getRowName: actions.getDealName,
                            onRowClick: actions.onOpenDeal,
                            pagination: model.hasPages
                              ? AnyView(
                                PMPagination(
                                  props: .init(
                                    page: model.page,
                                    pageCount: model.pageCount,
                                    onPageChange: actions.onPageChange,
                                    label: model.words.pages
                                  )
                                )
                              )
                              : nil
                          )
                        )
                      )
                    )
                  )
                  PMDashboard.Panel(
                    props: .init(
                      title: model.words.repsTitle,
                      children: AnyView(
                        PMDataTable(
                          props: .init(
                            columns: model.repColumns,
                            data: model.reps,
                            getRowId: actions.getRepId,
                            emptyState: model.repsEmpty,
                            label: model.words.repsLabel,
                            getRowName: actions.getRepName
                          )
                        )
                      )
                    )
                  )
                }
              )
            )
          )
        ),
        description: model.description,
        actions: AnyView(
          PMSegmentedControl(
            props: .init(
              options: model.quarters,
              label: model.words.quarter,
              value: model.quarter,
              onChange: actions.onQuarterChange,
              size: .sm
            )
          )
        ),
        onRefresh: actions.onRefresh,
        refreshing: model.refreshing,
        stats: model.stats,
        secondary: AnyView(
          PMStack(
            props: .init(
              gap: .s6,
              children: AnyView(
                Group {
                  PMDashboard.Panel(
                    props: .init(
                      title: model.words.quotaTitle,
                      children: AnyView(
                        PMStack(
                          props: .init(
                            gap: .s4,
                            children: AnyView(
                              Group {
                                ForEach(model.quota, id: \.key) { line in
                                  PMStack(
                                    props: .init(
                                      gap: .s2,
                                      children: AnyView(
                                        Group {
                                          PMInline(
                                            props: .init(
                                              gap: .s2,
                                              align: .baseline,
                                              justify: .between,
                                              wrap: true,
                                              children: AnyView(
                                                Group {
                                                  PMText(
                                                    props: .init(
                                                      size: .sm,
                                                      children: AnyView(Text(verbatim: line.label))
                                                    )
                                                  )
                                                  PMText(
                                                    props: .init(
                                                      size: .sm,
                                                      tone: .secondary,
                                                      children: AnyView(Text(verbatim: line.text))
                                                    )
                                                  )
                                                }
                                              )
                                            )
                                          )
                                          PMMeter(
                                            props: .init(label: line.meterLabel, value: line.value)
                                          )
                                        }
                                      )
                                    )
                                  )
                                }
                                PMText(
                                  props: .init(
                                    size: .sm,
                                    tone: .secondary,
                                    children: AnyView(Text(verbatim: model.quotaNote))
                                  )
                                )
                              }
                            )
                          )
                        )
                      )
                    )
                  )
                  PMDashboard.Panel(
                    props: .init(
                      title: model.words.historyTitle,
                      children: AnyView(
                        PMAreaChart(
                          props: .init(
                            data: model.history,
                            series: model.historySeries,
                            x: PMChartXAxis(
                              key: "date",
                              scale: .time,
                              label: model.words.historyX,
                              ticks: 4
                            ),
                            label: model.words.historyLabel,
                            y: PMChartYAxis(
                              label: model.words.historyMeasure,
                              format: PMValueFormat(
                                style: .currency,
                                currency: "USD",
                                currencyDisplay: .narrowSymbol,
                                maximumFractionDigits: 0
                              )
                            ),
                            size: .sm,
                            locale: "en-US",
                            loading: model.monthsLoading
                          )
                        )
                      )
                    )
                  )
                }
              )
            )
          )
        )
      )
    )
  }
}

extension ForecastActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onRetry: {},
    onRefresh: {},
    onQuarterChange: { _ in },
    getDealId: { _ in "" },
    getDealName: { _ in "" },
    onOpenDeal: { _ in },
    onPageChange: { _ in },
    getRepId: { _ in "" },
    getRepName: { _ in "" }
  )
}
