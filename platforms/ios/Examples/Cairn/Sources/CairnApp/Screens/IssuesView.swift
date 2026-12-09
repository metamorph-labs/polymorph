// Emitted from a screen spec (`polymorph-screen/1`): `IssuesView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `IssuesView` shows. `loadStatus` says which of the four load states it is in.
struct IssuesModel {
  var loadStatus: PMLoadStatus
  /// Which project the list shows, or every project.
  var description: String
  /// The View menu's words: the saved view shown, or View.
  var viewLabel: String
  /// The saved views to apply, then save, update, rename and delete.
  var viewEntries: [PMMenuEntry]
  var newIssueEntries: [PMMenuEntry]
  var query: String
  var isFiltered: Bool
  var resultCount: PMFilterResultCount
  /// The count's and the fold's words.
  var filterMessages: PMFilterBarMessages
  var project: String?
  var projectOptions: [PMSelectOptionEntry]
  var status: String?
  var statusOptions: [PMSelectOptionEntry]
  var priority: String?
  var priorityOptions: [PMSelectOptionEntry]
  var assignee: String?
  var assigneeOptions: [PMSelectOptionEntry]
  var label: String?
  var labelOptions: [PMSelectOptionEntry]
  var cycle: String?
  var cycleOptions: [PMSelectOptionEntry]
  var due: String?
  var dueOptions: [PMSelectOptionEntry]
  /// The page of issues shown, filtered and sorted.
  var rows: [IssueRow]
  var columns: [PMDataTableColumn<IssueRow>]
  var sort: PMDataTableSort
  /// The keys of the issues ticked.
  var selection: Set<String>
  /// Moves the selected issues to a status.
  var statusEntries: [PMMenuEntry]
  var priorityEntries: [PMMenuEntry]
  var assignEntries: [PMMenuEntry]
  var cycleEntries: [PMMenuEntry]
  var deleteTitle: String
  var deleteBody: String
  var deleteConfirm: String
  /// Whether the delete confirmation is open.
  var deleting: Bool
  var page: Double
  var pageCount: Double
  /// No issue at all, or none the filters keep.
  var emptyState: PMEmptyStateProps
  var refreshing: Bool
}

/// The code the app supplies to `IssuesView`, one closure per action.
struct IssuesActions {
  let onNewIssue: @MainActor () -> Void
  let onQueryChange: @MainActor (String) -> Void
  let onClearFilters: @MainActor () -> Void
  let onProjectChange: @MainActor (String?) -> Void
  let onStatusChange: @MainActor (String?) -> Void
  let onPriorityChange: @MainActor (String?) -> Void
  let onAssigneeChange: @MainActor (String?) -> Void
  let onLabelChange: @MainActor (String?) -> Void
  let onCycleChange: @MainActor (String?) -> Void
  let onDueChange: @MainActor (String?) -> Void
  let onSortChange: @MainActor (PMDataTableSort) -> Void
  let onSelectionChange: @MainActor (Set<String>) -> Void
  let getRowId: @MainActor (IssueRow) -> String
  let getRowName: @MainActor (IssueRow) -> String
  let getRowLabel: @MainActor (IssueRow) -> String
  let onOpenIssue: @MainActor (IssueRow) -> Void
  /// Opens the dialog that adds labels to the selected issues.
  let onAddLabels: @MainActor () -> Void
  let onDeletingChange: @MainActor (Bool) -> Void
  let onDelete: @MainActor () -> Void
  let onConfirmDelete: @MainActor () -> Void
  let onPageChange: @MainActor (Double) -> Void
  let onRetry: @MainActor () -> Void
  let onRefresh: @MainActor () -> Void
}

/// Every issue: search, filters in a sheet, a saved view, the list with its sort, selection and
/// bulk changes, and its pages.
@MainActor
struct IssuesView: View {
  let model: IssuesModel
  let actions: IssuesActions

  var body: some View {
    PMListPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: "Issues",
        emptyState: model.emptyState,
        description: model.description,
        actions: AnyView(
          PMInline(
            props: .init(
              gap: .s3,
              align: .center,
              wrap: true,
              children: AnyView(
                Group {
                  PMSplitButton(
                    props: .init(
                      label: "New issue",
                      entries: model.newIssueEntries,
                      menuLabel: "More ways to start an issue",
                      onClick: actions.onNewIssue,
                      icon: .add
                    )
                  )
                  PMMenu(
                    props: .init(
                      trigger: AnyView(
                        PMButton(
                          props: .init(
                            label: model.viewLabel,
                            appearance: .outlineNeutral,
                            icon: .filter
                          )
                        )
                      ),
                      items: model.viewEntries
                    )
                  )
                }
              )
            )
          )
        ),
        onRefresh: actions.onRefresh,
        refreshing: model.refreshing,
        filters: AnyView(
          PMFilterBar(
            props: .init(
              isFiltered: model.isFiltered,
              onClear: actions.onClearFilters,
              search: AnyView(
                PMSearchInput(
                  props: .init(
                    value: model.query,
                    onChange: actions.onQueryChange,
                    placeholder: "Search by key, title or label",
                    ariaLabel: "Search issues"
                  )
                )
              ),
              resultCount: model.resultCount,
              fold: .narrow,
              messages: model.filterMessages,
              children: AnyView(
                Group {
                  PMSelect(
                    props: .init(
                      options: model.projectOptions,
                      value: model.project,
                      onChange: actions.onProjectChange,
                      ariaLabel: "Project"
                    )
                  )
                  PMSelect(
                    props: .init(
                      options: model.statusOptions,
                      value: model.status,
                      onChange: actions.onStatusChange,
                      ariaLabel: "Status"
                    )
                  )
                  PMSelect(
                    props: .init(
                      options: model.priorityOptions,
                      value: model.priority,
                      onChange: actions.onPriorityChange,
                      ariaLabel: "Priority"
                    )
                  )
                  PMSelect(
                    props: .init(
                      options: model.assigneeOptions,
                      value: model.assignee,
                      onChange: actions.onAssigneeChange,
                      ariaLabel: "Assignee"
                    )
                  )
                  PMSelect(
                    props: .init(
                      options: model.labelOptions,
                      value: model.label,
                      onChange: actions.onLabelChange,
                      ariaLabel: "Label"
                    )
                  )
                  PMSelect(
                    props: .init(
                      options: model.cycleOptions,
                      value: model.cycle,
                      onChange: actions.onCycleChange,
                      ariaLabel: "Cycle"
                    )
                  )
                  PMSelect(
                    props: .init(
                      options: model.dueOptions,
                      value: model.due,
                      onChange: actions.onDueChange,
                      ariaLabel: "Due"
                    )
                  )
                }
              )
            )
          )
        ),
        children: AnyView(
          PMDataTable(
            props: .init(
              columns: model.columns,
              data: model.rows,
              getRowId: actions.getRowId,
              emptyState: model.emptyState,
              label: "Issues",
              sort: model.sort,
              onSortChange: actions.onSortChange,
              selection: model.selection,
              onSelectionChange: actions.onSelectionChange,
              getRowLabel: actions.getRowLabel,
              getRowName: actions.getRowName,
              onRowClick: actions.onOpenIssue,
              bulkActions: AnyView(
                PMInline(
                  props: .init(
                    gap: .s2,
                    wrap: true,
                    children: AnyView(
                      Group {
                        PMMenu(
                          props: .init(
                            trigger: AnyView(
                              PMButton(
                                props: .init(
                                  label: "Status",
                                  appearance: .outlineNeutral,
                                  size: .sm,
                                  icon: .run
                                )
                              )
                            ),
                            items: model.statusEntries
                          )
                        )
                        PMMenu(
                          props: .init(
                            trigger: AnyView(
                              PMButton(
                                props: .init(
                                  label: "Priority",
                                  appearance: .outlineNeutral,
                                  size: .sm,
                                  icon: .warning
                                )
                              )
                            ),
                            items: model.priorityEntries
                          )
                        )
                        PMMenu(
                          props: .init(
                            trigger: AnyView(
                              PMButton(
                                props: .init(
                                  label: "Assign",
                                  appearance: .outlineNeutral,
                                  size: .sm,
                                  icon: .user
                                )
                              )
                            ),
                            items: model.assignEntries
                          )
                        )
                        PMMenu(
                          props: .init(
                            trigger: AnyView(
                              PMButton(
                                props: .init(
                                  label: "Cycle",
                                  appearance: .outlineNeutral,
                                  size: .sm,
                                  icon: .calendar
                                )
                              )
                            ),
                            items: model.cycleEntries
                          )
                        )
                        PMButton(
                          props: .init(
                            label: "Labels",
                            appearance: .outlineNeutral,
                            size: .sm,
                            icon: .tag,
                            onClick: actions.onAddLabels
                          )
                        )
                        PMConfirmDialog(
                          props: .init(
                            title: model.deleteTitle,
                            confirmLabel: model.deleteConfirm,
                            onConfirm: actions.onConfirmDelete,
                            description: model.deleteBody,
                            tone: .danger,
                            cancelLabel: "Keep",
                            trigger: AnyView(
                              PMButton(
                                props: .init(
                                  label: "Delete",
                                  appearance: .outlineDanger,
                                  size: .sm,
                                  icon: .delete,
                                  onClick: actions.onDelete
                                )
                              )
                            ),
                            open: model.deleting,
                            onOpenChange: actions.onDeletingChange
                          )
                        )
                      }
                    )
                  )
                )
              ),
              pagination: AnyView(
                PMPagination(
                  props: .init(
                    page: model.page,
                    pageCount: model.pageCount,
                    onPageChange: actions.onPageChange,
                    label: "Pages of issues"
                  )
                )
              )
            )
          )
        )
      )
    )
  }
}

extension IssuesActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onNewIssue: {},
    onQueryChange: { _ in },
    onClearFilters: {},
    onProjectChange: { _ in },
    onStatusChange: { _ in },
    onPriorityChange: { _ in },
    onAssigneeChange: { _ in },
    onLabelChange: { _ in },
    onCycleChange: { _ in },
    onDueChange: { _ in },
    onSortChange: { _ in },
    onSelectionChange: { _ in },
    getRowId: { _ in "" },
    getRowName: { _ in "" },
    getRowLabel: { _ in "" },
    onOpenIssue: { _ in },
    onAddLabels: {},
    onDeletingChange: { _ in },
    onDelete: {},
    onConfirmDelete: {},
    onPageChange: { _ in },
    onRetry: {},
    onRefresh: {}
  )
}
