// Alert rules read against the live metrics, as the web app reads them
// (`apps/ops/src/logic/alerts.ts`). A rule's state is computed, never stored.

import Foundation

public enum RuleState: String, CaseIterable, Sendable {
  case firing, pending, ok, muted, off
}

public struct RuleReading: Sendable {
  public var state: RuleState
  /// The metric now, in the unit a threshold is written in.
  public var value: Double
}

/// What a person fills in to make or change a rule.
public struct RuleDraft: Equatable, Sendable {
  public var name = ""
  public var serviceId: String?
  public var metric: RuleMetric = .errorRate
  public var comparison: Comparison = .above
  public var threshold: Double?
  public var forSeconds: Double? = 300
  public var severity: RuleSeverity = .page
  public var channels: [String] = ["pager", "chat"]
  public var description = ""

  public init() {}

  public init(_ rule: AlertRule) {
    name = rule.name
    serviceId = rule.serviceId
    metric = rule.metric
    comparison = rule.comparison
    threshold = rule.threshold
    forSeconds = rule.forSeconds
    severity = rule.severity
    channels = rule.channels
    description = rule.description
  }
}

public enum RuleField: String, CaseIterable, Sendable {
  case name, serviceId, threshold, forSeconds, channels
}

public enum RuleFault: Sendable {
  case missing, range
}

public enum Rules {
  /// How far apart the moments a rule's duration is checked at are, at most.
  static let checkMs: Double = 15_000

  /// A sample's value of a rule's metric, in the unit a threshold is written in.
  public static func value(_ metric: RuleMetric, _ sample: Sample) -> Double {
    switch metric {
    case .errorRate: sample.errorRate * 100
    case .p95: sample.p95
    case .rps: sample.rps
    case .cpu: sample.cpu
    }
  }

  static func holds(_ comparison: Comparison, _ threshold: Double, _ value: Double) -> Bool {
    comparison == .above ? value > threshold : value < threshold
  }

  /// A rule's state. It fires when its condition has held at every check across its duration.
  /// It is pending while the condition holds now and has not held for that long.
  public static func read(_ rule: AlertRule, _ service: Service, at now: Double, _ effects: [Effect])
    -> RuleReading
  {
    let current = value(rule.metric, Metrics.sample(service, rule.env, now, effects))
    if !rule.enabled { return RuleReading(state: .off, value: current) }
    if let muted = rule.mutedUntil, muted > now { return RuleReading(state: .muted, value: current) }
    if !holds(rule.comparison, rule.threshold, current) {
      return RuleReading(state: .ok, value: current)
    }
    let span = rule.forSeconds * 1000
    let step = max(checkMs, span / 40)
    var back = step
    while back <= span {
      let then = value(rule.metric, Metrics.sample(service, rule.env, now - back, effects))
      if !holds(rule.comparison, rule.threshold, then) {
        return RuleReading(state: .pending, value: current)
      }
      back += step
    }
    return RuleReading(state: .firing, value: current)
  }

  /// What stops a draft from being saved, by field. An empty result means it can be.
  public static func faults(_ draft: RuleDraft) -> [RuleField: RuleFault] {
    var faults: [RuleField: RuleFault] = [:]
    if draft.name.trimmingCharacters(in: .whitespaces).isEmpty { faults[.name] = .missing }
    if draft.serviceId == nil { faults[.serviceId] = .missing }
    if let threshold = draft.threshold {
      if threshold < 0 || ((draft.metric == .errorRate || draft.metric == .cpu) && threshold > 100)
      {
        faults[.threshold] = .range
      }
    } else {
      faults[.threshold] = .missing
    }
    if let seconds = draft.forSeconds {
      if seconds < 30 { faults[.forSeconds] = .range }
    } else {
      faults[.forSeconds] = .missing
    }
    if draft.channels.isEmpty { faults[.channels] = .missing }
    return faults
  }
}
