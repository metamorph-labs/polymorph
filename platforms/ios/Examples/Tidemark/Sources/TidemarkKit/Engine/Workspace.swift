// The app's state in one place (`apps/analytics/src/state/store.tsx`): the reducer, the file that
// keeps a session across a relaunch, the event stream built from the seed day, the notice with its
// undo, and what every query runs against. The screens own when things happen: this file changes
// nothing by itself, and a write waits until the app asks for it.

import Foundation

/// Where the state file is kept: a file in Application Support on a phone, memory in a test.
protocol Storage: Sendable {
  func read() -> String?
  func write(_ text: String)
}

final class MemoryStorage: Storage, @unchecked Sendable {
  private let lock = NSLock()
  private var stored: String?

  init(_ text: String? = nil) {
    stored = text
  }

  var text: String? {
    lock.lock()
    defer { lock.unlock() }
    return stored
  }

  func read() -> String? { text }

  func write(_ text: String) {
    lock.lock()
    stored = text
    lock.unlock()
  }
}

/// The state file in the app's Application Support folder.
struct FileStorage: Storage {
  let url: URL

  init(url: URL) {
    self.url = url
  }

  /// `tidemark-state.json` in Application Support, made on first use.
  init() {
    let folder =
      FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first
      ?? FileManager.default.temporaryDirectory
    self.init(url: folder.appendingPathComponent("tidemark-state.json"))
  }

  func read() -> String? {
    guard let data = try? Data(contentsOf: url) else { return nil }
    return String(data: data, encoding: .utf8)
  }

  /// Writes beside the file and then moves it over, so a write cut short leaves the old file whole.
  func write(_ text: String) {
    try? FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
    try? Data(text.utf8).write(to: url, options: .atomic)
  }
}

/// A notice the app shows once, over whichever screen is drawn. With `undo`, it offers Undo.
struct Notice: Hashable, Sendable, Identifiable {
  let id: Int
  let title: String
  var success = true
  var undo: Restore? = nil
}

/// How a launch starts the app: the options the app reads from its launch arguments.
struct Start: Hashable, Sendable {
  var reset = false
  var accountId: String? = nil
  var pairing: String? = nil
  var mode: ModeChoice? = nil
}

/// The state with the stream it reads: what a screen draws from.
struct Session: Sendable {
  let state: AppState
  let data: Dataset
  let format: Format

  /// What every query and report runs against: the data, the segments and the preferences.
  let context: RunContext

  /// A session for a state. The format is kept from `previous` while the preferences stay the same.
  init(_ state: AppState, _ data: Dataset, previous: Session? = nil) {
    self.state = state
    self.data = data
    let format =
      previous.flatMap { $0.state.settings.preferences == state.settings.preferences ? $0.format : nil }
      ?? Format(state.settings.preferences)
    self.format = format
    context = RunContext(
      data: data, segments: state.segments, workspace: state.workspace, rate: format.rate,
      annotations: state.annotations, bucketLabel: { day, grain in format.bucket(day, grain) })
  }

  /// The person signed in. Outside a session it is the first account, which no screen draws.
  var me: Person { Catalog.person(state.accountId) ?? Catalog.people[0] }

  /// How long a screen waits on its first visit.
  var loadMillis: Int { state.settings.load.millis }
}

/// Streams by seed day. The stream is the same every time for one day, and building it takes a
/// moment, so each day's is built once. Any thread may ask.
final class StreamCache: @unchecked Sendable {
  private let lock = NSLock()
  private var streams: [Int: Dataset] = [:]

  init() {}

  func stream(_ seedDay: Int) -> Dataset {
    lock.lock()
    defer { lock.unlock() }
    if let found = streams[seedDay] { return found }
    let made = generate(seedDay: seedDay)
    streams[seedDay] = made
    return made
  }
}

/// The store around the state. `prepare` and `streams` may be used from any thread, so the slow
/// work of a launch can run away from the screen. Every other member is used from one thread, the
/// one the screens draw on.
final class TidemarkEngine: @unchecked Sendable {
  private let storage: any Storage
  private let clock: @Sendable () -> Int
  let streams = StreamCache()

  /// Nil until `begin` installs the first session.
  private(set) var session: Session?
  private(set) var notice: Notice?
  /// Whether the state has changed since it was last written.
  private(set) var unsaved = false
  private var notices = 0

  init(storage: any Storage, clock: @escaping @Sendable () -> Int = { Int(Date().timeIntervalSince1970 * 1000) }) {
    self.storage = storage
    self.clock = clock
  }

  /// Reads the file, or seeds a new workspace, builds its stream and applies the launch's options.
  /// It installs nothing, so it can run on any thread; `begin` installs what it returns.
  func prepare(_ options: Start = Start()) -> Session {
    let stored = options.reset ? nil : storage.read().flatMap(StateFile.read)
    var state = stored ?? Seed.seedState(clock())
    if let accountId = options.accountId, Catalog.person(accountId) != nil {
      state = reduce(state, .signIn(accountId: accountId))
    }
    if let pairing = options.pairing {
      state = reduce(state, .setSettings { settings in
        var changed = settings
        changed.pairing = pairing
        return changed
      })
    }
    if let mode = options.mode {
      state = reduce(state, .setSettings { settings in
        var changed = settings
        changed.mode = mode
        return changed
      })
    }
    return Session(state, streams.stream(state.seedDay))
  }

  /// Installs a prepared session. The state is unsaved until the next `flush`.
  func begin(_ session: Session) {
    self.session = session
    unsaved = true
  }

  /// `prepare` and `begin` in one call, on the caller's thread.
  func start(_ options: Start = Start()) {
    begin(prepare(options))
  }

  func dispatch(_ action: Action) {
    guard let now = session else { return }
    let next = reduce(now.state, action)
    if next == now.state { return }
    // A reset can change the seed day; the stream follows it.
    let data = next.seedDay == now.state.seedDay ? now.data : streams.stream(next.seedDay)
    session = Session(next, data, previous: now)
    unsaved = true
  }

  /// Makes a change, says so, and offers to put back the slices `before` names.
  func change(_ action: Action, said: String, before: Restore) {
    dispatch(action)
    notify(said, undo: before)
  }

  func undo(_ notice: Notice) {
    guard let before = notice.undo else { return }
    dispatch(.restore(before))
    self.notice = nil
  }

  func notify(_ title: String, success: Bool = true, undo: Restore? = nil) {
    notices += 1
    notice = Notice(id: notices, title: title, success: success, undo: undo)
  }

  func clearNotice() {
    notice = nil
  }

  /// Seeds the workspace again as of `at`, keeping who is signed in and the settings. Building
  /// `streams.stream(Time.dayOfMs(at))` first, away from the screen, keeps this call quick.
  func reset(at: Int? = nil) {
    dispatch(.reset(at: at ?? clock()))
  }

  /// Signs out and drops the notice. Where the screens were is the app's to forget.
  func signOut() {
    clearNotice()
    dispatch(.signOut)
  }

  /// An id nothing else has, `r-101`.
  func nextId(_ prefix: String) -> String { "\(prefix)-\((session?.state.serial ?? 0) + 1)" }

  func now() -> Int { clock() }

  /// Writes the state now: a moment after the last change, and on leaving the app.
  func flush() {
    guard let state = session?.state else { return }
    storage.write(StateFile.write(state))
    unsaved = false
  }
}
