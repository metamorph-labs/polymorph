// Sign-in: the emitted AuthPage's model and actions (`Screens/sign-in.json`).
// It offers the three stand-in accounts; nothing is sent anywhere.

import PolymorphUI
import SwiftUI

/// The sign-in screen's fixed words.
struct SignInWords {
  var title = Words.SignIn.title
  var description = Words.SignIn.description
  var accounts = Words.SignIn.accounts
  var footer = Words.SignIn.footer
  var art = Words.SignIn.art
}

struct SignInRoute: View {
  @Environment(AppModel.self) private var app
  @State private var account = "mara"

  var body: some View {
    let chosen = app.state.person(account)
    SignInView(
      model: SignInModel(
        loadStatus: .ready, words: SignInWords(), brand: Words.Shell.brand, picture: "climb",
        accounts: app.accounts.map {
          PMChoiceCardOption(value: $0.id, label: $0.name, description: $0.title, icon: .user)
        },
        account: account, submitLabel: Words.SignIn.submit(chosen?.first ?? "")),
      actions: SignInActions(
        onAccountChange: { account = $0 },
        onSubmit: { app.signIn(account) }))
  }
}
