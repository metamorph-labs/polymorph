// Emitted from a screen spec (`polymorph-screen/1`): `MoreView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `MoreView` shows. `loadStatus` says which of the four load states it is in.
struct MoreModel {
  var loadStatus: PMLoadStatus
  /// The page's words.
  var words: MoreWords
  /// The person signed in.
  var name: String
  /// Their name without a title, which the Avatar draws initials from.
  var avatarName: String
  /// Their role and their clinics.
  var detail: String
  /// The places the role has, in order.
  var items: [MoreItem]
}

/// The code the app supplies to `MoreView`, one closure per action.
struct MoreActions {
  /// Pushes the place an item names.
  let onOpen: @MainActor (String) -> Void
}

/// The More tab: who is signed in, then the places past the tab bar that the role has, each pushed
/// on the tab.
@MainActor
struct MoreView: View {
  let model: MoreModel
  let actions: MoreActions

  var body: some View {
    PMListPage(
      props: .init(
        loadStatus: model.loadStatus,
        title: model.words.title,
        emptyState: PMEmptyStateProps(title: model.words.emptyTitle),
        summary: AnyView(
          PMCard(
            props: .init(
              title: model.name,
              description: model.detail,
              leading: AnyView(PMAvatar(props: .init(name: model.avatarName)))
            )
          )
        ),
        children: AnyView(
          PMList(
            props: .init(
              label: model.words.list,
              children: AnyView(
                ForEach(model.items, id: \.id) { item in
                  PMList.Item(
                    props: .init(
                      title: item.title,
                      description: item.description,
                      onSelect: { actions.onOpen(item.id) },
                      leading: AnyView(PMIcon(props: .init(name: item.icon))),
                      trailing: AnyView(PMIcon(props: .init(name: .next)))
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

extension MoreActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onOpen: { _ in }
  )
}
