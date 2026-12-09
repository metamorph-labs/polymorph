// What a deploy is doing at a moment, as the web app reads it
// (`apps/ops/src/logic/deploys.ts`). A deploy stores when it started, how
// long it has been paused and where a seeded one fails. Its step, its
// progress and its outcome are read from those and the clock, so a deploy
// that runs while the app is closed has still ended when it opens.

import Foundation

public enum StepKind: String, Sendable {
  case build, migrate, canary, bake, rollout, shift, verify
}

public struct Step: Hashable, Sendable {
  public var kind: StepKind
  /// How much traffic the new version takes when the step ends, 0 to 100.
  public var traffic: Int
  public var seconds: Double
}

public enum DeployStatus: String, CaseIterable, Sendable {
  case running, paused, succeeded, failed, rolledBack = "rolled-back"

  public var active: Bool { self == .running || self == .paused }
}

public struct DeployReading: Sendable {
  public var status: DeployStatus
  public var steps: [Step]
  /// The step that is running, or the one a stopped deploy stopped in. The count when it ended.
  public var stepIndex: Int
  /// How far the whole deploy is, 0 to 100.
  public var percent: Double
  /// How long it has run, without its pauses, in milliseconds.
  public var elapsedMs: Double
  /// When it ended, or nil while it has not.
  public var endedAt: Double?
  /// When the new version first took traffic, or nil if it never did.
  public var liveAt: Double?

  /// The step to name: the one running, or the last.
  public var step: Step { steps[min(stepIndex, steps.count - 1)] }
  public var totalMs: Double { steps.reduce(0) { $0 + $1.seconds } * 1000 }
}

/// A stretch of time in which a service in an environment is worse than its normal.
public struct Effect: Hashable, Sendable {
  public var serviceId: String
  public var env: Env
  public var from: Double
  public var to: Double
  /// Added to the error rate, 0 to 1.
  public var errors: Double
  /// Multiplies the latency.
  public var latency: Double
}

public enum Deploys {
  public static func steps(_ strategy: Strategy, bakeSeconds: Double) -> [Step] {
    switch strategy {
    case .rollback:
      return [
        Step(kind: .shift, traffic: 50, seconds: 5),
        Step(kind: .rollout, traffic: 100, seconds: 8),
        Step(kind: .verify, traffic: 100, seconds: 6),
      ]
    case .canary:
      return [
        Step(kind: .build, traffic: 0, seconds: 6),
        Step(kind: .canary, traffic: 5, seconds: 6),
        Step(kind: .bake, traffic: 5, seconds: bakeSeconds),
        Step(kind: .rollout, traffic: 50, seconds: 7),
        Step(kind: .rollout, traffic: 100, seconds: 8),
        Step(kind: .verify, traffic: 100, seconds: 6),
      ]
    case .rolling:
      return [
        Step(kind: .build, traffic: 0, seconds: 6),
        Step(kind: .migrate, traffic: 0, seconds: 4),
        Step(kind: .rollout, traffic: 25, seconds: 7),
        Step(kind: .rollout, traffic: 50, seconds: 7),
        Step(kind: .rollout, traffic: 100, seconds: 8),
        Step(kind: .verify, traffic: 100, seconds: 6),
      ]
    }
  }

  /// The seconds before the step at `index` starts.
  static func secondsBefore(_ steps: [Step], _ index: Int) -> Double {
    steps.prefix(max(0, index)).reduce(0) { $0 + $1.seconds }
  }

  public static func read(_ deploy: Deploy, at now: Double) -> DeployReading {
    let steps = steps(deploy.strategy, bakeSeconds: deploy.bakeSeconds)
    let total = secondsBefore(steps, steps.count) * 1000
    let firstTraffic = steps.firstIndex { $0.traffic > 0 } ?? steps.count
    let liveAfter = secondsBefore(steps, firstTraffic) * 1000
    // A failed or cancelled deploy stops the clock where it stopped.
    let failAfter = deploy.failsAt.map { secondsBefore(steps, $0 + 1) * 1000 } ?? .infinity
    let stop = deploy.cancelledAt ?? deploy.pausedAt ?? now
    let elapsed = max(0, stop - deploy.startedAt - deploy.pausedMs)
    let ran = min(elapsed, total, failAfter)

    var stepIndex = steps.count
    var passed = 0.0
    for (index, step) in steps.enumerated() {
      let length = step.seconds * 1000
      if ran < passed + length {
        stepIndex = index
        break
      }
      passed += length
    }

    let liveAt =
      ran >= liveAfter && failAfter > liveAfter
      ? deploy.startedAt + deploy.pausedMs + liveAfter : nil
    let percent = total == 0 ? 100 : (ran / total * 100).rounded()
    var reading = DeployReading(
      status: .running, steps: steps, stepIndex: stepIndex, percent: percent, elapsedMs: ran,
      endedAt: nil, liveAt: liveAt)

    if let cancelled = deploy.cancelledAt {
      reading.status = .rolledBack
      reading.endedAt = cancelled
    } else if elapsed >= failAfter {
      reading.status = .failed
      reading.stepIndex = deploy.failsAt ?? stepIndex
      reading.endedAt = deploy.startedAt + deploy.pausedMs + failAfter
    } else if elapsed >= total {
      reading.status = deploy.rolledBackBy == nil ? .succeeded : .rolledBack
      reading.stepIndex = steps.count
      reading.percent = 100
      reading.endedAt = deploy.startedAt + deploy.pausedMs + total
    } else {
      reading.status = deploy.pausedAt == nil ? .running : .paused
    }
    return reading
  }

  /// The deploy whose version a service runs in an environment at a moment: the last one that
  /// finished all its steps by then. A failed deploy changes nothing.
  public static func current(
    _ deploys: [Deploy], serviceId: String, env: Env, at: Double
  ) -> Deploy? {
    var current: Deploy?
    var currentEnd = -Double.infinity
    for deploy in deploys where deploy.serviceId == serviceId && deploy.env == env {
      if deploy.cancelledAt != nil || deploy.failsAt != nil { continue }
      guard let ended = read(deploy, at: at).endedAt, ended <= at else { continue }
      if ended > currentEnd {
        current = deploy
        currentEnd = ended
      }
    }
    return current
  }

  /// The stretches the deploys cause. A release with a regression is felt from the moment it
  /// takes traffic until the next deploy of that service takes traffic away from it.
  public static func effects(_ deploys: [Deploy], at now: Double) -> [Effect] {
    var effects: [Effect] = []
    for deploy in deploys {
      guard let regression = deploy.regression, let liveAt = read(deploy, at: now).liveAt else {
        continue
      }
      var to = deploy.cancelledAt ?? .infinity
      for other in deploys
      where other.id != deploy.id && other.serviceId == deploy.serviceId
        && other.env == deploy.env
      {
        if other.startedAt <= deploy.startedAt || other.failsAt != nil { continue }
        let reading = read(other, at: now)
        // A rollback takes the traffic back over its steps: the fault ends when it ends.
        let ends = other.strategy == .rollback ? reading.endedAt : reading.liveAt
        if let ends, ends < to { to = ends }
      }
      effects.append(
        Effect(
          serviceId: deploy.serviceId, env: deploy.env, from: liveAt, to: to,
          errors: regression.errors, latency: regression.latency))
    }
    return effects
  }

  /// The stretches a seeded incident made its services worse for.
  public static func incidentEffects(_ incidents: [Incident]) -> [Effect] {
    incidents.flatMap { incident -> [Effect] in
      guard let impact = incident.impact else { return [] }
      return incident.serviceIds.map {
        Effect(
          serviceId: $0, env: incident.env, from: incident.startedAt,
          to: incident.resolvedAt ?? .infinity, errors: impact.errors, latency: impact.latency)
      }
    }
  }

  /// The next version after `version`, by its last number.
  public static func nextPatch(_ version: String) -> String {
    let parts = version.split(separator: ".").map { Int($0) ?? 0 } + [0, 0, 0]
    return "\(parts[0]).\(parts[1]).\(parts[2] + 1)"
  }
}
