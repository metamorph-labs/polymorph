// Emitted from a screen spec (`polymorph-screen/1`): `PasswordView`, for iOS. The view is the
// spec's tree and nothing more: it holds no state, calls nothing asynchronous and navigates
// nowhere. The app renders it from a store that owns the model, its tasks and its router, and
// supplies the actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `PasswordView` shows. `loadStatus` says which of the four load states it is in.
struct PasswordModel {
  var loadStatus: PMLoadStatus
  /// The screen's words.
  var words: ChangePasswordWords
  var title: String
  /// The account has a password to give first.
  var hasPassword: Bool
  var toggleLabel: String
  var current: String
  var currentError: String?
  var next: String
  var nextError: String?
  /// The new password's strength, from 0 to 100.
  var strength: Double
  /// The strength in words.
  var strengthLabel: String
}

/// The code the app supplies to `PasswordView`, one closure per action.
struct PasswordActions {
  let onCurrentChange: @MainActor (String) -> Void
  let onNextChange: @MainActor (String) -> Void
  let onCancel: @MainActor () -> Void
  let onSave: @MainActor () -> Void
}

/// Changing the password: the current one, unless the account signs in with the provider and has
/// none, then the new one with its strength.
@MainActor
struct PasswordView: View {
  let model: PasswordModel
  let actions: PasswordActions

  var body: some View {
    PMFormPage(
      props: .init(
        loadStatus: model.loadStatus,
        title: model.title,
        actions: AnyView(
          PMInline(
            props: .init(
              gap: .s2,
              justify: .end,
              wrap: true,
              children: AnyView(
                Group {
                  PMButton(
                    props: .init(
                      label: model.words.cancel,
                      appearance: .outlineNeutral,
                      onClick: actions.onCancel
                    )
                  )
                  PMButton(props: .init(label: model.title, type: .submit))
                }
              )
            )
          )
        ),
        description: model.words.description,
        onSubmit: actions.onSave,
        children: AnyView(
          PMStack(
            props: .init(
              gap: .s5,
              children: AnyView(
                Group {
                  if model.hasPassword {
                    PMFormField(
                      props: .init(
                        label: model.words.current,
                        error: model.currentError,
                        required: true,
                        children: AnyView(
                          PMPasswordInput(
                            props: .init(
                              toggleLabel: model.toggleLabel,
                              value: model.current,
                              onChange: actions.onCurrentChange,
                              autoComplete: .currentPassword
                            )
                          )
                        )
                      )
                    )
                  }
                  PMFormField(
                    props: .init(
                      label: model.words.next,
                      error: model.nextError,
                      required: true,
                      children: AnyView(
                        PMPasswordInput(
                          props: .init(
                            toggleLabel: model.toggleLabel,
                            value: model.next,
                            onChange: actions.onNextChange,
                            autoComplete: .newPassword
                          )
                        )
                      )
                    )
                  )
                  PMProgress(props: .init(value: model.strength, label: model.strengthLabel))
                }
              )
            )
          )
        )
      )
    )
  }
}

extension PasswordActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onCurrentChange: { _ in },
    onNextChange: { _ in },
    onCancel: {},
    onSave: {}
  )
}
