// What Search finds (`apps/analytics/src/App.tsx`, the command palette's commands): before a
// query, the pages and what can be started; with one, the reports, segments and accounts that hold
// it, the names that start with it first. Every hit names its place, which the route opens.

import Foundation
import PolymorphUI

/// A place a hit opens.
enum SearchPlace: Hashable, Sendable {
  case area(Area)
  case settings
  case newReport(ReportKind)
  case newSegment
  case newAnnotation
  case report(String)
  case segment(String)
  case account(String)

  /// The place as the text a list item hands back: `report:r-funnel`, `page:accounts`.
  var id: String {
    switch self {
    case .area(let area): "page:\(area.rawValue)"
    case .settings: "page:settings"
    case .newReport(let kind): "new:\(kind.rawValue)"
    case .newSegment: "new:segment"
    case .newAnnotation: "new:annotation"
    case .report(let id): "report:\(id)"
    case .segment(let id): "segment:\(id)"
    case .account(let id): "account:\(id)"
    }
  }

  init?(id: String) {
    guard let colon = id.firstIndex(of: ":") else { return nil }
    let kind = id[..<colon]
    let rest = String(id[id.index(after: colon)...])
    switch kind {
    case "page":
      if rest == "settings" {
        self = .settings
      } else if let area = Area(rawValue: rest) {
        self = .area(area)
      } else {
        return nil
      }
    case "new":
      switch rest {
      case "segment": self = .newSegment
      case "annotation": self = .newAnnotation
      default:
        guard let report = ReportKind(rawValue: rest) else { return nil }
        self = .newReport(report)
      }
    case "report": self = .report(rest)
    case "segment": self = .segment(rest)
    case "account": self = .account(rest)
    default: return nil
    }
  }
}

/// One thing Search found.
struct SearchHit: Hashable, Sendable {
  /// The place's id, which the list hands back when the hit is chosen.
  let id: String
  let title: String
  let detail: String?
  let icon: PMIconRole

  init(_ place: SearchPlace, title: String, detail: String? = nil, icon: PMIconRole) {
    id = place.id
    self.title = title
    self.detail = detail
    self.icon = icon
  }
}

/// A kind of hit and the hits of it.
struct SearchGroup: Hashable, Sendable {
  let key: String
  let title: String
  let hits: [SearchHit]
}

enum SearchIndex {
  static let reports = 6
  static let segments = 4
  static let accounts = 6

  /// The groups for a query: the pages and what can be started while it is empty, else what
  /// matches it, leaving out the kinds with no match.
  static func groups(_ query: String, state: AppState, accounts: [Account]) -> [SearchGroup] {
    let text = query.trimmingCharacters(in: .whitespaces).lowercased()
    if text.isEmpty { return start }
    return [
      SearchGroup(
        key: "reports", title: Words.Shell.Command.reports,
        hits: reportHits(text, state).prefix(reports).map { report in
          SearchHit(
            .report(report.id), title: report.name,
            detail: AppWords.searchReportDetail(
              Words.kindLabel(report.def.kind),
              report.folderId == nil ? Words.Details.noFolder : folderPath(state.folders, report.folderId)),
            icon: kindIcon(report.def.kind))
        }),
      SearchGroup(
        key: "segments", title: Words.Shell.Command.segments,
        hits: ranked(state.segments, text, name: \.name).prefix(segments).map { segment in
          SearchHit(
            .segment(segment.id), title: segment.name,
            detail: segment.description.isEmpty ? nil : segment.description, icon: .filter)
        }),
      SearchGroup(
        key: "accounts", title: Words.Shell.Command.accounts,
        hits: accountHits(text, accounts).prefix(Self.accounts).map { account in
          SearchHit(
            .account(account.id), title: account.name,
            detail: Words.Accounts.row(
              AccountReading.plan(account.plan), AccountReading.label(Catalog.countries, account.country)),
            icon: .team)
        }),
    ].filter { !$0.hits.isEmpty }
  }

  /// Before a query: every page, then each kind of report, a segment and an annotation to start.
  static var start: [SearchGroup] {
    let nav = Words.Shell.Nav.self
    let command = Words.Shell.Command.self
    return [
      SearchGroup(
        key: "pages", title: command.pages,
        hits: Area.allCases.map { SearchHit(.area($0), title: $0.label, icon: $0.icon) }
          + [SearchHit(.settings, title: nav.settings, icon: .settings)]),
      SearchGroup(
        key: "create", title: command.create,
        hits: ReportKind.allCases.map { kind in
          SearchHit(
            .newReport(kind), title: Words.Shell.newReportOf(Words.kindLabel(kind)),
            detail: Words.kindHelp(kind), icon: kindIcon(kind))
        } + [
          SearchHit(.newSegment, title: command.newSegment, icon: .filter),
          SearchHit(.newAnnotation, title: command.newAnnotation, icon: .pinned),
        ]),
    ]
  }

  /// How well a name holds the text: 0 when it starts with it, 1 when a word in it does, 2 when it
  /// holds it anywhere, `nil` when it does not.
  static func rank(_ name: String, _ text: String) -> Int? {
    let lower = name.lowercased()
    guard let found = lower.range(of: text) else { return nil }
    if found.lowerBound == lower.startIndex { return 0 }
    let words = lower.split { !$0.isLetter && !$0.isNumber }
    if words.contains(where: { $0.hasPrefix(text) }) { return 1 }
    return 2
  }

  /// Items whose names hold the text, the better matches first, each rank in the order given.
  static func ranked<Item>(_ items: [Item], _ text: String, name: (Item) -> String) -> [Item] {
    items.enumerated()
      .compactMap { entry in rank(name(entry.element), text).map { (rank: $0, offset: entry.offset, item: entry.element) } }
      .sorted { $0.rank != $1.rank ? $0.rank < $1.rank : $0.offset < $1.offset }
      .map(\.item)
  }

  /// Reports by name first, then those whose tags or kind hold the text, as the palette's keywords
  /// find them.
  static func reportHits(_ text: String, _ state: AppState) -> [SavedReport] {
    let named = ranked(state.reports, text, name: \.name)
    let found = Set(named.map(\.id))
    let tagged = state.reports.filter { report in
      !found.contains(report.id)
        && (report.tags.contains { $0.lowercased().contains(text) }
          || Words.kindLabel(report.def.kind).lowercased().contains(text))
    }
    return named + tagged
  }

  /// Accounts whose names hold the text, or whose id does once the text holds a digit: the better
  /// matches first, the largest revenue first within each.
  static func accountHits(_ text: String, _ accounts: [Account]) -> [Account] {
    let byId = text.contains { $0.isNumber }
    return accounts.compactMap { account -> (rank: Int, account: Account)? in
      if let rank = rank(account.name, text) { return (rank, account) }
      if byId && account.id.lowercased().contains(text) { return (account.id.lowercased() == text ? -1 : 3, account) }
      return nil
    }
    .sorted { $0.rank != $1.rank ? $0.rank < $1.rank : $0.account.mrr != $1.account.mrr ? $0.account.mrr > $1.account.mrr : $0.account.index < $1.account.index }
    .map(\.account)
  }
}
