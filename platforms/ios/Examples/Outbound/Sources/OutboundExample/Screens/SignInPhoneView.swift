// Emitted from a screen spec (`polymorph-screen/1`): `SignInPhoneView`, for iOS. The view is the
// spec's tree and nothing more: it holds no state, calls nothing asynchronous and navigates
// nowhere. The app renders it from a store that owns the model, its tasks and its router, and
// supplies the actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `SignInPhoneView` shows. `loadStatus` says which of the four load states it is in.
struct SignInPhoneModel {
  var loadStatus: PMLoadStatus
  /// The address of the picture that opens the card. It is decoration.
  var picture: String
  /// The number as E.164 text.
  var phone: String
  var phoneError: String?
}

/// The code the app supplies to `SignInPhoneView`, one closure per action.
struct SignInPhoneActions {
  let onPhoneChange: @MainActor (String) -> Void
  let onSendCode: @MainActor () -> Void
  let onMicrosoft: @MainActor () -> Void
  let onGoogle: @MainActor () -> Void
}

/// Outbound's sign-in, first step: a phone number, or one of two providers.
@MainActor
struct SignInPhoneView: View {
  let model: SignInPhoneModel
  let actions: SignInPhoneActions

  var body: some View {
    PMAuthPage(
      props: .init(
        loadStatus: model.loadStatus,
        title: "Sign in to Outbound",
        description: AnyView(Text(verbatim: "Plan the trip. Keep the plan.")),
        children: AnyView(
          PMStack(
            props: .init(
              gap: .s5,
              children: AnyView(
                Group {
                  PMImage(props: .init(src: model.picture, alt: "", aspectRatio: 2, fit: .cover))
                  PMFormField(
                    props: .init(
                      label: "Phone number",
                      error: model.phoneError,
                      required: true,
                      id: "phone",
                      children: AnyView(
                        PMPhoneInput(
                          props: .init(
                            value: model.phone,
                            onChange: actions.onPhoneChange,
                            defaultCountry: "GB"
                          )
                        )
                      )
                    )
                  )
                  PMButton(props: .init(label: "Send code", onClick: actions.onSendCode))
                  PMSeparator(props: .init())
                  PMProviderButton(
                    props: .init(
                      provider: .google,
                      label: "Continue with Google",
                      onClick: actions.onGoogle
                    )
                  )
                  PMProviderButton(
                    props: .init(
                      provider: .microsoft,
                      label: "Continue with Microsoft",
                      onClick: actions.onMicrosoft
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

extension SignInPhoneActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onPhoneChange: { _ in },
    onSendCode: {},
    onMicrosoft: {},
    onGoogle: {}
  )
}
