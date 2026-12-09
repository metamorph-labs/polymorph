// Emitted from a screen spec (`polymorph-screen/1`): `PinView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `PinView` shows. `loadStatus` says which of the four load states it is in.
struct PinModel {
  var loadStatus: PMLoadStatus
  /// The sheet's words.
  var words: PinWords
  /// The PIN every account starts with, while the person still holds it.
  var hint: String?
  var current: String
  var currentError: String?
  var next: String
  var nextError: String?
  var again: String
  var againError: String?
}

/// The code the app supplies to `PinView`, one closure per action.
struct PinActions {
  let onCurrentChange: @MainActor (String) -> Void
  let onNextChange: @MainActor (String) -> Void
  let onAgainChange: @MainActor (String) -> Void
  let onCancel: @MainActor () -> Void
  /// Changes the PIN, or shows what each field refuses.
  let onSubmit: @MainActor () -> Void
}

/// Changing the desk PIN, a sheet over Settings: the current PIN, the new one and the new one
/// again, each refused at its field.
@MainActor
struct PinView: View {
  let model: PinModel
  let actions: PinActions

  var body: some View {
    PMFormPage(
      props: .init(
        loadStatus: model.loadStatus,
        title: model.words.title,
        actions: AnyView(
          Group {
            PMButton(
              props: .init(
                label: model.words.cancel,
                appearance: .ghostNeutral,
                onClick: actions.onCancel
              )
            )
            PMButton(props: .init(label: model.words.save, icon: .key, type: .submit))
          }
        ),
        description: model.hint,
        onSubmit: actions.onSubmit,
        children: AnyView(
          PMCard(
            props: .init(
              children: AnyView(
                PMStack(
                  props: .init(
                    gap: .s5,
                    children: AnyView(
                      Group {
                        PMFormField(
                          props: .init(
                            label: model.words.current,
                            error: model.currentError,
                            required: true,
                            id: "current",
                            children: AnyView(
                              PMPasswordInput(
                                props: .init(
                                  toggleLabel: model.words.show,
                                  value: model.current,
                                  onChange: actions.onCurrentChange,
                                  autoComplete: .currentPassword
                                )
                              )
                            )
                          )
                        )
                        PMFormField(
                          props: .init(
                            label: model.words.next,
                            error: model.nextError,
                            required: true,
                            id: "next",
                            children: AnyView(
                              PMPasswordInput(
                                props: .init(
                                  toggleLabel: model.words.show,
                                  value: model.next,
                                  onChange: actions.onNextChange,
                                  autoComplete: .newPassword
                                )
                              )
                            )
                          )
                        )
                        PMFormField(
                          props: .init(
                            label: model.words.again,
                            error: model.againError,
                            required: true,
                            id: "again",
                            children: AnyView(
                              PMPasswordInput(
                                props: .init(
                                  toggleLabel: model.words.show,
                                  value: model.again,
                                  onChange: actions.onAgainChange,
                                  autoComplete: .newPassword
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
        )
      )
    )
  }
}

extension PinActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onCurrentChange: { _ in },
    onNextChange: { _ in },
    onAgainChange: { _ in },
    onCancel: {},
    onSubmit: {}
  )
}
