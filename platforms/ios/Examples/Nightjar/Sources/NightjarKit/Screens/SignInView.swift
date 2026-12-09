// Emitted from a screen spec (`polymorph-screen/1`): `SignInView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `SignInView` shows. `loadStatus` says which of the four load states it is in.
struct SignInModel {
  var loadStatus: PMLoadStatus
  /// The screen's words.
  var words: SignInWords
  /// The product's name, on the brand mark.
  var product: String
  /// The stand-in account chosen.
  var account: String
  /// One card for each stand-in account.
  var accounts: [PMChoiceCardOption]
  /// The button's words, with the chosen name.
  var submit: String
}

/// The code the app supplies to `SignInView`, one closure per action.
struct SignInActions {
  let onAccountChange: @MainActor (String) -> Void
  /// Signs in as the account chosen.
  let onSubmit: @MainActor () -> Void
}

/// Nightjar's sign-in: a choice of three stand-in accounts and the button that signs in as the one
/// chosen.
@MainActor
struct SignInView: View {
  let model: SignInModel
  let actions: SignInActions

  var body: some View {
    PMAuthPage(
      props: .init(
        loadStatus: model.loadStatus,
        title: model.words.title,
        brand: AnyView(
          PMBadge(
            props: .init(variant: .solid, tone: .accent, icon: .watch, children: model.product)
          )
        ),
        onSubmit: actions.onSubmit,
        footer: AnyView(
          PMText(
            props: .init(
              size: .sm,
              tone: .secondary,
              children: AnyView(Text(verbatim: model.words.footer))
            )
          )
        ),
        description: AnyView(Text(verbatim: model.words.description)),
        children: AnyView(
          PMStack(
            props: .init(
              gap: .s5,
              children: AnyView(
                Group {
                  PMChoiceCard(
                    props: .init(
                      options: model.accounts,
                      label: model.words.accounts,
                      value: model.account,
                      onChange: actions.onAccountChange,
                      columns: .columns1
                    )
                  )
                  PMButton(props: .init(label: model.submit, icon: .signin, type: .submit))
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
