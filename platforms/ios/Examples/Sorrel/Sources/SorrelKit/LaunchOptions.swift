// What a launch can ask for, so a check can open the app on one screen
// without walking to it: signed in, on a named screen, under a pairing and a
// mode, with every data screen held in one load state.
// `xcrun simctl launch <device> dev.polymorph.examples.sorrel -sorrel.screen
// thread -sorrel.pairing journal_umber` reads as defaults. A launch with none
// of them is the app as a person opens it.

import Foundation
import PolymorphUI

public struct LaunchOptions: Equatable, Sendable {
  /// `mailboxes`, `inbox`, `folder`, `thread`, `failing`, `missing`, `compose`, `search`,
  /// `contacts`, `contact`, `newContact`, `settings`, `labels`, `replies` or `filters`.
  public var screen: String?
  public var pairing: String?
  public var mode: Mode?
  /// `loading`, `empty` or `failed`: the state every data screen shows.
  public var state: String?
  /// The stand-in account a named screen opens as.
  public var persona: String
  /// Starts from the seed, signed out unless a screen is named, whatever is stored.
  public var fresh: Bool
  /// Turns the out-of-office reply on, so the frame's Banner shows.
  public var away: Bool

  public init(defaults: UserDefaults = .standard) {
    screen = defaults.string(forKey: "sorrel.screen")
    pairing = defaults.string(forKey: "sorrel.pairing")
    mode = defaults.string(forKey: "sorrel.mode").flatMap(Mode.init(rawValue:))
    state = defaults.string(forKey: "sorrel.state")
    persona = defaults.string(forKey: "sorrel.persona") ?? "maya"
    fresh = defaults.bool(forKey: "sorrel.fresh")
    away = defaults.bool(forKey: "sorrel.away")
  }

  public init(screen: String? = nil, persona: String = "maya", fresh: Bool = true) {
    self.screen = screen
    self.persona = persona
    self.fresh = fresh
    away = false
  }

  /// The words of the failed state. The product's own mail cannot fail but for one seeded
  /// conversation, so a launch holds the state with the frame's words.
  public static let failure = Words.shared.shell.failure

  /// Puts the app where the options say. A named screen opens on the first record of its kind.
  @MainActor
  public func apply(to app: AppModel) {
    let store = app.store
    if fresh { store.forget() }
    if screen != nil, !store.signedIn || store.personaId != persona { app.signIn(persona) }
    if let pairing { store.pairing = pairing }
    if let mode { store.mode = mode }
    if away {
      store.update { preferences in
        preferences.outOfOffice.on = true
        preferences.outOfOffice.start = store.clock.day(-1)
      }
    }
    switch state {
    case "loading": app.forced = .loading
    case "empty": app.forced = .empty
    case "failed": app.forced = .failed(message: Self.failure)
    default: break
    }
    guard let screen else {
      if store.signedIn { app.router.home() }
      return
    }
    let inbox = Mailbox.conversations(
      store.conversations, in: .folder(.inbox), now: store.clock.now)
    let first = inbox.first { $0.id == "c-kitchen-drawings" } ?? inbox.first
    let router = app.router
    switch screen {
    case "mailboxes": router.show(.mail)
    case "inbox": router.home()
    case "folder": router.show(.mail, [.view(.folder(.sent))])
    case "label": router.show(.mail, [.view(.label(store.labels.first?.id ?? ""))])
    case "thread":
      router.show(.mail, [.view(.folder(.inbox))] + (first.map { [.thread($0.id)] } ?? []))
    case "failing":
      let failing = store.conversations.first { $0.fails == true }
      router.show(.mail, [.view(.folder(.inbox))] + (failing.map { [.thread($0.id)] } ?? []))
    case "missing": router.show(.mail, [.view(.folder(.inbox)), .thread("c-gone")])
    case "compose":
      router.home()
      app.compose()
    case "reply":
      router.show(.mail, [.view(.folder(.inbox))] + (first.map { [.thread($0.id)] } ?? []))
      if let first { router.sheet = .compose(store.answer(first, mode: .reply).id) }
    case "search": router.show(.search)
    case "contacts": router.show(.contacts)
    case "contact":
      let contact = store.contacts.first { $0.notes.isEmpty == false } ?? store.contacts.first
      router.show(.contacts, contact.map { [.contact($0.id)] } ?? [])
    case "newContact":
      router.show(.contacts)
      router.sheet = .newContact
    case "settings": router.show(.settings)
    case "labels": router.show(.settings, [.labels])
    case "replies": router.show(.settings, [.replies])
    case "filters": router.show(.settings, [.filters])
    default: router.home()
    }
  }
}
