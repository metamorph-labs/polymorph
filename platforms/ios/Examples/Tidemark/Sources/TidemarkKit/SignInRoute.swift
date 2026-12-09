// Sign in: one of three stand-in accounts on Ferrule's growth team, the
// emitted page's model and actions (`Screens/sign-in.json`). Nothing is sent
// anywhere; signing in only changes the state, and the frame follows.

import PolymorphUI
import SwiftUI

/// The sign-in page's words.
struct SignInWords {
  var brand = Words.Shell.brand
  var title = Words.SignIn.title
  var description = AppWords.signInDescription
  var accounts = Words.SignIn.accounts
  var footer = Words.SignIn.footer
  var art = Words.SignIn.art
}

struct SignInRoute: View {
  @Environment(Tidemark.self) private var app
  @State private var chosen = Catalog.people[0].id
  @Environment(\.colorScheme) private var scheme

  var body: some View {
    let person = Catalog.person(chosen) ?? Catalog.people[0]
    SignInView(
      model: SignInModel(
        loadStatus: .ready, words: SignInWords(),
        accounts: Catalog.people.map {
          PMChoiceCardOption(value: $0.id, label: $0.name, description: $0.title, icon: .user)
        },
        chosen: person.id, submitLabel: Words.SignIn.submit(person.first)),
      actions: SignInActions(
        onChoose: { chosen = $0 },
        onSubmit: { app.signIn(person.id) })
    )
    .environment(\.pmImageLoader, TidePicture.loader(app.theme, dark: scheme == .dark))
  }
}
