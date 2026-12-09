// Emitted from a screen spec (`polymorph-screen/1`): `NewIssueView`, for iOS. The view is the
// spec's tree and nothing more: it holds no state, calls nothing asynchronous and navigates
// nowhere. The app renders it from a store that owns the model, its tasks and its router, and
// supplies the actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `NewIssueView` shows. `loadStatus` says which of the four load states it is in.
struct NewIssueModel {
  var loadStatus: PMLoadStatus
  /// New issue, New bug report or New feature request.
  var title: String
  /// Whether the discard confirmation is open.
  var confirming: Bool
  /// What the last submit refused, each naming its field.
  var errors: [PMErrorSummaryError]
  /// Whether the form holds a draft left earlier.
  var restored: Bool
  var isSubIssue: Bool
  /// Which issue the new one is a sub-issue of.
  var parentNote: String
  var issueTitle: String
  var titleError: String?
  var project: String?
  var projectOptions: [PMSelectOptionEntry]
  var projectError: String?
  var status: String?
  var statusOptions: [PMSelectOptionEntry]
  var priority: String?
  var priorityOptions: [PMSelectOptionEntry]
  var assignee: String?
  var assigneeOptions: [PMComboboxOption]
  var description: String
  var labels: [String]
  var estimate: Double?
  var due: PMCalendarDate?
  /// Today: a due date in the past is refused.
  var minDue: PMCalendarDate
  var dueError: String?
  var cycle: String?
  var cycleOptions: [PMSelectOptionEntry]
}

/// The code the app supplies to `NewIssueView`, one closure per action.
struct NewIssueActions {
  /// FormPage calls it on Return in a field and on the submit Button.
  let onSubmit: @MainActor () -> Void
  let onConfirmingChange: @MainActor (Bool) -> Void
  /// Closes the form, asking first when something is written.
  let onDiscard: @MainActor () -> Void
  let onConfirmDiscard: @MainActor () -> Void
  let onIssueTitleChange: @MainActor (String) -> Void
  let onProjectChange: @MainActor (String?) -> Void
  let onStatusChange: @MainActor (String?) -> Void
  let onPriorityChange: @MainActor (String?) -> Void
  let onAssigneeChange: @MainActor (String?) -> Void
  let onDescriptionChange: @MainActor (String) -> Void
  let onLabelsChange: @MainActor ([String]) -> Void
  let onEstimateChange: @MainActor (Double?) -> Void
  let onDueChange: @MainActor (PMCalendarDate?) -> Void
  let onCycleChange: @MainActor (String?) -> Void
}

/// Writing an issue: its title and project, then who, when and where it belongs, with the reasons a
/// submit is refused.
@MainActor
struct NewIssueView: View {
  let model: NewIssueModel
  let actions: NewIssueActions

  var body: some View {
    PMFormPage(
      props: .init(
        loadStatus: model.loadStatus,
        title: model.title,
        actions: AnyView(
          Group {
            PMConfirmDialog(
              props: .init(
                title: "Discard this issue?",
                confirmLabel: "Discard",
                onConfirm: actions.onConfirmDiscard,
                description: "What you have written will be lost.",
                tone: .danger,
                cancelLabel: "Keep writing",
                trigger: AnyView(
                  PMButton(
                    props: .init(
                      label: "Cancel",
                      appearance: .ghostNeutral,
                      onClick: actions.onDiscard
                    )
                  )
                ),
                open: model.confirming,
                onOpenChange: actions.onConfirmingChange
              )
            )
            PMButton(props: .init(label: "Create issue", icon: .confirm, type: .submit))
          }
        ),
        description: "Describe the work, then say who, when and where it belongs.",
        onSubmit: actions.onSubmit,
        children: AnyView(
          Group {
            PMErrorSummary(
              props: .init(title: "The issue cannot be created yet", errors: model.errors)
            )
            if model.restored {
              PMAlert(
                props: .init(
                  tone: .info,
                  children: AnyView(Text(verbatim: "This is the draft you left earlier."))
                )
              )
            }
            if model.isSubIssue {
              PMAlert(
                props: .init(tone: .info, children: AnyView(Text(verbatim: model.parentNote)))
              )
            }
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
                              label: "Title",
                              error: model.titleError,
                              required: true,
                              id: "title",
                              children: AnyView(
                                PMInput(
                                  props: .init(
                                    value: model.issueTitle,
                                    onChange: actions.onIssueTitleChange,
                                    placeholder: "What needs doing?",
                                    maxLength: 140
                                  )
                                )
                              )
                            )
                          )
                          PMFormField(
                            props: .init(
                              label: "Project",
                              error: model.projectError,
                              required: true,
                              id: "project",
                              children: AnyView(
                                PMSelect(
                                  props: .init(
                                    options: model.projectOptions,
                                    placeholder: "Choose a project",
                                    value: model.project,
                                    onChange: actions.onProjectChange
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
                                      label: "Status",
                                      children: AnyView(
                                        PMSelect(
                                          props: .init(
                                            options: model.statusOptions,
                                            value: model.status,
                                            onChange: actions.onStatusChange
                                          )
                                        )
                                      )
                                    )
                                  )
                                  PMFormField(
                                    props: .init(
                                      label: "Priority",
                                      children: AnyView(
                                        PMSelect(
                                          props: .init(
                                            options: model.priorityOptions,
                                            value: model.priority,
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
                          PMFormField(
                            props: .init(
                              label: "Assignee",
                              children: AnyView(
                                PMCombobox(
                                  props: .init(
                                    options: model.assigneeOptions,
                                    value: model.assignee,
                                    onChange: actions.onAssigneeChange,
                                    clearable: true,
                                    placeholder: "No one yet"
                                  )
                                )
                              )
                            )
                          )
                          PMFormField(
                            props: .init(
                              label: "Description",
                              description: "A blank line starts a paragraph. Start a line with - for a list, # for a heading.",
                              children: AnyView(
                                PMTextarea(
                                  props: .init(
                                    rows: 8,
                                    value: model.description,
                                    onChange: actions.onDescriptionChange,
                                    placeholder: "Add detail, steps or a goal. Type @ and a first name to mention someone.",
                                    autosize: true
                                  )
                                )
                              )
                            )
                          )
                          PMFormField(
                            props: .init(
                              label: "Labels",
                              description: "Press return after each label.",
                              children: AnyView(
                                PMTagInput(
                                  props: .init(
                                    value: model.labels,
                                    onChange: actions.onLabelsChange,
                                    placeholder: "Add a label"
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
                                      label: "Estimate",
                                      children: AnyView(
                                        PMNumberInput(
                                          props: .init(
                                            value: model.estimate,
                                            onChange: actions.onEstimateChange,
                                            min: 0,
                                            max: 21,
                                            step: 1,
                                            suffix: "points"
                                          )
                                        )
                                      )
                                    )
                                  )
                                  PMFormField(
                                    props: .init(
                                      label: "Due date",
                                      error: model.dueError,
                                      id: "due",
                                      children: AnyView(
                                        PMDatePicker(
                                          props: .init(
                                            value: model.due,
                                            onChange: actions.onDueChange,
                                            minValue: model.minDue,
                                            locale: "en-GB",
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
                              label: "Cycle",
                              children: AnyView(
                                PMSelect(
                                  props: .init(
                                    options: model.cycleOptions,
                                    value: model.cycle,
                                    onChange: actions.onCycleChange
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

extension NewIssueActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onSubmit: {},
    onConfirmingChange: { _ in },
    onDiscard: {},
    onConfirmDiscard: {},
    onIssueTitleChange: { _ in },
    onProjectChange: { _ in },
    onStatusChange: { _ in },
    onPriorityChange: { _ in },
    onAssigneeChange: { _ in },
    onDescriptionChange: { _ in },
    onLabelsChange: { _ in },
    onEstimateChange: { _ in },
    onDueChange: { _ in },
    onCycleChange: { _ in }
  )
}
