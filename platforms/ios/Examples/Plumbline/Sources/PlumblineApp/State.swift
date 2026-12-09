// The app's state and the changes made to it (`apps/sales/src/state/state.ts`).
// The reducer is the web's, case for case; the settings also hold the mode and
// the pairing, which the web keeps in the theme engine's own store.

import Foundation

enum Density: String, CaseIterable, Codable, Sendable {
  case system, compact, standard, comfortable
}

/// How long a screen pretends to load on its first visit.
enum LoadSpeed: String, CaseIterable, Codable, Sendable {
  case off, normal, slow

  var milliseconds: Int {
    switch self {
    case .off: 0
    case .normal: 500
    case .slow: 2600
    }
  }
}

/// Light, dark, or the device's.
enum Mode: String, CaseIterable, Codable, Sendable {
  case system, light, dark
}

struct Settings: Codable, Hashable, Sendable {
  var mode: Mode = .system
  /// The pairing worn, as its theme's `system_palette`.
  var pairing = Settings.defaultPairing
  var density: Density = .system
  var load: LoadSpeed = .normal
  /// The month the fiscal year begins, from 0, January.
  var fiscalStart = 0
  /// An open deal with no activity for this many days needs attention.
  var stalledDays = 14

  /// Plumbline's own pairing, as the web's theme options name it.
  static let defaultPairing = "harbor_ember"
}

enum PipelineLayout: String, CaseIterable, Codable, Sendable {
  case board, table
}

enum Closing: String, CaseIterable, Codable, Sendable {
  case any, period, overdue
}

enum Health: String, CaseIterable, Codable, Sendable {
  case any, attention
}

/// What the pipeline shows, kept so that coming back finds it as it was left.
struct PipelineView: Codable, Hashable, Sendable {
  var layout: PipelineLayout = .board
  var query = ""
  var ownerId: String?
  var region: Region?
  var closing: Closing = .any
  var health: Health = .any
  /// The stage the board shows on a phone, which has room for one column.
  var stage: Stage = .lead
}

enum ForecastQuarter: String, CaseIterable, Codable, Sendable {
  case this, next
}

struct AppState: Codable, Equatable, Sendable {
  /// The day the data was seeded: every seeded day is set from it.
  var seedDay: Int
  /// The person signed in, or `nil`.
  var accountId: String?
  var people: [Person]
  var accounts: [Account]
  var contacts: [Contact]
  var deals: [Deal]
  var activities: [Activity]
  /// Counts the records made, so each takes an id nothing else has.
  var serial = 0
  var settings = Settings()
  var period = Period()
  var pipeline = PipelineView()
  var forecast: ForecastQuarter = .this

  init(seed: Seed, today: Int) {
    let dated = seed.dated(today)
    seedDay = today
    people = dated.people
    accounts = dated.accounts
    contacts = dated.contacts
    deals = dated.deals
    activities = dated.activities
  }

  func person(_ id: String?) -> Person? { id.flatMap { id in people.first { $0.id == id } } }
  func account(_ id: String?) -> Account? { id.flatMap { id in accounts.first { $0.id == id } } }
  func deal(_ id: String?) -> Deal? { id.flatMap { id in deals.first { $0.id == id } } }

  /// The people who carry a quota.
  var reps: [Person] { people.filter { $0.role == .rep } }

  /// The id the next deal made takes.
  var nextDealId: String { "d-\(2001 + serial)" }
}

/// What the deal form holds.
struct DealDraft: Equatable, Sendable {
  var name: String
  var accountId: String
  var ownerId: String
  var value: Double
  var stage: Stage
  var forecast: Forecast
  var close: Int
  var source: Source
  var nextStep: String
  var nextStepDay: Int?
}

enum Action {
  case signIn(String)
  case signOut
  case settings((inout Settings) -> Void)
  case period((inout Period) -> Void)
  case pipeline((inout PipelineView) -> Void)
  case forecastQuarter(ForecastQuarter)
  case create(DealDraft, today: Int)
  case edit(String, DealDraft, today: Int)
  case move(Set<String>, Stage, today: Int)
  case win(String, value: Double, day: Int)
  case lose(String, reason: LostReason, note: String, day: Int, byId: String)
  case delete(Set<String>)
  /// Puts back the deals and activity as they were, which is what Undo does.
  case restore(deals: [Deal], activities: [Activity])
  case setForecast(String, Forecast)
  case nextStep(String, text: String, day: Int?)
  case log(String, kind: ActivityKind, text: String, day: Int, byId: String)
  case quotas([String: Double])
  /// The seeded state again, keeping who is signed in and the settings.
  case reset(AppState)
}

extension AppState {
  fileprivate mutating func change(_ id: String, _ edit: (inout Deal) -> Void) {
    if let at = deals.firstIndex(where: { $0.id == id }) { edit(&deals[at]) }
  }
}

/// A deal in a new stage on a day. A deal already in the stage is left as it is.
private func stage(_ deal: inout Deal, _ stage: Stage, _ day: Int) {
  guard deal.stage != stage else { return }
  deal.stage = stage
  deal.history.append(StageChange(stage: stage, day: day))
}

func reduce(_ state: AppState, _ action: Action) -> AppState {
  var next = state
  switch action {
  case .signIn(let id):
    // A rep's pipeline opens on the rep's own deals.
    next.accountId = id
    next.pipeline.ownerId = state.person(id)?.role == .rep ? id : nil
  case .signOut:
    next.accountId = nil
  case .settings(let change): change(&next.settings)
  case .period(let change): change(&next.period)
  case .pipeline(let change): change(&next.pipeline)
  case .forecastQuarter(let quarter): next.forecast = quarter
  case .create(let draft, let today):
    let deal = Deal(
      id: state.nextDealId, name: draft.name, accountId: draft.accountId, ownerId: draft.ownerId,
      value: draft.value, stage: draft.stage, forecast: draft.forecast, created: today,
      close: draft.close, source: draft.source, nextStep: draft.nextStep,
      nextStepDay: draft.nextStepDay,
      contactIds: state.contacts.filter { $0.accountId == draft.accountId }.prefix(1).map(\.id),
      lostReason: nil, history: [StageChange(stage: draft.stage, day: today)])
    next.serial += 1
    next.deals.insert(deal, at: 0)
  case .edit(let id, let draft, let today):
    next.change(id) { deal in
      let moved = deal.accountId != draft.accountId
      deal.name = draft.name
      deal.accountId = draft.accountId
      deal.ownerId = draft.ownerId
      deal.value = draft.value
      deal.forecast = draft.forecast
      deal.close = draft.close
      deal.source = draft.source
      deal.nextStep = draft.nextStep
      deal.nextStepDay = draft.nextStepDay
      if moved { deal.contactIds = [] }
      stage(&deal, draft.stage, today)
    }
  case .move(let ids, let to, let today):
    for at in next.deals.indices where ids.contains(next.deals[at].id) {
      stage(&next.deals[at], to, today)
      next.deals[at].lostReason = nil
    }
  case .win(let id, let value, let day):
    next.change(id) { deal in
      stage(&deal, .won, day)
      deal.value = value
      deal.close = day
      deal.forecast = .commit
      deal.lostReason = nil
    }
  case .lose(let id, let reason, let note, let day, let byId):
    next.change(id) { deal in
      stage(&deal, .lost, day)
      deal.close = day
      deal.lostReason = reason
    }
    let text = note.trimmingCharacters(in: .whitespacesAndNewlines)
    if !text.isEmpty { next = reduce(next, .log(id, kind: .note, text: text, day: day, byId: byId)) }
  case .delete(let ids):
    next.deals.removeAll { ids.contains($0.id) }
    next.activities.removeAll { ids.contains($0.dealId) }
  case .restore(let deals, let activities):
    next.deals = deals
    next.activities = activities
  case .setForecast(let id, let forecast):
    next.change(id) { $0.forecast = forecast }
  case .nextStep(let id, let text, let day):
    next.change(id) { deal in
      deal.nextStep = text
      deal.nextStepDay = day
    }
  case .log(let dealId, let kind, let text, let day, let byId):
    next.serial += 1
    next.activities.append(
      Activity(id: "v-n\(next.serial)", dealId: dealId, day: day, kind: kind, text: text, byId: byId))
  case .quotas(let quotas):
    for at in next.people.indices {
      if let quota = quotas[next.people[at].id] { next.people[at].quota = quota }
    }
  case .reset(let seeded):
    next = seeded
    next.accountId = state.accountId
    next.settings = state.settings
  }
  return next
}
