// Emitted from a screen spec (`polymorph-screen/1`): `AlbumsView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `AlbumsView` shows. `loadStatus` says which of the four load states it is in.
struct AlbumsModel {
  var loadStatus: PMLoadStatus
  var albums: [AlbumRow]
  var emptyState: PMEmptyStateProps
  var refreshing: Bool
}

/// The code the app supplies to `AlbumsView`, one closure per action.
struct AlbumsActions {
  /// Opens an album.
  let onOpen: @MainActor (String) -> Void
  /// Opens the form for a new album.
  let onCreate: @MainActor () -> Void
  let onRetry: @MainActor () -> Void
  let onRefresh: @MainActor () -> Void
}

/// Every album of the studio with its cover, what belongs in it and how many pictures it holds,
/// opening the album.
@MainActor
struct AlbumsView: View {
  let model: AlbumsModel
  let actions: AlbumsActions

  var body: some View {
    PMListPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: "Albums",
        emptyState: model.emptyState,
        description: "Pictures that belong together. A picture lives in one album, or in none.",
        actions: AnyView(
          PMButton(props: .init(label: "New album", icon: .add, onClick: actions.onCreate))
        ),
        onRefresh: actions.onRefresh,
        refreshing: model.refreshing,
        children: AnyView(
          PMList(
            props: .init(
              label: "Albums",
              children: AnyView(
                ForEach(model.albums, id: \.id) { album in
                  PMList.Item(
                    props: .init(
                      title: album.name,
                      description: album.description,
                      meta: album.count,
                      onSelect: { actions.onOpen(album.id) },
                      leading: AnyView(
                        PMImage(
                          props: .init(
                            src: album.cover,
                            alt: "",
                            width: 56,
                            height: 56,
                            fit: .cover
                          )
                        )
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

extension AlbumsActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onOpen: { _ in },
    onCreate: {},
    onRetry: {},
    onRefresh: {}
  )
}
