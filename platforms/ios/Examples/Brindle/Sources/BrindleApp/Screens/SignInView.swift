// Emitted from a screen spec (`polymorph-screen/1`): `SignInView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `SignInView` shows. `loadStatus` says which of the four load states it is in.
struct SignInModel {
  var loadStatus: PMLoadStatus
  /// The stand-in accounts: each person's name, and what their account shows.
  var accounts: [PMChoiceCardOption]
  /// The account chosen, by its person's id.
  var account: String
  /// The drawing of pages, by its name in the asset catalog.
  var picture: String
}

/// The code the app supplies to `SignInView`, one closure per action.
struct SignInActions {
  let onAccountChange: @MainActor (String) -> Void
  /// Signs in as the account chosen.
  let onSubmit: @MainActor () -> Void
}

/// Brindle's sign-in: one of three stand-in accounts, beside the drawing of pages in a tree.
@MainActor
struct SignInView: View {
  let model: SignInModel
  let actions: SignInActions

  var body: some View {
    PMAuthPage(
      props: .init(
        loadStatus: model.loadStatus,
        title: "Open the Marlow wiki",
        onSubmit: actions.onSubmit,
        footer: AnyView(
          PMText(
            props: .init(
              size: .sm,
              tone: .secondary,
              children: AnyView(
                Text(
                  verbatim: "Nothing here leaves your phone. Reset the demo data in Settings whenever you like."
                )
              )
            )
          )
        ),
        description: AnyView(
          Text(
            verbatim: "Brindle is where Marlow Transit writes things down. This is a demo, so pick who to be."
          )
        ),
        layout: .illustrated,
        illustration: AnyView(
          PMImage(
            props: .init(
              src: model.picture,
              alt: "A drawing of pages in a tree, one of them open with lines of writing on it.",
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
                      label: "Who are you today?",
                      value: model.account,
                      onChange: actions.onAccountChange
                    )
                  )
                  PMButton(props: .init(label: "Open the wiki", icon: .signin, type: .submit))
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
