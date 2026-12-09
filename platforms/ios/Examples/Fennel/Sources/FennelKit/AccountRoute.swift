// Account: the emitted SettingsPage's model and actions. Each field saves as
// it is committed. The plan and the password open on screens of their own, the
// export in a sheet. Resetting the demo and deleting the account ask first;
// deleting asks for the account's address to be typed.

import PolymorphTokens
import PolymorphUI
import SwiftUI

struct AccountRoute: View {
  @Environment(AppModel.self) private var app
  @State private var nameError: String?
  @State private var emailError: String?
  @State private var resetting = false
  @State private var deleting = false

  var body: some View {
    if let account = app.store.account {
      AccountView(model: model(account), actions: actions(account))
    }
  }

  private func model(_ account: Account) -> AccountModel {
    let words = app.words.account
    let store = app.store
    let appearance = store.state.appearance
    let plan = store.plan(of: account)
    return AccountModel(
      loadStatus: .ready, words: words,
      name: account.name, nameError: nameError,
      email: account.email, emailError: emailError,
      role: account.role, businessName: account.business.name,
      country: account.business.country,
      countries: store.catalog.countries.map {
        .option(PMSelectOption(value: $0.code, label: $0.name))
      },
      currency: account.business.currency.rawValue,
      currencies: Currency.allCases.map {
        .option(PMSelectOption(value: $0.rawValue, label: $0.rawValue))
      },
      terms: String(account.business.terms),
      termsOptions: [7, 14, 30, 45, 60].map {
        .option(PMSelectOption(value: String($0), label: app.words.terms($0)))
      },
      invites: account.invites,
      reminders: account.plan != .free && account.preferences.reminders,
      remindersLocked: account.plan == .free,
      remindersDescription: account.plan == .free
        ? words.remindersLocked : words.remindersDescription,
      weekly: account.preferences.weeklySummary,
      planLine: words.on(plan.name),
      passwordDescription: account.secret == nil
        ? words.passwordProvider : words.passwordDescription,
      passwordAction: account.secret == nil ? words.addPassword : words.changePassword,
      mode: appearance.mode.rawValue,
      modes: [
        PMSegmentedControlOption(value: Mode.light.rawValue, label: words.light),
        PMSegmentedControlOption(value: Mode.dark.rawValue, label: words.dark),
        PMSegmentedControlOption(value: Mode.system.rawValue, label: words.device),
      ],
      pairing: appearance.pairing,
      pairings: PMTheme.catalogue.map { theme in
        .option(
          PMSelectOption(
            value: AppModel.key(theme),
            label: "\(theme.system.capitalized) · \(theme.palette.capitalized)"))
      },
      density: appearance.density.rawValue,
      densities: Density.allCases.map {
        .option(PMSelectOption(value: $0.rawValue, label: words.densities[$0] ?? ""))
      },
      resetting: resetting,
      signedInAs: words.signedIn(account.email),
      deleting: deleting,
      confirmWith: account.email,
      confirmWithLabel: words.confirmWith(account.email),
      cancel: words.cancel)
  }

  private func actions(_ account: Account) -> AccountActions {
    let words = app.words.account
    let store = app.store
    let saved = { app.announce(words.saved, tone: .success, seconds: 2) }
    return AccountActions(
      onNameCommit: { value in
        let name = Check.trimmed(value)
        guard !name.isEmpty else {
          nameError = words.nameMissing
          return
        }
        nameError = nil
        store.change { $0.name = name }
        saved()
      },
      onEmailCommit: { value in
        let email = Check.normalEmail(value)
        if !Check.isEmail(email) {
          emailError = words.emailInvalid
        } else if store.account(email: email).map({ $0.id != account.id }) ?? false {
          emailError = words.emailTaken
        } else {
          emailError = nil
          store.change { $0.email = email }
          saved()
        }
      },
      onRoleCommit: { value in
        store.change { $0.role = Check.trimmed(value) }
        saved()
      },
      onBusinessNameCommit: { value in
        store.change { $0.business.name = Check.trimmed(value) }
        saved()
      },
      onCountryChange: { code in
        guard let code else { return }
        store.change { $0.business.country = code }
      },
      onCurrencyChange: { value in
        guard let value, let currency = Currency(rawValue: value) else { return }
        store.change { $0.business.currency = currency }
      },
      onTermsChange: { value in
        guard let value, let days = Int(value) else { return }
        store.change { $0.business.terms = days }
      },
      onInvitesChange: { invites in store.change { $0.invites = invites } },
      validateInvite: { text in
        if !Check.isEmail(text) { return app.words.setup.emailInvalid }
        if Check.normalEmail(text) == account.email { return app.words.setup.emailOwn }
        return nil
      },
      removeInvite: { app.words.setup.remove($0) },
      onRemindersChange: { on in store.change { $0.preferences.reminders = on } },
      onWeeklyChange: { on in store.change { $0.preferences.weeklySummary = on } },
      onPlan: { app.router.open(.plan) },
      onPassword: { app.router.open(.password) },
      onModeChange: { value in
        store.state.appearance.mode = Mode(rawValue: value) ?? .system
      },
      onPairingChange: { value in
        if let value { store.state.appearance.pairing = value }
      },
      onDensityChange: { value in
        store.state.appearance.density = value.flatMap(Density.init(rawValue:)) ?? .system
      },
      onTour: { app.startTour() },
      onExport: { app.router.sheet = .export },
      onSample: {
        store.loadSamples()
        app.announce(words.sampleDone, tone: .success)
      },
      onResettingChange: { resetting = $0 },
      onReset: {
        resetting = false
        store.reset()
        app.router.home()
        app.router.entry = []
        app.inSetup = false
        app.announce(words.resetDone, tone: .success)
      },
      onSignOut: { app.signOut() },
      onDeletingChange: { deleting = $0 },
      onDelete: {
        deleting = false
        store.deleteAccount()
        app.router.home()
        app.router.entry = []
        app.announce(words.deleted)
      })
  }
}

/// Every invoice as CSV, to copy.
struct ExportScreen: View {
  @Environment(AppModel.self) private var app

  var body: some View {
    let words = app.words.account
    let csv = app.store.csv()
    let empty = app.store.account?.invoices.isEmpty ?? true
    PMFormPage(
      loadStatus: .ready, title: words.exportTitle,
      actions: {
        PMButton(
          label: app.words.common.close, appearance: .outlineNeutral,
          onClick: { app.router.sheet = nil })
      },
      description: words.exportDescription
    ) {
      if empty {
        PMEmptyState(title: words.exportEmpty, icon: .document)
      } else {
        PMCodeBlock(
          csv, language: "csv", label: words.exportTitle, copyable: true, copyLabel: words.copy,
          copiedLabel: app.words.common.copied)
      }
    }
  }
}
