// Emitted from a screen spec (`polymorph-screen/1`): `HomeView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `HomeView` shows. `loadStatus` says which of the four load states it is in.
struct HomeModel {
  var loadStatus: PMLoadStatus
  var items: [Item]
}

/// The code the app supplies to `HomeView`, one closure per action.
struct HomeActions {
  /// Opens the item with this id.
  let onOpen: @MainActor (String) -> Void
  /// Loads the items again after a failure.
  let onRetry: @MainActor () -> Void
}

/// The first destination: the app's items as a list, each opening its own page.
@MainActor
struct HomeView: View {
  let model: HomeModel
  let actions: HomeActions

  var body: some View {
    PMListPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: "Home",
        emptyState: PMEmptyStateProps(title: "Nothing here yet", icon: .inbox),
        children: AnyView(
          PMList(
            props: .init(
              label: "Items",
              children: AnyView(
                ForEach(model.items, id: \.id) { item in
                  PMList.Item(
                    props: .init(
                      title: item.title,
                      description: item.detail,
                      onSelect: { actions.onOpen(item.id) }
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

extension HomeActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onOpen: { _ in },
    onRetry: {}
  )
}
