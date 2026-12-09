// The records Nightjar holds, as the web app's `data/types.ts` declares them.
// A moment is milliseconds since 1970, a whole number held as a Double, so
// the simulation's arithmetic and its keys read it as the web does.

import Foundation

public enum Env: String, Codable, CaseIterable, Hashable, Sendable {
  case production, staging, development
}

public enum Tier: String, Codable, Sendable {
  case critical, standard, `internal`
}

public struct Service: Codable, Hashable, Sendable {
  public var id: String
  public var name: String
  public var summary: String
  public var team: String
  public var tier: Tier
  public var language: String
  public var repository: String
  /// Requests a second in production at the middle of the day.
  public var rps: Double
  /// The median latency in milliseconds when nothing is wrong.
  public var latency: Double
  /// The share of requests that fail when nothing is wrong, 0 to 1.
  public var errorRate: Double
  /// How many instances production runs.
  public var instances: Int
}

public struct Person: Codable, Hashable, Sendable {
  public var id: String
  public var name: String
  public var title: String
  /// Whether the sign-in screen offers this person as a stand-in account.
  public var account: Bool
}

/// A scalar of a configuration or of an audit entry's stored record.
public enum Scalar: Codable, Hashable, Sendable {
  case text(String)
  case number(Double)
  case flag(Bool)
  case none

  public init(from decoder: Decoder) throws {
    let box = try decoder.singleValueContainer()
    if box.decodeNil() {
      self = .none
    } else if let flag = try? box.decode(Bool.self) {
      self = .flag(flag)
    } else if let number = try? box.decode(Double.self) {
      self = .number(number)
    } else {
      self = .text(try box.decode(String.self))
    }
  }

  public func encode(to encoder: Encoder) throws {
    var box = encoder.singleValueContainer()
    switch self {
    case .text(let text): try box.encode(text)
    case .number(let number): try box.encode(number)
    case .flag(let flag): try box.encode(flag)
    case .none: try box.encodeNil()
    }
  }
}

public struct ConfigChange: Codable, Hashable, Sendable {
  public var path: [String]
  public var value: Scalar
}

public struct CodeChange: Codable, Hashable, Sendable {
  public var file: String
  public var before: String
  public var after: String
}

public struct Release: Codable, Hashable, Sendable {
  public var serviceId: String
  public var version: String
  public var commit: String
  public var authorId: String
  public var message: String
  public var builtAt: Double
  public var config: [ConfigChange]
  public var code: CodeChange
}

public enum Strategy: String, Codable, Sendable {
  case rolling, canary, rollback
}

/// What a release does to a service while it is the one running: the seeded fault.
public struct Regression: Codable, Hashable, Sendable {
  /// Added to the error rate, 0 to 1.
  public var errors: Double
  /// Multiplies the latency.
  public var latency: Double
}

public struct Deploy: Codable, Hashable, Sendable, Identifiable {
  public var id: String
  public var serviceId: String
  public var env: Env
  public var version: String
  /// The version that ran before, which a rollback returns to.
  public var previousVersion: String?
  public var strategy: Strategy
  /// How long a canary bakes, in seconds.
  public var bakeSeconds: Double
  public var byId: String
  public var note: String
  public var startedAt: Double
  /// The moment it was paused, while it is.
  public var pausedAt: Double?
  /// The time it has spent paused before now, in milliseconds.
  public var pausedMs: Double
  /// The step a seeded deploy fails at.
  public var failsAt: Int?
  /// The moment a person stopped it by rolling back before it ended.
  public var cancelledAt: Double?
  /// The deploy this one rolls back.
  public var rollbackOf: String?
  /// The rollback that replaced this one.
  public var rolledBackBy: String?
  public var regression: Regression?
  /// Whether its end has been written to the audit trail.
  public var settled: Bool
  /// Its record fails to load the first time it is opened, which shows the page's failed state.
  public var archived: Bool?
}

public enum Severity: String, Codable, CaseIterable, Sendable {
  case sev1, sev2, sev3
}

public enum IncidentStatus: String, Codable, CaseIterable, Sendable {
  case investigating, identified, monitoring, resolved
}

public struct IncidentUpdate: Codable, Hashable, Sendable {
  public var id: String
  public var at: Double
  public var byId: String
  public var status: IncidentStatus
  public var text: String
}

public struct IncidentReview: Codable, Hashable, Sendable {
  public var summary: String
  public var impact: String
  public var cause: String
  public var followUps: [String]
}

public struct Incident: Codable, Hashable, Sendable, Identifiable {
  public var id: String
  public var title: String
  public var severity: Severity
  public var env: Env
  public var serviceIds: [String]
  public var commanderId: String
  public var startedAt: Double
  public var resolvedAt: Double?
  public var status: IncidentStatus
  public var updates: [IncidentUpdate]
  public var review: IncidentReview?
  /// What a seeded incident did to its services while it was open.
  public var impact: Regression?
}

public enum RuleMetric: String, Codable, CaseIterable, Sendable {
  case errorRate, p95, rps, cpu
}

public enum Comparison: String, Codable, CaseIterable, Sendable {
  case above, below
}

public enum RuleSeverity: String, Codable, CaseIterable, Sendable {
  case page, ticket
}

public struct AlertRule: Codable, Hashable, Sendable, Identifiable {
  public var id: String
  public var name: String
  public var serviceId: String
  public var env: Env
  public var metric: RuleMetric
  public var comparison: Comparison
  /// In the metric's unit: percent, milliseconds, requests a second, percent.
  public var threshold: Double
  /// How long the condition holds before the rule fires, in seconds.
  public var forSeconds: Double
  public var severity: RuleSeverity
  public var channels: [String]
  public var description: String
  public var enabled: Bool
  public var mutedUntil: Double?
}

public struct Token: Codable, Hashable, Sendable, Identifiable {
  public var id: String
  public var name: String
  /// The start of the secret, which is safe to show.
  public var prefix: String
  public var secret: String
  public var scopes: [String]
  public var createdById: String
  public var createdAt: Double
  public var lastUsedAt: Double?
  public var expiresAt: Double?
}

public enum AuditSource: String, Codable, Sendable {
  case console, cli, api
}

public struct DetailEntry: Codable, Hashable, Sendable {
  public var key: String
  public var value: Scalar
}

public struct AuditEvent: Codable, Hashable, Sendable, Identifiable {
  public var id: String
  public var at: Double
  public var actorId: String
  /// A dotted name: `deploy.started`, `token.rotated`.
  public var action: String
  /// What it was done to, in words.
  public var target: String
  /// The web address of the target's page, which the app reads as a destination.
  public var href: String?
  public var source: AuditSource
  public var ip: String
  public var detail: [DetailEntry]
}

public struct Option: Codable, Hashable, Sendable {
  public var value: String
  public var label: String
}

public struct Product: Codable, Hashable, Sendable {
  public var name: String
  public var company: String
  public var tagline: String
}

/// What never changes: the company, its people, its services and the choices a form offers.
public struct Catalog: Sendable {
  public var product: Product
  public var people: [Person]
  public var services: [Service]
  public var zones: [String]
  public var channels: [Option]
  public var scopes: [Option]

  public func service(_ id: String) -> Service? { services.first { $0.id == id } }
  public func person(_ id: String) -> Person? { people.first { $0.id == id } }
}

/// The seeded history, its moments resolved against one moment.
public struct Seed: Sendable {
  public var releases: [Release]
  public var deploys: [Deploy]
  public var incidents: [Incident]
  public var rules: [AlertRule]
  public var tokens: [Token]
  public var audit: [AuditEvent]
}

/// `Resources/data.json`: the catalogue and the history, every moment written as milliseconds
/// from the moment it was seeded at.
public struct SeedFile: Sendable {
  public var catalog: Catalog
  /// The history as written, with offsets in place of moments.
  var written: Seed

  private struct Raw: Decodable {
    var product: Product
    var people: [Person]
    var services: [Service]
    var zones: [String]
    var channels: [Option]
    var scopes: [Option]
    var releases: [Release]
    var deploys: [Deploy]
    var incidents: [Incident]
    var rules: [AlertRule]
    var tokens: [Token]
    var audit: [AuditEvent]
  }

  public static func decode(_ data: Data) throws -> SeedFile {
    let raw = try JSONDecoder().decode(Raw.self, from: data)
    return SeedFile(
      catalog: Catalog(
        product: raw.product, people: raw.people, services: raw.services, zones: raw.zones,
        channels: raw.channels, scopes: raw.scopes),
      written: Seed(
        releases: raw.releases, deploys: raw.deploys, incidents: raw.incidents, rules: raw.rules,
        tokens: raw.tokens, audit: raw.audit))
  }

  /// The history as if it were seeded at `now`.
  public func seed(at now: Double) -> Seed {
    var seed = written
    for index in seed.releases.indices { seed.releases[index].builtAt += now }
    for index in seed.deploys.indices {
      seed.deploys[index].startedAt += now
      seed.deploys[index].pausedAt = seed.deploys[index].pausedAt.map { $0 + now }
      seed.deploys[index].cancelledAt = seed.deploys[index].cancelledAt.map { $0 + now }
    }
    for index in seed.incidents.indices {
      seed.incidents[index].startedAt += now
      seed.incidents[index].resolvedAt = seed.incidents[index].resolvedAt.map { $0 + now }
      for update in seed.incidents[index].updates.indices {
        seed.incidents[index].updates[update].at += now
      }
    }
    for index in seed.rules.indices {
      seed.rules[index].mutedUntil = seed.rules[index].mutedUntil.map { $0 + now }
    }
    for index in seed.tokens.indices {
      seed.tokens[index].createdAt += now
      seed.tokens[index].lastUsedAt = seed.tokens[index].lastUsedAt.map { $0 + now }
      seed.tokens[index].expiresAt = seed.tokens[index].expiresAt.map { $0 + now }
    }
    for index in seed.audit.indices { seed.audit[index].at += now }
    return seed
  }
}
