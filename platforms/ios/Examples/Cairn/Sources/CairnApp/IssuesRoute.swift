// Issues: the emitted list's model and actions (`Screens/issues.json`). The
// filters, the sort and the page are the app's (`AppModel.list`), so they
// survive a relaunch and another screen can open the list filtered. The
// dialogs that name a view and add labels sit beside the emitted view: each is
// opened by an action the view hands back.

import PolymorphUI
import SwiftUI

extension AppModel {
  /// The issues the list's filters keep, in its sort's order.
  var listed: [Issue] {
    Logic.sort(
      Logic.filter(issues, list.filters, me: meId, clock: clock), list.sort, people: people)
  }

  /// A filter's choices, with "any" first.
  func filterOptions(_ any: String, _ options: [(String, String)]) -> [PMSelectOptionEntry] {
    [.option(PMSelectOption(value: "", label: any))]
      + options.map { .option(PMSelectOption(value: $0.0, label: $0.1)) }
  }

  var projectOptions: [(String, String)] { projects.map { ($0.id, $0.name) } }
  var statusOptions: [(String, String)] {
    [("open", Words.IssueList.open)] + Status.allCases.map { ($0.rawValue, Words.status($0)) }
  }
  var priorityOptions: [(String, String)] {
    Priority.allCases.map { ($0.rawValue, Words.priority($0)) }
  }
  var assigneeOptions: [(String, String)] {
    [("me", Words.IssueList.me), ("unassigned", Words.IssueList.unassigned)]
      + people.filter { $0.id != meId }.sorted { $0.name < $1.name }.map { ($0.id, $0.name) }
  }
  var cycleOptions: [(String, String)] {
    cycles.reversed().map { cycle in
      let phase = Logic.phase(cycle, today: clock.todayDay)
      return (cycle.id, phase == .past ? cycle.name : "\(cycle.name), \(Words.Cycles.phase(phase))")
    }
  }
  var dueOptions: [(String, String)] {
    [
      (DueFilter.overdue.rawValue, Words.IssueList.overdue),
      (DueFilter.week.rawValue, Words.IssueList.week),
      (DueFilter.none.rawValue, Words.IssueList.noDue),
    ]
  }

  /// A bulk change's menu entries: one per value, each applied to the selection.
  func bulkEntries<Value>(
    _ values: [(Value, String)], apply: @escaping @MainActor ([String], Value) -> Void
  ) -> [PMMenuEntry] {
    values.map { value, label in
      .item(
        PMMenuItemEntry(
          label: label,
          onSelect: { [weak self] in
            guard let self else { return }
            apply(Array(self.selection).sorted(), value)
          }))
    }
  }

  func setStatus(_ ids: [String], _ status: Status) {
    edit(ids, IssuePatch(status: status), said: Words.Said.status(ids, status))
  }

  func setPriority(_ ids: [String], _ priority: Priority) {
    edit(ids, IssuePatch(priority: priority), said: Words.Said.priority(ids, priority))
  }

  func assign(_ ids: [String], _ person: String?) {
    edit(
      ids, IssuePatch(assigneeId: .some(person)),
      said: person.map { Words.Said.assigned(ids, name($0)) } ?? Words.Said.unassigned(ids))
  }

  func moveToCycle(_ ids: [String], _ cycle: String?) {
    edit(
      ids, IssuePatch(cycleId: .some(cycle)),
      said: self.cycle(cycle).map { Words.Said.cycle(ids, $0.name) } ?? Words.Said.noCycle(ids))
  }

  /// The people an issue can be assigned to: no one, the person, then everyone else.
  var assignChoices: [(String?, String)] {
    [(nil, Words.Person.noOne), (meId, Words.Person.me)]
      + people.filter { $0.id != meId }.sorted { $0.name < $1.name }.map { ($0.id, $0.name) }
  }

  var cycleChoices: [(String?, String)] {
    [(nil, Words.Create.noCycle)]
      + cycles.filter { Logic.phase($0, today: clock.todayDay) != .past }.map { ($0.id, $0.name) }
  }
}

struct IssuesRoute: View {
  @Environment(AppModel.self) private var app
  @State private var refreshing = false
  @State private var deleting = false
  @State private var labelling = false
  @State private var labels: [String] = []
  @State private var naming: Naming?
  @State private var name = ""
  @State private var nameError: String?
  @State private var deletingView = false

  /// The view dialog open: saving the list as a new view, or renaming the one shown.
  enum Naming: Identifiable {
    case save, rename
    var id: Self { self }
  }

  var body: some View {
    IssuesView(model: model, actions: actions)
      .task { await app.visit("issues") }
      .background {
        namingDialog
        labelsDialog
        deleteViewDialog
      }
  }

  // MARK: The model

  private var model: IssuesModel {
    let filters = app.list.filters
    let all = app.listed
    let page = Logic.page(all, app.list.page, perPage: app.prefs.perPage)
    let selected = Array(app.selection)
    let view = app.view(app.list.viewId)
    let total = app.issues.count
    let natural: PMLoadStatus = all.isEmpty ? .empty : .ready
    return IssuesModel(
      loadStatus: app.shown("issues", natural),
      description: Words.IssueList.description(app.project(filters.projectId)?.name),
      viewLabel: view.map { app.viewChanged ? "\($0.name) *" : $0.name } ?? Words.Views.menu,
      viewEntries: viewEntries, newIssueEntries: app.newIssueEntries,
      query: filters.query, isFiltered: filters.isFiltered,
      resultCount: PMFilterResultCount(
        shown: Double(natural == .empty || app.forced == .empty ? 0 : all.count),
        total: Double(total)),
      filterMessages: PMFilterBarMessages(
        clear: Words.IssueList.clear,
        resultCount: { Words.IssueList.count(shown: Int($0.shown), total: $0.total.map { Int($0) }) }
      ),
      project: filters.projectId ?? "",
      projectOptions: app.filterOptions(Words.IssueList.anyProject, app.projectOptions),
      status: filters.status ?? "",
      statusOptions: app.filterOptions(Words.IssueList.anyStatus, app.statusOptions),
      priority: filters.priority?.rawValue ?? "",
      priorityOptions: app.filterOptions(Words.IssueList.anyPriority, app.priorityOptions),
      assignee: filters.assigneeId ?? "",
      assigneeOptions: app.filterOptions(Words.IssueList.anyone, app.assigneeOptions),
      label: filters.label ?? "",
      labelOptions: app.filterOptions(
        Words.IssueList.anyLabel, Logic.labels(app.issues).map { ($0, $0) }),
      cycle: filters.cycleId ?? "",
      cycleOptions: app.filterOptions(Words.IssueList.anyCycle, app.cycleOptions),
      due: filters.due?.rawValue ?? "",
      dueOptions: app.filterOptions(Words.IssueList.anyDue, app.dueOptions),
      rows: page.rows.map(app.row),
      columns: app.issueColumns(sortable: true, updated: true),
      sort: PMDataTableSort(
        key: app.list.sort.key.rawValue,
        direction: app.list.sort.direction == .asc ? .asc : .desc),
      selection: app.selection,
      statusEntries: app.bulkEntries(Status.allCases.map { ($0, Words.status($0)) }) {
        app.setStatus($0, $1)
      },
      priorityEntries: app.bulkEntries(Priority.allCases.map { ($0, Words.priority($0)) }) {
        app.setPriority($0, $1)
      },
      assignEntries: app.bulkEntries(app.assignChoices) { app.assign($0, $1) },
      cycleEntries: app.bulkEntries(app.cycleChoices) { app.moveToCycle($0, $1) },
      deleteTitle: Words.DeleteDialog.title(selected.sorted()),
      deleteBody: Words.DeleteDialog.body(selected.count),
      deleteConfirm: Words.DeleteDialog.confirm(selected.count),
      deleting: deleting, page: Double(page.page), pageCount: Double(page.pageCount),
      emptyState: emptyState, refreshing: refreshing)
  }

  private var emptyState: PMEmptyStateProps {
    guard app.list.filters.isFiltered else {
      return PMEmptyStateProps(
        title: Words.IssueList.noneTitle, icon: .listBulleted, description: Words.IssueList.noneBody,
        action: AnyView(
          PMButton(label: Words.Create.button, icon: .add, onClick: { app.startIssue() })))
    }
    return PMEmptyStateProps(
      title: Words.IssueList.emptyTitle, icon: .search, description: Words.IssueList.emptyBody,
      action: AnyView(
        PMButton(
          label: Words.IssueList.emptyAction, appearance: .outlineNeutral,
          onClick: { app.setFilters(.none) })))
  }

  /// The View menu: the saved views, then what can be done with the list's filters.
  private var viewEntries: [PMMenuEntry] {
    var entries: [PMMenuEntry] = [.label(PMMenuLabelEntry(label: Words.Views.saved))]
    entries += app.views.map { view in
      .item(
        PMMenuItemEntry(
          label: view.name, icon: view.id == app.list.viewId ? .confirm : .filter,
          onSelect: { app.applyView(view.id) }))
    }
    entries.append(.separator)
    entries.append(
      .item(
        PMMenuItemEntry(
          label: Words.Views.save, icon: .add,
          onSelect: { open(.save) })))
    if let view = app.view(app.list.viewId) {
      if app.viewChanged {
        entries.append(
          .item(
            PMMenuItemEntry(
              label: Words.Views.update(view.name), icon: .refresh,
              onSelect: { app.updateView(view.id) })))
      }
      entries.append(
        .item(PMMenuItemEntry(label: Words.Views.rename, icon: .edit, onSelect: { open(.rename) })))
      entries.append(
        .item(
          PMMenuItemEntry(
            label: Words.Views.delete, icon: .delete, tone: .danger,
            onSelect: { deletingView = true })))
    }
    return entries
  }

  private func open(_ naming: Naming) {
    name = naming == .rename ? app.view(app.list.viewId)?.name ?? "" : ""
    nameError = nil
    self.naming = naming
  }

  // MARK: The actions

  private func filter(_ change: @escaping (inout Filters, String?) -> Void) -> @MainActor (String?)
    -> Void
  {
    { value in
      var filters = app.list.filters
      change(&filters, value.flatMap { $0.isEmpty ? nil : $0 })
      app.setFilters(filters)
    }
  }

  private var actions: IssuesActions {
    IssuesActions(
      onNewIssue: {
        app.startIssue(
          NewIssueRequest(projectId: app.list.filters.projectId))
      },
      onQueryChange: { query in
        var filters = app.list.filters
        filters.query = query
        app.setFilters(filters)
      },
      onClearFilters: { app.setFilters(.none) },
      onProjectChange: filter { $0.projectId = $1 },
      onStatusChange: filter { $0.status = $1 },
      onPriorityChange: filter { $0.priority = $1.flatMap(Priority.init(rawValue:)) },
      onAssigneeChange: filter { $0.assigneeId = $1 },
      onLabelChange: filter { $0.label = $1 },
      onCycleChange: filter { $0.cycleId = $1 },
      onDueChange: filter { $0.due = $1.flatMap(DueFilter.init(rawValue:)) },
      onSortChange: { sort in
        app.setSort(
          Sort(
            key: SortKey(rawValue: sort.key) ?? .updated,
            direction: sort.direction == .asc ? .asc : .desc))
      },
      onSelectionChange: { app.selection = $0 },
      getRowId: { $0.id },
      getRowName: { $0.name },
      getRowLabel: { Words.IssueList.selectRow($0.id) },
      onOpenIssue: { app.router.open(.issue($0.id)) },
      onAddLabels: {
        labels = []
        labelling = true
      },
      onDeletingChange: { deleting = $0 },
      onDelete: { deleting = true },
      onConfirmDelete: {
        deleting = false
        app.delete(Array(app.selection))
      },
      onPageChange: { page in
        app.list.page = Int(page)
      },
      onRetry: { app.retry() },
      onRefresh: {
        Task {
          refreshing = true
          await app.refresh()
          refreshing = false
        }
      })
  }

  // MARK: The dialogs

  private var namingDialog: some View {
    PMDialog(
      title: naming == .rename ? Words.Views.renameTitle : Words.Views.saveTitle,
      open: naming != nil,
      onOpenChange: { if !$0 { naming = nil } },
      description: naming == .rename ? nil : Words.Views.saveBody,
      footer: {
        PMInline(gap: .s3, justify: .end, wrap: true) {
          PMButton(
            label: Words.Views.cancel, appearance: .ghostNeutral, onClick: { naming = nil })
          PMButton(
            label: naming == .rename ? Words.Views.renameAction : Words.Views.saveAction,
            onClick: commitName)
        }
      }
    ) {
      PMFormField(label: Words.Views.name, error: nameError, required: true) {
        PMInput(
          invalid: nameError != nil, value: name, onChange: {
            name = $0
            nameError = nil
          }, placeholder: Words.Views.namePlaceholder, autoFocus: true)
      }
    }
  }

  private func commitName() {
    let renaming = naming == .rename ? app.list.viewId : nil
    if let error = app.viewNameError(name, except: renaming) {
      nameError = error
      return
    }
    if let renaming {
      app.renameView(renaming, name)
    } else {
      app.saveView(name)
    }
    naming = nil
  }

  private var labelsDialog: some View {
    let ids = Array(app.selection).sorted()
    return PMDialog(
      title: Words.LabelsDialog.title(ids),
      open: labelling,
      onOpenChange: { labelling = $0 },
      description: Words.LabelsDialog.body,
      footer: {
        PMInline(gap: .s3, justify: .end, wrap: true) {
          PMButton(
            label: Words.LabelsDialog.cancel, appearance: .ghostNeutral,
            onClick: { labelling = false })
          PMButton(
            label: Words.LabelsDialog.confirm, disabled: labels.isEmpty,
            onClick: {
              labelling = false
              app.edit(ids, IssuePatch(addLabels: labels), said: Words.Said.labels(ids))
            })
        }
      }
    ) {
      PMFormField(label: Words.LabelsDialog.field, description: Words.IssuePage.labelsHint) {
        PMTagInput(
          value: labels,
          onChange: { labels = $0.map(Logic.cleanLabel).filter { !$0.isEmpty } },
          placeholder: Words.IssuePage.labelsPlaceholder)
      }
    }
  }

  private var deleteViewDialog: some View {
    let view = app.view(app.list.viewId)
    return PMConfirmDialog(
      title: Words.Views.deleteTitle(view?.name ?? ""),
      confirmLabel: Words.Views.deleteConfirm,
      onConfirm: {
        deletingView = false
        if let view { app.deleteView(view.id) }
      },
      description: Words.Views.deleteBody, tone: .danger, cancelLabel: Words.Views.cancel,
      open: deletingView, onOpenChange: { deletingView = $0 })
  }
}
