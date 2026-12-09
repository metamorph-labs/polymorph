// One account read by itself (`apps/analytics/src/logic/account.ts`): what it has done, and how
// much it uses the product.

import Foundation

enum MomentKind: Sendable {
  case signup, activate, firstUse, upgrade, downgrade, churn
}

/// A thing an account did that is worth a line in its history.
struct Moment: Hashable, Sendable {
  let kind: MomentKind
  /// The day it happened, in the workspace's time zone.
  let day: Int
  /// The plan after it.
  let plan: Int
  /// The plan before it, for a move between plans.
  let fromPlan: Int
  /// The feature, for a first use.
  let feature: Int
  /// Monthly revenue after it, in US cents, for a move between plans.
  let mrr: Int
}

enum AccountHistory {
  private static func kindOf(_ type: Int) -> MomentKind? {
    switch type {
    case EventType.signup: .signup
    case EventType.activate: .activate
    case EventType.upgrade: .upgrade
    case EventType.downgrade: .downgrade
    case EventType.churn: .churn
    default: nil
    }
  }

  /// An account's history, newest first. Every feature use would bury the rest, so a feature shows
  /// once, the first time the account used it.
  static func momentsOf(_ data: Dataset, _ account: Account, _ offset: Int) -> [Moment] {
    var moments: [Moment] = []
    var seen = Set<Int>()
    for event in data.eventsOf(account.index) {
      let day = Time.dayOfMinute(event.t, offset)
      if event.type == EventType.feature {
        if !seen.insert(event.feature).inserted { continue }
        moments.append(Moment(kind: .firstUse, day: day, plan: event.plan, fromPlan: -1, feature: event.feature, mrr: 0))
        continue
      }
      guard let kind = kindOf(event.type) else { continue }
      moments.append(
        Moment(
          kind: kind, day: day, plan: event.plan, fromPlan: event.fromPlan, feature: -1,
          mrr: event.prev + event.amount))
    }
    return moments.reversed()
  }

  /// How many times an account used a feature in each of the last weeks of data, oldest first.
  static func weeklyUses(_ data: Dataset, _ account: Account, _ weeks: Int) -> [Int] {
    var counts = [Int](repeating: 0, count: weeks)
    let end = (data.lastDay + 1) * dayMinutes
    let events = data.events
    for position in data.byAccount[account.index] {
      let index = Int(position)
      if Int(events.type[index]) != EventType.feature { continue }
      let back = floorDiv(end - 1 - Int(events.t[index]), 7 * dayMinutes)
      if back >= 0 && back < weeks { counts[weeks - 1 - back] += 1 }
    }
    return counts
  }

  /// Every feature use an account has made.
  static func usesOf(_ data: Dataset, _ account: Account) -> Int {
    data.byAccount[account.index].reduce(0) { $0 + (Int(data.events.type[Int($1)]) == EventType.feature ? 1 : 0) }
  }

  /// The features an account has used, by index, in catalogue order.
  static func featuresOf(_ data: Dataset, _ account: Account) -> [Int] {
    Catalog.features.indices.filter { data.usedFeature[$0].contains(account.index) }
  }
}
