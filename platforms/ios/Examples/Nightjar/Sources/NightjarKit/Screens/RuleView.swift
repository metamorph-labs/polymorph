// Emitted from a screen spec (`polymorph-screen/1`): `RuleView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `RuleView` shows. `loadStatus` says which of the four load states it is in.
struct RuleModel {
  var loadStatus: PMLoadStatus
  /// The screen's words.
  var words: RuleWords
  var title: String
  var description: String
  /// Whether an existing rule is edited, so its actions and state are offered.
  var editing: Bool
  /// Duplicate, mute, switch off and delete.
  var menu: [PMMenuEntry]
  var menuLabel: String
  var state: String
  var stateTone: PMBadgeTone
  var stateLine: String
  var hasErrors: Bool
  var errors: [PMErrorSummaryError]
  var name: String
  var nameError: String?
  var service: String?
  var services: [PMSelectOptionEntry]
  var serviceError: String?
  var metric: String?
  var metrics: [PMSelectOptionEntry]
  var comparison: String
  var comparisons: [PMSegmentedControlOption]
  var threshold: Double?
  var thresholdError: String?
  var unit: String
  var forSeconds: Double?
  var forSecondsError: String?
  /// Whether a service is chosen, so the last hour can be drawn.
  var hasPreview: Bool
  /// The metric at each minute of the last hour: `t` and `value`.
  var preview: [[String: PMChartValue?]]
  var previewSeries: [PMChartSeries]
  var previewMeasure: String
  var previewLabel: String
  /// The threshold, drawn across the preview.
  var baseline: PMChartBaseline?
  var hasReading: Bool
  var previewNow: String
  var severity: String
  var severities: [PMRadioOption]
  var channels: [String]
  var channelOptions: [PMCheckboxGroupOption]
  var channelsError: String?
  var notes: String
  var submitLabel: String
  var deleting: Bool
  var deleteTitle: String
  var deleteBody: String
  var deleteConfirm: String
  var cancel: String
}

/// The code the app supplies to `RuleView`, one closure per action.
struct RuleActions {
  let onNameChange: @MainActor (String) -> Void
  let onServiceChange: @MainActor (String?) -> Void
  let onMetricChange: @MainActor (String?) -> Void
  let onComparisonChange: @MainActor (String) -> Void
  let onThresholdChange: @MainActor (Double?) -> Void
  let onForSecondsChange: @MainActor (Double?) -> Void
  let onSeverityChange: @MainActor (String) -> Void
  let onChannelsChange: @MainActor ([String]) -> Void
  let onNotesChange: @MainActor (String) -> Void
  let onCancel: @MainActor () -> Void
  /// Saves the rule, or shows what is missing.
  let onSubmit: @MainActor () -> Void
  let onDeletingChange: @MainActor (Bool) -> Void
  let onConfirmDelete: @MainActor () -> Void
  /// Loads the rule again after it failed.
  let onRetry: @MainActor () -> Void
}

/// An alert rule, new or edited, with the last hour of its metric drawn against the threshold.
@MainActor
struct RuleView: View {
  let model: RuleModel
  let actions: RuleActions

  var body: some View {
    PMFormPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: model.title,
        actions: AnyView(
          PMButton(props: .init(label: model.submitLabel, icon: .confirm, type: .submit))
        ),
        description: model.description,
        leadingAction: model.editing
          ? AnyView(
            PMMenu(
              props: .init(
                trigger: AnyView(
                  PMButton(
                    props: .init(
                      label: model.menuLabel,
                      appearance: .outlineNeutral,
                      icon: .overflow
                    )
                  )
                ),
                items: model.menu,
                align: .start
              )
            )
          )
          : !model.editing
          ? AnyView(
            PMButton(
              props: .init(
                label: model.words.cancel,
                appearance: .ghostNeutral,
                onClick: actions.onCancel
              )
            )
          )
          : nil,
        onSubmit: actions.onSubmit,
        children: AnyView(
          PMStack(
            props: .init(
              gap: .s5,
              children: AnyView(
                Group {
                  if model.editing {
                    PMInline(
                      props: .init(
                        gap: .s2,
                        align: .center,
                        wrap: true,
                        children: AnyView(
                          Group {
                            PMBadge(props: .init(tone: model.stateTone, children: model.state))
                            PMText(
                              props: .init(
                                size: .sm,
                                tone: .secondary,
                                children: AnyView(Text(verbatim: model.stateLine))
                              )
                            )
                          }
                        )
                      )
                    )
                  }
                  if model.hasErrors {
                    PMErrorSummary(
                      props: .init(title: model.words.errorsTitle, errors: model.errors)
                    )
                  }
                  PMFormField(
                    props: .init(
                      label: model.words.name,
                      error: model.nameError,
                      required: true,
                      id: "name",
                      children: AnyView(
                        PMInput(
                          props: .init(
                            value: model.name,
                            onChange: actions.onNameChange,
                            placeholder: model.words.namePlaceholder
                          )
                        )
                      )
                    )
                  )
                  PMFormField(
                    props: .init(
                      label: model.words.service,
                      error: model.serviceError,
                      required: true,
                      id: "serviceId",
                      children: AnyView(
                        PMSelect(
                          props: .init(
                            options: model.services,
                            placeholder: model.words.servicePlaceholder,
                            value: model.service,
                            onChange: actions.onServiceChange
                          )
                        )
                      )
                    )
                  )
                  PMFormField(
                    props: .init(
                      label: model.words.metric,
                      children: AnyView(
                        PMSelect(
                          props: .init(
                            options: model.metrics,
                            value: model.metric,
                            onChange: actions.onMetricChange
                          )
                        )
                      )
                    )
                  )
                  PMSegmentedControl(
                    props: .init(
                      options: model.comparisons,
                      label: model.words.comparison,
                      value: model.comparison,
                      onChange: actions.onComparisonChange
                    )
                  )
                  PMFormField(
                    props: .init(
                      label: model.words.threshold,
                      error: model.thresholdError,
                      required: true,
                      id: "threshold",
                      children: AnyView(
                        PMNumberInput(
                          props: .init(
                            value: model.threshold,
                            onChange: actions.onThresholdChange,
                            min: 0,
                            suffix: model.unit
                          )
                        )
                      )
                    )
                  )
                  PMFormField(
                    props: .init(
                      label: model.words.duration,
                      description: model.words.durationHelp,
                      error: model.forSecondsError,
                      required: true,
                      id: "forSeconds",
                      children: AnyView(
                        PMDurationInput(
                          props: .init(
                            value: model.forSeconds,
                            onChange: actions.onForSecondsChange,
                            units: [.hours, .minutes, .seconds]
                          )
                        )
                      )
                    )
                  )
                  PMCard(
                    props: .init(
                      title: model.words.preview,
                      children: model.hasPreview
                        ? AnyView(
                          PMStack(
                            props: .init(
                              gap: .s3,
                              children: AnyView(
                                Group {
                                  PMLineChart(
                                    props: .init(
                                      data: model.preview,
                                      series: model.previewSeries,
                                      x: PMChartXAxis(key: "t", label: model.words.time),
                                      label: model.previewLabel,
                                      y: PMChartYAxis(label: model.previewMeasure, domain: .zero),
                                      size: .sm,
                                      locale: "en-GB",
                                      baseline: model.baseline
                                    )
                                  )
                                  if model.hasReading {
                                    PMText(
                                      props: .init(
                                        size: .sm,
                                        tone: .secondary,
                                        children: AnyView(Text(verbatim: model.previewNow))
                                      )
                                    )
                                  }
                                }
                              )
                            )
                          )
                        )
                        : !model.hasPreview
                        ? AnyView(
                          PMText(
                            props: .init(
                              tone: .secondary,
                              children: AnyView(Text(verbatim: model.words.previewEmpty))
                            )
                          )
                        )
                        : nil
                    )
                  )
                  PMFormField(
                    props: .init(
                      label: model.words.severity,
                      children: AnyView(
                        PMRadioGroup(
                          props: .init(
                            options: model.severities,
                            value: model.severity,
                            onChange: actions.onSeverityChange
                          )
                        )
                      )
                    )
                  )
                  PMFormField(
                    props: .init(
                      label: model.words.channels,
                      error: model.channelsError,
                      required: true,
                      id: "channels",
                      children: AnyView(
                        PMCheckboxGroup(
                          props: .init(
                            options: model.channelOptions,
                            value: model.channels,
                            onChange: actions.onChannelsChange
                          )
                        )
                      )
                    )
                  )
                  PMFormField(
                    props: .init(
                      label: model.words.notes,
                      description: model.words.notesHelp,
                      children: AnyView(
                        PMTextarea(
                          props: .init(
                            rows: 3,
                            value: model.notes,
                            onChange: actions.onNotesChange,
                            placeholder: model.words.notesPlaceholder
                          )
                        )
                      )
                    )
                  )
                  PMConfirmDialog(
                    props: .init(
                      title: model.deleteTitle,
                      confirmLabel: model.deleteConfirm,
                      onConfirm: actions.onConfirmDelete,
                      description: model.deleteBody,
                      tone: .danger,
                      cancelLabel: model.cancel,
                      open: model.deleting,
                      onOpenChange: actions.onDeletingChange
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

extension RuleActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onNameChange: { _ in },
    onServiceChange: { _ in },
    onMetricChange: { _ in },
    onComparisonChange: { _ in },
    onThresholdChange: { _ in },
    onForSecondsChange: { _ in },
    onSeverityChange: { _ in },
    onChannelsChange: { _ in },
    onNotesChange: { _ in },
    onCancel: {},
    onSubmit: {},
    onDeletingChange: { _ in },
    onConfirmDelete: {},
    onRetry: {}
  )
}
