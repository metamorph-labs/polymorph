// Emitted from a screen spec (`polymorph-screen/1`): `DeployView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `DeployView` shows. `loadStatus` says which of the four load states it is in.
struct DeployModel {
  var loadStatus: PMLoadStatus
  /// The screen's words.
  var words: DeployWords
  var title: String
  var status: String
  /// The status badge's tone.
  var statusTone: PMBadgeTone
  var env: String
  var startedBy: String
  /// Whether it is rolling out, so Pause is offered.
  var running: Bool
  var paused: Bool
  var canRollBack: Bool
  var facts: [PMDescriptionListItem]
  /// Whether the release reads worse than the one before.
  var worse: Bool
  var worseText: String
  var rolledBack: Bool
  var isRollback: Bool
  var failed: Bool
  var failedText: String
  var failedTitle: String
  var stepLine: String
  var timing: String
  var percent: Double
  var progressTone: PMProgressTone
  var progressLabel: String
  var steps: [PMTimelineEvent]
  var stepsLabel: String
  var lines: [PMLogLine]
  var outputLabel: String
  var wrap: Bool
  var logMessages: PMLogViewMessages
  var hasChanges: Bool
  var changesFrom: String
  var what: String
  var compareOptions: [PMSegmentedControlOption]
  var before: String
  var after: String
  var diffLabel: String
  var confirming: Bool
  var rollTitle: String
  var rollBody: String
  var rollConfirm: String
  /// The service's name, typed to confirm a production rollback; null elsewhere.
  var confirmWith: String?
  var rollWith: String
  var cancel: String
  var refreshing: Bool
}

/// The code the app supplies to `DeployView`, one closure per action.
struct DeployActions {
  let onPause: @MainActor () -> Void
  let onResume: @MainActor () -> Void
  /// Asks to confirm the rollback.
  let onRollBack: @MainActor () -> Void
  let onOpenRollback: @MainActor () -> Void
  let onOpenOriginal: @MainActor () -> Void
  let onWhatChange: @MainActor (String) -> Void
  let onConfirmingChange: @MainActor (Bool) -> Void
  let onConfirmRollBack: @MainActor () -> Void
  let onRefresh: @MainActor () -> Void
  /// Loads the record again after it failed.
  let onRetry: @MainActor () -> Void
}

/// One deploy: where it is, what it printed, what it changed, and the way back to the version
/// before.
@MainActor
struct DeployView: View {
  let model: DeployModel
  let actions: DeployActions

  var body: some View {
    PMDetailPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: model.title,
        meta: AnyView(
          PMInline(
            props: .init(
              gap: .s2,
              align: .center,
              wrap: true,
              children: AnyView(
                Group {
                  PMBadge(props: .init(tone: model.statusTone, children: model.status))
                  PMBadge(props: .init(variant: .outline, children: model.env))
                  PMText(
                    props: .init(
                      size: .sm,
                      tone: .secondary,
                      children: AnyView(Text(verbatim: model.startedBy))
                    )
                  )
                }
              )
            )
          )
        ),
        actions: AnyView(
          PMInline(
            props: .init(
              gap: .s2,
              wrap: true,
              children: AnyView(
                Group {
                  if model.running {
                    PMButton(
                      props: .init(
                        label: model.words.pause,
                        appearance: .outlineNeutral,
                        icon: .pause,
                        onClick: actions.onPause
                      )
                    )
                  }
                  if model.paused {
                    PMButton(
                      props: .init(
                        label: model.words.resume,
                        appearance: .outlineNeutral,
                        icon: .run,
                        onClick: actions.onResume
                      )
                    )
                  }
                  if model.canRollBack {
                    PMButton(
                      props: .init(
                        label: model.words.rollBack,
                        appearance: .outlineDanger,
                        icon: .undo,
                        onClick: actions.onRollBack
                      )
                    )
                  }
                }
              )
            )
          )
        ),
        aside: AnyView(
          PMCard(
            props: .init(
              title: model.words.details,
              children: AnyView(PMDescriptionList(props: .init(items: model.facts)))
            )
          )
        ),
        onRefresh: actions.onRefresh,
        refreshing: model.refreshing,
        children: AnyView(
          PMStack(
            props: .init(
              gap: .s5,
              children: AnyView(
                Group {
                  if model.worse {
                    PMAlert(
                      props: .init(
                        tone: .warning,
                        title: model.words.worseTitle,
                        action: model.canRollBack
                          ? AnyView(
                            PMButton(
                              props: .init(
                                label: model.words.rollBack,
                                appearance: .outlineNeutral,
                                size: .sm,
                                onClick: actions.onRollBack
                              )
                            )
                          )
                          : nil,
                        children: AnyView(Text(verbatim: model.worseText))
                      )
                    )
                  }
                  if model.rolledBack {
                    PMAlert(
                      props: .init(
                        tone: .info,
                        title: model.words.rolledBackBy,
                        action: AnyView(
                          PMButton(
                            props: .init(
                              label: model.words.seeRollback,
                              appearance: .outlineNeutral,
                              size: .sm,
                              onClick: actions.onOpenRollback
                            )
                          )
                        )
                      )
                    )
                  }
                  if model.isRollback {
                    PMAlert(
                      props: .init(
                        tone: .info,
                        title: model.words.rollbackOf,
                        action: AnyView(
                          PMButton(
                            props: .init(
                              label: model.words.seeOriginal,
                              appearance: .outlineNeutral,
                              size: .sm,
                              onClick: actions.onOpenOriginal
                            )
                          )
                        )
                      )
                    )
                  }
                  if model.failed {
                    PMAlert(
                      props: .init(
                        tone: .danger,
                        title: model.failedTitle,
                        children: AnyView(Text(verbatim: model.failedText))
                      )
                    )
                  }
                  PMCard(
                    props: .init(
                      title: model.words.steps,
                      children: AnyView(
                        PMStack(
                          props: .init(
                            gap: .s4,
                            children: AnyView(
                              Group {
                                PMStack(
                                  props: .init(
                                    gap: .s2,
                                    children: AnyView(
                                      Group {
                                        PMText(
                                          props: .init(
                                            children: AnyView(Text(verbatim: model.stepLine))
                                          )
                                        )
                                        PMText(
                                          props: .init(
                                            size: .sm,
                                            tone: .secondary,
                                            children: AnyView(Text(verbatim: model.timing))
                                          )
                                        )
                                        PMProgress(
                                          props: .init(
                                            value: model.percent,
                                            label: model.progressLabel,
                                            tone: model.progressTone
                                          )
                                        )
                                      }
                                    )
                                  )
                                )
                                PMTimeline(
                                  props: .init(events: model.steps, label: model.stepsLabel)
                                )
                              }
                            )
                          )
                        )
                      )
                    )
                  )
                  PMCard(
                    props: .init(
                      title: model.words.output,
                      children: AnyView(
                        PMLogView(
                          props: .init(
                            label: model.outputLabel,
                            lines: model.lines,
                            streaming: model.running,
                            wrap: model.wrap,
                            messages: model.logMessages
                          )
                        )
                      )
                    )
                  )
                  PMCard(
                    props: .init(
                      title: model.words.changes,
                      children: model.hasChanges
                        ? AnyView(
                          PMStack(
                            props: .init(
                              gap: .s4,
                              children: AnyView(
                                Group {
                                  PMText(
                                    props: .init(
                                      tone: .secondary,
                                      children: AnyView(Text(verbatim: model.changesFrom))
                                    )
                                  )
                                  PMSegmentedControl(
                                    props: .init(
                                      options: model.compareOptions,
                                      label: model.words.what,
                                      value: model.what,
                                      onChange: actions.onWhatChange,
                                      size: .sm
                                    )
                                  )
                                  PMDiff(
                                    props: .init(
                                      before: model.before,
                                      after: model.after,
                                      display: .lines,
                                      label: model.diffLabel
                                    )
                                  )
                                }
                              )
                            )
                          )
                        )
                        : !model.hasChanges
                        ? AnyView(
                          PMText(
                            props: .init(
                              tone: .secondary,
                              children: AnyView(Text(verbatim: model.words.noChanges))
                            )
                          )
                        )
                        : nil
                    )
                  )
                  PMConfirmDialog(
                    props: .init(
                      title: model.rollTitle,
                      confirmLabel: model.rollConfirm,
                      onConfirm: actions.onConfirmRollBack,
                      description: model.rollBody,
                      tone: .danger,
                      cancelLabel: model.cancel,
                      open: model.confirming,
                      onOpenChange: actions.onConfirmingChange,
                      confirmWith: model.confirmWith,
                      confirmWithLabel: model.rollWith,
                      confirmWithError: model.words.rollWithError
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

extension DeployActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onPause: {},
    onResume: {},
    onRollBack: {},
    onOpenRollback: {},
    onOpenOriginal: {},
    onWhatChange: { _ in },
    onConfirmingChange: { _ in },
    onConfirmRollBack: {},
    onRefresh: {},
    onRetry: {}
  )
}
