// What a launch can ask for, so a check can open the app on one screen
// without walking to it: signed in, on a named screen, under a pairing and a
// mode. `xcrun simctl launch <device> dev.polymorph.examples.outbound
// -outbound.screen budget -outbound.pairing terminal_petrol` reads as
// defaults. A launch with none of them is the app as a person opens it.

import Foundation

struct LaunchOptions: Equatable, Sendable {
  var signedIn = false
  /// `explore`, `stay`, `book`, `trips`, `itinerary`, `budget`, `assistant` or `settings`.
  var screen: String?
  var pairing: String?
  var mode: Mode?
  /// `loading`, `empty` or `failed`: the state every data screen shows.
  var state: String?
  /// A currency's code, in place of the person's own.
  var currency: String?

  init(defaults: UserDefaults = .standard) {
    screen = defaults.string(forKey: "outbound.screen")
    pairing = defaults.string(forKey: "outbound.pairing")
    mode = defaults.string(forKey: "outbound.mode").flatMap(Mode.init(rawValue:))
    state = defaults.string(forKey: "outbound.state")
    currency = defaults.string(forKey: "outbound.currency")
    signedIn = defaults.bool(forKey: "outbound.signedIn") || screen != nil
  }

  init(signedIn: Bool = false, screen: String? = nil, pairing: String? = nil, mode: Mode? = nil) {
    self.signedIn = signedIn || screen != nil
    self.screen = screen
    self.pairing = pairing
    self.mode = mode
  }

  /// The words of the failed state. The product has none, because nothing in it can fail.
  static let failure = "This did not load."

  /// Puts the app where the options say. A named screen opens on the first
  /// stay and the first trip of the data.
  @MainActor
  func apply(to app: AppModel) {
    if let pairing { app.pairing = pairing }
    if let mode { app.mode = mode }
    if let currency { app.currencyCode = currency }
    switch state {
    case "loading": app.forced = .loading
    case "empty": app.forced = .empty
    case "failed": app.forced = .failed(message: LaunchOptions.failure)
    default: break
    }
    if signedIn { app.signIn() }
    guard let stay = app.data.stays.first?.id, let trip = app.trips.first?.id else { return }
    switch screen {
    case "stay":
      app.router.open(.stay(stay))
    case "book":
      app.router.open(.stay(stay))
      app.router.open(.book(stay))
    case "trips":
      app.router.show(.trips)
    case "itinerary":
      app.router.show(.trips)
      app.router.open(.itinerary(trip))
    case "budget":
      app.router.show(.trips)
      app.router.open(.itinerary(trip))
      app.router.open(.budget(trip))
    case "assistant":
      app.router.show(.assistant)
    case "settings":
      app.router.show(.settings)
    default:
      break
    }
  }
}
