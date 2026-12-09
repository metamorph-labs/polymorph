// Emitted from a screen spec (`polymorph-screen/1`): `AlertsView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `AlertsView` shows. `loadStatus` says which of the four load states it is in.
struct AlertsModel {
  var loadStatus: PMLoadStatus
  /// The screen's words.
  var words: AlertsWords
  var description: String
  var query: String
  var state: String?
  var states: [PMSelectOptionEntry]
  var filtered: Bool
  var resultCount: PMFilterResultCount
  var rows: [RuleRow]
  var emptyState: PMEmptyStateProps
}

/// The code the app supplies to `AlertsView`, one closure per action.
struct AlertsActions {
  let onQueryChange: @MainActor (String) -> Void
  let onStateChange: @MainActor (String?) -> Void
  let onClear: @MainActor () -> Void
  /// How many rules the filters leave, in words.
  let results: @MainActor (PMFilterResultCount) -> String
  let onOpen: @MainActor (String) -> Void
  let onCreate: @MainActor () -> Void
  /// Loads the screen again after it failed.
  let onRetry: @MainActor () -> Void
}

/// The alert rules that watch the environment shown, with what each reads now; a rule opens to
/// edit.
@MainActor
struct AlertsView: View {
  let model: AlertsModel
  let actions: AlertsActions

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
              label: model.words.create,
              appearance: .solidAccent,
              icon: .add,
              onClick: actions.onCreate
            )
          )
        ),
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
                PMSelect(
                  props: .init(
                    options: model.states,
                    size: .sm,
                    emptyOption: model.words.anyState,
                    value: model.state,
                    onChange: actions.onStateChange,
                    ariaLabel: model.words.state
                  )
                )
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
                      onSelect: { actions.onOpen(row.id) },
                      trailing: AnyView(PMBadge(props: .init(tone: row.tone, children: row.state)))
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

extension AlertsActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onQueryChange: { _ in },
    onStateChange: { _ in },
    onClear: {},
    results: { _ in "" },
    onOpen: { _ in },
    onCreate: {},
    onRetry: {}
  )
}
