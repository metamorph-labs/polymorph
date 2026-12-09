// Emitted from a screen spec (`polymorph-screen/1`): `PeopleView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `PeopleView` shows. `loadStatus` says which of the four load states it is in.
struct PeopleModel {
  var loadStatus: PMLoadStatus
  var query: String
  var team: String?
  var teamOptions: [PMSelectOptionEntry]
  var isFiltered: Bool
  var resultCount: PMFilterResultCount
  var people: [PersonRow]
  var emptyState: PMEmptyStateProps
  var refreshing: Bool
}

/// The code the app supplies to `PeopleView`, one closure per action.
struct PeopleActions {
  let onQueryChange: @MainActor (String) -> Void
  let onTeamChange: @MainActor (String?) -> Void
  let onClearFilters: @MainActor () -> Void
  /// Opens the person's profile.
  let onOpen: @MainActor (String) -> Void
  let onRetry: @MainActor () -> Void
  let onRefresh: @MainActor () -> Void
}

/// Everyone at Marlow Transit, found by name, role or team, opening their profile.
@MainActor
struct PeopleView: View {
  let model: PeopleModel
  let actions: PeopleActions

  var body: some View {
    PMListPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: "People",
        emptyState: model.emptyState,
        description: "Everyone at Marlow Transit, and what they have written.",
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
                    placeholder: "Name, role or team",
                    ariaLabel: "Find a person"
                  )
                )
              ),
              resultCount: model.resultCount,
              children: AnyView(
                PMSelect(
                  props: .init(
                    options: model.teamOptions,
                    value: model.team,
                    onChange: actions.onTeamChange,
                    ariaLabel: "Team"
                  )
                )
              )
            )
          )
        ),
        children: AnyView(
          PMList(
            props: .init(
              label: "People",
              children: AnyView(
                ForEach(model.people, id: \.id) { person in
                  PMList.Item(
                    props: .init(
                      title: person.name,
                      description: person.role,
                      meta: person.wrote,
                      onSelect: { actions.onOpen(person.id) },
                      leading: AnyView(PMAvatar(props: .init(name: person.name, size: .md)))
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

extension PeopleActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onQueryChange: { _ in },
    onTeamChange: { _ in },
    onClearFilters: {},
    onOpen: { _ in },
    onRetry: {},
    onRefresh: {}
  )
}
