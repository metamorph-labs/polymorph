// Emitted from a screen spec (`polymorph-screen/1`): `NotYoursView`, for iOS. The view is the
// spec's tree and nothing more: it holds no state, calls nothing asynchronous and navigates
// nowhere. The app renders it from a store that owns the model, its tasks and its router, and
// supplies the actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `NotYoursView` shows. `loadStatus` says which of the four load states it is in.
struct NotYoursModel {
  var loadStatus: PMLoadStatus
  /// The page's words.
  var words: NotYoursWords
  /// The page asked for, by its name.
  var page: String
  /// Which roles the page is kept for.
  var body: String
}

/// The code the app supplies to `NotYoursView`, one closure per action.
struct NotYoursActions {
  let onToday: @MainActor () -> Void
}

/// What a page the role does not have shows in its place: whose page it is, and the way back to
/// today.
@MainActor
struct NotYoursView: View {
  let model: NotYoursModel
  let actions: NotYoursActions

  var body: some View {
    PMDetailPage(
      props: .init(
        loadStatus: model.loadStatus,
        title: model.page,
        children: AnyView(
          PMEmptyState(
            props: .init(
              title: model.words.title,
              icon: .locked,
              description: model.body,
              action: AnyView(
                PMButton(
                  props: .init(label: model.words.action, icon: .home, onClick: actions.onToday)
                )
              )
            )
          )
        )
      )
    )
  }
}

extension NotYoursActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onToday: {}
  )
}
