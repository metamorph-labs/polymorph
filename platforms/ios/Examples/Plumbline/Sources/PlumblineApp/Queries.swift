// What the list screens show (`screens/PipelinePage.tsx`,
// `screens/AccountsPage.tsx`, the command palette in `App.tsx`): the
// pipeline's open deals through its filters and sort, the accounts through
// theirs, and one search over open deals and accounts.

import Foundation

enum DealSort: String, CaseIterable, Sendable {
  case deal, stage, owner, value, close
}

enum AccountSort: String, CaseIterable, Codable, Sendable {
  case pipeline, won, last, name
}

struct AccountFilter: Codable, Hashable, Sendable {
  var sort: AccountSort = .pipeline
  var query = ""
  var region: Region?
  var industry: String?
  var ownerId: String?

  var isFiltered: Bool { !query.isEmpty || region != nil || industry != nil || ownerId != nil }
}

enum Queries {
  /// Rows a list shows at once.
  static let pageSize = 12

  /// The open deals the pipeline's filters let through, in no order.
  static func pipeline(_ state: AppState, today: Int) -> [Deal] {
    let view = state.pipeline
    let text = view.query.trimmingCharacters(in: .whitespaces).lowercased()
    let range = Periods.resolve(state.period, today: today, fiscalStart: state.settings.fiscalStart)
    let open = state.deals.filter(\.isOpen)
    let needs: Set<String> =
      view.health == .attention
      ? Set(
        Metrics.attention(open, state.activities, today: today, stalledDays: state.settings.stalledDays)
          .map(\.deal.id)) : []
    let accounts = Dictionary(uniqueKeysWithValues: state.accounts.map { ($0.id, $0) })
    return open.filter { deal in
      let account = accounts[deal.accountId]
      if let owner = view.ownerId, deal.ownerId != owner { return false }
      if let region = view.region, account?.region != region { return false }
      if view.closing == .overdue, deal.close >= today { return false }
      if view.closing == .period, !range.contains(deal.close) { return false }
      if view.health == .attention, !needs.contains(deal.id) { return false }
      return text.isEmpty || deal.name.lowercased().contains(text) || deal.id.contains(text)
        || account?.name.lowercased().contains(text) == true
    }
  }

  static func isFiltered(_ view: PipelineView) -> Bool {
    !view.query.isEmpty || view.ownerId != nil || view.region != nil || view.closing != .any
      || view.health != .any
  }

  static func sorted(_ deals: [Deal], _ state: AppState, by sort: DealSort, ascending: Bool) -> [Deal] {
    func key(_ deal: Deal) -> (String, Double) {
      switch sort {
      case .deal: (deal.name.lowercased(), 0)
      case .stage: ("", Double(Stage.open.firstIndex(of: deal.stage) ?? 0))
      case .owner: (state.person(deal.ownerId)?.name ?? "", 0)
      case .value: ("", deal.value)
      case .close: ("", Double(deal.close))
      }
    }
    return deals.sorted { a, b in
      let left = key(a)
      let right = key(b)
      if left != right {
        let before = left.0 != right.0 ? left.0 < right.0 : left.1 < right.1
        return ascending ? before : !before
      }
      return a.value > b.value
    }
  }

  /// The accounts a filter lets through, in the order it names, then by name.
  static func accounts(_ rows: [Metrics.AccountRow], _ filter: AccountFilter) -> [Metrics.AccountRow] {
    let text = filter.query.trimmingCharacters(in: .whitespaces).lowercased()
    return rows.filter { row in
      let account = row.account
      return (filter.region == nil || account.region == filter.region)
        && (filter.industry == nil || account.industry == filter.industry)
        && (filter.ownerId == nil || account.ownerId == filter.ownerId)
        && (text.isEmpty || account.name.lowercased().contains(text)
          || account.city.lowercased().contains(text))
    }.sorted { a, b in
      func first(_ x: Double, _ y: Double) -> Bool? { x == y ? nil : x > y }
      let decided: Bool? =
        switch filter.sort {
        case .pipeline: first(a.pipeline, b.pipeline)
        case .won: first(a.won, b.won)
        case .last: first(Double(a.last ?? Int.min), Double(b.last ?? Int.min))
        case .name:
          a.account.name.lowercased() == b.account.name.lowercased()
            ? nil : a.account.name.lowercased() < b.account.name.lowercased()
        }
      return decided ?? (a.account.name < b.account.name)
    }
  }

  /// What one search finds, as the web's command palette finds it.
  struct Found: Equatable, Sendable {
    var deals: [Deal]
    var accounts: [Account]
  }

  static func search(_ state: AppState, _ query: String, limit: Int = 8) -> Found {
    let text = query.trimmingCharacters(in: .whitespaces).lowercased()
    guard !text.isEmpty else { return Found(deals: [], accounts: []) }
    let accounts = Dictionary(uniqueKeysWithValues: state.accounts.map { ($0.id, $0) })
    let deals = state.deals.filter { deal in
      deal.isOpen
        && (deal.name.lowercased().contains(text)
          || accounts[deal.accountId]?.name.lowercased().contains(text) == true)
    }.sorted { $0.value > $1.value }.prefix(limit)
    let found = state.accounts.filter {
      $0.name.lowercased().contains(text) || $0.city.lowercased().contains(text)
    }.prefix(limit)
    return Found(deals: Array(deals), accounts: Array(found))
  }
}
