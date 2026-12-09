// Sign in: the emitted AuthPage's model and actions. The three stand-in
// accounts are the people the catalogue offers as accounts.

import PolymorphUI
import SwiftUI

struct SignInRoute: View {
  @Environment(AppModel.self) private var app
  @State private var account = "imani"

  var body: some View {
    let store = app.store
    let people = store.catalog.people.filter(\.account)
    let chosen = people.first { $0.id == account } ?? people.first
    SignInView(
      model: SignInModel(
        loadStatus: .ready,
        words: app.words.signIn,
        product: store.catalog.product.name,
        account: account,
        accounts: people.map {
          PMChoiceCardOption(value: $0.id, label: store.name(of: $0.id), description: $0.title)
        },
        submit: app.words.signIn.submit(chosen.map { store.name(of: $0.id) } ?? "")),
      actions: SignInActions(
        onAccountChange: { account = $0 },
        onSubmit: { app.signIn(account) }))
  }
}
