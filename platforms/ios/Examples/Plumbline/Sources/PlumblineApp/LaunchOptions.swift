// What a launch can ask for, so a check can open the app on one screen
// without walking to it: signed in, on a named screen, under a pairing and a
// mode, with every data screen held in one load state.
// `xcrun simctl launch <device> dev.polymorph.examples.plumbline
// -plumbline.screen deal -plumbline.id d-1001` reads them as defaults. A
// launch with none of them is the app as a person opens it.

import Foundation

struct LaunchOptions: Equatable, Sendable {
  /// `overview`, `pipeline`, `list`, `deal`, `new-deal`, `win`, `lose`, `forecast`, `accounts`,
  /// `account`, `team`, `quotas`, `settings` or `search`.
  var screen: String?
  /// The deal `deal`, `win` and `lose` open, or the account `account` opens. An id no record has
  /// opens the missing record.
  var id: String?
  /// The account signed in: `mara`, `tobias` or `priya`. A named screen signs in as Mara.
  var account: String?
  /// A catalogue pairing as `system_palette`.
  var pairing: String?
  var mode: Mode?
  /// `loading`, `empty` or `failed`: the state every data screen shows.
  var state: String?
  /// What `search` searches for.
  var query: String?
  /// Starts from the seed, with nothing an earlier launch kept.
  var fresh = false

  init(defaults: UserDefaults = .standard) {
    screen = defaults.string(forKey: "plumbline.screen")
    id = defaults.string(forKey: "plumbline.id")
    account = defaults.string(forKey: "plumbline.account")
    pairing = defaults.string(forKey: "plumbline.pairing")
    mode = defaults.string(forKey: "plumbline.mode").flatMap(Mode.init(rawValue:))
    state = defaults.string(forKey: "plumbline.state")
    query = defaults.string(forKey: "plumbline.query")
    fresh = defaults.bool(forKey: "plumbline.fresh")
  }

  init(screen: String? = nil, id: String? = nil, account: String? = nil, state: String? = nil) {
    self.screen = screen
    self.id = id
    self.account = account
    self.state = state
  }

  /// Puts the app where the options say.
  @MainActor
  func apply(to app: AppModel) {
    if let pairing { app.dispatch(.settings { $0.pairing = pairing }) }
    if let mode { app.dispatch(.settings { $0.mode = mode }) }
    switch state {
    case "loading": app.forced = .loading
    case "empty": app.forced = .empty
    case "failed": app.forced = .failed(message: Words.Common.failed)
    default: break
    }
    if let account {
      app.signIn(account)
    } else if screen != nil, app.state.accountId == nil {
      app.signIn("mara")
    }
    if let query { app.searchQuery = query }
    guard let screen else { return }
    let router = app.router
    let deal = id ?? "d-1001"
    switch screen {
    case "overview": router.show(.overview)
    case "pipeline":
      router.show(.pipeline)
      app.dispatch(.pipeline { $0.layout = .board })
    case "list":
      router.show(.pipeline)
      app.dispatch(.pipeline { $0.layout = .table })
    case "deal", "win", "lose":
      router.show(.pipeline)
      router.open(.deal(deal))
      if screen == "win" { app.overlay = .win(deal) }
      if screen == "lose" { app.overlay = .lose(deal) }
    case "new-deal":
      router.show(.pipeline)
      app.overlay = .form(dealId: nil)
    case "forecast": router.show(.forecast)
    case "accounts": router.show(.accounts)
    case "account":
      router.show(.accounts)
      router.open(.account(id ?? "a-01"))
    case "team": router.show(.team)
    case "quotas":
      router.show(.team)
      app.editingQuotas = true
    case "settings":
      router.show(.overview)
      router.open(.settings)
    case "search":
      router.show(.overview)
      router.open(.search)
    default: break
    }
  }
}
