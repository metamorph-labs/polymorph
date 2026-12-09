// The wiki's rules over its records, as the web app's `logic/` holds them:
// the tree of a space and how a page moves in it, what happened in the wiki,
// search, and one page of a list. Each is a pure function of the records, so
// the screens and the tests read the same answers.

import Foundation
import PolymorphUI

enum Tree {
  /// The live pages directly under a parent, in their order.
  static func children(_ pages: [Page], space: String, parent: String?) -> [Page] {
    pages.filter { $0.isLive && $0.spaceId == space && $0.parentId == parent }
      .sorted { ($0.order, $0.title) < ($1.order, $1.title) }
  }

  /// The pages above a page, the top one first.
  static func ancestors(_ pages: [Page], of id: String) -> [Page] {
    var out: [Page] = []
    var at = pages.first { $0.id == id }?.parentId
    while let held = at, out.count < 32, let page = pages.first(where: { $0.id == held }) {
      out.insert(page, at: 0)
      at = page.parentId
    }
    return out
  }

  /// Every page under a page, at any depth, archived or not.
  static func descendants(_ pages: [Page], of id: String) -> [String] {
    var out: [String] = []
    func walk(_ parent: String) {
      for page in pages where page.parentId == parent && !out.contains(page.id) {
        out.append(page.id)
        walk(page.id)
      }
    }
    walk(id)
    return out
  }

  /// A space's live pages as the items a Tree takes. `without` cannot be
  /// picked, with everything under it: the page being moved.
  static func items(
    _ pages: [Page], space: String, without: String? = nil, describe: ((Page) -> String?)? = nil
  ) -> [PMTreeItem] {
    func level(_ parent: String?) -> [PMTreeItem] {
      children(pages, space: space, parent: parent).map { page in
        let disabled = page.id == without
        let under = disabled ? [] : level(page.id)
        return PMTreeItem(
          id: page.id, label: page.title, description: describe?(page),
          children: under.isEmpty ? nil : under, disabled: disabled ? true : nil)
      }
    }
    return level(nil)
  }

  /// The ids of every live page with pages under it.
  static func branches(_ pages: [Page], space: String) -> Set<String> {
    Set(pages.filter { $0.isLive && $0.spaceId == space }.compactMap(\.parentId))
  }

  /// The order a page added under a parent takes: after its last sibling.
  static func nextOrder(_ pages: [Page], space: String, parent: String?) -> Int {
    (children(pages, space: space, parent: parent).map(\.order).max() ?? -1) + 1
  }

  /// Whether a page can go under a parent: never under itself or a page under it.
  static func canMove(_ pages: [Page], _ id: String, under parent: String?) -> Bool {
    guard let parent else { return true }
    return parent != id && !descendants(pages, of: id).contains(parent)
  }

  /// The pages with one moved to the end of another parent's pages. Everything under it follows.
  static func move(_ pages: [Page], _ id: String, space: String, parent: String?) -> [Page] {
    guard let page = pages.first(where: { $0.id == id }), canMove(pages, id, under: parent),
      page.spaceId != space || page.parentId != parent
    else { return pages }
    let under = Set(descendants(pages, of: id))
    let order = nextOrder(pages, space: space, parent: parent)
    return pages.map { held in
      var next = held
      if held.id == id {
        next.spaceId = space
        next.parentId = parent
        next.order = order
      } else if under.contains(held.id) {
        next.spaceId = space
      }
      return next
    }
  }

  /// Whether a page has a sibling before it (`-1`) or after it (`1`).
  static func canShift(_ pages: [Page], _ id: String, by: Int) -> Bool {
    guard let page = pages.first(where: { $0.id == id }) else { return false }
    let siblings = children(pages, space: page.spaceId, parent: page.parentId)
    guard let index = siblings.firstIndex(where: { $0.id == id }) else { return false }
    return siblings.indices.contains(index + by)
  }

  /// The pages with one moved one place up or down among its siblings.
  static func shift(_ pages: [Page], _ id: String, by: Int) -> [Page] {
    guard let page = pages.first(where: { $0.id == id }) else { return pages }
    var siblings = children(pages, space: page.spaceId, parent: page.parentId)
    guard let index = siblings.firstIndex(where: { $0.id == id }),
      siblings.indices.contains(index + by)
    else { return pages }
    siblings.swapAt(index, index + by)
    let orders = Dictionary(uniqueKeysWithValues: siblings.enumerated().map { ($1.id, $0) })
    return pages.map { held in
      guard let order = orders[held.id] else { return held }
      var next = held
      next.order = order
      return next
    }
  }

  /// The pages with one and everything under it moved to the archive at one moment.
  static func archive(_ pages: [Page], _ id: String, at: Date) -> [Page] {
    let ids = Set([id] + descendants(pages, of: id))
    return pages.map { page in
      guard ids.contains(page.id), page.isLive else { return page }
      var next = page
      next.archivedAt = at
      return next
    }
  }

  /// The pages with one brought back from the archive, and with it the pages
  /// archived in the same act. A page whose parent is still archived, or
  /// gone, comes back at the top of its space.
  static func restore(_ pages: [Page], _ id: String) -> [Page] {
    guard let page = pages.first(where: { $0.id == id }), let stamp = page.archivedAt else {
      return pages
    }
    let under = Set(descendants(pages, of: id))
    let parent = pages.first { $0.id == page.parentId }
    let orphan = page.parentId != nil && !(parent?.isLive ?? false)
    let order = nextOrder(pages, space: page.spaceId, parent: orphan ? nil : page.parentId)
    return pages.map { held in
      var next = held
      if held.id == id {
        next.archivedAt = nil
        if orphan { next.parentId = nil }
        next.order = order
      } else if under.contains(held.id), held.archivedAt == stamp {
        next.archivedAt = nil
      }
      return next
    }
  }
}

/// What happened in the wiki, read from the pages' versions and the comment threads.
struct WikiEvent: Hashable, Identifiable, Sendable {
  enum Kind: String, CaseIterable, Sendable {
    case created, edited, commented, resolved
  }

  var id: String
  var kind: Kind
  var pageId: String
  var by: String
  var at: Date
  /// The change note, or the comment's opening words.
  var detail: String
  /// The version an edit published.
  var version: Int?
}

enum Events {
  /// Every event, the newest first.
  static func all(_ pages: [Page], _ threads: [Thread]) -> [WikiEvent] {
    var out: [WikiEvent] = []
    for page in pages {
      for version in page.versions {
        out.append(
          WikiEvent(
            id: "\(page.id):v\(version.number)", kind: version.number == 1 ? .created : .edited,
            pageId: page.id, by: version.by, at: version.at, detail: version.note,
            version: version.number))
      }
    }
    let held = Set(pages.map(\.id))
    for thread in threads where held.contains(thread.pageId) {
      for comment in thread.comments {
        out.append(
          WikiEvent(
            id: "\(thread.id):\(comment.id)", kind: .commented, pageId: thread.pageId,
            by: comment.by, at: comment.at, detail: brief(comment.body.plain, 120)))
      }
      if let at = thread.resolvedAt, let by = thread.resolvedBy {
        out.append(
          WikiEvent(
            id: "\(thread.id):resolved", kind: .resolved, pageId: thread.pageId, by: by, at: at,
            detail: thread.quote))
      }
    }
    return out.sorted { ($0.at, $1.id) > ($1.at, $0.id) }
  }

  /// Words cut to `length` characters at a word, with an ellipsis.
  static func brief(_ text: String, _ length: Int = 72) -> String {
    guard text.count > length else { return text }
    return String(text.prefix(length)).trimmingCharacters(in: .whitespaces) + "…"
  }

  /// How many pages were written or edited on each of the last fourteen days, oldest first.
  static func perDay(_ events: [WikiEvent], now: Date) -> [Double] {
    var days = Array(repeating: 0.0, count: 14)
    for event in events where event.kind == .created || event.kind == .edited {
      let age = Int(now.timeIntervalSince(event.at) / 86_400)
      if age >= 0, age < 14 { days[13 - age] += 1 }
    }
    return days
  }
}

enum Within: String, CaseIterable, Codable, Sendable {
  case any, week, month, quarter, year

  var days: Double {
    switch self {
    case .any: .infinity
    case .week: 7
    case .month: 30
    case .quarter: 90
    case .year: 365
    }
  }
}

enum SortBy: String, CaseIterable, Codable, Sendable {
  case relevance, updated, title
}

struct Query: Hashable, Codable, Sendable {
  var text = ""
  var spaceId: String?
  /// A person who wrote any version of the page.
  var authorId: String?
  var within: Within = .any
  var sort: SortBy = .relevance

  var isFiltered: Bool { spaceId != nil || authorId != nil || within != .any }
}

struct Hit: Hashable, Sendable {
  var page: Page
  /// The stretch of the page's words around the first match, or its opening.
  var excerpt: String
  var score: Int
}

enum Search {
  /// The words of a query, lower case.
  static func terms(_ text: String) -> [String] {
    text.lowercased().split(whereSeparator: \.isWhitespace).map(String.init)
  }

  /// The people who wrote any version of a page, the latest first, each once.
  static func contributors(_ page: Page) -> [String] {
    var out: [String] = []
    for version in page.versions.reversed() where !out.contains(version.by) {
      out.append(version.by)
    }
    return out
  }

  private static func excerpt(_ text: String, at: Int) -> String {
    let limit = 220
    guard text.count > limit else { return text }
    let chars = Array(text)
    var start = max(0, at - 60)
    if start > 0, let space = chars[start...].firstIndex(of: " "), space <= at { start = space + 1 }
    var end = min(chars.count, start + limit)
    if end < chars.count, let space = chars[start..<end].lastIndex(of: " "), space > start {
      end = space
    }
    return (start > 0 ? "…" : "") + String(chars[start..<end]) + (end < chars.count ? "…" : "")
  }

  /// The live pages that hold every word of the query and pass its filters, in the query's order.
  static func run(_ pages: [Page], _ query: Query, now: Date) -> [Hit] {
    let words = terms(query.text)
    let oldest = now.addingTimeInterval(-query.within.days * 86_400)
    var hits: [Hit] = []
    for page in pages where page.isLive {
      if let space = query.spaceId, page.spaceId != space { continue }
      if let author = query.authorId, !contributors(page).contains(author) { continue }
      if query.within != .any, page.updatedAt < oldest { continue }
      let text = page.body.plain
      let title = page.title.lowercased()
      let lower = text.lowercased()
      guard words.allSatisfy({ title.contains($0) || lower.contains($0) }) else { continue }
      var score = 0
      var first: Int?
      for word in words {
        if title.contains(word) { score += 12 }
        score += min(8, lower.components(separatedBy: word).count - 1)
        if let range = lower.range(of: word) {
          let at = lower.distance(from: lower.startIndex, to: range.lowerBound)
          if first == nil || at < first! { first = at }
        }
      }
      hits.append(Hit(page: page, excerpt: excerpt(text, at: first ?? 0), score: score))
    }
    let byUpdated = { (a: Hit, b: Hit) in a.page.updatedAt > b.page.updatedAt }
    switch query.sort {
    case .title: return hits.sorted { $0.page.title < $1.page.title }
    case .updated: return hits.sorted(by: byUpdated)
    case .relevance:
      if words.isEmpty { return hits.sorted(by: byUpdated) }
      return hits.sorted { $0.score != $1.score ? $0.score > $1.score : byUpdated($0, $1) }
    }
  }
}

/// One page of a list, with how many pages the list makes. A page past the end reads as the last.
struct Paged<Item> {
  var items: [Item]
  var page: Int
  var pageCount: Int

  init(_ all: [Item], page: Int, size: Int) {
    pageCount = max(1, Int((Double(all.count) / Double(size)).rounded(.up)))
    self.page = min(max(1, page), pageCount)
    items = Array(all.dropFirst((self.page - 1) * size).prefix(size))
  }
}
