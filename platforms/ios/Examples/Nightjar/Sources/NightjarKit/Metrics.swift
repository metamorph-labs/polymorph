// The metrics, as the web app computes them (`apps/ops/src/logic/metrics.ts`).
// Nothing is stored: a service's traffic, errors and latency at a moment are
// a function of the service, the environment, the moment and the effects in
// force, so a chart of any window is computed when it is drawn and two
// screens always agree.

import Foundation

public struct Sample: Sendable {
  /// Requests a second.
  public var rps: Double
  /// The share of requests that fail, 0 to 1.
  public var errorRate: Double
  public var p50: Double
  public var p95: Double
  public var p99: Double
  /// Percent of the instances' CPU in use.
  public var cpu: Double
  /// Percent of the instances' memory in use.
  public var memory: Double
}

public enum Health: String, CaseIterable, Sendable {
  case healthy, degraded, down

  var order: Int {
    switch self {
    case .down: 0
    case .degraded: 1
    case .healthy: 2
    }
  }
}

public enum WindowId: String, Codable, CaseIterable, Sendable {
  case m15 = "15m", h1 = "1h", h6 = "6h", h24 = "24h"

  public var ms: Double {
    switch self {
    case .m15: 15 * 60_000
    case .h1: 60 * 60_000
    case .h6: 6 * 3_600_000
    case .h24: 24 * 3_600_000
    }
  }

  public var stepMs: Double {
    switch self {
    case .m15: 15_000
    case .h1: 60_000
    case .h6: 300_000
    case .h24: 1_200_000
    }
  }

  /// The last step boundary at or before `now`: a chart changes when a step ends, not each tick.
  public func end(_ now: Double) -> Double { (now / stepMs).rounded(.down) * stepMs }

  /// The moments of the window's rows, oldest first.
  public func moments(_ now: Double) -> [Double] {
    let end = end(now)
    return stride(from: end - ms + stepMs, through: end, by: stepMs).map { $0 }
  }
}

/// One step of a service's metrics over a window.
public struct SeriesRow: Sendable {
  public var at: Double
  public var rps: Double
  public var ok: Double
  public var client: Double
  public var server: Double
  public var errorRate: Double
  public var p50: Double
  public var p95: Double
  public var p99: Double
}

public struct Fleet: Sendable {
  public var rps: Double
  public var errorRate: Double
  /// The worst p95 among the critical services.
  public var p95: Double
  public var healthy: Int
  public var total: Int
}

public enum InstanceStatus: String, Sendable {
  case healthy, restarting
}

public struct Instance: Sendable {
  /// Its place in the service, which a restart is keyed by.
  public var slot: String
  public var id: String
  public var zone: String
  public var status: InstanceStatus
  public var cpu: Double
  public var memory: Double
  public var startedAt: Double
}

public enum Metrics {
  static let envScale: [Env: Double] = [.production: 1, .staging: 0.06, .development: 0.015]
  public static let restartMs: Double = 20_000

  static func clamp(_ value: Double, _ low: Double, _ high: Double) -> Double {
    min(high, max(low, value))
  }

  static func round(_ value: Double, _ digits: Int = 0) -> Double {
    let scale = pow(10, Double(digits))
    return (value * scale).rounded() / scale
  }

  /// How busy the day is at a moment, about 0.25 at night and 1 in mid-afternoon UTC.
  public static func busyness(_ t: Double) -> Double {
    let hour = (t / 3_600_000).truncatingRemainder(dividingBy: 24)
    return 0.62 + 0.38 * cos((hour - 14) / 24 * 2 * .pi)
  }

  static func effect(_ effects: [Effect], _ serviceId: String, _ env: Env, _ t: Double) -> (
    errors: Double, latency: Double
  ) {
    var errors = 0.0
    var latency = 1.0
    for effect in effects
    where effect.serviceId == serviceId && effect.env == env && t >= effect.from && t < effect.to {
      errors += effect.errors
      latency *= effect.latency
    }
    return (errors, latency)
  }

  public static func sample(_ service: Service, _ env: Env, _ t: Double, _ effects: [Effect])
    -> Sample
  {
    let key = "\(service.id):\(env.rawValue)"
    let busy = busyness(t)
    let effect = effect(effects, service.id, env, t)
    let drift = Random.drift
    let rps =
      service.rps * (envScale[env] ?? 1) * busy
      * (1 + 0.08 * drift("\(key):rps", t, 90_000) + 0.04 * drift("\(key):rps:fast", t, 12_000))
    let errorRate = clamp(
      service.errorRate
        * (1 + 0.5 * drift("\(key):err", t, 300_000) + 0.3 * drift("\(key):err:fast", t, 20_000))
        + effect.errors * (1 + 0.22 * drift("\(key):fault", t, 40_000)),
      0, 1)
    let p50 =
      service.latency * (0.9 + 0.2 * busy)
      * (1 + 0.06 * drift("\(key):lat", t, 120_000) + 0.03 * drift("\(key):lat:fast", t, 10_000))
      * effect.latency
    return Sample(
      rps: rps, errorRate: errorRate, p50: p50,
      p95: p50 * (2.4 + 0.3 * drift("\(key):p95", t, 60_000)),
      p99: p50 * (4.2 + 0.8 * drift("\(key):p99", t, 45_000)),
      cpu: clamp(
        20 + 36 * busy * (1 + 0.1 * drift("\(key):cpu", t, 75_000)) + (effect.latency - 1) * 24,
        2, 99),
      memory: clamp(
        46 + 16 * Random.unit("\(key):mem") + 5 * drift("\(key):mem", t, 1_800_000), 5, 98))
  }

  /// What a sample says about a service: failing, worse than it should be, or fine.
  public static func health(_ service: Service, _ sample: Sample) -> Health {
    if sample.errorRate >= 0.1 { return .down }
    if sample.errorRate >= 0.02 || sample.p95 > service.latency * 2.7 * 1.5 { return .degraded }
    return .healthy
  }

  /// One service's metrics over a window, a row for each step, oldest first.
  public static func series(
    _ service: Service, _ env: Env, _ window: WindowId, _ now: Double, _ effects: [Effect]
  ) -> [SeriesRow] {
    window.moments(now).map { t in
      let sample = sample(service, env, t, effects)
      let client =
        sample.rps * 0.014 * (1 + 0.4 * Random.drift("\(service.id):\(env.rawValue):4xx", t, 180_000))
      let server = sample.rps * sample.errorRate
      return SeriesRow(
        at: t, rps: round(sample.rps, 1), ok: round(max(0, sample.rps - client - server), 1),
        client: round(client, 1), server: round(server, 1),
        errorRate: round(sample.errorRate, 4), p50: round(sample.p50), p95: round(sample.p95),
        p99: round(sample.p99))
    }
  }

  /// The teams, in the order their first service is listed.
  public static func teams(_ services: [Service]) -> [String] {
    var seen: [String] = []
    for service in services where !seen.contains(service.team) { seen.append(service.team) }
    return seen
  }

  /// Requests a second by team at each step of a window.
  public static func fleetTraffic(
    _ services: [Service], _ env: Env, _ window: WindowId, _ now: Double, _ effects: [Effect]
  ) -> [(at: Double, teams: [String: Double])] {
    window.moments(now).map { t in
      var teams: [String: Double] = [:]
      for service in services {
        teams[service.team, default: 0] += sample(service, env, t, effects).rps
      }
      return (t, teams.mapValues { round($0) })
    }
  }

  public static func fleet(_ services: [Service], _ env: Env, _ t: Double, _ effects: [Effect])
    -> Fleet
  {
    var rps = 0.0
    var failed = 0.0
    var p95 = 0.0
    var healthy = 0
    for service in services {
      let sample = sample(service, env, t, effects)
      rps += sample.rps
      failed += sample.rps * sample.errorRate
      if service.tier == .critical { p95 = max(p95, sample.p95) }
      if health(service, sample) == .healthy { healthy += 1 }
    }
    return Fleet(
      rps: rps, errorRate: rps == 0 ? 0 : failed / rps, p95: p95, healthy: healthy,
      total: services.count)
  }

  /// A few recent values of one measure, oldest first, for a sparkline.
  public static func recent(
    _ now: Double, points: Int = 12, stepMs: Double = 60_000, _ read: (Double) -> Double
  ) -> [Double] {
    let end = (now / stepMs).rounded(.down) * stepMs
    return (0..<points).map { read(end - Double(points - 1 - $0) * stepMs) }
  }

  /// The mean error rate of each service in each of the last `hours` hours, 0 to 1, by the
  /// hour's start.
  public static func errorGrid(
    _ services: [Service], _ env: Env, _ now: Double, _ effects: [Effect], hours: Int = 12
  ) -> [(service: Service, hour: Double, errors: Double)] {
    let thisHour = (now / 3_600_000).rounded(.down) * 3_600_000
    var cells: [(Service, Double, Double)] = []
    for service in services {
      for back in stride(from: hours - 1, through: 0, by: -1) {
        let start = thisHour - Double(back) * 3_600_000
        var sum = 0.0
        var count = 0
        var t = start
        while t < start + 3_600_000 && t <= now {
          sum += sample(service, env, t, effects).errorRate
          count += 1
          t += 300_000
        }
        cells.append((service, start, count == 0 ? 0 : round(sum / Double(count), 4)))
      }
    }
    return cells
  }

  /// A sample of request latencies in milliseconds, as a trace store would return: most near the
  /// median and a long tail of slow ones. It changes every ten seconds.
  public static func latencySample(
    _ service: Service, _ env: Env, _ now: Double, _ effects: [Effect], count: Int = 400
  ) -> [Double] {
    let bucket = Int64((now / 10_000).rounded(.down))
    let next = Random.stream("\(service.id):\(env.rawValue):latency:\(bucket)")
    let median = sample(service, env, now, effects).p50
    return (0..<count).map { _ in
      // Box–Muller: two uniform draws make one normal one.
      let normal = sqrt(-2 * log(1 - next())) * cos(2 * .pi * next())
      return round(median * exp(0.52 * normal), 1)
    }
  }

  public static func instanceCount(_ service: Service, _ env: Env) -> Int {
    switch env {
    case .production: service.instances
    case .staging: 2
    case .development: 1
    }
  }

  /// A service's instances in an environment. Each started when the running version was
  /// deployed, or when a person last restarted it, and it takes twenty seconds to come back.
  public static func instances(
    _ service: Service, _ env: Env, _ now: Double, _ effects: [Effect], deployedAt: Double,
    restarts: [String: Double], zones: [String]
  ) -> [Instance] {
    let sample = sample(service, env, now, effects)
    return (0..<instanceCount(service, env)).map { index in
      let slot = "\(service.id):\(env.rawValue):\(index)"
      let restartedAt = restarts[slot] ?? 0
      let startedAt = max(deployedAt, restartedAt)
      let restarting = restartedAt > 0 && now - restartedAt < restartMs
      let lean = Random.drift("\(slot):lean", now, 50_000)
      let first = Random.token("\(service.id):\(env.rawValue):\(key(deployedAt))", 5)
      let second = Random.token("\(slot):\(key(startedAt))", 5)
      return Instance(
        slot: slot, id: "\(service.name)-\(first)-\(second)",
        zone: zones.isEmpty ? "" : zones[index % zones.count],
        status: restarting ? .restarting : .healthy,
        cpu: restarting ? 0 : clamp(sample.cpu * (1 + 0.18 * lean), 1, 99).rounded(),
        memory: restarting ? 0 : clamp(sample.memory * (1 + 0.1 * lean), 1, 99).rounded(),
        startedAt: startedAt)
    }
  }
}
