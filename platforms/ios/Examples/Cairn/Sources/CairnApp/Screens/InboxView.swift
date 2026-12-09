// Emitted from a screen spec (`polymorph-screen/1`): `InboxView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `InboxView` shows. `loadStatus` says which of the four load states it is in.
struct InboxModel {
  var loadStatus: PMLoadStatus
  /// How many are unread.
  var description: String
  /// Whether nothing is unread, which turns Mark all read off.
  var allRead: Bool
  /// `all` or `unread`.
  var show: String
  var showOptions: [PMSegmentedControlOption]
  /// The notifications shown, newest first.
  var rows: [NoticeRow]
  var columns: [PMDataTableColumn<NoticeRow>]
  var selection: Set<String>
  /// Inbox zero, or nothing unread.
  var emptyState: PMEmptyStateProps
  var refreshing: Bool
}

/// The code the app supplies to `InboxView`, one closure per action.
struct InboxActions {
  let onMarkAllRead: @MainActor () -> Void
  let onShowChange: @MainActor (String) -> Void
  let onSelectionChange: @MainActor (Set<String>) -> Void
  let getRowId: @MainActor (NoticeRow) -> String
  let getRowName: @MainActor (NoticeRow) -> String
  /// Opens the issue and marks the notification read.
  let onOpen: @MainActor (NoticeRow) -> Void
  let onMarkRead: @MainActor () -> Void
  let onMarkUnread: @MainActor () -> Void
  let onArchive: @MainActor () -> Void
  let onRetry: @MainActor () -> Void
  let onRefresh: @MainActor () -> Void
}

/// What happened to the person's issues: assignments, mentions, comments and status changes, newest
/// first, to open, mark read or archive.
@MainActor
struct InboxView: View {
  let model: InboxModel
  let actions: InboxActions

  var body: some View {
    PMListPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: "Inbox",
        emptyState: model.emptyState,
        description: model.description,
        actions: AnyView(
          PMButton(
            props: .init(
              label: "Mark all read",
              appearance: .outlineNeutral,
              icon: .confirm,
              disabled: model.allRead,
              onClick: actions.onMarkAllRead
            )
          )
        ),
        onRefresh: actions.onRefresh,
        refreshing: model.refreshing,
        filters: AnyView(
          PMSegmentedControl(
            props: .init(
              options: model.showOptions,
              label: "Show",
              value: model.show,
              onChange: actions.onShowChange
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
              label: "Notifications",
              selection: model.selection,
              onSelectionChange: actions.onSelectionChange,
              getRowName: actions.getRowName,
              onRowClick: actions.onOpen,
              bulkActions: AnyView(
                PMInline(
                  props: .init(
                    gap: .s2,
                    wrap: true,
                    children: AnyView(
                      Group {
                        PMButton(
                          props: .init(
                            label: "Mark read",
                            appearance: .outlineNeutral,
                            size: .sm,
                            icon: .confirm,
                            onClick: actions.onMarkRead
                          )
                        )
                        PMButton(
                          props: .init(
                            label: "Mark unread",
                            appearance: .outlineNeutral,
                            size: .sm,
                            icon: .notification,
                            onClick: actions.onMarkUnread
                          )
                        )
                        PMButton(
                          props: .init(
                            label: "Archive",
                            appearance: .outlineNeutral,
                            size: .sm,
                            icon: .archive,
                            onClick: actions.onArchive
                          )
                        )
                      }
                    )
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

extension InboxActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onMarkAllRead: {},
    onShowChange: { _ in },
    onSelectionChange: { _ in },
    getRowId: { _ in "" },
    getRowName: { _ in "" },
    onOpen: { _ in },
    onMarkRead: {},
    onMarkUnread: {},
    onArchive: {},
    onRetry: {},
    onRefresh: {}
  )
}
