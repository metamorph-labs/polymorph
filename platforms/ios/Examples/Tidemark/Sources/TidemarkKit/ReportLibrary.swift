// The library's rules (`apps/analytics/src/screens/ReportsPage.tsx`): which saved reports the
// search and the filters keep, in which order, a page at a time, and the checks the details sheet
// makes before it saves (`parts/ReportDetailsDialog.tsx`). The screens draw what these return.

import Foundation
import PolymorphUI

/// The columns the library sorts by.
enum LibrarySortKey: String, CaseIterable, Sendable {
  case name, kind, folder, updated
}

/// Where the library is: the search, the filters, the sort and the page.
struct LibraryFilter: Hashable, Sendable {
  var query = ""
  var kind: ReportKind?
  /// The folder kept, with every folder inside it.
  var folderId: String?
  /// Tags a report must all wear.
  var tags: [String] = []
  var pinnedOnly = false
  var sort: LibrarySortKey = .updated
  var ascending = false
  var page = 1

  var isFiltered: Bool {
    !query.trimmingCharacters(in: .whitespaces).isEmpty || kind != nil || folderId != nil
      || !tags.isEmpty || pinnedOnly
  }

  /// The search and every filter cleared, on the first page. The sort stays.
  var cleared: LibraryFilter {
    LibraryFilter(sort: sort, ascending: ascending)
  }
}

enum ReportLibrary {
  static let perPage = 10

  /// The reports the search and the filters keep, in the state's order. The search reads the
  /// name, the line about what a report answers and its tags.
  static func matching(_ state: AppState, _ filter: LibraryFilter) -> [SavedReport] {
    let text = filter.query.trimmingCharacters(in: .whitespaces).lowercased()
    let within = filter.folderId.map { folderWithin(state.folders, $0) }
    let pinned = Set(state.pins.map(\.reportId))
    return state.reports.filter { report in
      if let kind = filter.kind, report.def.kind != kind { return false }
      if let within {
        guard let folderId = report.folderId, within.contains(folderId) else { return false }
      }
      if filter.pinnedOnly && !pinned.contains(report.id) { return false }
      if !filter.tags.allSatisfy(report.tags.contains) { return false }
      if text.isEmpty { return true }
      return ([report.name, report.description] + report.tags).contains { $0.lowercased().contains(text) }
    }
  }

  /// The reports in the order the sort names. Reports that tie keep the order they came in.
  static func sorted(
    _ reports: [SavedReport], by key: LibrarySortKey, ascending: Bool, folders: [Folder]
  ) -> [SavedReport] {
    func compare(_ one: SavedReport, _ other: SavedReport) -> ComparisonResult {
      switch key {
      case .name: return order(one.name.lowercased(), other.name.lowercased())
      case .kind: return order(Words.kindLabel(one.def.kind), Words.kindLabel(other.def.kind))
      case .folder: return order(folderPath(folders, one.folderId), folderPath(folders, other.folderId))
      case .updated: return order(one.updatedAt, other.updatedAt)
      }
    }
    return reports.enumerated().sorted { first, second in
      let result = compare(first.element, second.element)
      if result == .orderedSame { return first.offset < second.offset }
      return ascending ? result == .orderedAscending : result == .orderedDescending
    }.map(\.element)
  }

  private static func order<Value: Comparable>(_ one: Value, _ other: Value) -> ComparisonResult {
    one < other ? .orderedAscending : one > other ? .orderedDescending : .orderedSame
  }

  /// How many pages a list of `count` takes: one at least, so an empty list has a first page.
  static func pageCount(_ count: Int, perPage: Int = perPage) -> Int {
    max(1, (count + perPage - 1) / perPage)
  }

  /// The page asked for, kept inside the pages there are.
  static func page(_ asked: Int, of count: Int, perPage: Int = perPage) -> Int {
    min(max(1, asked), pageCount(count, perPage: perPage))
  }

  /// The items on one page.
  static func slice<Item>(_ items: [Item], page: Int, perPage: Int = perPage) -> [Item] {
    let start = (page - 1) * perPage
    guard start < items.count, start >= 0 else { return [] }
    return Array(items[start..<min(items.count, start + perPage)])
  }

  /// Every tag a report wears, once each, in order.
  static func tags(_ reports: [SavedReport]) -> [String] {
    Array(Set(reports.flatMap(\.tags))).sorted()
  }

  /// A copy's name no other report has: `Funnel (copy)`, then `Funnel (copy) (copy)`.
  static func copyName(_ name: String, among reports: [SavedReport]) -> String {
    let taken = Set(reports.map(\.name))
    var next = Words.Library.copyOf(name)
    while taken.contains(next) { next = Words.Library.copyOf(next) }
    return next
  }

  /// The folders as the tree members take them: a branch holds the level under it.
  static func treeItems(_ nodes: [FolderNode]) -> [PMTreeItem] {
    nodes.map { node in
      PMTreeItem(
        id: node.id, label: node.label,
        children: node.children.isEmpty ? nil : treeItems(node.children))
    }
  }

  /// A report's last change as the instant RelativeTime reads.
  static func instant(_ ms: Int) -> String {
    Date(timeIntervalSince1970: Double(ms) / 1000).ISO8601Format()
  }
}

/// A report's details as the sheet holds them while they are written, with the new folder's name.
struct ReportDetailsForm: Hashable, Sendable {
  var name: String
  var about: String
  var folderId: String?
  var tags: [String]
  /// Whether the new folder's name is open.
  var adding = false
  var newFolder = ""

  init(name: String, about: String, folderId: String?, tags: [String]) {
    self.name = name
    self.about = about
    self.folderId = folderId
    self.tags = tags
  }

  init(_ report: SavedReport) {
    self.init(name: report.name, about: report.description, folderId: report.folderId, tags: report.tags)
  }

  /// Why the name cannot be saved: it is empty, or another report has it, whatever its case.
  func nameError(_ reports: [SavedReport], reportId: String?) -> String? {
    let trimmed = name.trimmingCharacters(in: .whitespacesAndNewlines)
    if trimmed.isEmpty { return Words.Details.nameError }
    let taken = reports.contains { $0.id != reportId && $0.name.lowercased() == trimmed.lowercased() }
    return taken ? Words.Details.nameTaken : nil
  }

  /// The details as they are saved, without the spaces around the words.
  var details: ReportDetails {
    ReportDetails(
      name: name.trimmingCharacters(in: .whitespacesAndNewlines),
      description: about.trimmingCharacters(in: .whitespacesAndNewlines), folderId: folderId,
      tags: tags)
  }

  /// The new folder's name without the spaces around it.
  var folderLabel: String { newFolder.trimmingCharacters(in: .whitespacesAndNewlines) }

  /// Whether saving would change nothing about `report`.
  func leaves(_ report: SavedReport) -> Bool {
    details
      == ReportDetails(
        name: report.name, description: report.description, folderId: report.folderId, tags: report.tags)
  }
}

// The library's place is kept for the scene as one text, so leaving the tab and coming back finds
// the list as it was left.
extension LibraryFilter: RawRepresentable {
  private struct Stored: Codable {
    var query: String
    var kind: String?
    var folderId: String?
    var tags: [String]
    var pinnedOnly: Bool
    var sort: String
    var ascending: Bool
    var page: Int
  }

  init?(rawValue: String) {
    guard let data = rawValue.data(using: .utf8),
      let stored = try? JSONDecoder().decode(Stored.self, from: data)
    else { return nil }
    self.init(
      query: stored.query, kind: stored.kind.flatMap(ReportKind.init(rawValue:)), folderId: stored.folderId,
      tags: stored.tags, pinnedOnly: stored.pinnedOnly,
      sort: LibrarySortKey(rawValue: stored.sort) ?? .updated, ascending: stored.ascending,
      page: stored.page)
  }

  var rawValue: String {
    let stored = Stored(
      query: query, kind: kind?.rawValue, folderId: folderId, tags: tags, pinnedOnly: pinnedOnly,
      sort: sort.rawValue, ascending: ascending, page: page)
    guard let data = try? JSONEncoder().encode(stored) else { return "" }
    return String(decoding: data, as: UTF8.self)
  }
}
