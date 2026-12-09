// The accounts list's rules and one account's reading (`apps/analytics/src/screens/AccountsPage.tsx`):
// which accounts the search, the drill and the filters keep, in which order, and what an account's
// page says about its use. The screens draw what these return.

import Foundation

/// The columns the accounts list sorts by.
enum AccountSortKey: String, CaseIterable, Sendable {
  case name, mrr, signedUp
}

/// Where an accounts list is: the search, the filters, the sort and the page.
struct AccountFilter: Hashable, Sendable {
  var query = ""
  var segmentId: String?
  /// A plan's key, `team`.
  var plan: String?
  /// The largest revenue first, as the web opens the list.
  var sort: AccountSortKey = .mrr
  var ascending = false
  var page = 1

  var isFiltered: Bool {
    !query.trimmingCharacters(in: .whitespaces).isEmpty || segmentId != nil || plan != nil
  }

  /// The search and both filters cleared, on the first page. The sort stays.
  var cleared: AccountFilter {
    AccountFilter(sort: sort, ascending: ascending)
  }
}

enum AccountList {
  static let perPage = 12

  /// Names are ordered as the web's `localeCompare` orders them in English.
  private static let english = Locale(identifier: "en-US")

  /// The accounts a drill, a segment, a plan and the search keep, in the dataset's order. The
  /// search reads the name, and the id once the text holds a digit, as an id does.
  static func matching(
    _ accounts: [Account], drill: Drill?, segment: AccountSet?, filter: AccountFilter
  ) -> [Account] {
    let text = filter.query.trimmingCharacters(in: .whitespaces).lowercased()
    let byId = text.contains { $0.isNumber }
    let behind = drill.map { Set($0.accounts) }
    let plan = filter.plan.flatMap { key in Catalog.plans.firstIndex { $0.key == key } }
    return accounts.filter { account in
      if let behind, !behind.contains(account.index) { return false }
      if let segment, !segment.contains(account.index) { return false }
      if let plan, account.plan != plan { return false }
      if text.isEmpty { return true }
      return account.name.lowercased().contains(text) || (byId && account.id.lowercased().contains(text))
    }
  }

  /// The accounts in the order the sort names. Accounts with the same revenue or the same sign-up
  /// minute are in name order, whichever way the list runs.
  static func sorted(_ accounts: [Account], by key: AccountSortKey, ascending: Bool) -> [Account] {
    func byName(_ one: Account, _ other: Account) -> ComparisonResult {
      one.name.compare(other.name, locale: english)
    }
    return accounts.sorted { one, other in
      let result: ComparisonResult
      switch key {
      case .name: result = byName(one, other)
      case .mrr: result = one.mrr == other.mrr ? .orderedSame : one.mrr < other.mrr ? .orderedAscending : .orderedDescending
      case .signedUp:
        result =
          one.signupMinute == other.signupMinute
          ? .orderedSame : one.signupMinute < other.signupMinute ? .orderedAscending : .orderedDescending
      }
      if result == .orderedSame { return byName(one, other) == .orderedAscending }
      return ascending ? result == .orderedAscending : result == .orderedDescending
    }
  }
}

/// Which way an account's weekly use has gone: the last eight weeks against the eight before.
enum UsesTrend: Sendable, Equatable {
  case rising, falling, steady
  /// Nothing used in sixteen weeks.
  case idle
}

enum AccountReading {
  /// The weeks the Sparkline draws.
  static let weeks = 26
  /// The moments shown before "Show older events".
  static let firstMoments = 8

  /// The last eight weeks of use against the eight before them. A change of less than a tenth, or
  /// of fewer than three uses, is steady.
  static func trend(_ weekly: [Int]) -> UsesTrend {
    let recent = weekly.suffix(8).reduce(0, +)
    let before = weekly.dropLast(8).suffix(8).reduce(0, +)
    if recent == 0 && before == 0 { return .idle }
    let change = recent - before
    if abs(change) < 3 || Double(abs(change)) < Double(max(recent, before)) * 0.1 { return .steady }
    return change > 0 ? .rising : .falling
  }

  /// The features an account has used, in the order it first used them.
  static func featuresUsed(_ moments: [Moment]) -> [String] {
    moments.reversed().filter { $0.kind == .firstUse }.compactMap { moment in
      Catalog.features.indices.contains(moment.feature) ? Catalog.features[moment.feature].label : nil
    }
  }

  /// A plan's name by its index.
  static func plan(_ index: Int) -> String {
    Catalog.plans.indices.contains(index) ? Catalog.plans[index].label : ""
  }

  /// A catalogue entry's name by its index.
  static func label(_ list: [Named], _ index: Int) -> String {
    list.indices.contains(index) ? list[index].label : ""
  }
}

// The accounts tab's place is kept for the scene as one text, so leaving the tab and coming back
// finds the list as it was left.
extension AccountFilter: RawRepresentable {
  private struct Stored: Codable {
    var query: String
    var segmentId: String?
    var plan: String?
    var sort: String
    var ascending: Bool
    var page: Int
  }

  init?(rawValue: String) {
    guard let data = rawValue.data(using: .utf8),
      let stored = try? JSONDecoder().decode(Stored.self, from: data)
    else { return nil }
    self.init(
      query: stored.query, segmentId: stored.segmentId, plan: stored.plan,
      sort: AccountSortKey(rawValue: stored.sort) ?? .mrr, ascending: stored.ascending, page: stored.page)
  }

  var rawValue: String {
    let stored = Stored(
      query: query, segmentId: segmentId, plan: plan, sort: sort.rawValue, ascending: ascending,
      page: page)
    guard let data = try? JSONEncoder().encode(stored) else { return "" }
    return String(decoding: data, as: UTF8.self)
  }
}
