// Emitted from a screen spec (`polymorph-screen/1`): `ClientsView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `ClientsView` shows. `loadStatus` says which of the four load states it is in.
struct ClientsModel {
  var loadStatus: PMLoadStatus
  /// The screen's words.
  var words: ClientsWords
  var description: String
  var query: String
  var filtered: Bool
  var resultCount: PMFilterResultCount
  var rows: [ClientRow]
  var emptyState: PMEmptyStateProps
  var refreshing: Bool
}

/// The code the app supplies to `ClientsView`, one closure per action.
struct ClientsActions {
  let onQueryChange: @MainActor (String) -> Void
  let onClear: @MainActor () -> Void
  /// How many clients the search leaves, in words.
  let results: @MainActor (PMFilterResultCount) -> String
  let onOpen: @MainActor (String) -> Void
  let onNew: @MainActor () -> Void
  let onRefresh: @MainActor () -> Void
  /// Loads the screen again after it failed.
  let onRetry: @MainActor () -> Void
}

/// Every client of the account with what they have been invoiced and still owe, and a search; a row
/// opens the client.
@MainActor
struct ClientsView: View {
  let model: ClientsModel
  let actions: ClientsActions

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
              messages: PMFilterBarMessages(clear: model.words.clear, resultCount: actions.results)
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
                      title: row.name,
                      description: row.line,
                      meta: row.invoiced,
                      onSelect: { actions.onOpen(row.id) },
                      leading: AnyView(PMAvatar(props: .init(name: row.name, size: .sm))),
                      trailing: AnyView(
                        PMSparkline(props: .init(data: row.trend, label: row.trendLabel))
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
}

extension ClientsActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onQueryChange: { _ in },
    onClear: {},
    results: { _ in "" },
    onOpen: { _ in },
    onNew: {},
    onRefresh: {},
    onRetry: {}
  )
}
