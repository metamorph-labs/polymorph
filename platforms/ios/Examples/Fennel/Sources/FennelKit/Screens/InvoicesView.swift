// Emitted from a screen spec (`polymorph-screen/1`): `InvoicesView`, for iOS. The view is the
// spec's tree and nothing more: it holds no state, calls nothing asynchronous and navigates
// nowhere. The app renders it from a store that owns the model, its tasks and its router, and
// supplies the actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `InvoicesView` shows. `loadStatus` says which of the four load states it is in.
struct InvoicesModel {
  var loadStatus: PMLoadStatus
  /// The screen's words.
  var words: InvoicesWords
  var description: String
  var query: String
  var status: String?
  var statuses: [PMSelectOptionEntry]
  var client: String?
  var clients: [PMSelectOptionEntry]
  var filtered: Bool
  var resultCount: PMFilterResultCount
  var rows: [InvoiceRow]
  var emptyState: PMEmptyStateProps
  var refreshing: Bool
}

/// The code the app supplies to `InvoicesView`, one closure per action.
struct InvoicesActions {
  let onQueryChange: @MainActor (String) -> Void
  let onStatusChange: @MainActor (String?) -> Void
  let onClientChange: @MainActor (String?) -> Void
  let onClear: @MainActor () -> Void
  /// How many invoices the filters leave, in words.
  let results: @MainActor (PMFilterResultCount) -> String
  let onOpen: @MainActor (String) -> Void
  let onNew: @MainActor () -> Void
  let onRefresh: @MainActor () -> Void
  /// Loads the screen again after it failed.
  let onRetry: @MainActor () -> Void
}

/// Every invoice of the account, newest first, with a search and the status and client filters; a
/// row opens the invoice.
@MainActor
struct InvoicesView: View {
  let model: InvoicesModel
  let actions: InvoicesActions

  var body: some View {
    PMListPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: model.words.title,
        emptyState: model.emptyState,
        description: model.description,
        actions: AnyView(
          PMButton(
            props: .init(
              label: model.words.new,
              appearance: .solidAccent,
              icon: .add,
              onClick: actions.onNew
            )
          )
        ),
        onRefresh: actions.onRefresh,
        refreshing: model.refreshing,
        filters: AnyView(
          PMFilterBar(
            props: .init(
              isFiltered: model.filtered,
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
              messages: PMFilterBarMessages(clear: model.words.clear, resultCount: actions.results),
              children: AnyView(
                Group {
                  PMSelect(
                    props: .init(
                      options: model.statuses,
                      size: .sm,
                      emptyOption: model.words.all,
                      value: model.status,
                      onChange: actions.onStatusChange,
                      ariaLabel: model.words.status
                    )
                  )
                  PMSelect(
                    props: .init(
                      options: model.clients,
                      size: .sm,
                      emptyOption: model.words.allClients,
                      value: model.client,
                      onChange: actions.onClientChange,
                      ariaLabel: model.words.client
                    )
                  )
                }
              )
            )
          )
        ),
        children: AnyView(
          PMList(
            props: .init(
              label: model.words.list,
              children: AnyView(
                ForEach(model.rows, id: \.id) { row in
                  PMList.Item(
                    props: .init(
                      title: row.title,
                      description: row.line,
                      meta: row.total,
                      onSelect: { actions.onOpen(row.id) },
                      trailing: AnyView(PMBadge(props: .init(tone: row.tone, children: row.status)))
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

extension InvoicesActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onQueryChange: { _ in },
    onStatusChange: { _ in },
    onClientChange: { _ in },
    onClear: {},
    results: { _ in "" },
    onOpen: { _ in },
    onNew: {},
    onRefresh: {},
    onRetry: {}
  )
}
