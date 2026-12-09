// A service's configuration at a version, as the web app builds it
// (`apps/ops/src/logic/config.ts`): what it started the quarter with, then
// every release's change up to that version, in order. Two versions'
// configurations differ by exactly the changes of the releases between them.
// The configuration is an ordered JSON value, so its tree and its text keep
// the order the web writes.

import Foundation
import PolymorphUI

public enum Config {
  static func object(_ members: [(String, PMJSONValue)]) -> PMJSONValue {
    .object(members.map { PMJSONMember($0.0, $0.1) })
  }

  static func base(_ service: Service, _ env: Env) -> PMJSONValue {
    let replicas = Double(Metrics.instanceCount(service, env))
    return object([
      ("service", .string(service.name)),
      ("environment", .string(env.rawValue)),
      ("version", .string("")),
      ("image", .string("")),
      ("baseImage", .string("distroless/base:2026.01")),
      ("replicas", .number(replicas)),
      (
        "resources",
        object([
          ("cpu", .string(service.tier == .critical ? "1000m" : "500m")),
          ("memory", .string("512Mi")),
        ])
      ),
      (
        "autoscaling",
        object([
          ("minReplicas", .number(replicas)),
          ("maxReplicas", .number(env == .production ? replicas * 2 : replicas)),
          ("targetCpuPercent", .number(70)),
        ])
      ),
      (
        "env",
        object([
          ("REGION", .string("eu-west-1")),
          ("LOG_LEVEL", .string(env == .development ? "debug" : "info")),
          ("LOG_FORMAT", .string("text")),
          ("DB_POOL_SIZE", .number(20)),
          ("UPSTREAM_TIMEOUT_MS", .number(5000)),
          ("UPSTREAM_RETRIES", .number(0)),
          ("SHUTDOWN_GRACE_SECONDS", .number(5)),
        ])
      ),
      ("featureFlags", object([("addressParserV2", .bool(false))])),
      (
        "limits",
        object([
          (
            "requestsPerMinute",
            .number(Double(600 + Random.between("\(service.id):rpm", 0, 6) * 50))
          ),
          ("maxBodyBytes", .number(4_194_304)),
        ])
      ),
      (
        "healthCheck",
        object([
          ("path", .string("/healthz")), ("intervalSeconds", .number(10)),
          ("timeoutSeconds", .number(2)),
        ])
      ),
      (
        "secrets",
        .array([
          .string("DATABASE_URL"), .string("SIGNING_KEY"),
          .string("\(service.name.uppercased().replacingOccurrences(of: "-", with: "_"))_API_KEY"),
        ])
      ),
    ])
  }

  static func json(_ scalar: Scalar) -> PMJSONValue {
    switch scalar {
    case .text(let text): .string(text)
    case .number(let number): .number(number)
    case .flag(let flag): .bool(flag)
    case .none: .null
    }
  }

  /// `value` with `path` set to `next`, keeping the order of the keys there and adding a new key
  /// at the end of its object.
  static func setting(_ value: PMJSONValue, _ path: ArraySlice<String>, _ next: PMJSONValue)
    -> PMJSONValue
  {
    guard let first = path.first else { return next }
    var members: [PMJSONMember] = []
    if case .object(let held) = value { members = held }
    if let index = members.firstIndex(where: { $0.key == first }) {
      members[index] = PMJSONMember(
        first, setting(members[index].value, path.dropFirst(), next))
    } else {
      members.append(
        PMJSONMember(first, setting(.object([]), path.dropFirst(), next)))
    }
    return .object(members)
  }

  /// The configuration of `version`. `releases` are the service's own, oldest first. A version the
  /// service never released reads as its first.
  public static func at(_ service: Service, _ env: Env, _ releases: [Release], _ version: String)
    -> PMJSONValue
  {
    var config = base(service, env)
    let upTo = max(0, releases.firstIndex { $0.version == version } ?? 0)
    for release in releases.prefix(upTo + 1) {
      for change in release.config {
        // Production's replica count is its own: a release's scale change applies there only.
        if change.path.first == "replicas" && env != .production { continue }
        config = setting(config, change.path[...], json(change.value))
      }
    }
    let shown = releases.indices.contains(upTo) ? releases[upTo].version : version
    config = setting(config, ["version"], .string(shown))
    config = setting(
      config, ["image"], .string("registry.parcelwise.example/\(service.name):\(shown)"))
    return config
  }

  /// The configuration as `JSON.stringify(config, null, 2)` writes it.
  public static func text(_ value: PMJSONValue, indent: String = "") -> String {
    let inner = indent + "  "
    switch value {
    case .null: return "null"
    case .bool(let flag): return flag ? "true" : "false"
    case .number(let number):
      return number == number.rounded() && abs(number) < 1e15
        ? String(Int64(number)) : String(number)
    case .string(let text): return quoted(text)
    case .array(let items):
      if items.isEmpty { return "[]" }
      return "[\n"
        + items.map { inner + text($0, indent: inner) }.joined(separator: ",\n") + "\n\(indent)]"
    case .object(let members):
      if members.isEmpty { return "{}" }
      return "{\n"
        + members.map { "\(inner)\(quoted($0.key)): \(text($0.value, indent: inner))" }
        .joined(separator: ",\n") + "\n\(indent)}"
    }
  }

  static func quoted(_ text: String) -> String {
    "\"" + text.replacingOccurrences(of: "\\", with: "\\\\").replacingOccurrences(
      of: "\"", with: "\\\"") + "\""
  }

  /// The releases after `from` up to and including `to`, oldest first, whichever is the newer.
  public static func releasesBetween(_ releases: [Release], _ from: String, _ to: String)
    -> [Release]
  {
    guard let one = releases.firstIndex(where: { $0.version == from }),
      let other = releases.firstIndex(where: { $0.version == to })
    else { return [] }
    return Array(releases[(min(one, other) + 1)..<(max(one, other) + 1)])
  }

  /// The code two versions differ by, as one text for each side: every release between them,
  /// each under its file's name. When `from` is the newer version the sides swap, so the diff
  /// reads as what going back would undo.
  public static func codeBetween(_ releases: [Release], _ from: String, _ to: String) -> (
    before: String, after: String
  ) {
    let between = releasesBetween(releases, from, to)
    let forward =
      (releases.firstIndex { $0.version == from } ?? -1)
      <= (releases.firstIndex { $0.version == to } ?? -1)
    let before = between.map { "// \($0.code.file)\n\($0.code.before)" }.joined(separator: "\n\n")
    let after = between.map { "// \($0.code.file)\n\($0.code.after)" }.joined(separator: "\n\n")
    return forward ? (before, after) : (after, before)
  }

  /// A JSON value from an audit entry's stored record.
  public static func record(_ event: AuditEvent) -> PMJSONValue {
    object([
      ("id", .string(event.id)),
      ("at", .number(event.at)),
      ("actorId", .string(event.actorId)),
      ("action", .string(event.action)),
      ("target", .string(event.target)),
      ("href", event.href.map { .string($0) } ?? .null),
      ("source", .string(event.source.rawValue)),
      ("ip", .string(event.ip)),
      ("detail", .object(event.detail.map { PMJSONMember($0.key, json($0.value)) })),
    ])
  }
}
