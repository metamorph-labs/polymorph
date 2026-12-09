// A segment rule's controls and words (`apps/analytics/src/parts/rules.ts`): which comparisons and
// values a field takes, a rule to start from, and a rule in words.

import Foundation

/// How a rule's field is compared, which decides the controls a rule shows.
enum FieldShape: Sendable {
  case list, number, feature, flag
}

/// A value a rule can compare with: its key and its words.
struct RuleValue: Hashable, Sendable {
  let value: String
  let label: String
}

enum Rules {
  static func shapeOf(_ field: RuleField) -> FieldShape {
    switch field {
    case .plan, .country, .channel, .device: .list
    case .seats, .mrr, .tenure: .number
    case .feature: .feature
    case .activated, .churned: .flag
    }
  }

  /// The comparisons a field takes.
  static func opsOf(_ field: RuleField) -> [RuleOp] {
    switch shapeOf(field) {
    case .number: [.atLeast, .atMost, .is]
    case .flag: [.is]
    default: [.is, .isNot]
    }
  }

  private static func dimOf(_ field: RuleField) -> Dim {
    switch field {
    case .plan: .plan
    case .country: .country
    case .channel: .channel
    case .device: .device
    default: .feature
    }
  }

  /// The values a field can be compared with, or nil for a field that takes a number.
  static func valuesOf(_ field: RuleField) -> [RuleValue]? {
    switch shapeOf(field) {
    case .number: nil
    case .flag: [RuleValue(value: "yes", label: Words.yes), RuleValue(value: "no", label: Words.no)]
    default: Query.dimValues(dimOf(field)).map { RuleValue(value: $0.key, label: $0.label) }
    }
  }

  /// A rule to start from when a field is chosen.
  static func ruleFor(_ field: RuleField) -> Rule {
    Rule(field: field, op: opsOf(field)[0], value: valuesOf(field)?.first?.value ?? "")
  }

  /// A rule in words: `Plan is not Free`, `Seats is at least 20`, `Automations has been used`.
  static func ruleText(_ rule: Rule) -> String {
    let value = valuesOf(rule.field)?.first { $0.value == rule.value }?.label ?? rule.value
    if shapeOf(rule.field) == .feature { return "\(value) \(Words.featureOpLabel(rule.op))" }
    return "\(Words.fieldLabel(rule.field)) \(Words.opLabel(rule.op)) \(value)"
  }
}
