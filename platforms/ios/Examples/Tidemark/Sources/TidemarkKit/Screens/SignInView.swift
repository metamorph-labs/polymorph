// Emitted from a screen spec (`polymorph-screen/1`): `SignInView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `SignInView` shows. `loadStatus` says which of the four load states it is in.
struct SignInModel {
  var loadStatus: PMLoadStatus
  /// The page's words.
  var words: SignInWords
  /// One card for each stand-in account: the name, then the title.
  var accounts: [PMChoiceCardOption]
  /// The account chosen. The first is chosen at the start.
  var chosen: String
  /// Continue as the chosen person, by first name.
  var submitLabel: String
}

/// The code the app supplies to `SignInView`, one closure per action.
struct SignInActions {
  let onChoose: @MainActor (String) -> Void
  /// Signs in as the chosen account.
  let onSubmit: @MainActor () -> Void
}

/// Tidemark's way in: the three stand-in accounts on Ferrule's growth team, with the tide picture
/// above them.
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
            props: .init(variant: .solid, tone: .accent, icon: .watch, children: model.words.brand)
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
          PMImage(props: .init(src: "tide", alt: model.words.art, aspectRatio: 1.6, fit: .cover))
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
                      value: model.chosen,
                      onChange: actions.onChoose,
                      columns: .columns1
                    )
                  )
                  PMButton(props: .init(label: model.submitLabel, icon: .signin, type: .submit))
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
    onChoose: { _ in },
    onSubmit: {}
  )
}
