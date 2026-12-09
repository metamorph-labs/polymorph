// What the screens derive from the issues: the list's filter, sort and pages,
// the search, the numbers and the charts' rows. The same rules as the web
// app's `logic/issues.ts`, `logic/stats.ts` and `logic/cycles.ts`.

import Foundation
import PolymorphUI

extension Issue {
  var isOpen: Bool { status.isOpen }

  /// Whether an open issue's due day has passed. A finished issue is never overdue.
  func isOverdue(today: Day) -> Bool {
    guard let due else { return false }
    return due < today && isOpen
  }
}

enum Logic {
  // MARK: The list

  /// The issues the filters leave. The search text matches the key, the title
  /// and the labels, every word of it, in any order.
  static func filter(_ issues: [Issue], _ filters: Filters, me: String, clock: Clock) -> [Issue] {
    let words = words(filters.query)
    let assignee = filters.assigneeId == "me" ? me : filters.assigneeId
    let today = clock.todayDay
    let weekEnd = clock.day(7)
    return issues.filter { issue in
      if let project = filters.projectId, issue.projectId != project { return false }
      if filters.status == "open", !issue.isOpen { return false }
      if let status = filters.status, status != "open", issue.status.rawValue != status {
        return false
      }
      if let priority = filters.priority, issue.priority != priority { return false }
      if assignee == "unassigned", issue.assigneeId != nil { return false }
      if let assignee, assignee != "unassigned", issue.assigneeId != assignee { return false }
      if let label = filters.label, !issue.labels.contains(label) { return false }
      if let cycle = filters.cycleId, issue.cycleId != cycle { return false }
      switch filters.due {
      case .overdue: if !issue.isOverdue(today: today) { return false }
      case .week:
        guard let due = issue.due, due >= today, due <= weekEnd else { return false }
      case .none?: if issue.due != nil { return false }
      case nil: break
      }
      if !words.isEmpty {
        let text = "\(issue.id) \(issue.title) \(issue.labels.joined(separator: " "))".lowercased()
        if !words.allSatisfy(text.contains) { return false }
      }
      return true
    }
  }

  static func words(_ text: String) -> [String] {
    text.lowercased().split(whereSeparator: \.isWhitespace).map(String.init)
  }

  /// The issues in a sort's order. An issue with no value for the key comes
  /// last in both directions; equal rows keep the order of their keys.
  static func sort(_ issues: [Issue], _ sort: Sort, people: [Person]) -> [Issue] {
    let names = Dictionary(uniqueKeysWithValues: people.map { ($0.id, $0.name) })
    let sign = sort.direction == .asc ? 1 : -1
    func byKey(_ a: Issue, _ b: Issue) -> Int {
      let prefix = { (issue: Issue) in issue.id.split(separator: "-").first.map(String.init) ?? "" }
      let text = compare(prefix(a), prefix(b))
      return text != 0 ? text : (a.number < b.number ? -1 : a.number > b.number ? 1 : 0)
    }
    func blanksLast<T>(_ a: T?, _ b: T?, _ order: (T, T) -> Int) -> Int {
      switch (a, b) {
      case (nil, nil): 0
      case (nil, _): 1
      case (_, nil): -1
      case let (a?, b?): sign * order(a, b)
      }
    }
    func order(_ a: Issue, _ b: Issue) -> Int {
      switch sort.key {
      case .id: sign * byKey(a, b)
      case .title: sign * compare(a.title, b.title)
      case .status: sign * (index(a.status) - index(b.status))
      case .priority: sign * (index(a.priority) - index(b.priority))
      case .assignee:
        blanksLast(a.assigneeId.map { names[$0] ?? "" }, b.assigneeId.map { names[$0] ?? "" }) {
          compare($0, $1)
        }
      case .estimate: blanksLast(a.estimate, b.estimate) { $0 - $1 }
      case .due: blanksLast(a.due, b.due) { $0 < $1 ? -1 : $0 > $1 ? 1 : 0 }
      case .updated: sign * (a.updatedAt < b.updatedAt ? -1 : a.updatedAt > b.updatedAt ? 1 : 0)
      }
    }
    return issues.sorted { a, b in
      let first = order(a, b)
      return first != 0 ? first < 0 : byKey(a, b) < 0
    }
  }

  private static func compare(_ a: String, _ b: String) -> Int {
    switch a.compare(b, options: [.caseInsensitive, .diacriticInsensitive]) {
    case .orderedAscending: -1
    case .orderedDescending: 1
    case .orderedSame: 0
    }
  }

  private static func index(_ status: Status) -> Int { Status.allCases.firstIndex(of: status) ?? 0 }
  private static func index(_ priority: Priority) -> Int {
    Priority.allCases.firstIndex(of: priority) ?? 0
  }

  struct Page<T> {
    var rows: [T]
    /// The page drawn: the last page when the one asked for is past the end.
    var page: Int
    var pageCount: Int
  }

  /// One page of a list. A page past the end is the last page.
  static func page<T>(_ rows: [T], _ page: Int, perPage: Int) -> Page<T> {
    let count = max(1, Int((Double(rows.count) / Double(perPage)).rounded(.up)))
    let at = min(max(1, page), count)
    let start = (at - 1) * perPage
    return Page(
      rows: Array(rows[min(start, rows.count)..<min(start + perPage, rows.count)]), page: at,
      pageCount: count)
  }

  /// The issues whose key, title, labels or description hold every word of
  /// the text, best match first: the web palette's ranking.
  static func search(_ issues: [Issue], _ text: String) -> [Issue] {
    let words = words(text)
    guard !words.isEmpty else { return issues }
    var scored: [(Issue, Int)] = []
    for issue in issues {
      let key = issue.id.lowercased()
      let title = issue.title.lowercased()
      var score = 0
      var matched = true
      for word in words {
        if key == word {
          score += 100
        } else if key.hasPrefix(word) || key.hasSuffix("-\(word)") {
          score += 40
        } else if title.contains(word) {
          score += title.hasPrefix(word) ? 12 : 10
        } else if issue.labels.contains(where: { $0.contains(word) }) {
          score += 4
        } else if RichText.plain(issue.description).lowercased().contains(word) {
          score += 2
        } else {
          matched = false
        }
      }
      if matched { scored.append((issue, score + (issue.isOpen ? 1 : 0))) }
    }
    return scored.sorted { $0.1 != $1.1 ? $0.1 > $1.1 : $0.0.updatedAt > $1.0.updatedAt }
      .map(\.0)
  }

  /// Every label in use, most used first.
  static func labels(_ issues: [Issue]) -> [String] {
    var counts: [String: Int] = [:]
    for issue in issues { for label in issue.labels { counts[label, default: 0] += 1 } }
    return counts.sorted { $0.value != $1.value ? $0.value > $1.value : $0.key < $1.key }
      .map(\.key)
  }

  /// A label as the list keeps it: lower case, hyphens for spaces.
  static func cleanLabel(_ raw: String) -> String {
    let lowered = raw.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
    let hyphened = lowered.split(whereSeparator: \.isWhitespace).joined(separator: "-")
    return String(hyphened.filter { $0.isASCII && ($0.isLetter || $0.isNumber || $0 == "-") })
  }

  /// The share of a parent's sub-issues that are done, 0 to 100. Cancelled ones do not count.
  static func subProgress(_ children: [Issue]) -> Double {
    let counted = children.filter { $0.status != .cancelled }
    guard !counted.isEmpty else { return 0 }
    return (Double(counted.filter { $0.status == .done }.count) / Double(counted.count) * 100)
      .rounded()
  }

  // MARK: Components

  /// A component's name with the areas above it: "Onboarding / Sign-up".
  static func componentPath(_ components: [Component], _ id: String) -> String? {
    for component in components {
      if component.id == id { return component.name }
      if let under = componentPath(component.children ?? [], id) {
        return "\(component.name) / \(under)"
      }
    }
    return nil
  }

  static func componentName(_ components: [Component], _ id: String) -> String? {
    for component in components {
      if component.id == id { return component.name }
      if let under = componentName(component.children ?? [], id) { return under }
    }
    return nil
  }

  // MARK: Numbers

  struct Load: Hashable {
    var person: Person
    var open: Int
    var points: Int
    var overdue: Int
    var inReview: Int
  }

  /// What each person is carrying now, heaviest first.
  static func workload(_ issues: [Issue], people: [Person], today: Day) -> [Load] {
    people.map { person in
      let mine = issues.filter { $0.assigneeId == person.id && $0.isOpen }
      return Load(
        person: person, open: mine.count, points: mine.reduce(0) { $0 + ($1.estimate ?? 0) },
        overdue: mine.filter { $0.isOverdue(today: today) }.count,
        inReview: mine.filter { $0.status == .inReview }.count)
    }
    .sorted { $0.points != $1.points ? $0.points > $1.points : $0.person.name < $1.person.name }
  }

  struct WeekFlow: Hashable {
    var week: Day
    var created: Int
    var completed: Int
  }

  /// Issues written and finished in each of the last `weeks` weeks, oldest first.
  static func weeklyFlow(_ issues: [Issue], clock: Clock, weeks: Int) -> [WeekFlow] {
    let thisWeek = clock.monday(of: clock.todayDay)
    return (0..<weeks).map { at in
      let week = clock.adding((at - weeks + 1) * 7, to: thisWeek)
      let end = clock.adding(6, to: week)
      let inWeek = { (moment: Date?) -> Bool in
        guard let moment else { return false }
        let day = clock.day(of: moment)
        return day >= week && day <= end
      }
      return WeekFlow(
        week: week, created: issues.filter { inWeek($0.createdAt) }.count,
        completed: issues.filter { $0.status == .done && inWeek($0.completedAt) }.count)
    }
  }

  /// Median days from written to done, over the issues finished in the last `days` days.
  static func medianLeadDays(_ issues: [Issue], clock: Clock, days: Int) -> Double? {
    let since = clock.day(-days)
    let leads =
      issues
      .filter { $0.status == .done && $0.completedAt.map { clock.day(of: $0) >= since } == true }
      .map { (($0.completedAt ?? $0.createdAt).timeIntervalSince($0.createdAt)) / 86_400 }
      .sorted()
    guard !leads.isEmpty else { return nil }
    let middle = leads.count / 2
    let median = leads.count % 2 == 1 ? leads[middle] : (leads[middle - 1] + leads[middle]) / 2
    return (median * 10).rounded() / 10
  }

  /// How many issues were finished in the `days` up to today, and in the `days` before that.
  static func completed(_ issues: [Issue], clock: Clock, days: Int) -> (Int, Int) {
    let from = clock.day(-days)
    let before = clock.day(-2 * days)
    let done = issues.compactMap { $0.status == .done ? $0.completedAt : nil }.map(clock.day(of:))
    return (done.filter { $0 > from }.count, done.filter { $0 > before && $0 <= from }.count)
  }

  // MARK: Cycles

  static func phase(_ cycle: Cycle, today: Day) -> CyclePhase {
    if cycle.end < today { return .past }
    return cycle.start > today ? .next : .current
  }

  /// A cycle's issues. Cancelled issues are out of its scope.
  static func scope(_ issues: [Issue], cycle: String) -> [Issue] {
    issues.filter { $0.cycleId == cycle && $0.status != .cancelled }
  }

  struct Progress: Hashable {
    var total: Int
    var done: Int
    var points: Int
    var donePoints: Int
    /// The share of issues done, 0 to 100.
    var percent: Double
  }

  static func progress(_ scope: [Issue]) -> Progress {
    let done = scope.filter { $0.status == .done }
    let sum = { (list: [Issue]) in list.reduce(0) { $0 + ($1.estimate ?? 0) } }
    return Progress(
      total: scope.count, done: done.count, points: sum(scope), donePoints: sum(done),
      percent: scope.isEmpty ? 0 : (Double(done.count) / Double(scope.count) * 100).rounded())
  }

  struct BurnPoint: Hashable {
    var day: Day
    /// Issues done by the end of the day; `nil` for a day that has not come.
    var done: Int?
    /// Where an even pace would be.
    var ideal: Double
  }

  /// A cycle day by day: what was done by each day, against an even pace.
  static func burnUp(_ cycle: Cycle, scope: [Issue], clock: Clock) -> [BurnPoint] {
    let days = clock.days(from: cycle.start, to: cycle.end) + 1
    let today = clock.todayDay
    return (0..<days).map { at in
      let day = clock.adding(at, to: cycle.start)
      let done = scope.filter {
        $0.status == .done && $0.completedAt.map { clock.day(of: $0) <= day } == true
      }.count
      return BurnPoint(
        day: day, done: day > today ? nil : done,
        ideal: (Double(at + 1) / Double(days) * Double(scope.count) * 10).rounded() / 10)
    }
  }

  /// Whole days left in a cycle, today included. Zero once it has ended.
  static func daysLeft(_ cycle: Cycle, clock: Clock) -> Int {
    max(0, clock.days(from: clock.todayDay, to: cycle.end) + 1)
  }
}

enum CyclePhase: String, Sendable {
  case past, current, next
}
