// The app's state: who is signed in, the workspace as the person has changed
// it, the issue list's filters, their preferences, and the one change that can
// be undone. Every change goes through a method here, which records the
// issue's history, notifies the people it concerns, offers undo in a Toast and
// writes the session file a moment later, as the web app's `state/reduce.ts`
// and `state/store.tsx` do.

import Foundation
import Observation
import PolymorphTokens
import PolymorphUI
import SwiftUI

/// The mode the person chose in Settings.
enum Mode: String, CaseIterable, Codable, Sendable {
  case system, light, dark
}

struct Prefs: Codable, Hashable, Sendable {
  /// `nil` leaves the density to the theme; else `compact`, `standard` or `comfortable`.
  var density: String?
  var perPage = 25
  var startPage: Tab = .myWork
  var notifyAssigned = true
  var notifyMentions = true
  var notifyStatus = true

  static let perPageChoices = [10, 25, 50]
}

/// The fields of issues a change sets. A field left `nil` is not changed; a
/// nullable field set to `.some(nil)` is cleared.
struct IssuePatch: Sendable {
  var title: String?
  var description: PMJSONValue?
  var status: Status?
  var priority: Priority?
  var assigneeId: String??
  var labels: [String]?
  /// Labels added to what each issue has.
  var addLabels: [String]?
  var estimate: Int??
  var due: Day??
  var parentId: String??
  var cycleId: String??
  var componentId: String??
}

/// What the new-issue form holds while it is being written.
struct IssueDraft: Codable, Hashable, Sendable {
  var projectId: String?
  var title = ""
  var description = ""
  var status: Status = .todo
  var priority: Priority = .medium
  var assigneeId: String?
  var labels: [String] = []
  var estimate: Double?
  var due: Day?
  var cycleId: String?
  var componentId: String?
  var parentId: String?

  var isBlank: Bool {
    title.trimmingCharacters(in: .whitespaces).isEmpty
      && description.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && labels.isEmpty
  }
}

/// A toast the app is showing. A new `id` shows the card again.
struct Flash: Hashable, Sendable {
  enum Tone: Sendable { case success, info }

  var id: Int
  var title: String
  var tone: Tone
  /// Whether the card offers Undo.
  var undoable: Bool
}

/// The list of issues as the person left it.
struct ListState: Codable, Hashable, Sendable {
  var filters = Filters.none
  var sort = Sort.standard
  var page = 1
  /// The saved view the list shows, while its filters and sort are still the view's.
  var viewId: String?
}

/// Everything a session keeps across a relaunch.
struct Session: Codable, Sendable {
  var accountId: String?
  var people: [Person]
  var issues: [Issue]
  var views: [SavedView]
  var notices: [Notice]
  var prefs: Prefs
  var pairing: String
  var mode: Mode
  var list: ListState
  var draft: IssueDraft?
  var commentDrafts: [String: String]
}

/// Where a session is kept between launches.
struct SessionFile: Sendable {
  let url: URL

  /// `session.json` in the app's Application Support folder.
  static var standard: SessionFile {
    let folder =
      (try? FileManager.default.url(
        for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true))
      ?? FileManager.default.temporaryDirectory
    return SessionFile(url: folder.appendingPathComponent("cairn-session.json"))
  }

  func read(clock: Clock) -> Session? {
    guard let data = try? Data(contentsOf: url) else { return nil }
    return try? clock.decoder().decode(Session.self, from: data)
  }

  func write(_ session: Session) {
    guard let data = try? Clock.encoder().encode(session) else { return }
    try? data.write(to: url, options: .atomic)
  }

  func remove() {
    try? FileManager.default.removeItem(at: url)
  }
}

@MainActor @Observable
final class AppModel {
  let clock: Clock
  let seed: Seed
  let router = Router()
  private let file: SessionFile?
  /// How long simulated work takes. A test passes zero.
  let pace: Duration

  // MARK: The session

  var accountId: String?
  private(set) var people: [Person]
  private(set) var issues: [Issue]
  private(set) var views: [SavedView]
  private(set) var notices: [Notice]
  var prefs = Prefs() { didSet { save() } }
  /// The pairing worn, as its theme's `system_palette`.
  var pairing = AppModel.key(.desktop_azure) { didSet { save() } }
  var mode: Mode = .system { didSet { save() } }
  var list = ListState() { didSet { save() } }
  /// The issues ticked in the list.
  var selection: Set<String> = []
  var draft: IssueDraft? { didSet { save() } }
  var commentDrafts: [String: String] = [:] { didSet { save() } }

  // MARK: What this launch shows

  private(set) var flash: Flash?
  private var undoPoint: (label: String, issues: [Issue], notices: [Notice], views: [SavedView])?
  /// A load state every data screen shows in place of its own. A launch sets
  /// it; the failed state's retry clears it.
  var forced: PMLoadStatus?
  /// The screens that have finished their first load in this launch.
  private(set) var visited: Set<String> = []
  /// The issues that have been asked for once, so a flaky one loads on its second try.
  private(set) var asked: Set<String> = []
  private var saving: Task<Void, Never>?
  private var counter = 0

  init(seed data: Data, file: SessionFile? = nil, clock: Clock = Clock(), pace: Duration = .milliseconds(700)) {
    guard let seed = try? Seed.decode(data, clock: clock) else {
      fatalError("data.json does not decode as Cairn's seed.")
    }
    self.clock = clock
    self.seed = seed
    self.file = file
    self.pace = pace
    people = seed.people
    issues = seed.issues
    views = seed.views
    notices = seed.notifications
    if let session = file?.read(clock: clock) { restore(session) }
  }

  private func restore(_ session: Session) {
    accountId = session.accountId
    people = session.people
    issues = session.issues
    views = session.views
    notices = session.notices
    prefs = session.prefs
    pairing = session.pairing
    mode = session.mode
    list = session.list
    draft = session.draft
    commentDrafts = session.commentDrafts
  }

  var session: Session {
    Session(
      accountId: accountId, people: people, issues: issues, views: views, notices: notices,
      prefs: prefs, pairing: pairing, mode: mode, list: list, draft: draft,
      commentDrafts: commentDrafts)
  }

  /// Writes the session a moment after the last change, so a run of edits is one write.
  private func save() {
    guard let file else { return }
    saving?.cancel()
    saving = Task { [weak self] in
      try? await Task.sleep(for: .milliseconds(300))
      guard !Task.isCancelled, let self else { return }
      file.write(self.session)
    }
  }

  /// Writes the session now, as the app leaves the foreground.
  func saveNow() {
    saving?.cancel()
    file?.write(session)
  }

  // MARK: The theme

  static func key(_ theme: PMTheme) -> String { "\(theme.system)_\(theme.palette)" }

  /// The pairings offered: the web app's seven systems, each with its own palette.
  static let pairings: [PMTheme] = [
    .desktop_azure, .plain_neutral, .pebble_azure, .pastel_amethyst, .press_carmine,
    .dew_verdigris, .terminal_petrol,
  ]

  var theme: PMTheme {
    PMTheme.catalogue.first { Self.key($0) == pairing } ?? .desktop_azure
  }

  /// The mode handed to SwiftUI: the person's choice, else the pairing's own.
  var colorScheme: ColorScheme? {
    switch mode {
    case .system: theme.preferredColorScheme
    case .light: .light
    case .dark: .dark
    }
  }

  // MARK: Lookups

  /// The signed-in person.
  var me: Person { person(accountId) ?? people[0] }
  var meId: String { accountId ?? people[0].id }
  var accounts: [Person] { seed.accountIds.compactMap { person($0) } }
  var projects: [Project] { seed.projects }
  var cycles: [Cycle] { seed.cycles }

  func person(_ id: String?) -> Person? { id.flatMap { id in people.first { $0.id == id } } }
  func project(_ id: String?) -> Project? { id.flatMap { id in projects.first { $0.id == id } } }
  func cycle(_ id: String?) -> Cycle? { id.flatMap { id in cycles.first { $0.id == id } } }
  func issue(_ id: String?) -> Issue? { id.flatMap { id in issues.first { $0.id == id } } }
  func name(_ id: String?) -> String { person(id)?.name ?? "" }

  /// The cycle today is in.
  var currentCycle: Cycle? { cycles.first { Logic.phase($0, today: clock.todayDay) == .current } }
  var nextCycle: Cycle? { cycles.first { Logic.phase($0, today: clock.todayDay) == .next } }

  func subIssues(of id: String) -> [Issue] {
    issues.filter { $0.parentId == id }.sorted { $0.number < $1.number }
  }

  /// The signed-in person's notifications, newest first.
  var inbox: [Notice] {
    notices.filter { $0.personId == meId }.sorted { $0.at > $1.at }
  }

  var unread: Int { inbox.filter { !$0.read }.count }

  // MARK: Loading

  /// The state a data screen shows: the forced one while a launch holds one,
  /// loading until its first load in this launch ends, else its own.
  func shown(_ key: String, _ natural: PMLoadStatus) -> PMLoadStatus {
    if let forced { return forced }
    return visited.contains(key) ? natural : .loading
  }

  /// A screen's first load: a moment's wait, as a request would take.
  func visit(_ key: String) async {
    guard !visited.contains(key) else { return }
    if pace > .zero { try? await Task.sleep(for: pace) }
    visited.insert(key)
  }

  /// A pull to refresh: the same wait, under what is shown.
  func refresh() async {
    if pace > .zero { try? await Task.sleep(for: pace) }
  }

  /// Whether an issue loads. A flaky issue fails its first time.
  func loads(_ id: String) -> Bool {
    guard let issue = issue(id), issue.flaky else { return true }
    return asked.contains(id)
  }

  /// Asks for an issue: after the first time, a flaky one loads.
  func ask(_ id: String) async {
    guard !asked.contains(id) || !visited.contains("issue:\(id)") else { return }
    if pace > .zero { try? await Task.sleep(for: pace) }
    visited.insert("issue:\(id)")
  }

  /// What a failed issue's retry does.
  func retry(_ id: String) {
    asked.insert(id)
    visited.remove("issue:\(id)")
  }

  /// What a held failed screen's retry does.
  func retry() {
    forced = nil
  }

  // MARK: The toast and undo

  func say(_ title: String, tone: Flash.Tone = .success, undoable: Bool = false) {
    counter += 1
    flash = Flash(id: counter, title: title, tone: tone, undoable: undoable)
  }

  func dismissFlash() {
    flash = nil
  }

  private func remember(_ label: String) {
    undoPoint = (label, issues, notices, views)
  }

  var canUndo: Bool { undoPoint != nil }

  /// Puts back the three lists as they were before the last change.
  func undo() {
    guard let point = undoPoint else { return }
    issues = point.issues
    notices = point.notices
    views = point.views
    undoPoint = nil
    selection = selection.filter { id in issues.contains { $0.id == id } }
    save()
    say(Words.Undo.undone(point.label), tone: .info)
  }

  // MARK: Signing in and out

  func signIn(_ id: String) {
    accountId = id
    selection = []
    undoPoint = nil
    router.reset(to: prefs.startPage)
    save()
  }

  func signOut() {
    accountId = nil
    selection = []
    undoPoint = nil
    flash = nil
    router.reset(to: .myWork)
    saveNow()
  }

  func rename(_ name: String) {
    let trimmed = name.trimmingCharacters(in: .whitespaces)
    guard !trimmed.isEmpty, let at = people.firstIndex(where: { $0.id == meId }) else { return }
    people[at].name = trimmed
    save()
    say(Words.Said.renamed)
  }

  /// Puts the workspace back to the seed. The person stays signed in and keeps their preferences.
  func reset() {
    people = seed.people
    issues = seed.issues
    views = seed.views
    notices = seed.notifications
    list = ListState()
    selection = []
    draft = nil
    commentDrafts = [:]
    undoPoint = nil
    asked = []
    save()
    say(Words.Said.reset)
  }

  // MARK: Changing issues

  /// A notification for another account, when that account wants its kind.
  private func note(
    _ personId: String, _ kind: Notice.Kind, _ issueId: String, _ summary: String, at: Date
  ) -> Notice? {
    guard personId != meId, seed.accountIds.contains(personId) else { return nil }
    counter += 1
    return Notice(
      id: "note-\(personId)-\(Int(at.timeIntervalSince1970))-\(counter)", personId: personId,
      at: at, kind: kind, issueId: issueId, actorId: meId, summary: summary, read: false)
  }

  /// Changes issues, records each change in its history, says so in a toast
  /// and offers undo. Says nothing when nothing changed.
  @discardableResult
  func edit(_ ids: [String], _ patch: IssuePatch, said: String? = nil) -> Bool {
    guard !ids.isEmpty else { return false }
    let label = said ?? Words.Undo.changed(ids.count)
    let before = (issues, notices, views)
    let now = Date()
    var notes: [Notice] = []
    var changed = false
    let me = meId
    for index in issues.indices where ids.contains(issues[index].id) {
      let issue = issues[index]
      var next = issue
      var changes: [Activity] = []
      func record(_ field: String, _ from: String, _ to: String) {
        counter += 1
        changes.append(
          Activity(
            id: "act-\(issue.id)-\(counter)", at: now, actorId: me, kind: .changed, field: field,
            from: from, to: to))
      }
      if let title = patch.title, title != issue.title {
        record("title", issue.title, title)
        next.title = title
      }
      if let description = patch.description, description != issue.description {
        record("description", "", "")
        next.description = description
      }
      if let status = patch.status, status != issue.status {
        record("status", Words.status(issue.status), Words.status(status))
        next.status = status
        next.completedAt = status.isClosed ? now : nil
        if let assignee = issue.assigneeId, prefs.notifyStatus,
          let made = note(assignee, .status, issue.id, "moved this to \(Words.status(status))", at: now)
        {
          notes.append(made)
        }
      }
      if let priority = patch.priority, priority != issue.priority {
        record("priority", Words.priority(issue.priority), Words.priority(priority))
        next.priority = priority
      }
      if let assignee = patch.assigneeId, assignee != issue.assigneeId {
        record("assignee", name(issue.assigneeId), name(assignee))
        next.assigneeId = assignee
        if let assignee, prefs.notifyAssigned,
          let made = note(assignee, .assigned, issue.id, "assigned this to you", at: now)
        {
          notes.append(made)
        }
      }
      var labels = patch.labels.map(Self.clean)
      if let added = patch.addLabels.map(Self.clean) {
        let merged = issue.labels + added.filter { !issue.labels.contains($0) }
        if merged != issue.labels { labels = merged }
      }
      if let labels, labels != issue.labels {
        record("labels", issue.labels.joined(separator: ", "), labels.joined(separator: ", "))
        next.labels = labels
      }
      if let estimate = patch.estimate, estimate != issue.estimate {
        record("estimate", issue.estimate.map(String.init) ?? "", estimate.map(String.init) ?? "")
        next.estimate = estimate
      }
      if let due = patch.due, due != issue.due {
        record("due", issue.due.map(clock.label) ?? "", due.map(clock.label) ?? "")
        next.due = due
      }
      if let parent = patch.parentId, parent != issue.parentId {
        record("parent", issue.parentId ?? "", parent ?? "")
        next.parentId = parent
      }
      if let cycle = patch.cycleId, cycle != issue.cycleId {
        record("cycle", self.cycle(issue.cycleId)?.name ?? "", self.cycle(cycle)?.name ?? "")
        next.cycleId = cycle
      }
      if let component = patch.componentId, component != issue.componentId {
        let components = project(issue.projectId)?.components ?? []
        let named = { (id: String?) in id.flatMap { Logic.componentName(components, $0) } ?? "" }
        record("component", named(issue.componentId), named(component))
        next.componentId = component
      }
      guard !changes.isEmpty else { continue }
      changed = true
      next.updatedAt = now
      next.activity += changes
      issues[index] = next
    }
    guard changed else { return false }
    undoPoint = (label, before.0, before.1, before.2)
    notices = notes + notices
    save()
    say(label, undoable: true)
    return true
  }

  /// Labels as the list keeps them: lower case, dashed, each once.
  static func clean(_ labels: [String]) -> [String] {
    var seen: Set<String> = []
    return labels.map(Logic.cleanLabel).filter { !$0.isEmpty && seen.insert($0).inserted }
  }

  /// The key the next issue of a project takes.
  func nextKey(in projectId: String) -> (id: String, number: Int) {
    let project = project(projectId)
    let highest = issues.filter { $0.projectId == projectId }.map(\.number).max() ?? 0
    return ("\(project?.key ?? "ISSUE")-\(highest + 1)", highest + 1)
  }

  /// Creates an issue from a draft, and returns its key.
  @discardableResult
  func create(_ draft: IssueDraft, said: String? = nil) -> String? {
    guard let projectId = draft.projectId else { return nil }
    let key = nextKey(in: projectId)
    let now = Date()
    counter += 1
    var issue = Issue(
      id: key.id, projectId: projectId, number: key.number,
      title: draft.title.trimmingCharacters(in: .whitespaces),
      description: RichText.parse(
        draft.description, people: people, issues: Set(issues.map(\.id))),
      status: draft.status, priority: draft.priority, assigneeId: draft.assigneeId,
      reporterId: meId, labels: draft.labels, estimate: draft.estimate.map { Int($0) },
      due: draft.due, parentId: draft.parentId, cycleId: draft.cycleId,
      componentId: draft.componentId, createdAt: now, updatedAt: now,
      completedAt: draft.status.isClosed ? now : nil,
      activity: [
        Activity(id: "act-\(key.id)-\(counter)", at: now, actorId: meId, kind: .created)
      ],
      comments: [], flaky: false)
    if let assignee = draft.assigneeId {
      counter += 1
      issue.activity.append(
        Activity(
          id: "act-\(key.id)-\(counter)", at: now, actorId: meId, kind: .changed,
          field: "assignee", from: "", to: name(assignee)))
    }
    let label = said ?? Words.Said.created(key.id)
    remember(label)
    if let assignee = draft.assigneeId, prefs.notifyAssigned,
      let made = note(assignee, .assigned, key.id, "assigned this to you", at: now)
    {
      notices.insert(made, at: 0)
    }
    issues.append(issue)
    asked.insert(key.id)
    visited.insert("issue:\(key.id)")
    save()
    say(label, undoable: true)
    return key.id
  }

  /// A copy of an issue, as a new issue of the same project.
  @discardableResult
  func duplicate(_ id: String) -> String? {
    guard let issue = issue(id) else { return nil }
    let draft = IssueDraft(
      projectId: issue.projectId, title: Words.IssuePage.copyOf(issue.title),
      description: RichText.markup(issue.description), status: issue.status.isClosed ? .todo : issue.status,
      priority: issue.priority, assigneeId: issue.assigneeId, labels: issue.labels,
      estimate: issue.estimate.map(Double.init), due: issue.due, cycleId: issue.cycleId,
      componentId: issue.componentId, parentId: issue.parentId)
    let key = nextKey(in: issue.projectId)
    return create(draft, said: Words.IssuePage.duplicated(key.id))
  }

  /// Deletes issues, with their notifications; their sub-issues lose their parent.
  func delete(_ ids: [String]) {
    guard !ids.isEmpty else { return }
    let gone = Set(ids)
    let label = Words.Undo.deleted(ids.count)
    remember(label)
    issues = issues.filter { !gone.contains($0.id) }.map { issue in
      guard let parent = issue.parentId, gone.contains(parent) else { return issue }
      var next = issue
      next.parentId = nil
      return next
    }
    notices = notices.filter { !gone.contains($0.issueId) }
    selection.subtract(gone)
    save()
    say(label, undoable: true)
  }

  // MARK: Comments

  /// Posts a comment, or a reply to one, written in the app's markup. Says
  /// who the mentions notify.
  func comment(on issueId: String, _ text: String, replyTo: String? = nil) {
    guard let target = issue(issueId),
      !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
    else { return }
    let now = Date()
    counter += 1
    let id = "comment-\(issueId)-\(counter)"
    let body = RichText.parse(text, people: people, issues: Set(issues.map(\.id)))
    let mentioned = RichText.mentions(body).filter { $0 != meId }
    var notes: [Notice] = []
    if prefs.notifyMentions {
      notes += mentioned.compactMap {
        note($0, .mentioned, issueId, "mentioned you in a comment", at: now)
      }
    }
    if let assignee = target.assigneeId, !mentioned.contains(assignee),
      let made = note(assignee, .commented, issueId, "commented", at: now)
    {
      notes.append(made)
    }
    notices = notes + notices
    issues = issues.map { issue in
      guard issue.id == issueId else { return issue }
      var next = issue
      next.updatedAt = now
      next.activity.append(Activity(id: "act-\(id)", at: now, actorId: meId, kind: .commented))
      if let replyTo {
        next.comments = issue.comments.map { held in
          guard held.id == replyTo else { return held }
          var thread = held
          thread.replies.append(Reply(id: id, authorId: meId, at: now, body: body, edited: false))
          return thread
        }
      } else {
        next.comments.append(
          Comment(id: id, authorId: meId, at: now, body: body, edited: false, replies: []))
        commentDrafts[issueId] = nil
      }
      return next
    }
    save()
    let names = mentioned.compactMap { person($0)?.firstName }
    say(
      names.isEmpty
        ? Words.Said.commentPosted
        : Words.Said.mentioned(ListFormatter.localizedString(byJoining: names)))
  }

  /// Rewrites one of the person's own comments or replies.
  func editComment(on issueId: String, _ commentId: String, _ text: String) {
    guard !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { return }
    let body = RichText.parse(text, people: people, issues: Set(issues.map(\.id)))
    issues = issues.map { issue in
      guard issue.id == issueId else { return issue }
      var next = issue
      next.comments = issue.comments.map { comment in
        var held = comment
        if held.id == commentId {
          held.body = body
          held.edited = true
        }
        held.replies = held.replies.map { reply in
          guard reply.id == commentId else { return reply }
          var edited = reply
          edited.body = body
          edited.edited = true
          return edited
        }
        return held
      }
      return next
    }
    save()
  }

  /// Deletes a comment with its replies, or one reply, with undo.
  func deleteComment(on issueId: String, _ commentId: String) {
    remember(Words.Said.commentDeleted)
    issues = issues.map { issue in
      guard issue.id == issueId else { return issue }
      var next = issue
      next.comments = issue.comments.filter { $0.id != commentId }.map { comment in
        var held = comment
        held.replies = comment.replies.filter { $0.id != commentId }
        return held
      }
      return next
    }
    save()
    say(Words.Said.commentDeleted, undoable: true)
  }

  // MARK: The inbox

  func markRead(_ ids: [String], _ read: Bool) {
    notices = notices.map { notice in
      guard ids.contains(notice.id) else { return notice }
      var next = notice
      next.read = read
      return next
    }
    save()
  }

  func markAllRead() {
    markRead(inbox.map(\.id), true)
    say(Words.Said.readAll, tone: .info)
  }

  func archive(_ ids: [String]) {
    let label = Words.Said.archived(ids.count)
    remember(label)
    notices = notices.filter { !ids.contains($0.id) }
    save()
    say(label, undoable: true)
  }

  // MARK: The list and its views

  func setFilters(_ filters: Filters) {
    list.filters = filters
    list.page = 1
    // Clearing every filter leaves the view. Changing one keeps it, as a view with changes.
    if !filters.isFiltered { list.viewId = nil }
    selection = []
  }

  func setSort(_ sort: Sort) {
    list.sort = sort
    list.page = 1
  }

  func view(_ id: String?) -> SavedView? { id.flatMap { id in views.first { $0.id == id } } }

  /// Whether the list has moved off the saved view it started from.
  var viewChanged: Bool {
    guard let view = view(list.viewId) else { return false }
    return view.filters != list.filters || view.sort != list.sort
  }

  func applyView(_ id: String) {
    guard let view = view(id) else { return }
    list = ListState(filters: view.filters, sort: view.sort, page: 1, viewId: view.id)
    selection = []
  }

  /// Why a view's name is refused, or `nil`.
  func viewNameError(_ name: String, except id: String? = nil) -> String? {
    let trimmed = name.trimmingCharacters(in: .whitespaces)
    if trimmed.isEmpty { return Words.Views.nameRequired }
    if views.contains(where: { $0.id != id && $0.name.lowercased() == trimmed.lowercased() }) {
      return Words.Views.nameTaken
    }
    return nil
  }

  func saveView(_ name: String) {
    counter += 1
    let trimmed = name.trimmingCharacters(in: .whitespaces)
    let view = SavedView(
      id: "view-\(Int(Date().timeIntervalSince1970))-\(counter)", name: trimmed,
      filters: list.filters, sort: list.sort)
    views.append(view)
    list.viewId = view.id
    save()
    say(Words.Said.viewSaved(trimmed))
  }

  func updateView(_ id: String) {
    guard let at = views.firstIndex(where: { $0.id == id }) else { return }
    views[at].filters = list.filters
    views[at].sort = list.sort
    list.viewId = id
    save()
    say(Words.Said.viewUpdated(views[at].name))
  }

  func renameView(_ id: String, _ name: String) {
    guard let at = views.firstIndex(where: { $0.id == id }) else { return }
    views[at].name = name.trimmingCharacters(in: .whitespaces)
    save()
  }

  func deleteView(_ id: String) {
    guard let view = view(id) else { return }
    let label = Words.Said.viewDeleted(view.name)
    remember(label)
    views.removeAll { $0.id == id }
    if list.viewId == id { list.viewId = nil }
    save()
    say(label, undoable: true)
  }

  /// Opens the issue list filtered, from another screen.
  func showIssues(_ filters: Filters) {
    list = ListState(filters: filters, sort: list.sort, page: 1, viewId: nil)
    selection = []
    router.show(.issues)
  }

  /// Opens the new-issue form.
  func startIssue(_ request: NewIssueRequest = NewIssueRequest()) {
    router.newIssue = request
  }
}
