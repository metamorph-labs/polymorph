// Emitted from a screen spec (`polymorph-screen/1`): `SignInView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `SignInView` shows. `loadStatus` says which of the four load states it is in.
struct SignInModel {
  var loadStatus: PMLoadStatus
  /// The stand-in accounts: each person's name and role.
  var accounts: [PMChoiceCardOption]
  /// The account chosen, by its person's id.
  var account: String
  /// The cairn picture, by its name in the asset catalog.
  var picture: String
}

/// The code the app supplies to `SignInView`, one closure per action.
struct SignInActions {
  let onAccountChange: @MainActor (String) -> Void
  /// Signs in as the account chosen.
  let onSubmit: @MainActor () -> Void
}

/// Cairn's sign-in: one of three stand-in accounts, beside the cairn picture.
@MainActor
struct SignInView: View {
  let model: SignInModel
  let actions: SignInActions

  var body: some View {
    PMAuthPage(
      props: .init(
        loadStatus: model.loadStatus,
        title: "Welcome to Cairn",
        onSubmit: actions.onSubmit,
        footer: AnyView(
          PMText(
            props: .init(
              size: .sm,
              tone: .secondary,
              children: AnyView(
                Text(verbatim: "Fernhill Labs is a made-up company. Its issues are not.")
              )
            )
          )
        ),
        description: AnyView(
          Text(verbatim: "Choose who to be. These are stand-in accounts: nothing is sent anywhere.")
        ),
        layout: .illustrated,
        illustration: AnyView(
          PMImage(
            props: .init(
              src: model.picture,
              alt: "A cairn of five flat stones beside a path that climbs a hill",
              fit: .cover
            )
          )
        ),
        children: AnyView(
          PMStack(
            props: .init(
              gap: .s5,
              children: AnyView(
                Group {
                  PMChoiceCard(
                    props: .init(
                      options: model.accounts,
                      label: "Account",
                      value: model.account,
                      onChange: actions.onAccountChange
                    )
                  )
                  PMButton(
                    props: .init(
                      label: "Sign in",
                      icon: .signin,
                      type: .submit,
                      onClick: actions.onSubmit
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

extension SignInActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onAccountChange: { _ in },
    onSubmit: {}
  )
}
