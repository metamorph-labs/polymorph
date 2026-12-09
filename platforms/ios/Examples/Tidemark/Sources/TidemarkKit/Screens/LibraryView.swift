// Emitted from a screen spec (`polymorph-screen/1`): `LibraryView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `LibraryView` shows. `loadStatus` says which of the four load states it is in.
struct LibraryModel {
  var loadStatus: PMLoadStatus
  /// The page's words.
  var words: LibraryWords
  var query: String
  var kindOptions: [PMSelectOptionEntry]
  /// The kind kept, or every kind.
  var kind: String?
  /// The folders as a tree, each level in name order.
  var folders: [PMTreeItem]
  /// The folder kept, with the folders inside it, or every folder.
  var folder: String?
  /// The chosen folder's path.
  var folderName: String?
  /// Every tag a report wears.
  var tagOptions: [PMMultiSelectOption]
  /// The tags a report must all wear to be kept.
  var tags: [String]
  var pinnedOnly: Bool
  var isFiltered: Bool
  var resultCount: PMFilterResultCount
  var filterMessages: PMFilterBarMessages
  /// No report yet, with the way to start one, or none that the filters keep, with the way to clear
  /// them.
  var emptyState: PMEmptyStateProps
  /// The page of reports shown, in order.
  var rows: [LibraryRow]
  /// The name with what it answers, the kind, the folder, the tags, when it changed, and the row's
  /// menu.
  var columns: [PMDataTableColumn<LibraryRow>]
  var sort: PMDataTableSort
  /// Whether the reports kept fill more than one page.
  var paged: Bool
  var page: Double
  var pageCount: Double
  /// Whether the delete confirmation is open.
  var deleting: Bool
  /// Names the report the confirmation deletes.
  var deleteTitle: String
}

/// The code the app supplies to `LibraryView`, one closure per action.
struct LibraryActions {
  /// Loads the library again after a failure.
  let onRetry: @MainActor () -> Void
  /// Asks which kind of report to start.
  let onNew: @MainActor () -> Void
  let onQueryChange: @MainActor (String) -> Void
  let onKindChange: @MainActor (String?) -> Void
  let onFolderChange: @MainActor (String?) -> Void
  let onTagsChange: @MainActor ([String]) -> Void
  let onPinnedOnlyChange: @MainActor (Bool) -> Void
  /// Clears the search and every filter, and goes back to the first page.
  let onClear: @MainActor () -> Void
  let getRowId: @MainActor (LibraryRow) -> String
  let getRowName: @MainActor (LibraryRow) -> String
  /// Opens the report.
  let onRowClick: @MainActor (LibraryRow) -> Void
  let onSortChange: @MainActor (PMDataTableSort) -> Void
  let onPageChange: @MainActor (Double) -> Void
  let onDeletingChange: @MainActor (Bool) -> Void
  /// Deletes the report, unpins it, and offers Undo.
  let onDelete: @MainActor () -> Void
}

/// The library: every saved report, found by name, kind, folder or tag, newest change first, a page
/// at a time. A row opens the report; its menu renames and moves it, duplicates it, pins it and
/// deletes it.
@MainActor
struct LibraryView: View {
  let model: LibraryModel
  let actions: LibraryActions

  var body: some View {
    PMListPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: model.words.title,
        emptyState: model.emptyState,
        description: model.words.description,
        actions: AnyView(
          PMButton(props: .init(label: model.words.new, icon: .add, onClick: actions.onNew))
        ),
        filters: AnyView(
          PMFilterBar(
            props: .init(
              isFiltered: model.isFiltered,
              onClear: actions.onClear,
              search: AnyView(
                PMSearchInput(
                  props: .init(
                    value: model.query,
                    onChange: actions.onQueryChange,
                    placeholder: model.words.searchPlaceholder,
                    size: .sm,
                    ariaLabel: model.words.search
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
                      options: model.kindOptions,
                      size: .sm,
                      emptyOption: model.words.anyKind,
                      value: model.kind,
                      onChange: actions.onKindChange,
                      ariaLabel: model.words.kind
                    )
                  )
                  PMTreeSelect(
                    props: .init(
                      label: model.words.folderLabel,
                      items: model.folders,
                      value: model.folder,
                      onChange: actions.onFolderChange,
                      valueLabel: model.folderName,
                      emptyOption: model.words.anyFolder,
                      size: .sm,
                      ariaLabel: model.words.folder
                    )
                  )
                  PMMultiSelect(
                    props: .init(
                      options: model.tagOptions,
                      value: model.tags,
                      onChange: actions.onTagsChange,
                      placeholder: model.words.anyTag,
                      size: .sm,
                      ariaLabel: model.words.tags
                    )
                  )
                  PMSwitch(
                    props: .init(
                      label: model.words.pinnedOnly,
                      checked: model.pinnedOnly,
                      onCheckedChange: actions.onPinnedOnlyChange
                    )
                  )
                }
              )
            )
          )
        ),
        children: AnyView(
          Group {
            PMDataTable(
              props: .init(
                columns: model.columns,
                data: model.rows,
                getRowId: actions.getRowId,
                emptyState: nil,
                label: model.words.table,
                sort: model.sort,
                onSortChange: actions.onSortChange,
                getRowName: actions.getRowName,
                onRowClick: actions.onRowClick,
                pagination: model.paged
                  ? AnyView(
                    PMPagination(
                      props: .init(
                        page: model.page,
                        pageCount: model.pageCount,
                        onPageChange: actions.onPageChange,
                        label: model.words.pages
                      )
                    )
                  )
                  : nil
              )
            )
            PMConfirmDialog(
              props: .init(
                title: model.deleteTitle,
                confirmLabel: model.words.deleteConfirm,
                onConfirm: actions.onDelete,
                description: model.words.deleteBody,
                tone: .danger,
                cancelLabel: model.words.cancel,
                open: model.deleting,
                onOpenChange: actions.onDeletingChange
              )
            )
          }
        )
      )
    )
  }
}

extension LibraryActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onRetry: {},
    onNew: {},
    onQueryChange: { _ in },
    onKindChange: { _ in },
    onFolderChange: { _ in },
    onTagsChange: { _ in },
    onPinnedOnlyChange: { _ in },
    onClear: {},
    getRowId: { _ in "" },
    getRowName: { _ in "" },
    onRowClick: { _ in },
    onSortChange: { _ in },
    onPageChange: { _ in },
    onDeletingChange: { _ in },
    onDelete: {}
  )
}
