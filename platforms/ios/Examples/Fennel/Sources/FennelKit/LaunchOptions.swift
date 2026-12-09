// What a launch can ask for, so a check can open the app on one screen
// without walking to it: signed in as a stand-in account, on a named screen,
// under a pairing and a mode, with every data screen held in one load state.
// `xcrun simctl launch <device> dev.polymorph.examples.fennel
// -fennel.screen invoice -fennel.pairing journal_umber` reads as defaults.
// A launch with none of them is the app as a person opens it.

import Foundation
import PolymorphUI

public struct LaunchOptions: Equatable, Sendable {
  /// The screen, one of `LaunchOptions.screens`.
  public var screen: String?
  public var pairing: String?
  public var mode: Mode?
  /// `loading`, `empty` or `failed`: the state every data screen shows.
  public var state: String?
  /// `marta`, the seeded account; `new`, an account made at launch with nothing in it; or
  /// `robin`, the stand-in provider's person.
  public var account: String
  /// Starts from the seed, whatever is stored.
  public var fresh: Bool
  /// The setup step a `setup` screen opens on, from 0.
  public var step: Int

  public static let screens = [
    "welcome", "signUp", "verify", "signIn", "reset", "resetCode", "setup", "checkout", "home",
    "tour", "invoices", "invoice", "overdue", "draft", "newInvoice", "editInvoice", "clients",
    "client", "newClient", "account", "plan", "password", "export", "missing",
  ]

  public init(defaults: UserDefaults = .standard) {
    screen = defaults.string(forKey: "fennel.screen")
    pairing = defaults.string(forKey: "fennel.pairing")
    mode = defaults.string(forKey: "fennel.mode").flatMap(Mode.init(rawValue:))
    state = defaults.string(forKey: "fennel.state")
    account = defaults.string(forKey: "fennel.account") ?? "marta"
    fresh = defaults.bool(forKey: "fennel.fresh")
    step = defaults.integer(forKey: "fennel.step")
  }

  public init(screen: String? = nil, account: String = "marta", fresh: Bool = true, step: Int = 0) {
    self.screen = screen
    self.account = account
    self.fresh = fresh
    self.step = step
  }

  /// The screens before signing in.
  static let entry = ["welcome", "signUp", "verify", "signIn", "reset", "resetCode"]

  /// Puts the app where the options say.
  @MainActor
  public func apply(to app: AppModel) {
    let store = app.store
    if fresh { store.forget() }
    if let pairing { store.state.appearance.pairing = pairing }
    if let mode { store.state.appearance.mode = mode }
    switch state {
    case "loading": app.forced = .loading
    case "empty": app.forced = .empty
    case "failed": app.forced = .failed(message: Words.shared.common.failure)
    default: break
    }
    guard let screen else {
      if store.signedIn, !(store.account?.setup.finished ?? true) { app.inSetup = true }
      return
    }
    // A screen named opens at once: no first load's wait.
    store.loaded = Set(Self.pages)
    if Self.entry.contains(screen) {
      store.signOut()
      openEntry(screen, app)
      return
    }
    signIn(app)
    let router = app.router
    let account = store.account
    let newest = account?.invoices.last
    let late = account?.invoices.first { Ledger.state($0, today: store.today) == .overdue }
    switch screen {
    case "setup":
      store.change { $0.setup.step = step }
      app.inSetup = true
    case "checkout":
      router.sheet = .checkout(.solo, .yearly, fromSetup: false)
    case "home": router.show(.home)
    case "tour":
      router.show(.home)
      app.touring = true
    case "invoices": router.show(.invoices)
    case "invoice", "draft": router.show(.invoices, newest.map { [.invoice($0.id)] } ?? [])
    case "overdue": router.show(.invoices, late.map { [.invoice($0.id)] } ?? [])
    case "newInvoice":
      router.show(.invoices)
      router.sheet = .newInvoice(nil)
    case "editInvoice":
      router.show(.invoices, newest.map { [.invoice($0.id)] } ?? [])
      if let newest { router.sheet = .editInvoice(newest.id) }
    case "clients": router.show(.clients)
    case "client":
      router.show(.clients)
      if let first = account?.clients.first { router.sheet = .client(first.id) }
    case "newClient":
      router.show(.clients)
      router.sheet = .newClient
    case "account": router.show(.account)
    case "plan": router.show(.account, [.plan])
    case "password": router.show(.account, [.password])
    case "export":
      router.show(.account)
      router.sheet = .export
    case "missing": router.show(.invoices, [.invoice("inv-none")])
    default: router.home()
    }
  }

  @MainActor
  private func signIn(_ app: AppModel) {
    let store = app.store
    switch account {
    case "new":
      store.signUp(
        name: "Ana Lima", email: "ana@lima.example", password: "Quiet-River-41", wanted: nil)
      _ = store.verify(store.state.pending?.code ?? "")
      if screen != "setup" {
        store.change { account in
          account.setup = Setup(step: 4, finished: true, pendingPlan: nil)
          account.role = "Translator"
          account.business.name = "Lima Traduções"
        }
      }
    case "robin":
      store.continueWithProvider(
        name: Words.shared.provider.name, email: Words.shared.provider.email, wanted: nil)
    default:
      store.signInDemo()
    }
  }

  @MainActor
  private func openEntry(_ screen: String, _ app: AppModel) {
    let store = app.store
    switch screen {
    case "signUp": app.router.entry = [.signUp]
    case "verify":
      store.signUp(
        name: "Ana Lima", email: "ana@lima.example", password: "Quiet-River-41", wanted: nil)
      app.router.entry = [.signUp, .verify]
    case "signIn": app.router.entry = [.signIn]
    case "reset": app.router.entry = [.signIn, .reset]
    case "resetCode":
      _ = store.startReset(store.catalog.demoEmail)
      app.router.entry = [.signIn, .reset]
    default: app.router.entry = []
    }
  }

  /// Every page that shows a first load.
  static let pages = ["home", "invoices", "invoice", "clients", "plan"]
}
