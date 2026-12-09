// The app's state: who is signed in, the wiki as people have changed it, what
// belongs to each account, the theme, and the one change that can be undone.
// Every change goes through a method here, which says so in a Toast, offers
// undo where the web app does, and writes the session file a moment later, as
// the web app's `state/store.tsx` does.

import Foundation
import Observation
import PolymorphTokens
import PolymorphUI
import SwiftUI

/// The mode the person chose in Settings.
enum Mode: String, CaseIterable, Codable, Sendable {
  case system, light, dark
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

/// Everything a session keeps across a relaunch.
struct Session: Codable, Sendable {
  var me: String?
  var people: [Person]
  var pages: [Page]
  var threads: [Thread]
  var accounts: [Account]
  var pairing: String
  var mode: Mode
  /// Ines's first steps on home, once hidden.
  var welcomeHidden: [String]
}

/// Where a session is kept between launches.
struct SessionFile: Sendable {
  let url: URL

  /// `brindle-session.json` in the app's Application Support folder.
  static var standard: SessionFile {
    let folder =
      (try? FileManager.default.url(
        for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true))
      ?? FileManager.default.temporaryDirectory
    return SessionFile(url: folder.appendingPathComponent("brindle-session.json"))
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

  private(set) var me: String?
  private(set) var people: [Person]
  private(set) var pages: [Page]
  private(set) var threads: [Thread]
  private(set) var accounts: [Account]
  /// The pairing worn, as its theme's `system_palette`.
  var pairing = AppModel.key(.journal_umber) { didSet { save() } }
  var mode: Mode = .system { didSet { save() } }
  private(set) var welcomeHidden: [String] = []

  // MARK: What this launch shows

  /// The search the Search tab shows, kept while the person moves between tabs.
  var search = Query()
  var searchPage = 1

  private(set) var flash: Flash?
  private var undoPoint: (label: String, pages: [Page], threads: [Thread], accounts: [Account])?
  /// A load state every data screen shows in place of its own. A launch sets
  /// it; the failed state's retry clears it.
  var forced: PMLoadStatus?
  /// The screens that have finished their first load in this launch.
  private(set) var visited: Set<String> = []
  /// The pages whose seeded failure has already happened in this launch.
  private(set) var retried: Set<String> = []
  private var saving: Task<Void, Never>?
  private var counter = 0

  init(
    seed data: Data, file: SessionFile? = nil, clock: Clock = Clock(),
    pace: Duration = .milliseconds(800)
  ) {
    let seed: Seed
    do {
      seed = try Seed.decode(data, clock: clock)
    } catch {
      fatalError("data.json does not decode as Brindle's seed: \(error)")
    }
    self.clock = clock
    self.seed = seed
    self.file = file
    self.pace = pace
    people = seed.people
    pages = seed.pages
    threads = seed.threads
    accounts = seed.accounts
    if let session = file?.read(clock: clock) { restore(session) }
  }

  private func restore(_ session: Session) {
    me = session.me
    people = session.people
    pages = session.pages
    threads = session.threads
    accounts = session.accounts
    pairing = session.pairing
    mode = session.mode
    welcomeHidden = session.welcomeHidden
    if me != nil { openStart() }
  }

  /// The tabs emptied and the page the person chose to land on opened.
  private func openStart() {
    router.reset(to: prefs.startPage == .activity ? .changes : .home)
    if prefs.startPage == .space {
      router.show(.spaces)
      router.open(.space(prefs.homeSpace))
    }
  }

  var session: Session {
    Session(
      me: me, people: people, pages: pages, threads: threads, accounts: accounts,
      pairing: pairing, mode: mode, welcomeHidden: welcomeHidden)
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

  /// The pairings offered: every system the package holds, each with its own palette.
  static var pairings: [PMTheme] { PMTheme.catalogue }

  var theme: PMTheme {
    PMTheme.catalogue.first { Self.key($0) == pairing } ?? .journal_umber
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

  var account: Account {
    accounts.first { $0.personId == me } ?? .empty(me ?? "")
  }

  var prefs: Preferences { account.preferences }
  var meId: String { me ?? "" }
  var person: Person? { person(me) }
  var signInAccounts: [Person] { seed.accountIds.compactMap { person($0) } }
  var spaces: [Space] { seed.spaces }
  var templates: [Template] { seed.templates }
  var live: [Page] { pages.filter(\.isLive) }
  var archived: [Page] { pages.filter { !$0.isLive }.sorted { $0.archivedAt! > $1.archivedAt! } }

  func person(_ id: String?) -> Person? { id.flatMap { id in people.first { $0.id == id } } }
  func page(_ id: String?) -> Page? { id.flatMap { id in pages.first { $0.id == id } } }
  func space(_ id: String?) -> Space? { id.flatMap { id in spaces.first { $0.id == id } } }
  func template(_ id: String?) -> Template? { id.flatMap { id in templates.first { $0.id == id } } }
  /// A person's name, or the words for someone who has left.
  func name(_ id: String?) -> String { person(id)?.name ?? Words.someoneWhoLeft }
  func firstName(_ id: String?) -> String { person(id)?.firstName ?? Words.someoneWhoLeft }

  /// A page's threads, in the order their anchors were made.
  func threads(of pageId: String) -> [Thread] { threads.filter { $0.pageId == pageId } }
  func thread(_ id: String?) -> Thread? { id.flatMap { id in threads.first { $0.id == id } } }

  var events: [WikiEvent] { Events.all(live, threads) }

  /// Whether a page has not been confirmed for the person's review period.
  func isStale(_ page: Page) -> Bool {
    clock.now.timeIntervalSince(page.reviewedAt) > Double(prefs.reviewMonths) * 30.4 * 86_400
  }

  func isStarred(_ id: String) -> Bool { account.starred.contains(id) }
  func isFollowing(_ id: String) -> Bool { account.following.contains(id) }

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

  /// Whether a page loads. The flaky page fails until it is retried once.
  func loads(_ id: String) -> Bool {
    guard page(id)?.flaky == true else { return true }
    return retried.contains(id)
  }

  /// What a failed page's retry does.
  func retry(_ id: String) {
    forced = nil
    retried.insert(id)
    visited.remove("page:\(id)")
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
    undoPoint = (label, pages, threads, accounts)
  }

  var canUndo: Bool { undoPoint != nil }

  /// Puts the pages, the threads and the accounts back as they were before the last change.
  func undo() {
    guard let point = undoPoint else { return }
    pages = point.pages
    threads = point.threads
    accounts = point.accounts
    undoPoint = nil
    save()
    say(Words.Toasts.undone, tone: .info)
  }

  // MARK: Signing in and out

  func signIn(_ id: String) {
    me = id
    undoPoint = nil
    flash = nil
    openStart()
    save()
  }

  func signOut() {
    me = nil
    undoPoint = nil
    flash = nil
    router.reset(to: .home)
    saveNow()
  }

  /// Puts the wiki back as the demo started. The person stays signed in; the
  /// theme and the mode stay.
  func reset() {
    people = seed.people
    pages = seed.pages
    threads = seed.threads
    accounts = seed.accounts
    welcomeHidden = []
    undoPoint = nil
    retried = []
    router.reset(to: router.tab)
    save()
    say(Words.Settings.resetDone)
  }

  // MARK: The account

  private func forMe(_ change: (inout Account) -> Void) {
    guard let me else { return }
    var held = account
    change(&held)
    if let at = accounts.firstIndex(where: { $0.personId == me }) {
      accounts[at] = held
    } else {
      accounts.append(held)
    }
    save()
  }

  func setPrefs(_ change: (inout Preferences) -> Void) {
    forMe { change(&$0.preferences) }
  }

  func toggleStar(_ id: String) {
    let on = !isStarred(id)
    forMe { account in
      if on { account.starred.append(id) } else { account.starred.removeAll { $0 == id } }
    }
    say(on ? Words.Page.Toasts.starred : Words.Page.Toasts.unstarred)
  }

  func toggleFollow(_ id: String) {
    let on = !isFollowing(id)
    forMe { account in
      if on { account.following.append(id) } else { account.following.removeAll { $0 == id } }
    }
    say(on ? Words.Page.Toasts.followed : Words.Page.Toasts.unfollowed)
  }

  private func follow(_ id: String, if wanted: Bool) {
    guard wanted, !isFollowing(id) else { return }
    forMe { $0.following.append(id) }
  }

  func hideWelcome() {
    guard let me, !welcomeHidden.contains(me) else { return }
    welcomeHidden.append(me)
    save()
  }

  var welcomeShown: Bool { !welcomeHidden.contains(meId) }

  func searched(_ text: String) {
    let query = text.trimmingCharacters(in: .whitespaces)
    guard !query.isEmpty else { return }
    forMe { account in
      account.recentSearches =
        Array(([query] + account.recentSearches.filter { $0.lowercased() != query.lowercased() }).prefix(6))
    }
  }

  func clearSearches() {
    forMe { $0.recentSearches = [] }
    say(Words.Settings.searchesCleared)
  }

  // MARK: Drafts

  func draft(_ key: String) -> Draft? { account.drafts[key] }

  func saveDraft(_ key: String, _ draft: Draft) {
    forMe { $0.drafts[key] = draft }
  }

  func discardDraft(_ key: String, said: Bool = true) {
    forMe { $0.drafts[key] = nil }
    if said { say(Words.Edit.Toasts.discarded, tone: .info) }
  }

  // MARK: Writing pages

  /// A body from the text a person wrote, with each open thread of the page
  /// anchored again to its words where they are still there.
  func body(from text: String, sources: [Source], pageId: String?) -> Doc {
    var doc = Markup.read(text, people: people, sources: sources)
    guard let pageId else { return doc }
    for thread in threads(of: pageId) where thread.isOpen {
      if let anchor = doc.find(thread.quote) { doc = doc.annotating(anchor, id: thread.id) }
    }
    return doc
  }

  /// Publishes a new version of a page.
  func publish(_ pageId: String, title: String, text: String, sources: [Source], note: String) {
    guard let me, let at = pages.firstIndex(where: { $0.id == pageId }) else { return }
    let now = Date()
    let body = body(from: text, sources: sources, pageId: pageId)
    var page = pages[at]
    page.title = title
    page.body = body
    page.sources = sources
    page.updatedBy = me
    page.updatedAt = now
    page.reviewedAt = now
    page.versions.append(
      Version(
        number: page.latest + 1, by: me, at: now, note: note, title: title,
        body: body.withoutAnnotations))
    pages[at] = page
    forMe { $0.drafts[pageId] = nil }
    follow(pageId, if: prefs.followOnEdit)
    save()
    say(Words.Edit.Toasts.published(title))
  }

  /// Creates a page and returns its id.
  @discardableResult
  func create(space: String, parent: String?, title: String, text: String, sources: [Source]) -> String {
    let now = Date()
    counter += 1
    let base = Doc.slug(title)
    var id = "page-\(base)"
    var suffix = 2
    while page(id) != nil {
      id = "page-\(base)-\(suffix)"
      suffix += 1
    }
    let body = Markup.read(text, people: people, sources: sources)
    let page = Page(
      id: id, spaceId: space, parentId: parent,
      order: Tree.nextOrder(pages, space: space, parent: parent), title: title, body: body,
      sources: sources,
      versions: [
        Version(number: 1, by: meId, at: now, note: Words.Edit.createdNote, title: title, body: body)
      ], createdBy: meId, createdAt: now, updatedBy: meId, updatedAt: now, reviewedAt: now,
      archivedAt: nil, flaky: nil)
    pages.append(page)
    forMe { $0.drafts["new"] = nil }
    follow(id, if: prefs.followOnEdit)
    visited.insert("page:\(id)")
    save()
    say(Words.Edit.Toasts.created(title))
    return id
  }

  /// Puts an old version back as a new version, with undo.
  func restoreVersion(_ pageId: String, _ number: Int) {
    guard let me, let at = pages.firstIndex(where: { $0.id == pageId }),
      let version = pages[at].versions.first(where: { $0.number == number })
    else { return }
    let label = Words.History.restored(number)
    remember(label)
    let now = Date()
    var page = pages[at]
    var body = version.body
    for thread in threads(of: pageId) where thread.isOpen {
      if let anchor = body.find(thread.quote) { body = body.annotating(anchor, id: thread.id) }
    }
    page.title = version.title
    page.body = body
    page.updatedBy = me
    page.updatedAt = now
    page.reviewedAt = now
    page.versions.append(
      Version(
        number: page.latest + 1, by: me, at: now, note: Words.History.restoredNote(number),
        title: version.title, body: version.body))
    pages[at] = page
    save()
    say(label, undoable: true)
  }

  /// Says a page is still right today.
  func confirmReviewed(_ pageId: String) {
    guard let at = pages.firstIndex(where: { $0.id == pageId }) else { return }
    pages[at].reviewedAt = Date()
    save()
    say(Words.Banner.confirmed)
  }

  // MARK: Moving, archiving, deleting

  /// Where a page sits, in words: "the top of Handbook" or "Your first week".
  func whereWords(space: String, parent: String?) -> String {
    if let parent = page(parent) { return "“\(parent.title)”" }
    return Words.Move.topOf(self.space(space)?.name ?? "")
  }

  func move(_ pageId: String, space: String, parent: String?) {
    guard let page = page(pageId), Tree.canMove(pages, pageId, under: parent) else { return }
    let label = Words.Page.Toasts.moved(page.title, whereWords(space: space, parent: parent))
    remember(label)
    pages = Tree.move(pages, pageId, space: space, parent: parent)
    save()
    say(label, undoable: true)
  }

  func shift(_ pageId: String, by: Int) {
    guard let page = page(pageId), Tree.canShift(pages, pageId, by: by) else { return }
    pages = Tree.shift(pages, pageId, by: by)
    save()
    say(by < 0 ? Words.Space.movedUp(page.title) : Words.Space.movedDown(page.title))
  }

  func archive(_ pageId: String) {
    guard let page = page(pageId) else { return }
    let under = Tree.descendants(pages, of: pageId).filter { self.page($0)?.isLive == true }.count
    let label =
      under == 0
      ? Words.Page.Toasts.archived(page.title)
      : Words.Page.Toasts.archivedWith(page.title, under)
    remember(label)
    pages = Tree.archive(pages, pageId, at: Date())
    save()
    say(label, undoable: true)
  }

  func unarchive(_ pageId: String) {
    guard let page = page(pageId) else { return }
    let label = Words.Page.Toasts.restored(page.title)
    remember(label)
    pages = Tree.restore(pages, pageId)
    save()
    say(label, undoable: true)
  }

  /// Deletes a page with every page under it, their threads, and every
  /// account's star, follow and draft of them, with undo.
  func delete(_ pageId: String) {
    guard let page = page(pageId) else { return }
    let label = Words.Page.Toasts.deleted(page.title)
    remember(label)
    let gone = Set([pageId] + Tree.descendants(pages, of: pageId))
    pages.removeAll { gone.contains($0.id) }
    threads.removeAll { gone.contains($0.pageId) }
    accounts = accounts.map { held in
      var next = held
      next.starred.removeAll { gone.contains($0) }
      next.following.removeAll { gone.contains($0) }
      next.drafts = next.drafts.filter { !gone.contains($0.key) }
      return next
    }
    save()
    say(label, undoable: true)
  }

  // MARK: Comments

  private func newId(_ prefix: String) -> String {
    counter += 1
    return "\(prefix)-\(Int(Date().timeIntervalSince1970))-\(counter)"
  }

  /// Starts a thread on an anchor's words, and returns its id.
  @discardableResult
  func startThread(on pageId: String, _ anchor: Anchor, text: String) -> String? {
    guard let me, let at = pages.firstIndex(where: { $0.id == pageId }) else { return nil }
    let body = Markup.comment(text, people: people)
    guard !body.isEmpty else { return nil }
    let id = newId("t")
    pages[at].body = pages[at].body.annotating(anchor, id: id)
    threads.append(
      Thread(
        id: id, pageId: pageId, quote: anchor.text, resolvedBy: nil, resolvedAt: nil,
        comments: [Comment(id: "\(id)-c1", by: me, at: Date(), body: body, edited: false)]))
    follow(pageId, if: prefs.followOnComment)
    save()
    say(Words.Comments.Toasts.posted)
    return id
  }

  func reply(to threadId: String, text: String) {
    guard let me, let at = threads.firstIndex(where: { $0.id == threadId }) else { return }
    let body = Markup.comment(text, people: people)
    guard !body.isEmpty else { return }
    threads[at].comments.append(Comment(id: newId("c"), by: me, at: Date(), body: body, edited: false))
    follow(threads[at].pageId, if: prefs.followOnComment)
    save()
    let named = body.mentions.filter { $0 != me }.map { firstName($0) }
    say(
      named.isEmpty
        ? Words.Comments.Toasts.replied
        : Words.Comments.Toasts.mentioned(ListFormatter.localizedString(byJoining: named)))
  }

  func editComment(_ threadId: String, _ commentId: String, text: String) {
    guard let at = threads.firstIndex(where: { $0.id == threadId }),
      let index = threads[at].comments.firstIndex(where: { $0.id == commentId })
    else { return }
    let body = Markup.comment(text, people: people)
    guard !body.isEmpty else { return }
    threads[at].comments[index].body = body
    threads[at].comments[index].edited = true
    save()
    say(Words.Comments.Toasts.saved)
  }

  /// Deletes a comment, with undo. A thread with no comment left goes, and so
  /// does its anchor in the page.
  func deleteComment(_ threadId: String, _ commentId: String) {
    guard let at = threads.firstIndex(where: { $0.id == threadId }) else { return }
    remember(Words.Comments.Toasts.deleted)
    threads[at].comments.removeAll { $0.id == commentId }
    if threads[at].comments.isEmpty {
      let thread = threads.remove(at: at)
      if let index = pages.firstIndex(where: { $0.id == thread.pageId }) {
        pages[index].body = pages[index].body.removingAnnotation(thread.id)
      }
    }
    save()
    say(Words.Comments.Toasts.deleted, undoable: true)
  }

  func resolve(_ threadId: String) {
    guard let at = threads.firstIndex(where: { $0.id == threadId }) else { return }
    threads[at].resolvedBy = me
    threads[at].resolvedAt = Date()
    save()
    say(Words.Comments.Toasts.resolved)
  }

  func reopen(_ threadId: String) {
    guard let at = threads.firstIndex(where: { $0.id == threadId }) else { return }
    threads[at].resolvedBy = nil
    threads[at].resolvedAt = nil
    save()
    say(Words.Comments.Toasts.reopened)
  }
}
