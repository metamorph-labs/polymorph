// Emitted from a screen spec (`polymorph-screen/1`): `SignInView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `SignInView` shows. `loadStatus` says which of the four load states it is in.
struct SignInModel {
  enum Step: String {
    case phone, code
  }

  var loadStatus: PMLoadStatus
  /// The step shown.
  var step: Step
  /// The picture that opens the card, by its name in the asset catalog. It is decoration.
  var picture: String
  /// The number as E.164 text.
  var phone: String
  var phoneError: String?
  var code: String
  var codeError: String?
}

/// The code the app supplies to `SignInView`, one closure per action.
struct SignInActions {
  /// Sends the code, or checks it.
  let onSubmit: @MainActor () -> Void
  let onPhoneChange: @MainActor (String) -> Void
  let onGoogle: @MainActor () -> Void
  let onMicrosoft: @MainActor () -> Void
  let onCodeChange: @MainActor (String) -> Void
  let onCodeComplete: @MainActor (String) -> Void
  let onBack: @MainActor () -> Void
}

/// Outbound's sign-in: a phone number or one of three providers, then the six-digit code sent to
/// the phone.
@MainActor
struct SignInView: View {
  let model: SignInModel
  let actions: SignInActions

  var body: some View {
    PMAuthPage(
      props: .init(
        loadStatus: model.loadStatus,
        title: "Sign in to Outbound",
        backAction: AnyView(
          Group {
            switch model.step {
            case .code:
              PMButton(
                props: .init(
                  label: "Back",
                  appearance: .ghostNeutral,
                  size: .sm,
                  icon: .back,
                  iconOnly: true,
                  onClick: actions.onBack
                )
              )
            default:
              EmptyView()
            }
          }
        ),
        onSubmit: actions.onSubmit,
        description: AnyView(
          Group {
            switch model.step {
            case .phone:
              Text(verbatim: "Plan the trip. Keep the plan.")
            default:
              EmptyView()
            }
          }
        ),
        children: AnyView(
          PMStack(
            props: .init(
              gap: .s5,
              children: AnyView(
                Group {
                  switch model.step {
                  case .phone:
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
                    PMButton(props: .init(label: "Send code", type: .submit))
                    PMSeparator(props: .init())
                    PMProviderButton(props: .init(provider: .apple, label: "Continue with Apple"))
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
                  case .code:
                    PMFormField(
                      props: .init(
                        label: "Six-digit code",
                        description: "We sent a code to your phone. Any six digits work in this demo.",
                        error: model.codeError,
                        required: true,
                        id: "code",
                        children: AnyView(
                          PMOTPInput(
                            props: .init(
                              length: .length6,
                              value: model.code,
                              onChange: actions.onCodeChange,
                              onComplete: actions.onCodeComplete
                            )
                          )
                        )
                      )
                    )
                    PMButton(props: .init(label: "Verify", type: .submit))
                  }
                }
              )
            )
          )
        )
      )
    )
  }
}

extension SignInActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onSubmit: {},
    onPhoneChange: { _ in },
    onGoogle: {},
    onMicrosoft: {},
    onCodeChange: { _ in },
    onCodeComplete: { _ in },
    onBack: {}
  )
}
