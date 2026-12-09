// Emitted from a screen spec (`polymorph-screen/1`): `GoneView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `GoneView` shows. `loadStatus` says which of the four load states it is in.
struct GoneModel {
  var loadStatus: PMLoadStatus
  /// That the record is gone.
  var title: String
  /// Why, and what follows from it.
  var message: String
  /// The icon of the list it was in.
  var icon: PMIconRole
  /// Back to the list.
  var action: String
}

/// The code the app supplies to `GoneView`, one closure per action.
struct GoneActions {
  /// Closes the sheet.
  let onClose: @MainActor () -> Void
}

/// What a sheet shows for a segment or an annotation that no longer exists: what happened, and the
/// way back to the list.
@MainActor
struct GoneView: View {
  let model: GoneModel
  let actions: GoneActions

  var body: some View {
    PMDetailPage(
      props: .init(
        loadStatus: model.loadStatus,
        title: model.title,
        children: AnyView(
          PMEmptyState(
            props: .init(
              title: model.title,
              icon: model.icon,
              description: model.message,
              action: AnyView(
                PMButton(
                  props: .init(
                    label: model.action,
                    appearance: .softAccent,
                    onClick: actions.onClose
                  )
                )
              )
            )
          )
        )
      )
    )
  }
}

extension GoneActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onClose: {}
  )
}
