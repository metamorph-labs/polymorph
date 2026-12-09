// Emitted from a screen spec (`polymorph-screen/1`): `SpacesView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `SpacesView` shows. `loadStatus` says which of the four load states it is in.
struct SpacesModel {
  var loadStatus: PMLoadStatus
  var spaces: [SpaceRow]
  var emptyState: PMEmptyStateProps
  var refreshing: Bool
}

/// The code the app supplies to `SpacesView`, one closure per action.
struct SpacesActions {
  /// Opens a space's tree.
  let onOpen: @MainActor (String) -> Void
  let onNewPage: @MainActor () -> Void
  let onRetry: @MainActor () -> Void
  let onRefresh: @MainActor () -> Void
}

/// Every space of the wiki, with what it is for and how many pages it holds, opening its tree.
@MainActor
struct SpacesView: View {
  let model: SpacesModel
  let actions: SpacesActions

  var body: some View {
    PMListPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: "Spaces",
        emptyState: model.emptyState,
        description: "Each space holds one subject's pages, in one tree.",
        actions: AnyView(
          PMButton(props: .init(label: "New page", icon: .add, onClick: actions.onNewPage))
        ),
        onRefresh: actions.onRefresh,
        refreshing: model.refreshing,
        children: AnyView(
          PMList(
            props: .init(
              label: "Spaces",
              children: AnyView(
                ForEach(model.spaces, id: \.id) { space in
                  PMList.Item(
                    props: .init(
                      title: space.name,
                      description: space.summary,
                      meta: space.count,
                      onSelect: { actions.onOpen(space.id) },
                      leading: AnyView(PMIcon(props: .init(name: space.icon)))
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

extension SpacesActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onOpen: { _ in },
    onNewPage: {},
    onRetry: {},
    onRefresh: {}
  )
}
