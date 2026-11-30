// Emitted from a screen spec (`polymorph-screen/1`): `NewTicketView`, for iOS. The view is the
// spec's tree and nothing more: it holds no state, calls nothing asynchronous and navigates
// nowhere. The app renders it from a store that owns the model, its tasks and its router, and
// supplies the actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `NewTicketView` shows. `loadStatus` says which of the four load states it is in.
struct NewTicketModel {
  var loadStatus: PMLoadStatus
  /// Whether the discard confirmation is open.
  var confirming: Bool
  /// What the last submit refused, each naming its field; empty while nothing is refused.
  var errors: [PMErrorSummaryError]
  var subject: String
  var subjectError: String?
  var requester: String
  var requesterError: String?
  var priority: String
  var priorityOptions: [PMSelectOptionEntry]
  var assignee: String?
  var assigneeOptions: [PMComboboxOption]
  var due: PMCalendarDate?
  /// Today — a due date in the past is not a due date.
  var minDue: PMCalendarDate
  var notify: Bool
}

/// The code the app supplies to `NewTicketView`, one closure per action.
struct NewTicketActions {
  /// FormPage calls it on Return in a field and on a submit Button in its actions.
  let onSubmit: @MainActor () -> Void
  let onConfirmingChange: @MainActor (Bool) -> Void
  let onDiscard: @MainActor () -> Void
  let onConfirmDiscard: @MainActor () -> Void
  let onSubjectChange: @MainActor (String) -> Void
  let onRequesterChange: @MainActor (String) -> Void
  let onPriorityChange: @MainActor (String?) -> Void
  let onAssigneeChange: @MainActor (String?) -> Void
  let onDueChange: @MainActor (PMCalendarDate?) -> Void
  let onNotifyChange: @MainActor (Bool) -> Void
}

/// Relay's new-ticket form — one card of fields under a page header, with a guarded discard.
@MainActor
struct NewTicketView: View {
  let model: NewTicketModel
  let actions: NewTicketActions

  var body: some View {
    PMFormPage(
      props: .init(
        loadStatus: model.loadStatus,
        title: "New ticket",
        actions: AnyView(
          Group {
            PMConfirmDialog(
              props: .init(
                title: "Discard this ticket?",
                confirmLabel: "Discard",
                onConfirm: actions.onConfirmDiscard,
                description: "The subject and requester you have typed will be lost.",
                trigger: AnyView(
                  PMButton(
                    props: .init(
                      label: "Discard",
                      appearance: .ghostNeutral,
                      onClick: actions.onDiscard
                    )
                  )
                ),
                open: model.confirming,
                onOpenChange: actions.onConfirmingChange
              )
            )
            PMButton(props: .init(label: "Create ticket", icon: .confirm, type: .submit))
          }
        ),
        description: "Raise a conversation on someone's behalf — a phone call, or an email that never reached the queue.",
        onSubmit: actions.onSubmit,
        children: AnyView(
          Group {
            PMErrorSummary(
              props: .init(title: "The ticket can’t be raised yet", errors: model.errors)
            )
            PMCard(
              props: .init(
                children: AnyView(
                  PMStack(
                    props: .init(
                      gap: .s5,
                      children: AnyView(
                        Group {
                          PMFormField(
                            props: .init(
                              label: "Subject",
                              description: "One line. It is what the queue is scanned by.",
                              error: model.subjectError,
                              required: true,
                              id: "subject",
                              children: AnyView(
                                PMInput(
                                  props: .init(
                                    value: model.subject,
                                    onChange: actions.onSubjectChange,
                                    placeholder: "Webhook retries stop after the first 5xx",
                                    maxLength: 120
                                  )
                                )
                              )
                            )
                          )
                          PMGrid(
                            props: .init(
                              columns: .columns2,
                              gap: .s5,
                              children: AnyView(
                                Group {
                                  PMFormField(
                                    props: .init(
                                      label: "Requester",
                                      description: "Where the confirmation and replies go.",
                                      error: model.requesterError,
                                      required: true,
                                      id: "requester",
                                      children: AnyView(
                                        PMInput(
                                          props: .init(
                                            value: model.requester,
                                            onChange: actions.onRequesterChange,
                                            placeholder: "dana@northwind.example",
                                            type: .email,
                                            autoComplete: "email"
                                          )
                                        )
                                      )
                                    )
                                  )
                                  PMFormField(
                                    props: .init(
                                      label: "Priority",
                                      description: "Urgent pages the on-call engineer.",
                                      children: AnyView(
                                        PMSelect(
                                          props: .init(
                                            options: model.priorityOptions,
                                            value: .some(model.priority),
                                            onChange: actions.onPriorityChange
                                          )
                                        )
                                      )
                                    )
                                  )
                                }
                              )
                            )
                          )
                          PMGrid(
                            props: .init(
                              columns: .columns2,
                              gap: .s5,
                              children: AnyView(
                                Group {
                                  PMFormField(
                                    props: .init(
                                      label: "Assignee",
                                      description: "Who picks this up, if anyone.",
                                      children: AnyView(
                                        PMCombobox(
                                          props: .init(
                                            options: model.assigneeOptions,
                                            value: .some(model.assignee),
                                            onChange: actions.onAssigneeChange,
                                            clearable: true,
                                            placeholder: "Search the team…"
                                          )
                                        )
                                      )
                                    )
                                  )
                                  PMFormField(
                                    props: .init(
                                      label: "Due date",
                                      description: "The day it has to be answered.",
                                      children: AnyView(
                                        PMDatePicker(
                                          props: .init(
                                            value: .some(model.due),
                                            onChange: actions.onDueChange,
                                            minValue: model.minDue,
                                            clearable: true
                                          )
                                        )
                                      )
                                    )
                                  )
                                }
                              )
                            )
                          )
                          PMFormField(
                            props: .init(
                              label: "Notify the requester",
                              description: "Sends a confirmation with the ticket number.",
                              children: AnyView(
                                PMSwitch(
                                  props: .init(
                                    checked: model.notify,
                                    onCheckedChange: actions.onNotifyChange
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
        )
      )
    )
  }
}

extension NewTicketActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onSubmit: {},
    onConfirmingChange: { _ in },
    onDiscard: {},
    onConfirmDiscard: {},
    onSubjectChange: { _ in },
    onRequesterChange: { _ in },
    onPriorityChange: { _ in },
    onAssigneeChange: { _ in },
    onDueChange: { _ in },
    onNotifyChange: { _ in }
  )
}
