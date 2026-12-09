// The store: the state a person changes, the clock every screen reads, the
// effects in force, and the file the state is kept in. While live data runs
// the clock ticks each second; paused, every screen reads the moment it was
// paused at. A deploy that ends is written to the trail once and told to the
// app, which shows it as a Toast.

import Foundation
import Observation

/// Something that happened that the person is told about.
public enum Happening: Equatable, Sendable {
  case deployEnded(id: String, status: DeployStatus)
}

@MainActor @Observable
public final class OpsStore {
  public let catalog: Catalog
  let file: SeedFile
  /// The moment now. Each data screen reads it, so each redraws when it moves.
  public private(set) var now: Double
  public var state: OpsState {
    didSet { if state != oldValue { dirty = true } }
  }
  /// The pages that have loaded once this launch. A first visit shows its loading state briefly.
  public var loaded: Set<String> = []
  /// How long a page pretends to load on a first visit, in seconds. A test passes 0.
  public var loadSeconds: Double = 0.6

  @ObservationIgnored public var onHappening: ((Happening) -> Void)?
  @ObservationIgnored let clock: () -> Double
  @ObservationIgnored let storage: URL?
  @ObservationIgnored private var dirty = false
  @ObservationIgnored private var cachedReleases: (Double, [Release])?
  @ObservationIgnored private var cachedEffects: (Double, Int, [Effect])?

  public init(file: SeedFile, clock: @escaping () -> Double = OpsStore.systemClock, storage: URL?) {
    self.catalog = file.catalog
    self.file = file
    self.clock = clock
    self.storage = storage
    let now = clock()
    self.now = now
    if let storage, let data = try? Data(contentsOf: storage),
      let stored = try? JSONDecoder().decode(OpsState.self, from: data),
      stored.version == OpsState.version
    {
      state = stored
    } else {
      state = OpsState(seed: file.seed(at: now), at: now)
    }
    if let paused = state.pausedAt { self.now = paused }
  }

  /// Milliseconds since 1970, whole.
  public nonisolated static func systemClock() -> Double {
    (Date().timeIntervalSince1970 * 1000).rounded()
  }

  // MARK: Reading

  public var signedIn: Bool { state.accountId != nil }
  public var env: Env { state.env }

  /// Every service's releases, oldest first, written against the seeded moment.
  public var releases: [Release] {
    if let cachedReleases, cachedReleases.0 == state.seededAt { return cachedReleases.1 }
    let releases = file.seed(at: state.seededAt).releases
    cachedReleases = (state.seededAt, releases)
    return releases
  }

  public func releases(of serviceId: String) -> [Release] {
    releases.filter { $0.serviceId == serviceId }
  }

  /// The effects in force now: the faulty releases while they run, and the seeded incidents.
  public var effects: [Effect] {
    let stamp = (now / 1000).rounded(.down)
    if let cachedEffects, cachedEffects.0 == stamp, cachedEffects.1 == state.deploys.count {
      return cachedEffects.2
    }
    let effects =
      Deploys.effects(state.deploys, at: now) + Deploys.incidentEffects(state.incidents)
    cachedEffects = (stamp, state.deploys.count, effects)
    return effects
  }

  public func name(of personId: String) -> String {
    state.settings.names[personId] ?? catalog.person(personId)?.name ?? personId
  }

  public var me: Person? {
    state.accountId.flatMap { catalog.person($0) }
  }

  public func deploy(_ id: String) -> Deploy? { state.deploys.first { $0.id == id } }
  public func incident(_ id: String) -> Incident? { state.incidents.first { $0.id == id } }
  public func rule(_ id: String) -> AlertRule? { state.rules.first { $0.id == id } }
  public func token(_ id: String) -> Token? { state.tokens.first { $0.id == id } }
  public func event(_ id: String) -> AuditEvent? { state.audit.first { $0.id == id } }

  /// The deploy a service runs in the environment shown.
  public func running(_ serviceId: String, env: Env? = nil) -> Deploy? {
    Deploys.current(state.deploys, serviceId: serviceId, env: env ?? state.env, at: now)
  }

  // MARK: The clock

  /// Moves the clock to now while live, settles the deploys that have ended, and writes what
  /// changed since the last tick, so a run of changes is one write.
  public func tick() {
    flush()
    guard state.live else { return }
    now = clock()
    let ended = state.unsettled(at: now)
    guard !ended.isEmpty else { return }
    state.settle(ended.map(\.id), catalog: catalog, at: now)
    for deploy in ended {
      onHappening?(.deployEnded(id: deploy.id, status: Deploys.read(deploy, at: now).status))
    }
  }

  public func setLive(_ on: Bool) {
    if on {
      // The deploys did not wait: their own pauses are theirs, and the clock jumps to now.
      state.pausedAt = nil
      tick()
    } else {
      state.pausedAt = now
    }
  }

  /// The moment a change is made at: the clock while live, the paused moment otherwise.
  var at: Double { state.live ? clock() : now }

  // MARK: Changing

  public func signIn(_ accountId: String) {
    tick()
    state.signIn(accountId, at: at)
  }

  public func signOut() {
    state.signOut(at: at)
    flush()
  }

  public func startDeploy(_ draft: DeployDraft) -> String {
    let id = state.startDeploy(draft, catalog: catalog, at: at)
    tick()
    return id
  }

  public func pause(_ id: String, _ pausing: Bool) {
    state.pause(id, pausing, catalog: catalog, at: at)
  }

  public func rollBack(_ id: String) -> String? {
    let rollback = state.rollBack(id, catalog: catalog, at: at)
    tick()
    return rollback
  }

  public func restart(_ instance: Instance, serviceId: String) {
    state.restart(instance, serviceId: serviceId, at: at)
  }

  public func declare(_ draft: IncidentDraft) -> String { state.declare(draft, at: at) }

  public func update(_ id: String, status: IncidentStatus, text: String) {
    state.update(id, status: status, text: text, at: at)
  }

  public func reopen(_ id: String) { state.reopen(id, at: at) }

  public func saveRule(_ id: String?, _ draft: RuleDraft) -> String {
    state.saveRule(id, draft, at: at)
  }

  public func toggleRule(_ id: String, on: Bool) { state.toggleRule(id, on: on, at: at) }

  public func muteRule(_ id: String, for hour: Bool) {
    state.muteRule(id, until: hour ? at + 3_600_000 : nil, at: at)
  }

  public func deleteRule(_ id: String) -> (AlertRule, Int)? { state.deleteRule(id, at: at) }

  public func restoreRule(_ rule: AlertRule, at index: Int) {
    state.restoreRule(rule, at: index, when: at)
  }

  public func createToken(name: String, scopes: [String], days: Double?) -> String {
    let when = at
    return state.createToken(
      name: name, scopes: scopes, expiresAt: days.map { when + $0 * 86_400_000 }, at: when)
  }

  public func rotateToken(_ id: String) { state.rotateToken(id, at: at) }
  public func revokeToken(_ id: String) -> (Token, Int)? { state.revokeToken(id, at: at) }
  public func restoreToken(_ token: Token, at index: Int) {
    state.restoreToken(token, at: index, when: at)
  }

  /// Puts back the seeded history. The account and the appearance stay.
  public func reset() {
    let now = clock()
    var next = OpsState(seed: file.seed(at: now), at: now)
    next.accountId = state.accountId
    next.settings = state.settings
    next.env = state.env
    state = next
    self.now = now
    loaded = []
    flush()
  }

  /// Forgets everything stored, as a fresh install: the seed again, signed out.
  public func forget() {
    let now = clock()
    state = OpsState(seed: file.seed(at: now), at: now)
    self.now = now
    if let storage { try? FileManager.default.removeItem(at: storage) }
    dirty = false
  }

  // MARK: Keeping

  /// Writes the state when it changed since the last write.
  public func flush() {
    guard dirty, let storage else { return }
    dirty = false
    try? FileManager.default.createDirectory(
      at: storage.deletingLastPathComponent(), withIntermediateDirectories: true)
    if let data = try? JSONEncoder().encode(state) { try? data.write(to: storage, options: .atomic) }
  }
}
