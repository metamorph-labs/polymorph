// Emitted from a screen spec (`polymorph-screen/1`): `IncidentView`, for iOS. The view is the
// spec's tree and nothing more: it holds no state, calls nothing asynchronous and navigates
// nowhere. The app renders it from a store that owns the model, its tasks and its router, and
// supplies the actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `IncidentView` shows. `loadStatus` says which of the four load states it is in.
struct IncidentModel {
  var loadStatus: PMLoadStatus
  /// The screen's words.
  var words: IncidentWords
  var title: String
  var severity: String
  var severityTone: PMBadgeTone
  var status: String
  var statusTone: PMBadgeTone
  var meta: String
  /// Whether it is still open, so updates and Resolve are offered.
  var open: Bool
  var facts: [PMDescriptionListItem]
  var services: [HealthRow]
  var command: String
  var copied: String
  var duration: String
  var updateStatus: String?
  var statuses: [PMSelectOptionEntry]
  var update: String
  var updateError: String?
  var updates: [PMTimelineEvent]
  var timelineLabel: String
  var hasReview: Bool
  var review: [PMAccordionItem]
  var resolving: Bool
  var resolveTitle: String
  var cancel: String
}

/// The code the app supplies to `IncidentView`, one closure per action.
struct IncidentActions {
  /// Asks to confirm resolving it.
  let onResolve: @MainActor () -> Void
  let onReopen: @MainActor () -> Void
  let onOpenService: @MainActor (String) -> Void
  let onUpdateStatusChange: @MainActor (String?) -> Void
  let onUpdateChange: @MainActor (String) -> Void
  let onPost: @MainActor () -> Void
  let onResolvingChange: @MainActor (Bool) -> Void
  let onConfirmResolve: @MainActor () -> Void
  /// Loads the screen again after it failed.
  let onRetry: @MainActor () -> Void
}

/// One incident: its timeline, the update form while it is open, its review once it is resolved,
/// and the services it touches.
@MainActor
struct IncidentView: View {
  let model: IncidentModel
  let actions: IncidentActions

  var body: some View {
    PMDetailPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: model.title,
        meta: AnyView(
          PMStack(
            props: .init(
              gap: .s2,
              children: AnyView(
                Group {
                  PMInline(
                    props: .init(
                      gap: .s2,
                      wrap: true,
                      children: AnyView(
                        Group {
                          PMBadge(props: .init(tone: model.severityTone, children: model.severity))
                          PMBadge(props: .init(tone: model.statusTone, children: model.status))
                        }
                      )
                    )
                  )
                  PMText(
                    props: .init(
                      size: .sm,
                      tone: .secondary,
                      children: AnyView(Text(verbatim: model.meta))
                    )
                  )
                }
              )
            )
          )
        ),
        actions: model.open
          ? AnyView(
            PMButton(
              props: .init(
                label: model.words.resolve,
                appearance: .solidAccent,
                icon: .success,
                onClick: actions.onResolve
              )
            )
          )
          : !model.open
          ? AnyView(
            PMButton(
              props: .init(
                label: model.words.reopen,
                appearance: .outlineNeutral,
                icon: .undo,
                onClick: actions.onReopen
              )
            )
          )
          : nil,
        aside: AnyView(
          PMStack(
            props: .init(
              gap: .s5,
              children: AnyView(
                Group {
                  PMCard(
                    props: .init(
                      title: model.words.details,
                      children: AnyView(PMDescriptionList(props: .init(items: model.facts)))
                    )
                  )
                  PMCard(
                    props: .init(
                      title: model.words.services,
                      children: AnyView(
                        PMList(
                          props: .init(
                            label: model.words.services,
                            children: AnyView(
                              ForEach(model.services, id: \.id) { service in
                                PMList.Item(
                                  props: .init(
                                    title: service.title,
                                    onSelect: { actions.onOpenService(service.id) },
                                    trailing: AnyView(
                                      PMBadge(
                                        props: .init(tone: service.tone, children: service.line)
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
                  PMCard(
                    props: .init(
                      title: model.words.command,
                      children: AnyView(
                        PMCodeBlock(
                          props: .init(
                            label: model.words.command,
                            copyLabel: model.words.copyCommand,
                            copiedLabel: model.copied,
                            children: model.command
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
        children: AnyView(
          PMStack(
            props: .init(
              gap: .s5,
              children: AnyView(
                Group {
                  PMText(
                    props: .init(
                      tone: .secondary,
                      children: AnyView(Text(verbatim: model.duration))
                    )
                  )
                  if model.open {
                    PMCard(
                      props: .init(
                        title: model.words.post,
                        children: AnyView(
                          PMStack(
                            props: .init(
                              gap: .s4,
                              children: AnyView(
                                Group {
                                  PMFormField(
                                    props: .init(
                                      label: model.words.status,
                                      children: AnyView(
                                        PMSelect(
                                          props: .init(
                                            options: model.statuses,
                                            value: model.updateStatus,
                                            onChange: actions.onUpdateStatusChange
                                          )
                                        )
                                      )
                                    )
                                  )
                                  PMFormField(
                                    props: .init(
                                      label: model.words.text,
                                      error: model.updateError,
                                      required: true,
                                      children: AnyView(
                                        PMTextarea(
                                          props: .init(
                                            rows: 3,
                                            value: model.update,
                                            onChange: actions.onUpdateChange,
                                            placeholder: model.words.textPlaceholder
                                          )
                                        )
                                      )
                                    )
                                  )
                                  PMInline(
                                    props: .init(
                                      justify: .end,
                                      children: AnyView(
                                        PMButton(
                                          props: .init(
                                            label: model.words.send,
                                            appearance: .softAccent,
                                            icon: .send,
                                            onClick: actions.onPost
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
                  PMCard(
                    props: .init(
                      title: model.words.timeline,
                      children: AnyView(
                        PMTimeline(props: .init(events: model.updates, label: model.timelineLabel))
                      )
                    )
                  )
                  if !model.open {
                    PMCard(
                      props: .init(
                        title: model.words.review,
                        children: model.hasReview
                          ? AnyView(
                            PMAccordion(
                              props: .init(
                                items: model.review,
                                defaultValue: ["summary"],
                                headingLevel: .headingLevel3
                              )
                            )
                          )
                          : !model.hasReview
                          ? AnyView(
                            PMText(
                              props: .init(
                                tone: .secondary,
                                children: AnyView(Text(verbatim: model.words.noReview))
                              )
                            )
                          )
                          : nil
                      )
                    )
                  }
                  PMConfirmDialog(
                    props: .init(
                      title: model.resolveTitle,
                      confirmLabel: model.words.resolveConfirm,
                      onConfirm: actions.onConfirmResolve,
                      description: model.words.resolveBody,
                      tone: .accent,
                      cancelLabel: model.cancel,
                      open: model.resolving,
                      onOpenChange: actions.onResolvingChange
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

extension IncidentActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onResolve: {},
    onReopen: {},
    onOpenService: { _ in },
    onUpdateStatusChange: { _ in },
    onUpdateChange: { _ in },
    onPost: {},
    onResolvingChange: { _ in },
    onConfirmResolve: {},
    onRetry: {}
  )
}
