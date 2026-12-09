// Emitted from a screen spec (`polymorph-screen/1`): `MoreView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `MoreView` shows. `loadStatus` says which of the four load states it is in.
struct MoreModel {
  var loadStatus: PMLoadStatus
  /// The screen's words.
  var words: MoreWords
  /// The pages the five tabs leave out.
  var pages: [MoreRow]
  var emptyState: PMEmptyStateProps
}

/// The code the app supplies to `MoreView`, one closure per action.
struct MoreActions {
  let onOpen: @MainActor (String) -> Void
  let onRetry: @MainActor () -> Void
}

/// The pages the five tabs leave out: logs, alert rules, access, the audit trail and settings.
@MainActor
struct MoreView: View {
  let model: MoreModel
  let actions: MoreActions

  var body: some View {
    PMListPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: model.words.title,
        emptyState: model.emptyState,
        description: model.words.description,
        children: AnyView(
          PMList(
            props: .init(
              label: model.words.list,
              children: AnyView(
                ForEach(model.pages, id: \.id) { page in
                  PMList.Item(
                    props: .init(
                      title: page.title,
                      description: page.line,
                      onSelect: { actions.onOpen(page.id) },
                      leading: AnyView(PMIcon(props: .init(name: page.icon)))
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
    onOpen: { _ in },
    onRetry: {}
  )
}
