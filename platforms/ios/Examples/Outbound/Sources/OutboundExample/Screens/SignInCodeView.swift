// Emitted from a screen spec (`polymorph-screen/1`): `SignInCodeView`, for iOS. The view is the
// spec's tree and nothing more: it holds no state, calls nothing asynchronous and navigates
// nowhere. The app renders it from a store that owns the model, its tasks and its router, and
// supplies the actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `SignInCodeView` shows. `loadStatus` says which of the four load states it is in.
struct SignInCodeModel {
  var loadStatus: PMLoadStatus
  var code: String
  var codeError: String?
}

/// The code the app supplies to `SignInCodeView`, one closure per action.
struct SignInCodeActions {
  let onCodeChange: @MainActor (String) -> Void
  let onCodeComplete: @MainActor (String) -> Void
  let onVerify: @MainActor () -> Void
  let onBack: @MainActor () -> Void
}

/// Outbound's sign-in, second step: the six-digit code sent to the phone.
@MainActor
struct SignInCodeView: View {
  let model: SignInCodeModel
  let actions: SignInCodeActions

  var body: some View {
    PMAuthPage(
      props: .init(
        loadStatus: model.loadStatus,
        backAction: AnyView(
          PMButton(
            props: .init(
              icon: .back,
              iconOnly: true,
              label: "Back",
              onClick: actions.onBack,
              size: .sm,
              appearance: .ghostNeutral
            )
          )
        ),
        brand: AnyView(PMHeading(props: .init(children: "Outbound", level: .level2))),
        children: AnyView(
          PMStack(
            props: .init(
              children: AnyView(
                Group {
                  PMFormField(
                    props: .init(
                      children: AnyView(
                        PMOTPInput(
                          props: .init(
                            length: .length6,
                            onChange: actions.onCodeChange,
                            onComplete: actions.onCodeComplete,
                            value: model.code
                          )
                        )
                      ),
                      description: "We sent a code to your phone. Any six digits work in this demo.",
                      error: model.codeError,
                      id: "code",
                      label: "Six-digit code",
                      required: true
                    )
                  )
                  PMButton(props: .init(label: "Verify", onClick: actions.onVerify))
                }
              ),
              gap: .s5
            )
          )
        ),
        title: "Sign in to Outbound"
      )
    )
  }
}

extension SignInCodeActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onCodeChange: { _ in },
    onCodeComplete: { _ in },
    onVerify: {},
    onBack: {}
  )
}
