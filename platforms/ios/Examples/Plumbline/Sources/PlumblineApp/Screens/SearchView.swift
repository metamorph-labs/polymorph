// Emitted from a screen spec (`polymorph-screen/1`): `SearchView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `SearchView` shows. `loadStatus` says which of the four load states it is in.
struct SearchModel {
  var loadStatus: PMLoadStatus
  /// The screen's words, from `Words.Search`.
  var words: SearchWords
  var query: String
  /// Nothing by that name.
  var emptyState: PMEmptyStateProps
  /// What matches, by kind; before a query, the pages and what can be started.
  var groups: [SearchGroup]
}

/// The code the app supplies to `SearchView`, one closure per action.
struct SearchActions {
  let onRetry: @MainActor () -> Void
  let onQueryChange: @MainActor (String) -> Void
  let onOpen: @MainActor (String) -> Void
}

/// The phone's way to the web's command palette: find an open deal or an account by name, go to a
/// page, or start a new deal.
@MainActor
struct SearchView: View {
  let model: SearchModel
  let actions: SearchActions

  var body: some View {
    PMSearchPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: model.words.title,
        search: AnyView(
          PMSearchInput(
            props: .init(
              value: model.query,
              onChange: actions.onQueryChange,
              placeholder: model.words.placeholder,
              ariaLabel: model.words.label
            )
          )
        ),
        searchLabel: model.words.label,
        emptyState: model.emptyState,
        description: model.words.description,
        stickySearch: true,
        children: AnyView(
          PMStack(
            props: .init(
              gap: .s5,
              children: AnyView(
                ForEach(model.groups, id: \.key) { group in
                  PMStack(
                    props: .init(
                      gap: .s2,
                      children: AnyView(
                        Group {
                          PMHeading(props: .init(level: .level3, children: group.title))
                          PMList(
                            props: .init(
                              label: group.title,
                              children: AnyView(
                                ForEach(group.hits, id: \.id) { hit in
                                  PMList.Item(
                                    props: .init(
                                      title: hit.title,
                                      description: hit.detail,
                                      onSelect: { actions.onOpen(hit.id) }
                                    )
                                  )
                                }
                              )
                            )
                          )
                        }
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

extension SearchActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onRetry: {},
    onQueryChange: { _ in },
    onOpen: { _ in }
  )
}
