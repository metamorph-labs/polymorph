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
  let onApple: @MainActor () -> Void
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
        children: AnyView(
          PMStack(
            props: .init(
              children: AnyView(
                Group {
                  PMImage(props: .init(alt: "", aspectRatio: 2, fit: .cover, src: model.picture))
                  PMFormField(
                    props: .init(
                      children: AnyView(
                        PMPhoneInput(
                          props: .init(
                            defaultCountry: "GB",
                            onChange: actions.onPhoneChange,
                            value: model.phone
                          )
                        )
                      ),
                      error: model.phoneError,
                      id: "phone",
                      label: "Phone number",
                      required: true
                    )
                  )
                  PMButton(props: .init(label: "Send code", onClick: actions.onSendCode))
                  PMSeparator(props: .init())
                  PMList(
                    props: .init(
                      children: AnyView(
                        Group {
                          PMList.Item(
                            props: .init(onSelect: actions.onApple, title: "Continue with Apple")
                          )
                          PMList.Item(
                            props: .init(onSelect: actions.onGoogle, title: "Continue with Google")
                          )
                        }
                      ),
                      label: "Other ways to sign in"
                    )
                  )
                }
              ),
              gap: .s5
            )
          )
        ),
        description: AnyView(Text(verbatim: "Plan the trip. Keep the plan.")),
        title: "Sign in to Outbound"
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
    onApple: {},
    onGoogle: {}
  )
}
