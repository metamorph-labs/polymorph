// What a launch can ask for, so a check can open the app on one screen
// without walking to it: signed in, on a named screen, under a pairing and a
// mode, with every data screen held in one load state.
// `xcrun simctl launch <device> dev.polymorph.examples.fernlight
// -fernlight.screen episode -fernlight.id kelp-forest -fernlight.pairing
// terminal_petrol` reads them as defaults. A launch with none of them is the
// app as a person opens it.

import Foundation

struct LaunchOptions: Equatable, Sendable {
  /// `sign-in`, `home`, `library`, `add`, `photo`, `edit`, `albums`, `album`,
  /// `episodes`, `new-episode`, `episode` or `settings`.
  var screen: String?
  /// The picture, album or episode `photo`, `edit`, `album` and `episode`
  /// open; one that does not exist shows the missing record.
  var id: String?
  /// The part of an episode it opens on: `chapters`, `notes`, `transcript`, `takes` or `release`.
  var part: String?
  /// The account signed in: `mara`, `jun`, `tessa`, `dev` or `wren`. A named screen signs in as Mara.
  var account: String?
  var pairing: String?
  var mode: Mode?
  /// `loading`, `empty` or `failed`: the state every data screen shows.
  var state: String?
  /// What the library searches for.
  var query: String?
  /// Starts from the seed, with no session and no added file from an earlier launch.
  var fresh = false

  init(defaults: UserDefaults = .standard) {
    screen = defaults.string(forKey: "fernlight.screen")
    id = defaults.string(forKey: "fernlight.id")
    part = defaults.string(forKey: "fernlight.part")
    account = defaults.string(forKey: "fernlight.account")
    pairing = defaults.string(forKey: "fernlight.pairing")
    mode = defaults.string(forKey: "fernlight.mode").flatMap(Mode.init(rawValue:))
    state = defaults.string(forKey: "fernlight.state")
    query = defaults.string(forKey: "fernlight.query")
    fresh = defaults.bool(forKey: "fernlight.fresh")
  }

  init(
    screen: String? = nil, id: String? = nil, account: String? = nil, state: String? = nil,
    query: String? = nil
  ) {
    self.screen = screen
    self.id = id
    self.account = account
    self.state = state
    self.query = query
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
    if screen == "sign-in" {
      if app.me != nil { app.signOut() }
      app.dismissFlash()
      return
    }
    if let account {
      app.signIn(account)
    } else if screen != nil, app.me == nil {
      app.signIn("mara")
    }
    if let query { app.query.text = query }
    guard let screen else { return }
    let router = app.router
    switch screen {
    case "home": router.show(.home)
    case "library": router.show(.library)
    case "add":
      router.show(.library)
      router.sheet = .add(album: nil)
    case "photo":
      router.show(.library)
      router.open(.photo(id ?? "lighthouse-gull-point"))
    case "edit":
      router.show(.library)
      router.open(.photo(id ?? "lighthouse-gull-point"))
      router.sheet = .edit(picture: id ?? "lighthouse-gull-point", copy: false, ratio: nil)
    case "albums": router.show(.albums)
    case "album":
      router.show(.albums)
      router.open(.album(id ?? "tideline"))
    case "episodes": router.show(.episodes)
    case "new-episode":
      router.show(.episodes)
      router.sheet = .newEpisode
    case "episode":
      router.show(.episodes)
      router.open(
        .episode(id ?? "kelp-forest", part: part.flatMap(EpisodePart.init(rawValue:)) ?? .chapters))
    case "settings": router.show(.settings)
    default: break
    }
  }
}
