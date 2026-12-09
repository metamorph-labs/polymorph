// Emitted from a screen spec (`polymorph-screen/1`): `HistoryView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `HistoryView` shows. `loadStatus` says which of the four load states it is in.
struct HistoryModel {
  var loadStatus: PMLoadStatus
  var words: HistoryWords
  var refreshing: Bool
  var emptyState: PMEmptyStateProps
  var isFiltered: Bool
  var resultCount: PMFilterResultCount
  var filterMessages: PMFilterBarMessages
  var query: String
  var showOptions: [PMSegmentedControlOption]
  var show: String
  var projectOptions: [PMSelectOptionEntry]
  var project: String
  /// Each conversation with its project, its count of messages and the line that matched.
  var conversations: [ConversationRow]
  var renameOpen: Bool
  var renameValue: String
  var renameError: String?
  var deleteOpen: Bool
  var deleteTitle: String
}

/// The code the app supplies to `HistoryView`, one closure per action.
struct HistoryActions {
  let onRetry: @MainActor () -> Void
  let onRefresh: @MainActor () -> Void
  let onClearFilters: @MainActor () -> Void
  let onQueryChange: @MainActor (String) -> Void
  let onShowChange: @MainActor (String) -> Void
  let onProjectChange: @MainActor (String?) -> Void
  let onOpen: @MainActor (String) -> Void
  let onRenameOpenChange: @MainActor (Bool) -> Void
  let onRenameValueChange: @MainActor (String) -> Void
  let onRename: @MainActor () -> Void
  let onRenameCancel: @MainActor () -> Void
  let onDeleteOpenChange: @MainActor (Bool) -> Void
  let onDelete: @MainActor () -> Void
}

/// Every conversation, newest first: a search over everything said, the active, pinned or archived
/// ones, one project's, and each conversation's acts on its menu.
@MainActor
struct HistoryView: View {
  let model: HistoryModel
  let actions: HistoryActions

  var body: some View {
    PMListPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: model.words.title,
        emptyState: model.emptyState,
        description: model.words.description,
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
                    placeholder: model.words.searchPlaceholder,
                    ariaLabel: model.words.search
                  )
                )
              ),
              resultCount: model.resultCount,
              messages: model.filterMessages,
              children: AnyView(
                Group {
                  PMSegmentedControl(
                    props: .init(
                      options: model.showOptions,
                      label: model.words.show,
                      value: model.show,
                      onChange: actions.onShowChange
                    )
                  )
                  PMSelect(
                    props: .init(
                      options: model.projectOptions,
                      value: model.project,
                      onChange: actions.onProjectChange,
                      ariaLabel: model.words.project
                    )
                  )
                }
              )
            )
          )
        ),
        children: AnyView(
          Group {
            PMList(
              props: .init(
                label: model.words.list,
                children: AnyView(
                  ForEach(model.conversations, id: \.id) { conversation in
                    PMList.Item(
                      props: .init(
                        title: conversation.title,
                        description: conversation.detail,
                        meta: conversation.meta,
                        onSelect: { actions.onOpen(conversation.id) },
                        leading: AnyView(PMIcon(props: .init(name: conversation.icon))),
                        trailing: AnyView(
                          PMMenu(
                            props: .init(
                              trigger: AnyView(
                                PMButton(
                                  props: .init(
                                    label: conversation.menuLabel,
                                    appearance: .ghostNeutral,
                                    size: .sm,
                                    icon: .overflow,
                                    iconOnly: true
                                  )
                                )
                              ),
                              items: conversation.menu
                            )
                          )
                        )
                      )
                    )
                  }
                )
              )
            )
            PMDialog(
              props: .init(
                title: model.words.renameTitle,
                open: model.renameOpen,
                onOpenChange: actions.onRenameOpenChange,
                footer: AnyView(
                  PMInline(
                    props: .init(
                      gap: .s2,
                      justify: .end,
                      wrap: true,
                      children: AnyView(
                        Group {
                          PMButton(
                            props: .init(
                              label: model.words.cancel,
                              appearance: .outlineNeutral,
                              onClick: actions.onRenameCancel
                            )
                          )
                          PMButton(
                            props: .init(
                              label: model.words.save,
                              appearance: .solidAccent,
                              onClick: actions.onRename
                            )
                          )
                        }
                      )
                    )
                  )
                ),
                children: AnyView(
                  PMFormField(
                    props: .init(
                      label: model.words.renameLabel,
                      error: model.renameError,
                      required: true,
                      children: AnyView(
                        PMInput(
                          props: .init(
                            value: model.renameValue,
                            onChange: actions.onRenameValueChange
                          )
                        )
                      )
                    )
                  )
                )
              )
            )
            PMConfirmDialog(
              props: .init(
                title: model.deleteTitle,
                confirmLabel: model.words.deleteConfirm,
                onConfirm: actions.onDelete,
                description: model.words.deleteBody,
                tone: .danger,
                cancelLabel: model.words.keep,
                open: model.deleteOpen,
                onOpenChange: actions.onDeleteOpenChange
              )
            )
          }
        )
      )
    )
  }
}

extension HistoryActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onRetry: {},
    onRefresh: {},
    onClearFilters: {},
    onQueryChange: { _ in },
    onShowChange: { _ in },
    onProjectChange: { _ in },
    onOpen: { _ in },
    onRenameOpenChange: { _ in },
    onRenameValueChange: { _ in },
    onRename: {},
    onRenameCancel: {},
    onDeleteOpenChange: { _ in },
    onDelete: {}
  )
}
