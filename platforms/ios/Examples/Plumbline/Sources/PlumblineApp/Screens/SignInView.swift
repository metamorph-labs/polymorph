// Emitted from a screen spec (`polymorph-screen/1`): `SignInView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `SignInView` shows. `loadStatus` says which of the four load states it is in.
struct SignInModel {
  var loadStatus: PMLoadStatus
  /// The screen's words, from `Words.SignIn`.
  var words: SignInWords
  /// The product's name, which the badge over the title shows.
  var brand: String
  /// The climbing revenue picture, by its name in the asset catalog.
  var picture: String
  /// One card for each stand-in account: the name, then the title.
  var accounts: [PMChoiceCardOption]
  /// The account chosen, by its person's id.
  var account: String
  /// Continue as the account chosen, by its first name.
  var submitLabel: String
}

/// The code the app supplies to `SignInView`, one closure per action.
struct SignInActions {
  let onAccountChange: @MainActor (String) -> Void
  /// Signs in as the account chosen.
  let onSubmit: @MainActor () -> Void
}

/// Plumbline's sign-in: the three stand-in accounts on Corvane's sales team, with the climbing
/// revenue picture beside them.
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
            props: .init(variant: .solid, tone: .accent, icon: .ledger, children: model.brand)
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
        layout: .illustrated,
        illustration: AnyView(
          PMImage(props: .init(src: model.picture, alt: model.words.art, fit: .cover))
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
                      label: model.words.accounts,
                      value: model.account,
                      onChange: actions.onAccountChange,
                      columns: .columns1
                    )
                  )
                  PMButton(
                    props: .init(
                      label: model.submitLabel,
                      appearance: .solidAccent,
                      icon: .signin,
                      type: .submit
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
