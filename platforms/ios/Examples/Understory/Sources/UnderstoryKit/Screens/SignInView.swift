// Emitted from a screen spec (`polymorph-screen/1`): `SignInView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `SignInView` shows. `loadStatus` says which of the four load states it is in.
struct SignInModel {
  var loadStatus: PMLoadStatus
  var title: String
  var description: String
  var accountsLabel: String
  /// The stand-in accounts, each with how Fern answers that person.
  var accounts: [PMChoiceCardOption]
  /// The account chosen, the first until another is.
  var account: String
  var scriptedTitle: String
  var scripted: String
  var continueLabel: String
  var footer: String
  /// The address of the picture of the forest floor.
  var art: String
  var artAlt: String
}

/// The code the app supplies to `SignInView`, one closure per action.
struct SignInActions {
  let onAccountChange: @MainActor (String) -> Void
  /// Signs in as the chosen account.
  let onContinue: @MainActor () -> Void
}

/// The way in: one of the three stand-in accounts, the note that Fern follows a script, and
/// Continue.
@MainActor
struct SignInView: View {
  let model: SignInModel
  let actions: SignInActions

  var body: some View {
    PMAuthPage(
      props: .init(
        loadStatus: model.loadStatus,
        title: model.title,
        onSubmit: actions.onContinue,
        footer: AnyView(
          PMText(
            props: .init(
              size: .sm,
              tone: .secondary,
              children: AnyView(Text(verbatim: model.footer))
            )
          )
        ),
        description: AnyView(Text(verbatim: model.description)),
        layout: .illustrated,
        illustration: AnyView(
          PMImage(props: .init(src: model.art, alt: model.artAlt, aspectRatio: 1.3333, fit: .cover))
        ),
        children: AnyView(
          Group {
            PMChoiceCard(
              props: .init(
                options: model.accounts,
                label: model.accountsLabel,
                value: model.account,
                onChange: actions.onAccountChange
              )
            )
            PMAlert(
              props: .init(
                tone: .info,
                title: model.scriptedTitle,
                children: AnyView(Text(verbatim: model.scripted))
              )
            )
            PMButton(
              props: .init(label: model.continueLabel, appearance: .solidAccent, type: .submit)
            )
          }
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
    onContinue: {}
  )
}
