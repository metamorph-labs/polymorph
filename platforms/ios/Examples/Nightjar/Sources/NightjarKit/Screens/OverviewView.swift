// Emitted from a screen spec (`polymorph-screen/1`): `OverviewView`, for iOS. The view is the
// spec's tree and nothing more: it holds no state, calls nothing asynchronous and navigates
// nowhere. The app renders it from a store that owns the model, its tasks and its router, and
// supplies the actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `OverviewView` shows. `loadStatus` says which of the four load states it is in.
struct OverviewModel {
  var loadStatus: PMLoadStatus
  /// The screen's words.
  var words: OverviewWords
  /// The environment and the window.
  var description: String
  var env: String?
  var envs: [PMSelectOptionEntry]
  var window: String?
  var windows: [PMSelectOptionEntry]
  /// Pause or resume live data.
  var liveLabel: String
  /// Healthy services, requests, error rate, slowest p95.
  var stats: [PMStatProps]
  /// Requests a second by team at each step: `t`, the step's time, and a key per team.
  var traffic: [[String: PMChartValue?]]
  var teams: [PMChartSeries]
  var trafficLabel: String
  /// Every service, the unwell first.
  var services: [ServiceRow]
  /// Each service's error rate in each of the last twelve hours: `service`, `hour`, `errors`.
  var grid: [[String: PMChartValue?]]
  var rollouts: [RolloutRow]
  var hasRollouts: Bool
  var incidents: [LinkRow]
  var hasIncidents: Bool
  var noIncidents: String
  var alerts: [LinkRow]
  var hasAlerts: Bool
  var activity: [PMTimelineEvent]
  var refreshing: Bool
}

/// The code the app supplies to `OverviewView`, one closure per action.
struct OverviewActions {
  let onEnvChange: @MainActor (String?) -> Void
  let onWindowChange: @MainActor (String?) -> Void
  let onToggleLive: @MainActor () -> Void
  let onOpenService: @MainActor (String) -> Void
  let onCellSelect: @MainActor (PMHeatmapSelection) -> Void
  let onOpenDeploy: @MainActor (String) -> Void
  let onOpenIncident: @MainActor (String) -> Void
  let onOpenRule: @MainActor (String) -> Void
  let onRefresh: @MainActor () -> Void
  /// Loads the screen again after it failed.
  let onRetry: @MainActor () -> Void
}

/// Fleet health for one environment: the four numbers, traffic by team, every service with its
/// trend, errors by hour, what is rolling out, open incidents, firing alerts and the latest
/// activity.
@MainActor
struct OverviewView: View {
  let model: OverviewModel
  let actions: OverviewActions

  var body: some View {
    PMDashboard(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: model.words.title,
        primary: AnyView(
          Group {
            PMDashboard.Panel(
              props: .init(
                title: model.words.traffic,
                children: AnyView(
                  PMAreaChart(
                    props: .init(
                      data: model.traffic,
                      series: model.teams,
                      x: PMChartXAxis(key: "t", label: model.words.time),
                      label: model.trafficLabel,
                      y: PMChartYAxis(
                        label: model.words.trafficMeasure,
                        format: PMValueFormat(style: .compact)
                      ),
                      variant: .stacked,
                      locale: "en-GB"
                    )
                  )
                )
              )
            )
            PMDashboard.Panel(
              props: .init(
                title: model.words.servicesTitle,
                children: AnyView(
                  PMList(
                    props: .init(
                      label: model.words.servicesTitle,
                      children: AnyView(
                        ForEach(model.services, id: \.id) { row in
                          PMList.Item(
                            props: .init(
                              title: row.name,
                              description: row.line,
                              meta: row.meta,
                              onSelect: { actions.onOpenService(row.id) },
                              leading: AnyView(
                                Group {
                                  if row.down {
                                    PMBadge(props: .init(tone: .danger, children: row.health))
                                  }
                                  if row.degraded {
                                    PMBadge(props: .init(tone: .warning, children: row.health))
                                  }
                                  if row.healthy {
                                    PMBadge(props: .init(tone: .success, children: row.health))
                                  }
                                }
                              ),
                              trailing: AnyView(
                                PMSparkline(
                                  props: .init(data: row.spark, label: row.sparkLabel, size: .sm)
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
            PMDashboard.Panel(
              props: .init(
                title: model.words.errorsTitle,
                children: AnyView(
                  PMStack(
                    props: .init(
                      gap: .s2,
                      children: AnyView(
                        Group {
                          PMHeatmap(
                            props: .init(
                              data: model.grid,
                              x: PMChartXAxis(key: "hour", label: model.words.hour),
                              y: PMHeatmapYAxis(key: "service", label: model.words.service),
                              value: PMHeatmapValue(
                                key: "errors",
                                format: PMValueFormat(style: .percent, maximumFractionDigits: 2)
                              ),
                              label: model.words.errorsLabel,
                              locale: "en-GB",
                              onSelect: actions.onCellSelect
                            )
                          )
                          PMText(
                            props: .init(
                              size: .sm,
                              tone: .secondary,
                              children: AnyView(Text(verbatim: model.words.errorsHint))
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
        ),
        description: model.description,
        actions: AnyView(
          Group {
            PMSelect(
              props: .init(
                options: model.envs,
                size: .sm,
                value: model.env,
                onChange: actions.onEnvChange,
                ariaLabel: model.words.environment
              )
            )
            PMSelect(
              props: .init(
                options: model.windows,
                size: .sm,
                value: model.window,
                onChange: actions.onWindowChange,
                ariaLabel: model.words.window
              )
            )
            PMButton(
              props: .init(
                label: model.liveLabel,
                appearance: .outlineNeutral,
                size: .sm,
                icon: .pause,
                onClick: actions.onToggleLive
              )
            )
          }
        ),
        onRefresh: actions.onRefresh,
        refreshing: model.refreshing,
        stats: model.stats,
        secondary: AnyView(
          Group {
            PMDashboard.Panel(
              props: .init(
                title: model.words.rollouts,
                children: AnyView(
                  Group {
                    if model.hasRollouts {
                      PMList(
                        props: .init(
                          label: model.words.rollouts,
                          children: AnyView(
                            ForEach(model.rollouts, id: \.id) { rollout in
                              PMList.Item(
                                props: .init(
                                  title: rollout.title,
                                  description: rollout.line,
                                  onSelect: { actions.onOpenDeploy(rollout.id) },
                                  trailing: AnyView(
                                    PMProgress(
                                      props: .init(
                                        value: rollout.percent,
                                        label: rollout.label,
                                        shape: .ring
                                      )
                                    )
                                  )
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
                          children: AnyView(Text(verbatim: model.words.noRollouts))
                        )
                      )
                    }
                  }
                )
              )
            )
            PMDashboard.Panel(
              props: .init(
                title: model.words.incidents,
                children: AnyView(
                  Group {
                    if model.hasIncidents {
                      PMList(
                        props: .init(
                          label: model.words.incidents,
                          children: AnyView(
                            ForEach(model.incidents, id: \.id) { incident in
                              PMList.Item(
                                props: .init(
                                  title: incident.title,
                                  description: incident.line,
                                  onSelect: { actions.onOpenIncident(incident.id) }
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
                          children: AnyView(Text(verbatim: model.noIncidents))
                        )
                      )
                    }
                  }
                )
              )
            )
            PMDashboard.Panel(
              props: .init(
                title: model.words.alerts,
                children: AnyView(
                  Group {
                    if model.hasAlerts {
                      PMList(
                        props: .init(
                          label: model.words.alerts,
                          children: AnyView(
                            ForEach(model.alerts, id: \.id) { alert in
                              PMList.Item(
                                props: .init(
                                  title: alert.title,
                                  description: alert.line,
                                  onSelect: { actions.onOpenRule(alert.id) },
                                  leading: AnyView(
                                    PMBadge(
                                      props: .init(
                                        tone: .danger,
                                        icon: .notification,
                                        children: alert.mark
                                      )
                                    )
                                  )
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
                          children: AnyView(Text(verbatim: model.words.noAlerts))
                        )
                      )
                    }
                  }
                )
              )
            )
            PMDashboard.Panel(
              props: .init(
                title: model.words.activity,
                children: AnyView(
                  PMTimeline(props: .init(events: model.activity, label: model.words.activity))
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
    onEnvChange: { _ in },
    onWindowChange: { _ in },
    onToggleLive: {},
    onOpenService: { _ in },
    onCellSelect: { _ in },
    onOpenDeploy: { _ in },
    onOpenIncident: { _ in },
    onOpenRule: { _ in },
    onRefresh: {},
    onRetry: {}
  )
}
