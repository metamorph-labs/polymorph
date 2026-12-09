// The app's state in one place (`apps/sales/src/state/store.tsx` and
// `parts/DealActions.tsx`): the reducer's state, the file that keeps it across
// a relaunch, the toast with its undo, the router, the loads and the overlay a
// deal action opens from any screen.

import Foundation
import Observation
import PolymorphTokens
import PolymorphUI
import SwiftUI

/// Where the state is kept between launches.
struct StateFile: Sendable {
  let url: URL

  /// `plumbline-state.json` in the app's Application Support folder.
  static var standard: StateFile {
    let folder =
      (try? FileManager.default.url(
        for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true))
      ?? FileManager.default.temporaryDirectory
    return StateFile(url: folder.appendingPathComponent("plumbline-state.json"))
  }

  func read() -> AppState? {
    guard let data = try? Data(contentsOf: url) else { return nil }
    return try? JSONDecoder().decode(AppState.self, from: data)
  }

  func write(_ state: AppState) {
    guard let data = try? JSONEncoder().encode(state) else { return }
    try? data.write(to: url, options: .atomic)
  }

  func remove() {
    try? FileManager.default.removeItem(at: url)
  }
}

/// A notice the app shows once, over whichever screen is drawn. With `undo`, it offers Undo.
struct Flash: Equatable, Sendable {
  var id: Int
  var title: String
  var undo: Undo?

  struct Undo: Equatable, Sendable {
    var deals: [Deal]
    var activities: [Activity]
  }
}

/// What a deal action opens over any screen.
enum Overlay: Equatable, Identifiable, Sendable {
  /// The deal form: an existing deal, or a new one that starts with an account and a stage.
  case form(dealId: String?, accountId: String? = nil, stage: Stage? = nil)
  case win(String)
  case lose(String)
  case remove(Set<String>)

  var id: String {
    switch self {
    case .form(let deal, let account, let stage):
      "form-\(deal ?? "")-\(account ?? "")-\(stage?.rawValue ?? "")"
    case .win(let id): "win-\(id)"
    case .lose(let id): "lose-\(id)"
    case .remove(let ids): "remove-\(ids.sorted().joined(separator: ","))"
    }
  }
}

/// The deal whose activity fails to load the first time it is asked for in a launch.
let failingDealId = "d-1002"

@MainActor @Observable
final class AppModel {
  let seed: Seed
  let router = Router()
  private let file: StateFile?
  /// Today, as the device's clock and calendar say.
  private let now: () -> Date
  /// Whether screens wait as Settings asks. A test turns it off.
  let waits: Bool

  private(set) var state: AppState
  private(set) var flash: Flash?
  var overlay: Overlay?
  /// Whether Team's quota dialog is open.
  var editingQuotas = false
  /// Whether the sign-out confirmation is open, from the account menu or Settings.
  var signingOut = false
  /// What Search holds, kept while the screen is left and come back to.
  var searchQuery = ""
  /// A load state every data screen shows in place of its own. A launch sets
  /// it; the failed state's retry clears it.
  var forced: PMLoadStatus?
  /// The screens that have finished their first load in this launch.
  private(set) var visited: Set<String> = []
  /// The loads that failed once and may succeed now.
  private(set) var retried: Set<String> = []
  private var saving: Task<Void, Never>?
  private var counter = 0

  init(
    seed data: Data, file: StateFile? = nil, now: @escaping () -> Date = Date.init,
    waits: Bool = true
  ) {
    guard let seed = try? Seed.decode(data) else {
      fatalError("data.json does not decode as Plumbline's seed.")
    }
    self.seed = seed
    self.file = file
    self.now = now
    self.waits = waits
    let today = Days.local(now())
    state = file?.read() ?? AppState(seed: seed, today: today)
  }

  var today: Int { Days.local(now()) }

  // MARK: Changing the state

  func dispatch(_ action: Action) {
    let next = reduce(state, action)
    guard next != state else { return }
    state = next
    save()
  }

  /// Makes a change to deals, says so, and offers to put the deals and activity back as they were.
  func change(_ action: Action, said: String) {
    let before = Flash.Undo(deals: state.deals, activities: state.activities)
    dispatch(action)
    say(said, undo: before)
  }

  func say(_ title: String, undo: Flash.Undo? = nil) {
    counter += 1
    flash = Flash(id: counter, title: title, undo: undo)
  }

  func undo() {
    guard let before = flash?.undo else { return }
    dispatch(.restore(deals: before.deals, activities: before.activities))
    flash = nil
  }

  func dismissFlash() {
    flash = nil
  }

  /// Writes the state a moment after the last change, so a run of edits is one write.
  private func save() {
    guard let file else { return }
    saving?.cancel()
    saving = Task { [weak self] in
      try? await Task.sleep(for: .milliseconds(300))
      guard !Task.isCancelled, let self else { return }
      file.write(self.state)
    }
  }

  /// Writes the state now, as the app leaves the foreground.
  func saveNow() {
    saving?.cancel()
    file?.write(state)
  }

  // MARK: Signing in and out

  func signIn(_ id: String) {
    router.reset()
    flash = nil
    overlay = nil
    dispatch(.signIn(id))
  }

  func signOut() {
    router.reset()
    flash = nil
    overlay = nil
    dispatch(.signOut)
    saveNow()
  }

  /// Seeds the data again as of today, keeping who is signed in and the settings.
  func reset() {
    dispatch(.reset(AppState(seed: seed, today: today)))
    retried = []
    say(Words.SettingsPage.resetDone)
  }

  // MARK: The theme

  static func key(_ theme: PMTheme) -> String { "\(theme.system)_\(theme.palette)" }

  var theme: PMTheme {
    PMTheme.catalogue.first { Self.key($0) == state.settings.pairing } ?? .harbor_ember
  }

  /// The mode handed to SwiftUI: the person's choice, else the pairing's own.
  var colorScheme: ColorScheme? {
    switch state.settings.mode {
    case .system: theme.preferredColorScheme
    case .light: .light
    case .dark: .dark
    }
  }

  // MARK: Lookups

  var me: Person? { state.person(state.accountId) }
  var meId: String { state.accountId ?? "mara" }

  /// The three stand-in accounts sign-in offers, in the web's order.
  var accounts: [Person] { ["mara", "tobias", "priya"].compactMap { state.person($0) } }

  func name(_ id: String?) -> String { state.person(id)?.name ?? "" }

  var range: DayRange {
    Periods.resolve(state.period, today: today, fiscalStart: state.settings.fiscalStart)
  }

  // MARK: Loading

  /// The state a data screen shows: the forced one while a launch holds one,
  /// loading until its first load in this launch ends, else its own.
  func shown(_ key: String, _ natural: PMLoadStatus) -> PMLoadStatus {
    if let forced { return forced }
    return visited.contains(key) ? natural : .loading
  }

  /// A screen's first load: a wait as long as Settings asks for, as a request would take.
  func visit(_ key: String) async {
    guard !visited.contains(key) else { return }
    let wait = state.settings.load.milliseconds
    if waits, wait > 0 { try? await Task.sleep(for: .milliseconds(wait)) }
    visited.insert(key)
  }

  /// A pull to refresh: the same wait, under what is shown.
  func refresh() async {
    let wait = max(state.settings.load.milliseconds, 400)
    if waits { try? await Task.sleep(for: .milliseconds(wait)) }
  }

  /// Whether a deal's activity loads. The failing deal fails until it is retried.
  func activityLoads(_ dealId: String) -> Bool {
    dealId != failingDealId || retried.contains(dealId)
  }

  /// A failed load's Try again: the next load succeeds.
  func retry(_ key: String) {
    retried.insert(key)
    visited.remove("activity:\(key)")
    Task { await visit("activity:\(key)") }
  }

  /// What a held failed screen's retry does.
  func retry() {
    forced = nil
  }
}
