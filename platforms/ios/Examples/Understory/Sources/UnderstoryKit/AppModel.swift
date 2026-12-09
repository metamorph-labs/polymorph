// The app's state in one place: the store with its file, the router, the
// loads, the notice the Toast shows, the drafts in each composer and the look.
// The store keeps the workspace and plays Fern's replies; this adds what only
// this launch needs.

import Foundation
import Observation
import PolymorphTokens
import PolymorphUI
import SwiftUI

/// A notice the app shows once over the page in front, with an action when it has one.
struct Notice {
  var id: Int
  var title: String
  var actionLabel: String?
  var action: (@MainActor () -> Void)?
}

@MainActor @Observable
final class AppModel {
  let seed: Seed
  let store: Store
  let loads: LoadsStore
  let router = Router()

  /// What each conversation's composer holds, kept while the person moves between screens.
  var drafts: [String: String] = [:]
  /// The conversations opened empty in this launch, which their first prompt creates. Any other
  /// id the store does not hold is gone.
  private(set) var fresh: Set<String> = []
  /// A pull to refresh is running.
  private(set) var refreshing = false
  private(set) var notice: Notice?
  private var notices = 0
  /// How long a pull to refresh takes. A test passes zero.
  private let refreshPause: Duration

  init(
    seed: Seed, storage: (any Storage)?, clock: @escaping () -> Date = Date.init,
    pace: Double = 1, loadMillis: Int = 500, refreshPause: Duration = .milliseconds(700)
  ) {
    self.seed = seed
    store = Store(seed: seed, storage: storage, clock: clock, pace: pace)
    loads = LoadsStore(loadMillis: loadMillis)
    self.refreshPause = refreshPause
  }

  var state: AppState { store.state }
  var workspace: Workspace { store.state.workspace }
  var me: Person? { store.state.person(store.state.me) }
  var signedIn: Bool { store.state.me != nil }
  var preferences: Preferences { store.state.preferences }
  var now: Date { Date() }

  // MARK: The look

  /// The pairings offered, the default first and the rest as the catalogue holds them.
  static var pairings: [PMTheme] {
    let first = PMTheme.catalogue.filter { key($0) == Look().pairing }
    return first + PMTheme.catalogue.filter { key($0) != Look().pairing }
  }

  static func key(_ theme: PMTheme) -> String { "\(theme.system)_\(theme.palette)" }

  var theme: PMTheme {
    PMTheme.catalogue.first { Self.key($0) == store.state.look.pairing } ?? .desktop_azure
  }

  /// The mode handed to SwiftUI: the person's choice, else the pairing's own.
  var colorScheme: ColorScheme? {
    switch store.state.look.mode {
    case .system: theme.preferredColorScheme
    case .light: .light
    case .dark: .dark
    }
  }

  // MARK: Loads

  /// A data screen's load state. The screen loads once a launch, a failure says so with a
  /// retry, and `empty` is the screen's own word that it has nothing to show. The view starts
  /// the load with `.task(id: key) { await app.load(key) }`.
  func status(_ key: String, empty: Bool = false, failed: String = Words.Load.failed)
    -> PMLoadStatus
  {
    switch LoadsStore.status(loads.state, key) {
    case .loading: .loading
    case .failed: .failed(message: failed)
    case .ready: empty || heldEmpty ? .empty : .ready
    }
  }

  func load(_ key: String, fails: Bool = false) async {
    await loads.load(key, fails: fails)
  }

  /// Lets a failed screen load again, and loads it.
  func retry(_ key: String, fails: Bool = false) {
    loads.retry(key)
    Task { await loads.load(key, fails: fails) }
  }

  /// Whether a launch holds data screens empty. A DetailPage or a ConversationPage draws an
  /// empty status as ready, so a screen built on one empties its own lists under the hold.
  var heldEmpty: Bool { loads.state.hold == .empty }

  /// Pull to refresh. The workspace is this phone's own, so the same records come back.
  func refresh() async {
    guard !refreshing else { return }
    refreshing = true
    if refreshPause > .zero { try? await Task.sleep(for: refreshPause) }
    refreshing = false
  }

  // MARK: The notice

  func notify(_ title: String, actionLabel: String? = nil, action: (@MainActor () -> Void)? = nil) {
    notices += 1
    notice = Notice(id: notices, title: title, actionLabel: actionLabel, action: action)
  }

  func clearNotice() {
    notice = nil
  }

  /// Says what was removed, with the way to put it back.
  func removed(_ label: String, _ removed: Workspace) {
    notify(label, actionLabel: Words.Shell.undo) { [weak self] in
      self?.store.restore(removed)
      self?.notify(Words.Shell.undone(label))
    }
  }

  // MARK: The session

  func signIn(_ personId: String) {
    clearNotice()
    store.signIn(personId)
    router.reset()
  }

  func signOut() {
    clearNotice()
    store.signOut()
    router.reset()
    drafts = [:]
  }

  /// A new conversation in a project: its screen opens empty, and the first prompt creates it.
  func newConversation(_ projectId: String) {
    let id = store.newId("c")
    fresh.insert(id)
    router.open(.chat(conversationId: id, projectId: projectId))
  }

  /// Whether a conversation id names one this launch opened empty.
  func isFresh(_ id: String) -> Bool { fresh.contains(id) }
}
