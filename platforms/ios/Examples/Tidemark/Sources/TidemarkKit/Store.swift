// The app's state for the screens: the engine's session, the notice with its
// Undo, the router and the loads, observed by SwiftUI. The engine
// (`Engine/Workspace.swift`) owns the state and its file; this store builds
// the stream away from the main thread at launch, writes the file a moment
// after a change and on leaving the app, and turns the pairing and mode the
// person chose into the theme.

import Observation
import PolymorphTokens
import PolymorphUI
import SwiftUI

/// A state every data screen is held in, from a launch option.
enum Hold: String, Sendable {
  case loading, empty, failed
}

@MainActor @Observable
final class Tidemark {
  @ObservationIgnored let engine: TidemarkEngine
  /// `nil` while the stream is built at launch.
  private(set) var session: Session?
  private(set) var notice: Notice?
  let router = Router()

  /// Every data screen's state while a launch holds one.
  var hold: Hold?
  /// The screens that have loaded once in this run, and those that failed.
  private(set) var loaded: Set<String> = []
  private(set) var failed: Set<String> = []

  @ObservationIgnored private var saving: Task<Void, Never>?
  @ObservationIgnored private let saveDelay: Duration

  init(storage: any Storage = FileStorage(), saveDelay: Duration = .milliseconds(400)) {
    engine = TidemarkEngine(storage: storage)
    self.saveDelay = saveDelay
  }

  /// Builds the workspace off the main thread and installs it.
  func start(_ options: Start = Start()) async {
    let engine = self.engine
    let prepared = await Task.detached(priority: .userInitiated) { engine.prepare(options) }.value
    engine.begin(prepared)
    sync()
  }

  /// Builds the workspace on this thread, for a test or a preview.
  func startNow(_ options: Start = Start()) {
    engine.start(options)
    sync()
  }

  var state: AppState? { session?.state }

  // MARK: Changes

  func dispatch(_ action: Action) {
    engine.dispatch(action)
    sync()
  }

  /// Makes a change, says so, and offers Undo, which puts back the slices `before` names.
  func change(_ action: Action, said: String, before: Restore) {
    engine.change(action, said: said, before: before)
    sync()
  }

  func notify(_ title: String, success: Bool = true) {
    engine.notify(title, success: success)
    sync()
  }

  func undo() {
    guard let notice = engine.notice else { return }
    engine.undo(notice)
    sync()
  }

  func clearNotice() {
    engine.clearNotice()
    sync()
  }

  func nextId(_ prefix: String) -> String { engine.nextId(prefix) }
  func now() -> Int { engine.now() }

  /// Seeds the workspace again as of now, keeping who is signed in and the settings.
  func reset() async {
    let engine = self.engine
    let at = engine.now()
    _ = await Task.detached(priority: .userInitiated) { engine.streams.stream(Time.dayOfMs(at)) }.value
    engine.reset(at: at)
    router.reset()
    sync()
  }

  func signIn(_ accountId: String) {
    router.reset()
    dispatch(.signIn(accountId: accountId))
  }

  func signOut() {
    router.reset()
    engine.signOut()
    sync()
  }

  /// Writes the state now, as the app leaves the screen.
  func flush() {
    saving?.cancel()
    if engine.unsaved { engine.flush() }
  }

  private func sync() {
    session = engine.session
    notice = engine.notice
    guard engine.unsaved else { return }
    saving?.cancel()
    let delay = saveDelay
    saving = Task { [weak self] in
      try? await Task.sleep(for: delay)
      guard !Task.isCancelled else { return }
      self?.engine.flush()
    }
  }

  // MARK: Loads

  /// A data screen's state: a hold first, then its own first load, then whether it has anything.
  func status(_ key: String, empty: Bool = false) -> PMLoadStatus {
    if hold == .loading { return .loading }
    if failed.contains(key) { return .failed(message: AppWords.loadFailed) }
    if !loaded.contains(key) { return .loading }
    if hold == .empty || empty { return .empty }
    return .ready
  }

  /// Whether a screen still waits on its first load, for a chart or a stat that draws its own.
  func isLoading(_ key: String) -> Bool {
    hold == .loading || !loaded.contains(key)
  }

  /// A screen's first load in this run: it waits as long as Settings asks, standing in for a
  /// request. Under a hold on failure it fails.
  func load(_ key: String) async {
    guard !loaded.contains(key), !failed.contains(key) else { return }
    let millis = session?.loadMillis ?? 0
    if millis > 0 { try? await Task.sleep(for: .milliseconds(millis)) }
    if hold == .failed { failed.insert(key) } else { loaded.insert(key) }
  }

  /// Lets a failed screen load again. It ends a hold on failure, so the retry succeeds.
  func retry(_ key: String) {
    if hold == .failed { hold = nil }
    failed.remove(key)
  }

  // MARK: The look

  /// A pairing's key in launch options and in the state's `system/palette`.
  static func key(_ theme: PMTheme) -> String { "\(theme.system)/\(theme.palette)" }

  /// The pairing the person chose, or the default one.
  var theme: PMTheme {
    let pairing = state?.settings.pairing ?? WorkspaceSettings.defaultPairing
    return PMTheme.catalogue.first { Self.key($0) == pairing } ?? .flint_cobalt
  }

  /// The mode handed to SwiftUI: the person's choice, else the pairing's own.
  var colorScheme: ColorScheme? {
    switch state?.settings.mode ?? .system {
    case .system: theme.preferredColorScheme
    case .light: .light
    case .dark: .dark
    }
  }
}
