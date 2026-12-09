// Access, a token, the new-token form and a token's secret: the emitted
// screens' models and actions. A row opens its token on a page of its own,
// where the web's row menu (show the secret, rotate, revoke) is three
// buttons. Revoking asks first and offers Undo; rotating asks first and
// shows the new secret.

import PolymorphUI
import SwiftUI

struct TokenRow {
  var id: String
  var title: String
  var line: String
  var meta: String
}

/// The commands that install the CLI and sign in, as on the web.
let cliSetup =
  "brew install parcelwise/tap/nightjar\nnightjar login --token \"$NIGHTJAR_TOKEN\"\nnightjar services list --env production"

/// When a token expires, in words.
@MainActor
func expiryText(_ token: Token, _ now: Double) -> String {
  let words = Words.shared.access
  guard let expiresAt = token.expiresAt else { return words.never }
  return expiresAt <= now ? words.expired : words.expiresIn(Format.span(expiresAt - now))
}

struct AccessRoute: View {
  @Environment(AppModel.self) private var app

  var body: some View {
    let store = app.store
    let words = app.words.access
    let now = store.now
    AccessView(
      model: AccessModel(
        loadStatus: app.shown(store.state.tokens.isEmpty ? .empty : .ready, page: "access"),
        words: words,
        tokens: store.state.tokens.map { token in
          TokenRow(
            id: token.id, title: token.name,
            line: words.line(token.prefix, token.scopes.joined(separator: ", ")),
            meta: "\(words.expires) \(expiryText(token, now).lowercased())")
        },
        emptyState: PMEmptyStateProps(
          title: words.emptyTitle, icon: .key, description: words.emptyBody,
          action: AnyView(
            PMButton(label: words.create, appearance: .outlineNeutral, onClick: { app.newToken() }))),
        setup: cliSetup,
        copied: app.words.common.copied),
      actions: AccessActions(
        onOpen: { app.router.open(.token($0)) },
        onCreate: { app.newToken() },
        onRetry: { app.retry() })
    )
    .task { await app.load("access") }
  }
}

struct TokenRoute: View {
  @Environment(AppModel.self) private var app
  let id: String
  @State private var rotating = false
  @State private var revoking = false

  var body: some View {
    Group {
      if let token = app.store.token(id) {
        TokenView(model: model(token), actions: actions(token))
      } else {
        MissingScreen(title: app.words.missing.tokenTitle, description: app.words.missing.tokenBody)
      }
    }
    .task { await app.load("token") }
  }

  private func model(_ token: Token) -> TokenModel {
    let store = app.store
    let words = app.words.access
    let now = store.now
    func fact(_ term: String, _ detail: some View) -> PMDescriptionListItem {
      PMDescriptionListItem(term: term, detail: AnyView(detail))
    }
    return TokenModel(
      loadStatus: app.shown(.ready, page: "token"),
      words: words,
      title: token.name,
      meta: words.line(token.prefix, words.used(
        token.lastUsedAt.map { Format.ago($0, now) } ?? words.neverUsed.lowercased())),
      expired: (token.expiresAt ?? .infinity) <= now,
      scopes: token.scopes,
      facts: [
        fact(words.prefix, PMCode("\(token.prefix)…")),
        fact(words.by, PMText(store.name(of: token.createdById))),
        fact(words.created, PMText(app.format.day(token.createdAt))),
        fact(
          words.lastUsed,
          PMText(token.lastUsedAt.map { Format.ago($0, now) } ?? words.neverUsed)),
        fact(words.expires, PMText(expiryText(token, now))),
      ],
      rotating: rotating,
      rotateTitle: words.rotateTitle(token.name),
      revoking: revoking,
      revokeTitle: words.revokeTitle(token.name),
      cancel: app.words.common.cancel)
  }

  private func actions(_ token: Token) -> TokenActions {
    let store = app.store
    let words = app.words.access
    return TokenActions(
      onReveal: { app.router.sheet = .secret(token.id, .revealed) },
      onRotate: { rotating = true },
      onRevoke: { revoking = true },
      onRotatingChange: { rotating = $0 },
      onConfirmRotate: {
        rotating = false
        store.rotateToken(token.id)
        app.router.sheet = .secret(token.id, .rotated)
      },
      onRevokingChange: { revoking = $0 },
      onConfirmRevoke: {
        revoking = false
        guard let (held, index) = store.revokeToken(token.id) else { return }
        app.router.back()
        app.announce(
          words.revoked(held.name), tone: .success,
          action: PMToastAction(label: app.words.common.undo) {
            store.restoreToken(held, at: index)
            app.announce(words.restored(held.name))
          }, seconds: 6)
      },
      onRetry: { app.retry() })
  }
}

struct NewTokenRoute: View {
  @Environment(AppModel.self) private var app

  var body: some View {
    let words = app.words.access
    let nameFault = app.tokenName.trimmingCharacters(in: .whitespaces).isEmpty
    let scopeFault = app.tokenScopes.isEmpty
    let nameError = app.tokenTried && nameFault ? words.errorName : nil
    let scopesError = app.tokenTried && scopeFault ? words.errorScopes : nil
    NewTokenView(
      model: NewTokenModel(
        loadStatus: .ready,
        words: words,
        hasErrors: nameError != nil || scopesError != nil,
        errors: [
          nameError.map { PMErrorSummaryError(label: $0, fieldId: "token-name") },
          scopesError.map { PMErrorSummaryError(label: $0, fieldId: "token-scopes") },
        ].compactMap { $0 },
        name: app.tokenName,
        nameError: nameError,
        scopes: app.tokenScopes,
        scopeOptions: app.store.catalog.scopes.map {
          PMCheckboxGroupOption(value: $0.value, label: $0.value, description: $0.label)
        },
        scopesError: scopesError,
        expiry: app.tokenExpiry,
        expiries: [
          PMRadioOption(value: "30", label: words.in30),
          PMRadioOption(value: "90", label: words.in90),
          PMRadioOption(value: "never", label: words.never),
        ],
        cancel: app.words.common.cancel),
      actions: NewTokenActions(
        onNameChange: { app.tokenName = $0 },
        onScopesChange: { app.tokenScopes = $0 },
        onExpiryChange: { app.tokenExpiry = $0 },
        onCancel: { app.router.sheet = nil },
        onSubmit: {
          app.tokenTried = true
          guard !nameFault, !scopeFault else { return }
          let id = app.store.createToken(
            name: app.tokenName.trimmingCharacters(in: .whitespaces), scopes: app.tokenScopes,
            days: Double(app.tokenExpiry))
          // The secret replaces the form in the same sheet, shown once.
          app.router.sheet = .secret(id, .created)
        },
        onRetry: { app.retry() }))
  }
}

struct SecretRoute: View {
  @Environment(AppModel.self) private var app
  let id: String
  let reason: SecretReason

  var body: some View {
    let words = app.words.access
    let token = app.store.token(id)
    let name = token?.name ?? ""
    SecretView(
      model: SecretModel(
        loadStatus: token == nil ? .empty : .ready,
        words: words,
        title: reason == .created
          ? words.createdTitle(name)
          : reason == .rotated ? words.rotatedTitle(name) : words.secretTitle(name),
        secret: token?.secret ?? "",
        usage:
          "export NIGHTJAR_TOKEN=\(token.map { "\($0.prefix)…" } ?? "")\nnightjar login --token \"$NIGHTJAR_TOKEN\"\nnightjar whoami",
        copied: app.words.common.copied),
      actions: SecretActions(
        onDone: { app.router.sheet = nil },
        onRetry: { app.retry() }))
  }
}
