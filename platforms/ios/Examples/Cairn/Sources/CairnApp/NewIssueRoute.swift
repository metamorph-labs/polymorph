// The new-issue form: the emitted FormPage's model and actions
// (`Screens/new-issue.json`), in a sheet. What is written is kept in the
// app's draft as it is typed, so a sheet swiped away or an app closed keeps
// it, and the next blank form starts from it. A submit with faults lists
// them in the ErrorSummary and keeps listing them as they change.

import PolymorphUI
import SwiftUI

extension AppModel {
  /// The draft a request starts from.
  func draft(for request: NewIssueRequest) -> IssueDraft {
    var draft = IssueDraft(projectId: request.projectId ?? project(issue(request.parentId)?.projectId)?.id)
    if let status = request.status { draft.status = status }
    draft.parentId = request.parentId
    draft.cycleId = issue(request.parentId)?.cycleId
    switch request.template {
    case .blank: break
    case .bug:
      draft.description = Words.Create.bugTemplate
      draft.labels = ["bug"]
      draft.priority = .high
    case .feature:
      draft.description = Words.Create.featureTemplate
      draft.labels = ["feature"]
    }
    return draft
  }

  /// What keeps a draft from being created, by field id.
  func faults(_ draft: IssueDraft) -> [(field: String, message: String)] {
    var faults: [(String, String)] = []
    let title = draft.title.trimmingCharacters(in: .whitespaces)
    if title.isEmpty { faults.append(("title", Words.Create.errorTitle)) }
    if title.count > 140 { faults.append(("title", Words.Create.errorTitleLong)) }
    if draft.projectId == nil { faults.append(("project", Words.Create.errorProject)) }
    if let due = draft.due, due < clock.todayDay { faults.append(("due", Words.Create.errorDue)) }
    return faults
  }
}

struct NewIssueRoute: View {
  @Environment(AppModel.self) private var app
  let request: NewIssueRequest
  @State private var form = IssueDraft()
  @State private var restored = false
  @State private var started = false
  @State private var submitted = false
  @State private var confirming = false

  var body: some View {
    NewIssueView(model: model, actions: actions)
      .onAppear(perform: start)
      .interactiveDismissDisabled(!form.isBlank)
  }

  private func start() {
    guard !started else { return }
    started = true
    if request.template == .blank, request.parentId == nil, let kept = app.draft, !kept.isBlank {
      form = kept
      if let project = request.projectId { form.projectId = project }
      restored = true
    } else {
      form = app.draft(for: request)
    }
  }

  private func change(_ edit: (inout IssueDraft) -> Void) {
    edit(&form)
    if form.parentId == nil { app.draft = form.isBlank ? nil : form }
  }

  private var model: NewIssueModel {
    let faults = submitted ? app.faults(form) : []
    let fault = { (field: String) in faults.first { $0.field == field }?.message }
    let parent = app.issue(form.parentId)
    let title =
      switch request.template {
      case .blank: Words.Create.title
      case .bug: Words.Create.bugTitle
      case .feature: Words.Create.featureTitle
      }
    return NewIssueModel(
      loadStatus: .ready, title: title, confirming: confirming,
      errors: faults.map { PMErrorSummaryError(label: $0.message, fieldId: $0.field) },
      restored: restored, isSubIssue: parent != nil,
      parentNote: parent.map { "\(Words.IssuePage.subOf) \($0.id): \($0.title)" } ?? "",
      issueTitle: form.title, titleError: fault("title"),
      project: form.projectId,
      projectOptions: app.projects.map {
        .option(PMSelectOption(value: $0.id, label: $0.name))
      },
      projectError: fault("project"),
      status: form.status.rawValue,
      statusOptions: Status.allCases.map {
        .option(PMSelectOption(value: $0.rawValue, label: Words.status($0)))
      },
      priority: form.priority.rawValue,
      priorityOptions: Priority.allCases.map {
        .option(PMSelectOption(value: $0.rawValue, label: Words.priority($0)))
      },
      assignee: form.assigneeId,
      assigneeOptions: app.assignChoices.compactMap { id, label in
        id.map { PMComboboxOption(value: $0, label: label, description: app.person($0)?.role) }
      },
      description: form.description, labels: form.labels, estimate: form.estimate,
      due: form.due.map(app.clock.calendarDate),
      minDue: app.clock.calendarDate(app.clock.todayDay), dueError: fault("due"),
      cycle: form.cycleId ?? "",
      cycleOptions: app.cycleChoices.map {
        .option(PMSelectOption(value: $0.0 ?? "", label: $0.1))
      })
  }

  private func close() {
    app.router.newIssue = nil
  }

  private var actions: NewIssueActions {
    NewIssueActions(
      onSubmit: {
        submitted = true
        guard app.faults(form).isEmpty else { return }
        let parent = form.parentId
        let key = app.nextKey(in: form.projectId ?? "").id
        let made = app.create(
          form, said: parent == nil ? nil : Words.IssuePage.subAdded(key))
        if parent == nil { app.draft = nil }
        close()
        if let made, parent == nil { app.router.open(.issue(made)) }
      },
      onConfirmingChange: { confirming = $0 },
      onDiscard: {
        if form.isBlank || (form.parentId != nil && form.title.isEmpty) {
          if form.parentId == nil { app.draft = nil }
          close()
        } else {
          confirming = true
        }
      },
      onConfirmDiscard: {
        confirming = false
        if form.parentId == nil { app.draft = nil }
        close()
      },
      onIssueTitleChange: { value in change { $0.title = value } },
      onProjectChange: { value in
        change {
          $0.projectId = value
          $0.componentId = nil
        }
      },
      onStatusChange: { value in
        change { $0.status = value.flatMap(Status.init(rawValue:)) ?? .todo }
      },
      onPriorityChange: { value in
        change { $0.priority = value.flatMap(Priority.init(rawValue:)) ?? .medium }
      },
      onAssigneeChange: { value in change { $0.assigneeId = value } },
      onDescriptionChange: { value in change { $0.description = value } },
      onLabelsChange: { value in
        change { $0.labels = value.map(Logic.cleanLabel).filter { !$0.isEmpty } }
      },
      onEstimateChange: { value in change { $0.estimate = value } },
      onDueChange: { value in change { $0.due = value.map(app.clock.day) } },
      onCycleChange: { value in change { $0.cycleId = value.flatMap { $0.isEmpty ? nil : $0 } } })
  }
}
