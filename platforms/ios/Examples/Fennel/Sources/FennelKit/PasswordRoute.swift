// Changing the password: the emitted FormPage's model and actions. An account
// that signs in with the provider has no password, so it adds one.

import PolymorphUI
import SwiftUI

struct PasswordRoute: View {
  @Environment(AppModel.self) private var app
  @State private var current = ""
  @State private var next = ""
  @State private var tried = false

  private var currentError: String? {
    let words = app.words.changePassword
    guard tried, app.store.account?.secret != nil else { return nil }
    if current.isEmpty { return words.currentMissing }
    if !app.store.isPassword(current) { return words.currentWrong }
    return nil
  }

  private var nextError: String? {
    let words = app.words.signUp
    guard tried else { return nil }
    let strength = Password.strength(next)
    if next.isEmpty { return words.passwordMissing }
    if !strength.length { return words.passwordShort }
    if strength.score < 2 { return words.passwordWeak }
    if next == current { return app.words.changePassword.same }
    return nil
  }

  var body: some View {
    let words = app.words.changePassword
    let has = app.store.account?.secret != nil
    let strength = Password.strength(next)
    PasswordView(
      model: PasswordModel(
        loadStatus: .ready, words: words, title: has ? words.title : words.addTitle,
        hasPassword: has, toggleLabel: app.words.password.show,
        current: current, currentError: currentError, next: next, nextError: nextError,
        strength: Double(strength.score) * 25,
        strengthLabel: app.words.password.says(app.words.password.levels[strength.score])),
      actions: PasswordActions(
        onCurrentChange: { current = $0 }, onNextChange: { next = $0 },
        onCancel: { app.router.back() },
        onSave: {
          tried = true
          guard currentError == nil, nextError == nil else { return }
          app.store.setPassword(next)
          app.router.back()
          app.announce(words.changed, tone: .success)
        }))
  }
}
