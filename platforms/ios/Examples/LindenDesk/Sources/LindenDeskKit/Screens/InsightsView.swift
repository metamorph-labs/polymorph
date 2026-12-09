// Emitted from a screen spec (`polymorph-screen/1`): `InsightsView`, for iOS. The view is the
// spec's tree and nothing more: it holds no state, calls nothing asynchronous and navigates
// nowhere. The app renders it from a store that owns the model, its tasks and its router, and
// supplies the actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `InsightsView` shows. `loadStatus` says which of the four load states it is in.
struct InsightsModel {
  var loadStatus: PMLoadStatus
  /// The page's words.
  var words: InsightsWords
  /// The days counted and the clinic they are counted at.
  var description: String
  /// Time used, visits, no-shows and cancellations, each against the period before.
  var stats: [PMStatProps]
  /// Four weeks or eight.
  var ranges: [PMSegmentedControlOption]
  var range: String
  /// The clinic counted, or every clinic.
  var clinic: String?
  var clinicOptions: [PMSelectOptionEntry]
  /// Whether anybody was on the rota in the period.
  var hasHeat: Bool
  /// Each hour of each weekday somebody was on the rota: `weekday`, `hour` and `used`, a share.
  var heat: [[String: PMChartValue?]]
  /// Each week's share of visits missed: `week`, its first day, and `rate`.
  var weeks: [[String: PMChartValue?]]
  /// Each practitioner's visits: `name`, `kept` and `missed`.
  var visitsByPerson: [[String: PMChartValue?]]
  /// Whether any practitioner had a visit in the period.
  var hasPeople: Bool
  /// Each practitioner's share of rota time booked, fullest first.
  var people: [PractitionerLine]
  /// Whether anybody missed a visit.
  var hasMissed: Bool
  /// The patients who missed most, most first.
  var missed: [MissRow]
  /// The patient, how many visits they missed of how many, and their phone.
  var columns: [PMDataTableColumn<MissRow>]
}

/// The code the app supplies to `InsightsView`, one closure per action.
struct InsightsActions {
  /// Loads the figures again after a failure.
  let onRetry: @MainActor () -> Void
  let onRangeChange: @MainActor (String) -> Void
  let onClinicChange: @MainActor (String?) -> Void
  let getRowId: @MainActor (MissRow) -> String
  /// Opens the patient's record.
  let onRowClick: @MainActor (MissRow) -> Void
}

/// The practice manager's figures over the last four or eight weeks, at one clinic or all: how much
/// rota time was booked, by weekday and hour and by practitioner, how many visits were missed week
/// by week, and the patients who miss most.
@MainActor
struct InsightsView: View {
  let model: InsightsModel
  let actions: InsightsActions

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
                title: model.words.heatTitle,
                children: AnyView(
                  PMStack(
                    props: .init(
                      gap: .s3,
                      children: AnyView(
                        Group {
                          if model.hasHeat {
                            PMHeatmap(
                              props: .init(
                                data: model.heat,
                                x: PMChartXAxis(key: "hour", label: model.words.heatHour),
                                y: PMHeatmapYAxis(key: "weekday", label: model.words.heatWeekday),
                                value: PMHeatmapValue(
                                  key: "used",
                                  format: PMValueFormat(style: .percent, maximumFractionDigits: 0)
                                ),
                                label: model.words.heatLabel
                              )
                            )
                          } else {
                            PMText(
                              props: .init(
                                tone: .secondary,
                                children: AnyView(Text(verbatim: model.words.heatEmpty))
                              )
                            )
                          }
                          PMText(
                            props: .init(
                              size: .sm,
                              tone: .secondary,
                              children: AnyView(Text(verbatim: model.words.heatHelp))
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
                title: model.words.weeksTitle,
                children: AnyView(
                  PMLineChart(
                    props: .init(
                      data: model.weeks,
                      series: [
                        PMChartSeries(key: "rate", label: model.words.weeksSeries, tone: .danger),
                      ],
                      x: PMChartXAxis(key: "week", scale: .time, label: model.words.weeksWeek),
                      label: model.words.weeksLabel,
                      y: PMChartYAxis(
                        label: model.words.weeksAxis,
                        format: PMValueFormat(style: .percent, maximumFractionDigits: 1),
                        domain: .zero
                      ),
                      size: .md,
                      baseline: PMChartBaseline(value: 0.05, label: model.words.weeksTarget)
                    )
                  )
                )
              )
            )
            PMDashboard.Panel(
              props: .init(
                title: model.words.peopleChart,
                children: AnyView(
                  PMBarChart(
                    props: .init(
                      data: model.visitsByPerson,
                      series: [
                        PMChartSeries(key: "kept", label: model.words.peopleKept),
                        PMChartSeries(
                          key: "missed",
                          label: model.words.peopleMissed,
                          tone: .danger
                        ),
                      ],
                      x: PMChartXAxis(key: "name", label: model.words.peopleName),
                      label: model.words.peopleChart,
                      y: PMChartYAxis(label: model.words.peopleAxis),
                      orientation: .horizontal,
                      mode: .stacked,
                      size: .lg
                    )
                  )
                )
              )
            )
            PMDashboard.Panel(
              props: .init(
                title: model.words.missedTitle,
                children: AnyView(
                  Group {
                    if model.hasMissed {
                      PMDataTable(
                        props: .init(
                          columns: model.columns,
                          data: model.missed,
                          getRowId: actions.getRowId,
                          emptyState: nil,
                          label: model.words.missedTable,
                          onRowClick: actions.onRowClick
                        )
                      )
                    } else {
                      PMText(
                        props: .init(
                          tone: .secondary,
                          children: AnyView(Text(verbatim: model.words.missedNone))
                        )
                      )
                    }
                  }
                )
              )
            )
          }
        ),
        description: model.description,
        actions: AnyView(
          PMInline(
            props: .init(
              gap: .s3,
              align: .center,
              wrap: true,
              children: AnyView(
                Group {
                  PMSegmentedControl(
                    props: .init(
                      options: model.ranges,
                      label: model.words.range,
                      value: model.range,
                      onChange: actions.onRangeChange
                    )
                  )
                  PMSelect(
                    props: .init(
                      options: model.clinicOptions,
                      emptyOption: model.words.allClinics,
                      value: model.clinic,
                      onChange: actions.onClinicChange,
                      ariaLabel: model.words.clinic
                    )
                  )
                }
              )
            )
          )
        ),
        stats: model.stats,
        secondary: AnyView(
          PMDashboard.Panel(
            props: .init(
              title: model.words.peopleTitle,
              children: AnyView(
                Group {
                  if model.hasPeople {
                    PMStack(
                      props: .init(
                        gap: .s4,
                        children: AnyView(
                          Group {
                            PMText(
                              props: .init(
                                size: .sm,
                                tone: .secondary,
                                children: AnyView(Text(verbatim: model.words.peopleHelp))
                              )
                            )
                            ForEach(model.people, id: \.id) { line in
                              PMStack(
                                props: .init(
                                  gap: .s2,
                                  children: AnyView(
                                    Group {
                                      PMText(
                                        props: .init(
                                          size: .sm,
                                          children: AnyView(Text(verbatim: line.name))
                                        )
                                      )
                                      PMMeter(
                                        props: .init(
                                          label: line.name,
                                          value: line.value,
                                          valueText: line.text
                                        )
                                      )
                                    }
                                  )
                                )
                              )
                            }
                          }
                        )
                      )
                    )
                  } else {
                    PMText(
                      props: .init(
                        tone: .secondary,
                        children: AnyView(Text(verbatim: model.words.peopleNone))
                      )
                    )
                  }
                }
              )
            )
          )
        )
      )
    )
  }
}

extension InsightsActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onRetry: {},
    onRangeChange: { _ in },
    onClinicChange: { _ in },
    getRowId: { _ in "" },
    onRowClick: { _ in }
  )
}
