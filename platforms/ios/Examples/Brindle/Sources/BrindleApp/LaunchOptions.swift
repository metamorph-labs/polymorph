// What a launch can ask for, so a check can open the app on one screen
// without walking to it: signed in, on a named screen, under a pairing and a
// mode, with every data screen held in one load state.
// `xcrun simctl launch <device> dev.polymorph.examples.brindle -brindle.screen
// page -brindle.id eng-incident -brindle.pairing terminal_petrol` reads them
// as defaults. A launch with none of them is the app as a person opens it.

import Foundation

struct LaunchOptions: Equatable, Sendable {
  /// `home`, `spaces`, `space`, `page`, `edit`, `new-page`, `history`, `search`,
  /// `changes`, `more`, `people`, `person`, `templates`, `archive`, `help` or
  /// `settings`.
  var screen: String?
  /// The record `space`, `page`, `edit`, `history` and `person` open; one that
  /// does not exist shows the missing state.
  var id: String?
  /// The account signed in: `priya`, `tomas` or `ines`. A named screen signs in as Priya.
  var account: String?
  var pairing: String?
  var mode: Mode?
  /// `loading`, `empty` or `failed`: the state every data screen shows.
  var state: String?
  /// What `search` searches for.
  var query: String?
  /// Starts from the seed, with no session from an earlier launch.
  var fresh = false

  init(defaults: UserDefaults = .standard) {
    screen = defaults.string(forKey: "brindle.screen")
    id = defaults.string(forKey: "brindle.id")
    account = defaults.string(forKey: "brindle.account")
    pairing = defaults.string(forKey: "brindle.pairing")
    mode = defaults.string(forKey: "brindle.mode").flatMap(Mode.init(rawValue:))
    state = defaults.string(forKey: "brindle.state")
    query = defaults.string(forKey: "brindle.query")
    fresh = defaults.bool(forKey: "brindle.fresh")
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
    if let pairing { app.pairing = pairing }
    if let mode { app.mode = mode }
    switch state {
    case "loading": app.forced = .loading
    case "empty": app.forced = .empty
    case "failed": app.forced = .failed(message: Words.failure)
    default: break
    }
    if let account {
      app.signIn(account)
    } else if screen != nil, app.me == nil {
      app.signIn("priya")
    }
    guard let screen else { return }
    let router = app.router
    switch screen {
    case "home": router.show(.home)
    case "spaces": router.show(.spaces)
    case "space":
      router.show(.spaces)
      router.open(.space(id ?? "engineering"))
    case "page":
      router.show(.home)
      router.open(.page(id ?? "eng-incident"))
    case "edit":
      router.show(.home)
      router.open(.page(id ?? "eng-incident"))
      router.editor = EditRequest(pageId: id ?? "eng-incident")
    case "new-page":
      router.show(.home)
      router.newPage = NewPageRequest(spaceId: app.prefs.homeSpace)
    case "history":
      router.show(.home)
      router.open(.page(id ?? "eng-incident"))
      router.open(.history(id ?? "eng-incident"))
    case "search":
      router.show(.search)
      if let query { app.search.text = query }
    case "changes": router.show(.changes)
    case "more": router.show(.more)
    case "people":
      router.show(.more)
      router.open(.people)
    case "person":
      router.show(.more)
      router.open(.people)
      router.open(.person(id ?? "tomas"))
    case "templates":
      router.show(.more)
      router.open(.templates)
    case "archive":
      router.show(.more)
      router.open(.archive)
    case "help":
      router.show(.more)
      router.open(.help)
    case "settings":
      router.show(.more)
      router.open(.settings)
    default: break
    }
  }
}
