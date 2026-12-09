// What a launch can ask for, so a check can open the app on one screen
// without walking to it: signed in, on a named screen, under a pairing and a
// mode, with every data screen held in one load state.
// `xcrun simctl launch <device> dev.polymorph.examples.nightjar
// -nightjar.screen service -nightjar.pairing harbor_ember` reads as defaults.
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
  /// The stand-in account a named screen opens as.
  public var persona: String
  /// Starts from the seed, signed out unless a screen is named, whatever is stored.
  public var fresh: Bool
  /// Declares an open incident first, so the frame's Banner shows.
  public var incident: Bool

  public static let screens = [
    "overview", "services", "service", "instances", "config", "releases", "deploys", "deploy",
    "rollback", "archived", "newDeploy", "incidents", "incident", "newIncident", "more", "logs",
    "stream", "rules", "rule", "newRule", "access", "token", "newToken", "secret", "audit",
    "event", "settings", "missing",
  ]

  public init(defaults: UserDefaults = .standard) {
    screen = defaults.string(forKey: "nightjar.screen")
    pairing = defaults.string(forKey: "nightjar.pairing")
    mode = defaults.string(forKey: "nightjar.mode").flatMap(Mode.init(rawValue:))
    state = defaults.string(forKey: "nightjar.state")
    persona = defaults.string(forKey: "nightjar.persona") ?? "imani"
    fresh = defaults.bool(forKey: "nightjar.fresh")
    incident = defaults.bool(forKey: "nightjar.incident")
  }

  public init(screen: String? = nil, persona: String = "imani", fresh: Bool = true) {
    self.screen = screen
    self.persona = persona
    self.fresh = fresh
    incident = false
  }

  /// Puts the app where the options say. A named screen opens on its first record.
  @MainActor
  public func apply(to app: AppModel) {
    let store = app.store
    if fresh { store.forget() }
    if screen != nil, !store.signedIn || store.state.accountId != persona { app.signIn(persona) }
    if let pairing { store.state.settings.pairing = pairing }
    if let mode { store.state.settings.mode = mode }
    if incident {
      var draft = IncidentDraft()
      draft.title = "Quotes failing at checkout"
      draft.severity = .sev1
      draft.serviceIds = ["rates"]
      draft.summary = "Rates answers 500 for a share of quotes since the last deploy."
      _ = store.declare(draft)
    }
    switch state {
    case "loading": app.forced = .loading
    case "empty": app.forced = .empty
    case "failed": app.forced = .failed(message: Words.shared.common.failure)
    default: break
    }
    // A screen named opens at once: no first load's wait.
    if screen != nil { store.loaded = Set(Self.pages) }
    guard let screen else {
      if store.signedIn { app.router.home() }
      return
    }
    let router = app.router
    let faulty = store.state.deploys.last { $0.serviceId == "rates" && $0.env == .production }
    switch screen {
    case "overview": router.show(.overview)
    case "services": router.show(.services)
    case "service": router.show(.services, [.service("rates")])
    case "instances":
      app.serviceTab = "instances"
      router.show(.services, [.service("rates")])
    case "config":
      app.serviceTab = "config"
      router.show(.services, [.service("rates")])
    case "releases":
      app.serviceTab = "releases"
      router.show(.services, [.service("rates")])
    case "deploys": router.show(.deploys)
    case "deploy": router.show(.deploys, faulty.map { [.deploy($0.id)] } ?? [])
    case "rollback":
      router.show(.deploys)
      if let faulty, let id = store.rollBack(faulty.id) { router.show(.deploys, [.deploy(id)]) }
    case "archived":
      router.show(.deploys, store.state.deploys.first { $0.archived == true }.map { [.deploy($0.id)] } ?? [])
    case "newDeploy":
      router.show(.deploys)
      app.startDeploy(serviceId: "search")
    case "incidents": router.show(.incidents)
    case "incident": router.show(.incidents, [.incident(store.state.incidents.first?.id ?? "")])
    case "newIncident":
      router.show(.incidents)
      app.declareIncident(serviceId: "rates")
    case "more": router.show(.more)
    case "logs": router.show(.more, [.logs("")])
    case "stream": router.show(.more, [.logs("rates")])
    case "rules": router.show(.more, [.rules])
    case "rule":
      router.show(.more, [.rules])
      app.editRule("r-1")
    case "newRule":
      router.show(.more, [.rules])
      app.newRule(serviceId: "rates")
    case "access": router.show(.more, [.access])
    case "token": router.show(.more, [.access, .token("t-2")])
    case "newToken":
      router.show(.more, [.access])
      app.newToken()
    case "secret":
      router.show(.more, [.access, .token("t-2")])
      router.sheet = .secret("t-2", .revealed)
    case "audit": router.show(.more, [.audit])
    case "event": router.show(.more, [.audit, .event(store.state.audit.first?.id ?? "")])
    case "settings": router.show(.more, [.settings])
    case "missing": router.show(.deploys, [.deploy("d-9999")])
    default: router.home()
    }
  }

  /// Every page that shows a first load.
  static let pages = [
    "overview", "services", "service", "deploys", "deploy", "incidents", "incident", "logs",
    "rules", "access", "token", "audit", "event", "settings",
  ]
}
