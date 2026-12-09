// Everything a person changes, and the changes, as the web app's reducer
// makes them (`apps/ops/src/state/state.ts`). The state starts from the
// seeded history and is kept in Application Support, so what a person does
// is still there after a relaunch. Metrics and log lines are not in it: they
// are computed from it and the clock. Every change writes an entry at the
// head of the audit trail.

import Foundation

public enum ClockZone: String, Codable, CaseIterable, Sendable {
  case local, utc
}

public enum Density: String, Codable, CaseIterable, Sendable {
  case system, compact, standard, comfortable
}

public enum Mode: String, Codable, CaseIterable, Sendable {
  case system, light, dark
}

public struct Settings: Codable, Equatable, Sendable {
  /// The names people gave their accounts, by person.
  public var names: [String: String] = [:]
  public var clock: ClockZone = .local
  public var window: WindowId = .h1
  public var density: Density = .system
  public var notifyDeploys = true
  public var notifyIncidents = true
  public var wrapLogs = true
  /// The pairing, as `system_palette`.
  public var pairing = "terminal_petrol"
  public var mode: Mode = .system
}

public struct DeployDraft: Equatable, Sendable {
  public var serviceId: String?
  public var env: Env = .production
  public var version: String?
  public var strategy: Strategy = .rolling
  public var bakeSeconds: Double? = 60
  public var note = ""
}

public struct IncidentDraft: Equatable, Sendable {
  public var title = ""
  public var severity: Severity = .sev2
  public var env: Env = .production
  public var serviceIds: [String] = []
  public var summary = ""
}

public struct OpsState: Codable, Equatable, Sendable {
  public static let version = 1

  public var version = OpsState.version
  /// The moment the seeded history was written against.
  public var seededAt: Double
  /// The person signed in, or nil.
  public var accountId: String?
  public var env: Env = .production
  /// The moment live data was paused, while it is. Paused, every screen shows that moment.
  public var pausedAt: Double?
  public var deploys: [Deploy]
  public var incidents: [Incident]
  public var rules: [AlertRule]
  public var tokens: [Token]
  public var audit: [AuditEvent]
  /// When each instance was last restarted by a person, by its slot.
  public var restarts: [String: Double] = [:]
  public var settings = Settings()
  /// The last number an id was made from.
  public var serial: Int

  public init(seed: Seed, at now: Double) {
    seededAt = now
    deploys = seed.deploys
    incidents = seed.incidents
    rules = seed.rules
    tokens = seed.tokens
    audit = seed.audit
    serial = 1001 + seed.deploys.count
  }

  public var live: Bool { pausedAt == nil }

  // MARK: The trail

  /// One more entry at the head of the trail, by the person signed in.
  mutating func log(
    _ at: Double, _ action: String, _ target: String, _ href: String?,
    _ detail: [(String, Scalar)] = [], source: AuditSource = .console, actor: String? = nil
  ) {
    audit.insert(
      AuditEvent(
        id: "e-\(5000 + audit.count + 1)", at: at, actorId: actor ?? accountId ?? "ci",
        action: action, target: target, href: href, source: source, ip: "10.24.8.117",
        detail: detail.map { DetailEntry(key: $0.0, value: $0.1) }), at: 0)
  }

  func deployTarget(_ deploy: Deploy, _ catalog: Catalog) -> String {
    "\(catalog.service(deploy.serviceId)?.name ?? deploy.serviceId) \(deploy.version) to \(deploy.env.rawValue)"
  }

  // MARK: Signing in

  public mutating func signIn(_ accountId: String, at: Double) {
    self.accountId = accountId
    log(at, "session.started", "Nightjar console", nil)
  }

  public mutating func signOut(at: Double) {
    log(at, "session.ended", "Nightjar console", nil)
    accountId = nil
  }

  // MARK: Deploys

  /// Starts a deploy of a draft that passes its checks, and returns its id.
  public mutating func startDeploy(_ draft: DeployDraft, catalog: Catalog, at: Double) -> String {
    let id = "d-\(serial + 1)"
    let serviceId = draft.serviceId ?? ""
    let running = Deploys.current(deploys, serviceId: serviceId, env: draft.env, at: at)
    let deploy = Deploy(
      id: id, serviceId: serviceId, env: draft.env, version: draft.version ?? "",
      previousVersion: running?.version, strategy: draft.strategy,
      bakeSeconds: draft.strategy == .canary ? (draft.bakeSeconds ?? 60) : 0,
      byId: accountId ?? "ci", note: draft.note.trimmingCharacters(in: .whitespacesAndNewlines),
      startedAt: at, pausedAt: nil, pausedMs: 0, failsAt: nil, cancelledAt: nil, rollbackOf: nil,
      rolledBackBy: nil, regression: nil, settled: false)
    deploys.append(deploy)
    serial += 1
    log(
      at, "deploy.started", deployTarget(deploy, catalog), "/deploys/\(id)",
      [
        ("deploy", .text(id)), ("service", .text(serviceId)),
        ("environment", .text(draft.env.rawValue)), ("version", .text(deploy.version)),
        ("strategy", .text(deploy.strategy.rawValue)),
      ])
    return id
  }

  public mutating func pause(_ id: String, _ pausing: Bool, catalog: Catalog, at: Double) {
    guard let index = deploys.firstIndex(where: { $0.id == id }) else { return }
    var deploy = deploys[index]
    if pausing == (deploy.pausedAt != nil) { return }
    if pausing {
      deploy.pausedAt = at
    } else {
      deploy.pausedMs += at - (deploy.pausedAt ?? at)
      deploy.pausedAt = nil
    }
    deploys[index] = deploy
    log(
      at, pausing ? "deploy.paused" : "deploy.resumed", deployTarget(deploy, catalog),
      "/deploys/\(id)", [("deploy", .text(id))])
  }

  /// Rolls a deploy back to the version before it, and returns the rollback's id.
  public mutating func rollBack(_ id: String, catalog: Catalog, at: Double) -> String? {
    guard let index = deploys.firstIndex(where: { $0.id == id }) else { return nil }
    let deploy = deploys[index]
    guard deploy.rolledBackBy == nil, let previous = deploy.previousVersion else { return nil }
    let reading = Deploys.read(deploy, at: at)
    let rollbackId = "d-\(serial + 1)"
    let rollback = Deploy(
      id: rollbackId, serviceId: deploy.serviceId, env: deploy.env, version: previous,
      previousVersion: deploy.version, strategy: .rollback, bakeSeconds: 0,
      byId: accountId ?? "ci", note: "Rollback of \(deploy.version)", startedAt: at,
      pausedAt: nil, pausedMs: 0, failsAt: nil, cancelledAt: nil, rollbackOf: deploy.id,
      rolledBackBy: nil, regression: nil, settled: false)
    deploys[index].rolledBackBy = rollbackId
    // A deploy that is still running stops where it is.
    deploys[index].cancelledAt = reading.endedAt == nil ? at : nil
    deploys[index].settled = true
    deploys.append(rollback)
    serial += 1
    log(
      at, "deploy.rolled_back", deployTarget(deploy, catalog), "/deploys/\(rollbackId)",
      [
        ("deploy", .text(deploy.id)), ("rollback", .text(rollbackId)),
        ("from", .text(deploy.version)), ("to", .text(previous)),
      ])
    return rollbackId
  }

  /// The deploys that have ended and are not yet written to the trail.
  public func unsettled(at now: Double) -> [Deploy] {
    deploys.filter { !$0.settled && Deploys.read($0, at: now).endedAt != nil }
  }

  /// Writes each ended deploy's end to the trail, once.
  public mutating func settle(_ ids: [String], catalog: Catalog, at: Double) {
    for id in ids {
      guard let index = deploys.firstIndex(where: { $0.id == id }), !deploys[index].settled
      else { continue }
      let deploy = deploys[index]
      deploys[index].settled = true
      let reading = Deploys.read(deploy, at: at)
      log(
        reading.endedAt ?? at, reading.status == .failed ? "deploy.failed" : "deploy.finished",
        deployTarget(deploy, catalog), "/deploys/\(id)",
        [("deploy", .text(id)), ("seconds", .number((reading.elapsedMs / 1000).rounded()))],
        source: .api, actor: "ci")
    }
  }

  public mutating func restart(_ instance: Instance, serviceId: String, at: Double) {
    restarts[instance.slot] = at
    log(
      at, "instance.restarted", instance.id, "/services/\(serviceId)",
      [("instance", .text(instance.id)), ("service", .text(serviceId))])
  }

  // MARK: Incidents

  public var nextIncidentId: String {
    let last = incidents.compactMap { Int($0.id.dropFirst(4)) }.max() ?? 141
    return "INC-\(max(last, 141) + 1)"
  }

  public mutating func declare(_ draft: IncidentDraft, at: Double) -> String {
    let id = nextIncidentId
    let by = accountId ?? "imani"
    let incident = Incident(
      id: id, title: draft.title.trimmingCharacters(in: .whitespacesAndNewlines),
      severity: draft.severity, env: draft.env, serviceIds: draft.serviceIds, commanderId: by,
      startedAt: at, resolvedAt: nil, status: .investigating,
      updates: [
        IncidentUpdate(
          id: "\(id)-u1", at: at, byId: by, status: .investigating,
          text: draft.summary.trimmingCharacters(in: .whitespacesAndNewlines))
      ], review: nil, impact: nil)
    incidents.insert(incident, at: 0)
    log(
      at, "incident.declared", "\(id) \(incident.title)", "/incidents/\(id)",
      [
        ("incident", .text(id)), ("severity", .text(draft.severity.rawValue)),
        ("services", .text(draft.serviceIds.joined(separator: ", "))),
      ])
    return id
  }

  public mutating func update(
    _ id: String, status: IncidentStatus, text: String, at: Double
  ) {
    guard let index = incidents.firstIndex(where: { $0.id == id }),
      incidents[index].status != .resolved
    else { return }
    var incident = incidents[index]
    let resolved = status == .resolved
    incident.status = status
    incident.resolvedAt = resolved ? at : nil
    incident.updates.append(
      IncidentUpdate(
        id: "\(id)-u\(incident.updates.count + 1)", at: at, byId: accountId ?? "imani",
        status: status, text: text.trimmingCharacters(in: .whitespacesAndNewlines)))
    incidents[index] = incident
    log(
      at, resolved ? "incident.resolved" : "incident.updated", "\(id) \(incident.title)",
      "/incidents/\(id)", [("incident", .text(id)), ("status", .text(status.rawValue))])
  }

  public mutating func reopen(_ id: String, at: Double) {
    guard let index = incidents.firstIndex(where: { $0.id == id }),
      incidents[index].status == .resolved
    else { return }
    var incident = incidents[index]
    // Reopening takes back the update that resolved it, so the incident reads as it did before.
    incident.updates.removeLast()
    incident.status = incident.updates.last?.status ?? .investigating
    incident.resolvedAt = nil
    incidents[index] = incident
    log(
      at, "incident.reopened", "\(id) \(incident.title)", "/incidents/\(id)",
      [("incident", .text(id)), ("status", .text(incident.status.rawValue))])
  }

  /// The incidents that are not resolved, the most severe first.
  public var openIncidents: [Incident] {
    incidents.filter { $0.status != .resolved }.sorted {
      $0.severity.rawValue != $1.severity.rawValue
        ? $0.severity.rawValue < $1.severity.rawValue : $0.startedAt > $1.startedAt
    }
  }

  // MARK: Alert rules

  public mutating func saveRule(_ id: String?, _ draft: RuleDraft, at: Double) -> String {
    let ruleId = id ?? "r-\(serial + 1)"
    let existing = rules.first { $0.id == ruleId }
    let rule = AlertRule(
      id: ruleId, name: draft.name.trimmingCharacters(in: .whitespaces),
      serviceId: draft.serviceId ?? "", env: existing?.env ?? env, metric: draft.metric,
      comparison: draft.comparison, threshold: draft.threshold ?? 0,
      forSeconds: draft.forSeconds ?? 0, severity: draft.severity, channels: draft.channels,
      description: draft.description.trimmingCharacters(in: .whitespacesAndNewlines),
      enabled: existing?.enabled ?? true, mutedUntil: existing?.mutedUntil)
    if let index = rules.firstIndex(where: { $0.id == ruleId }) {
      rules[index] = rule
    } else {
      rules.append(rule)
      serial += 1
    }
    log(
      at, existing == nil ? "rule.created" : "rule.updated", rule.name, "/alerts/\(ruleId)",
      [
        ("rule", .text(ruleId)), ("metric", .text(rule.metric.rawValue)),
        ("comparison", .text(rule.comparison.rawValue)), ("threshold", .number(rule.threshold)),
        ("forSeconds", .number(rule.forSeconds)),
      ])
    return ruleId
  }

  public mutating func toggleRule(_ id: String, on: Bool, at: Double) {
    guard let index = rules.firstIndex(where: { $0.id == id }) else { return }
    rules[index].enabled = on
    log(
      at, on ? "rule.enabled" : "rule.disabled", rules[index].name, "/alerts/\(id)",
      [("rule", .text(id))])
  }

  public mutating func muteRule(_ id: String, until: Double?, at: Double) {
    guard let index = rules.firstIndex(where: { $0.id == id }) else { return }
    rules[index].mutedUntil = until
    log(
      at, until == nil ? "rule.unmuted" : "rule.muted", rules[index].name, "/alerts/\(id)",
      [("rule", .text(id))])
  }

  /// Deletes a rule, and returns it with its place, for an Undo.
  public mutating func deleteRule(_ id: String, at: Double) -> (AlertRule, Int)? {
    guard let index = rules.firstIndex(where: { $0.id == id }) else { return nil }
    let rule = rules.remove(at: index)
    log(at, "rule.deleted", rule.name, nil, [("rule", .text(id))])
    return (rule, index)
  }

  public mutating func restoreRule(_ rule: AlertRule, at index: Int, when: Double) {
    if rules.contains(where: { $0.id == rule.id }) { return }
    rules.insert(rule, at: min(index, rules.count))
    log(when, "rule.restored", rule.name, "/alerts/\(rule.id)", [("rule", .text(rule.id))])
  }

  // MARK: Tokens

  /// A new secret for a key, with the start that is safe to show.
  public static func secret(_ key: String) -> (prefix: String, secret: String) {
    let body = Random.token(key, 36)
    return ("nj_\(body.prefix(6))", "nj_\(body)")
  }

  public mutating func createToken(
    name: String, scopes: [String], expiresAt: Double?, at: Double
  ) -> String {
    let id = "t-\(serial + 1)"
    let made = Self.secret("\(id):\(key(at))")
    let token = Token(
      id: id, name: name.trimmingCharacters(in: .whitespaces), prefix: made.prefix,
      secret: made.secret, scopes: scopes, createdById: accountId ?? "imani", createdAt: at,
      lastUsedAt: nil, expiresAt: expiresAt)
    tokens.append(token)
    serial += 1
    log(
      at, "token.created", token.name, "/access",
      [
        ("token", .text(id)), ("prefix", .text(token.prefix)),
        ("scopes", .text(scopes.joined(separator: ", "))),
      ])
    return id
  }

  public mutating func rotateToken(_ id: String, at: Double) {
    guard let index = tokens.firstIndex(where: { $0.id == id }) else { return }
    let old = tokens[index]
    let made = Self.secret("\(id):\(key(at))")
    tokens[index].prefix = made.prefix
    tokens[index].secret = made.secret
    tokens[index].lastUsedAt = nil
    log(
      at, "token.rotated", old.name, "/access",
      [("token", .text(id)), ("oldPrefix", .text(old.prefix)), ("newPrefix", .text(made.prefix))])
  }

  /// Revokes a token, and returns it with its place, for an Undo.
  public mutating func revokeToken(_ id: String, at: Double) -> (Token, Int)? {
    guard let index = tokens.firstIndex(where: { $0.id == id }) else { return nil }
    let token = tokens.remove(at: index)
    log(at, "token.revoked", token.name, "/access", [("token", .text(id)), ("prefix", .text(token.prefix))])
    return (token, index)
  }

  public mutating func restoreToken(_ token: Token, at index: Int, when: Double) {
    if tokens.contains(where: { $0.id == token.id }) { return }
    tokens.insert(token, at: min(index, tokens.count))
    log(when, "token.restored", token.name, "/access", [("token", .text(token.id))])
  }

  // MARK: Settings

  public mutating func rename(_ name: String) {
    guard let accountId else { return }
    settings.names[accountId] = name.trimmingCharacters(in: .whitespaces)
  }
}
