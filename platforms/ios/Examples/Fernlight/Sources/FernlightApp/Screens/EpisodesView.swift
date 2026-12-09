// Emitted from a screen spec (`polymorph-screen/1`): `EpisodesView`, for iOS. The view is the
// spec's tree and nothing more: it holds no state, calls nothing asynchronous and navigates
// nowhere. The app renders it from a store that owns the model, its tasks and its router, and
// supplies the actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `EpisodesView` shows. `loadStatus` says which of the four load states it is in.
struct EpisodesModel {
  var loadStatus: PMLoadStatus
  /// The show's line and how many episodes are out.
  var description: String
  var refreshing: Bool
  var query: String
  var state: String?
  var stateOptions: [PMSelectOptionEntry]
  var sort: String?
  var sortOptions: [PMSelectOptionEntry]
  var isFiltered: Bool
  var resultCount: PMFilterResultCount
  var filterMessages: PMFilterBarMessages
  var emptyState: PMEmptyStateProps
  var rows: [EpisodeRow]
  /// The number and title, the state, the length, the release and the plays.
  var columns: [PMDataTableColumn<EpisodeRow>]
}

/// The code the app supplies to `EpisodesView`, one closure per action.
struct EpisodesActions {
  /// Opens the form for a new episode.
  let onCreate: @MainActor () -> Void
  let onRetry: @MainActor () -> Void
  let onRefresh: @MainActor () -> Void
  let onQueryChange: @MainActor (String) -> Void
  let onStateChange: @MainActor (String?) -> Void
  let onSortChange: @MainActor (String?) -> Void
  let onClear: @MainActor () -> Void
  let getRowId: @MainActor (EpisodeRow) -> String
  let getRowName: @MainActor (EpisodeRow) -> String
  /// Opens the episode.
  let onRowClick: @MainActor (EpisodeRow) -> Void
}

/// Every episode of Tideline Postcards, searched, filtered by state and sorted; a row opens the
/// episode.
@MainActor
struct EpisodesView: View {
  let model: EpisodesModel
  let actions: EpisodesActions

  var body: some View {
    PMListPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: "Episodes",
        emptyState: model.emptyState,
        description: model.description,
        actions: AnyView(
          PMButton(props: .init(label: "New episode", icon: .add, onClick: actions.onCreate))
        ),
        onRefresh: actions.onRefresh,
        refreshing: model.refreshing,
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
                    placeholder: "Search titles, summaries and guests",
                    ariaLabel: "Search the episodes"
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
                      options: model.stateOptions,
                      value: model.state,
                      onChange: actions.onStateChange,
                      ariaLabel: "State"
                    )
                  )
                  PMSelect(
                    props: .init(
                      options: model.sortOptions,
                      value: model.sort,
                      onChange: actions.onSortChange,
                      ariaLabel: "Sort"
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
              emptyState: nil,
              label: "Episodes",
              getRowName: actions.getRowName,
              onRowClick: actions.onRowClick
            )
          )
        )
      )
    )
  }
}

extension EpisodesActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onCreate: {},
    onRetry: {},
    onRefresh: {},
    onQueryChange: { _ in },
    onStateChange: { _ in },
    onSortChange: { _ in },
    onClear: {},
    getRowId: { _ in "" },
    getRowName: { _ in "" },
    onRowClick: { _ in }
  )
}
