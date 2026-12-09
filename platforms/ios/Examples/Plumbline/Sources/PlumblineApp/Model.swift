// What Plumbline keeps (`apps/sales/src/data/types.ts`). A day is a whole
// number of days since 1 January 1970. Each closed set keeps the raw value the
// web writes, so the seed and the state file read the same on both.

import Foundation

enum Region: String, CaseIterable, Codable, Sendable {
  case na, emea, apac, latam
}

enum Role: String, Codable, Sendable {
  case lead, rep, ops
}

enum Stage: String, CaseIterable, Codable, Sendable {
  case lead, qualified, proposal, negotiation, won, lost

  var isOpen: Bool { self != .won && self != .lost }

  /// The stages a deal moves through before it closes, in order.
  static let open: [Stage] = [.lead, .qualified, .proposal, .negotiation]
}

/// A deal's forecast category. The order is the web's: commit, best case, pipeline.
enum Forecast: String, CaseIterable, Codable, Sendable {
  case commit, best, pipeline
}

enum Source: String, CaseIterable, Codable, Sendable {
  case inbound, outbound, referral, event, partner
}

enum LostReason: String, CaseIterable, Codable, Sendable {
  case price, competitor, timing, noDecision, fit
}

enum ActivityKind: String, CaseIterable, Codable, Sendable {
  case call, email, meeting, note
}

struct Person: Codable, Hashable, Identifiable, Sendable {
  var id: String
  var name: String
  var title: String
  var role: Role
  var region: Region
  /// What a rep is asked to close in a quarter, in dollars. Zero for a person with no quota.
  var quota: Double

  var first: String { String(name.split(separator: " ").first ?? "") }
}

struct Account: Codable, Hashable, Identifiable, Sendable {
  var id: String
  var name: String
  var industry: String
  var region: Region
  var city: String
  var employees: Int
  var ownerId: String
  /// The day the account was first worked.
  var since: Int
}

struct Contact: Codable, Hashable, Identifiable, Sendable {
  var id: String
  var accountId: String
  var name: String
  var title: String
  var email: String
}

struct StageChange: Codable, Hashable, Sendable {
  var stage: Stage
  var day: Int
}

struct Deal: Codable, Hashable, Identifiable, Sendable {
  var id: String
  var name: String
  var accountId: String
  var ownerId: String
  /// In dollars.
  var value: Double
  var stage: Stage
  var forecast: Forecast
  var created: Int
  /// The day the deal is expected to close, or the day it closed.
  var close: Int
  var source: Source
  var nextStep: String
  var nextStepDay: Int?
  var contactIds: [String]
  var lostReason: LostReason?
  /// Every stage the deal has been in, oldest first. The first is the day it was created.
  var history: [StageChange]

  var isOpen: Bool { stage.isOpen }

  /// The day the deal entered the stage it is in.
  var stageSince: Int { history.last { $0.stage == stage }?.day ?? created }
}

struct Activity: Codable, Hashable, Identifiable, Sendable {
  var id: String
  var dealId: String
  var day: Int
  var kind: ActivityKind
  var text: String
  var byId: String
}

/// The records the app bundles, with every day an offset from the day it is seeded.
struct Seed: Codable, Sendable {
  var people: [Person]
  var accounts: [Account]
  var contacts: [Contact]
  var deals: [Deal]
  var activities: [Activity]

  static func decode(_ data: Data) throws -> Seed {
    try JSONDecoder().decode(Seed.self, from: data)
  }

  /// The records with each day set from `today`.
  func dated(_ today: Int) -> Seed {
    var copy = self
    copy.accounts = accounts.map { account in
      var account = account
      account.since += today
      return account
    }
    copy.deals = deals.map { deal in
      var deal = deal
      deal.created += today
      deal.close += today
      deal.nextStepDay = deal.nextStepDay.map { $0 + today }
      deal.history = deal.history.map { StageChange(stage: $0.stage, day: $0.day + today) }
      return deal
    }
    copy.activities = activities.map { activity in
      var activity = activity
      activity.day += today
      return activity
    }
    return copy
  }
}
