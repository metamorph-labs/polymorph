// Emitted from a screen spec (`polymorph-screen/1`): `OverviewView`, for iOS. The view is the
// spec's tree and nothing more: it holds no state, calls nothing asynchronous and navigates
// nowhere. The app renders it from a store that owns the model, its tasks and its router, and
// supplies the actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `OverviewView` shows. `loadStatus` says which of the four load states it is in.
struct OverviewModel {
  var loadStatus: PMLoadStatus
  /// The screen's words, from `Words.Overview`.
  var words: OverviewWords
  /// A greeting by the first name of the person signed in.
  var title: String
  /// The company and the days the period covers.
  var description: String
  var refreshing: Bool
  /// Month, quarter, year or custom.
  var periods: [PMSegmentedControlOption]
  var period: String
  /// Whether the period is days a person picked.
  var isCustom: Bool
  /// The days a custom period covers.
  var range: PMDateRange?
  /// Whether figures are set against the period before.
  var compare: Bool
  /// Revenue against target, open pipeline, win rate and the average deal.
  var stats: [PMStatProps]
  /// Whether nothing was created or closed in the period.
  var isEmpty: Bool
  /// Each bucket of the period: `day`, its first day, `revenue` won so far and `before`, the same
  /// distance into the period before.
  var trend: [[String: PMChartValue?]]
  /// This period, and the period before while comparing.
  var trendSeries: [PMChartSeries]
  /// The team's quota over the period.
  var target: Double
  /// What has closed and how far it is from the target.
  var trendNote: String
  /// Each open stage: `stage`, its name, and `value`, what is open in it.
  var stages: [[String: PMChartValue?]]
  /// Of the deals closed in the period, how many reached each stage, then how many were won.
  var funnel: [PMFunnelStage]
  var funnelNote: String
  /// Each rep: `name`, `won` over the period and `quota` over the period.
  var reps: [[String: PMChartValue?]]
  /// Whether anything was won in the period.
  var hasRegions: Bool
  /// Won revenue by the region of the account.
  var regions: [PMDonutSegment]
  /// Everything won, in the donut's middle.
  var regionsCenter: PMDonutCenter
  var hasAttention: Bool
  /// The open deals that need someone today, largest first, at most six.
  var attention: [AttentionRow]
  /// Shows every deal that needs attention in the pipeline.
  var attentionAll: String
  /// Won revenue over the period.
  var quotaValue: Double
  /// The team's quota over the period.
  var quotaMax: Double
  var quotaText: String
  /// How much of the period has passed.
  var quotaPace: String
  var hasWins: Bool
  /// The latest won deals, newest first, each opening its deal.
  var wins: [PMTimelineEvent]
}

/// The code the app supplies to `OverviewView`, one closure per action.
struct OverviewActions {
  /// Loads the figures again after a failure.
  let onRetry: @MainActor () -> Void
  let onRefresh: @MainActor () -> Void
  let onPeriodChange: @MainActor (String) -> Void
  let onRangeChange: @MainActor (PMDateRange?) -> Void
  let onCompareChange: @MainActor (Bool) -> Void
  /// Sets the period back to this quarter.
  let onShowQuarter: @MainActor () -> Void
  /// Opens the pipeline.
  let onOpenPipeline: @MainActor () -> Void
  /// Opens the leaderboard.
  let onOpenTeam: @MainActor () -> Void
  /// Opens a deal's page.
  let onOpenDeal: @MainActor (String) -> Void
  let onOpenAttention: @MainActor () -> Void
}

/// The morning's read of Corvane's sales over a period: revenue against target, the open pipeline
/// by stage, how far closed deals came, wins by rep against quota, revenue by region, the deals
/// that need someone today, the team's quota and the latest wins.
@MainActor
struct OverviewView: View {
  let model: OverviewModel
  let actions: OverviewActions

  var body: some View {
    PMDashboard(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: model.title,
        primary: AnyView(
          Group {
            if model.isEmpty {
              PMDashboard.Panel(
                props: .init(
                  children: AnyView(
                    PMEmptyState(
                      props: .init(
                        title: model.words.emptyTitle,
                        icon: .calendar,
                        description: model.words.emptyBody,
                        action: AnyView(
                          PMButton(
                            props: .init(
                              label: model.words.emptyAction,
                              appearance: .outlineNeutral,
                              onClick: actions.onShowQuarter
                            )
                          )
                        )
                      )
                    )
                  )
                )
              )
            } else {
              PMStack(
                props: .init(
                  gap: .s6,
                  children: AnyView(
                    Group {
                      PMDashboard.Panel(
                        props: .init(
                          title: model.words.trendTitle,
                          children: AnyView(
                            PMStack(
                              props: .init(
                                gap: .s3,
                                children: AnyView(
                                  Group {
                                    PMLineChart(
                                      props: .init(
                                        data: model.trend,
                                        series: model.trendSeries,
                                        x: PMChartXAxis(
                                          key: "day",
                                          scale: .time,
                                          label: model.words.trendX
                                        ),
                                        label: model.words.trendLabel,
                                        y: PMChartYAxis(
                                          label: model.words.trendMeasure,
                                          format: PMValueFormat(
                                            style: .currency,
                                            currency: "USD",
                                            currencyDisplay: .narrowSymbol,
                                            maximumFractionDigits: 0
                                          ),
                                          domain: .zero
                                        ),
                                        size: .md,
                                        locale: "en-US",
                                        baseline: PMChartBaseline(
                                          value: model.target,
                                          label: model.words.trendTarget
                                        )
                                      )
                                    )
                                    PMText(
                                      props: .init(
                                        size: .sm,
                                        tone: .secondary,
                                        children: AnyView(Text(verbatim: model.trendNote))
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
                          title: model.words.stagesTitle,
                          children: AnyView(
                            PMStack(
                              props: .init(
                                gap: .s3,
                                children: AnyView(
                                  Group {
                                    PMBarChart(
                                      props: .init(
                                        data: model.stages,
                                        series: [
                                          PMChartSeries(
                                            key: "value",
                                            label: model.words.stagesSeries
                                          ),
                                        ],
                                        x: PMChartXAxis(key: "stage", label: model.words.stagesX),
                                        label: model.words.stagesLabel,
                                        y: PMChartYAxis(
                                          format: PMValueFormat(
                                            style: .currency,
                                            currency: "USD",
                                            currencyDisplay: .narrowSymbol,
                                            maximumFractionDigits: 0
                                          )
                                        ),
                                        size: .md,
                                        locale: "en-US"
                                      )
                                    )
                                    PMButton(
                                      props: .init(
                                        label: model.words.stagesOpen,
                                        appearance: .ghostNeutral,
                                        trailingIcon: .next,
                                        onClick: actions.onOpenPipeline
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
                          title: model.words.funnelTitle,
                          children: AnyView(
                            PMStack(
                              props: .init(
                                gap: .s3,
                                children: AnyView(
                                  Group {
                                    PMFunnelChart(
                                      props: .init(
                                        stages: model.funnel,
                                        label: model.words.funnelLabel,
                                        size: .md,
                                        locale: "en-US"
                                      )
                                    )
                                    PMText(
                                      props: .init(
                                        size: .sm,
                                        tone: .secondary,
                                        children: AnyView(Text(verbatim: model.funnelNote))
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
                          title: model.words.repsTitle,
                          children: AnyView(
                            PMStack(
                              props: .init(
                                gap: .s3,
                                children: AnyView(
                                  Group {
                                    PMBarChart(
                                      props: .init(
                                        data: model.reps,
                                        series: [
                                          PMChartSeries(key: "won", label: model.words.repsSeries),
                                          PMChartSeries(key: "quota", label: model.words.repsQuota),
                                        ],
                                        x: PMChartXAxis(key: "name", label: model.words.repsX),
                                        label: model.words.repsLabel,
                                        y: PMChartYAxis(
                                          format: PMValueFormat(
                                            style: .currency,
                                            currency: "USD",
                                            currencyDisplay: .narrowSymbol,
                                            maximumFractionDigits: 0
                                          )
                                        ),
                                        orientation: .horizontal,
                                        size: .lg,
                                        locale: "en-US"
                                      )
                                    )
                                    PMButton(
                                      props: .init(
                                        label: model.words.repsAll,
                                        appearance: .ghostNeutral,
                                        trailingIcon: .next,
                                        onClick: actions.onOpenTeam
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
                          title: model.words.regionsTitle,
                          children: AnyView(
                            Group {
                              if model.hasRegions {
                                PMDonutChart(
                                  props: .init(
                                    segments: model.regions,
                                    label: model.words.regionsLabel,
                                    center: model.regionsCenter,
                                    format: PMValueFormat(
                                      style: .currency,
                                      currency: "USD",
                                      currencyDisplay: .narrowSymbol,
                                      maximumFractionDigits: 0
                                    ),
                                    size: .md,
                                    locale: "en-US"
                                  )
                                )
                              } else {
                                PMText(
                                  props: .init(
                                    tone: .secondary,
                                    children: AnyView(Text(verbatim: model.words.regionsEmpty))
                                  )
                                )
                              }
                            }
                          )
                        )
                      )
                    }
                  )
                )
              )
            }
          }
        ),
        description: model.description,
        actions: AnyView(
          PMStack(
            props: .init(
              gap: .s3,
              children: AnyView(
                Group {
                  PMSegmentedControl(
                    props: .init(
                      options: model.periods,
                      label: model.words.period,
                      value: model.period,
                      onChange: actions.onPeriodChange
                    )
                  )
                  if model.isCustom {
                    PMDateRangePicker(
                      props: .init(
                        value: model.range,
                        onChange: actions.onRangeChange,
                        ariaLabel: model.words.range
                      )
                    )
                  }
                  PMSwitch(
                    props: .init(
                      label: model.words.compare,
                      checked: model.compare,
                      onCheckedChange: actions.onCompareChange
                    )
                  )
                }
              )
            )
          )
        ),
        onRefresh: actions.onRefresh,
        refreshing: model.refreshing,
        stats: model.stats,
        secondary: AnyView(
          Group {
            PMDashboard.Panel(
              props: .init(
                title: model.words.attentionTitle,
                children: AnyView(
                  Group {
                    if model.hasAttention {
                      PMStack(
                        props: .init(
                          gap: .s3,
                          children: AnyView(
                            Group {
                              PMList(
                                props: .init(
                                  label: model.words.attentionLabel,
                                  children: AnyView(
                                    ForEach(model.attention, id: \.id) { row in
                                      PMList.Item(
                                        props: .init(
                                          title: row.title,
                                          description: row.description,
                                          meta: row.meta,
                                          onSelect: { actions.onOpenDeal(row.id) }
                                        )
                                      )
                                    }
                                  )
                                )
                              )
                              PMButton(
                                props: .init(
                                  label: model.attentionAll,
                                  appearance: .ghostNeutral,
                                  trailingIcon: .next,
                                  onClick: actions.onOpenAttention
                                )
                              )
                            }
                          )
                        )
                      )
                    } else {
                      PMText(
                        props: .init(
                          tone: .secondary,
                          children: AnyView(Text(verbatim: model.words.attentionNone))
                        )
                      )
                    }
                  }
                )
              )
            )
            PMDashboard.Panel(
              props: .init(
                title: model.words.quotaTitle,
                children: AnyView(
                  PMStack(
                    props: .init(
                      gap: .s2,
                      children: AnyView(
                        Group {
                          PMMeter(
                            props: .init(
                              label: model.words.quotaLabel,
                              value: model.quotaValue,
                              max: model.quotaMax,
                              valueText: model.quotaText
                            )
                          )
                          PMText(
                            props: .init(
                              size: .sm,
                              tone: .secondary,
                              children: AnyView(Text(verbatim: model.quotaPace))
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
                title: model.words.winsTitle,
                children: AnyView(
                  Group {
                    if model.hasWins {
                      PMTimeline(props: .init(events: model.wins, label: model.words.winsLabel))
                    } else {
                      PMText(
                        props: .init(
                          tone: .secondary,
                          children: AnyView(Text(verbatim: model.words.winsNone))
                        )
                      )
                    }
                  }
                )
              )
            )
          }
        )
      )
    )
  }
}

extension OverviewActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onRetry: {},
    onRefresh: {},
    onPeriodChange: { _ in },
    onRangeChange: { _ in },
    onCompareChange: { _ in },
    onShowQuarter: {},
    onOpenPipeline: {},
    onOpenTeam: {},
    onOpenDeal: { _ in },
    onOpenAttention: {}
  )
}
