// The emitted list screens' models and actions: Home, Spaces, Recent
// changes, People, Templates and More. Each model is read from the app's
// state on every draw, so a count, a list or a badge follows a change at once.

import PolymorphUI
import SwiftUI

/// One page in one of home's lists.
struct PageRow: Hashable, Identifiable {
  var id: String
  var title: String
  var description: String?
  /// Who the line is about, for its avatar.
  var person: String = ""
  /// When it happened, as ISO 8601 text.
  var at: String = ""
}

struct SpaceRow: Hashable, Identifiable {
  var id: String
  var name: String
  var summary: String
  var count: String
  var icon: PMIconRole
}

struct ChangeRow: Hashable, Identifiable {
  var id: String
  var title: String
  var description: String
  var meta: String
  var person: String
}

struct PersonRow: Hashable, Identifiable {
  var id: String
  var name: String
  var role: String
  var wrote: String
}

struct TemplateRow: Hashable, Identifiable {
  var id: String
  var name: String
  var summary: String
  var outline: String
  var icon: PMIconRole
}

/// A pull to refresh's spinner, shared by the list screens.
@MainActor
private func refreshing(_ flag: Binding<Bool>, _ app: AppModel, said: String? = nil) {
  Task {
    flag.wrappedValue = true
    await app.refresh()
    flag.wrappedValue = false
    if let said { app.say(said, tone: .info) }
  }
}

// MARK: - Home

extension AppModel {
  /// The four numbers at the top of home.
  var homeStats: [PMStatProps] {
    let live = self.live
    let liveIds = Set(live.map(\.id))
    let all = events
    let week = all.filter {
      ($0.kind == .created || $0.kind == .edited) && clock.now.timeIntervalSince($0.at) <= 7 * 86_400
    }
    let open = threads.filter { $0.isOpen && liveIds.contains($0.pageId) }
    let mine = open.filter { isFollowing($0.pageId) }.count
    let due = live.filter(isStale)
    return [
      PMStatProps(
        label: Words.Home.pages, value: String(live.count), numeric: true, icon: .document,
        description: Words.Home.pagesNote(spaces.count)),
      PMStatProps(
        label: Words.Home.week, value: String(week.count), numeric: true, icon: .edit,
        spark: Events.perDay(all, now: clock.now), sparkLabel: { Words.Home.weekSpark($0) },
        description: Words.Home.weekNote),
      PMStatProps(
        label: Words.Home.comments, value: String(open.count), numeric: true, icon: .comment,
        description: Words.Home.commentsNote(mine)),
      PMStatProps(
        label: Words.Home.review, value: String(due.count), numeric: true, icon: .time,
        description: Words.Home.reviewNote(prefs.reviewMonths)),
    ]
  }

  /// A line saying what an event did: "Priya: Added the failover steps".
  func eventLine(_ event: WikiEvent) -> String {
    let name = firstName(event.by)
    switch event.kind {
    case .created: return Words.Home.created(name)
    case .edited: return Words.Home.edited(name, Events.brief(event.detail))
    case .commented: return Words.Home.commented(name, Events.brief(event.detail))
    case .resolved: return Words.Home.resolved(name)
    }
  }

  func pageRow(_ page: Page) -> PageRow {
    PageRow(
      id: page.id, title: page.title, description: space(page.spaceId)?.name,
      person: name(page.updatedBy), at: Clock.iso(page.updatedAt))
  }
}

struct HomeRoute: View {
  @Environment(AppModel.self) private var app
  @State private var refresh = false

  var body: some View {
    HomeView(model: model, actions: actions)
      .task { await app.visit("home") }
  }

  private var model: HomeModel {
    let account = app.account
    var seen = Set<String>()
    let recent = app.events.filter { seen.insert($0.pageId).inserted }.prefix(8).map { event in
      PageRow(
        id: event.pageId, title: app.page(event.pageId)?.title ?? "",
        description: app.eventLine(event), person: app.name(event.by), at: Clock.iso(event.at))
    }
    let pages = { (ids: [String]) in ids.compactMap { app.page($0) }.filter(\.isLive) }
    let following = pages(account.following).sorted { $0.updatedAt > $1.updatedAt }
    let starred = pages(account.starred)
    let drafts = account.drafts.sorted { $0.value.savedAt > $1.value.savedAt }.map { key, draft in
      PageRow(
        id: key,
        title: draft.title.trimmingCharacters(in: .whitespaces).isEmpty ? Words.Home.untitled : draft.title,
        description: app.page(key).flatMap { app.space($0.spaceId)?.name } ?? Words.Home.newDraft,
        at: Clock.iso(draft.savedAt))
    }
    let welcome = ["hb-first-week", "hb-how", "hb-writing"].compactMap { app.page($0) }
      .filter(\.isLive).map { page in
        PageRow(id: page.id, title: page.title, description: Events.brief(page.body.opening, 90))
      }
    let empty = app.forced == .empty
    return HomeModel(
      loadStatus: app.shown("home", .ready),
      title: Words.Home.greeting(app.clock.hour, app.person?.firstName ?? ""),
      stats: app.homeStats,
      showWelcome: !empty && following.isEmpty && starred.isEmpty && app.welcomeShown && !welcome.isEmpty,
      welcome: welcome, hasDrafts: !empty && !drafts.isEmpty, drafts: drafts,
      recent: empty ? [] : Array(recent), hasFollowing: !empty && !following.isEmpty,
      following: following.map(app.pageRow), hasStarred: !empty && !starred.isEmpty,
      starred: starred.map(app.pageRow), refreshing: refresh)
  }

  private var actions: HomeActions {
    HomeActions(
      onNewPage: { app.router.newPage = NewPageRequest(spaceId: app.prefs.homeSpace) },
      onHideWelcome: { app.hideWelcome() },
      onOpenDraft: { key in
        app.router.editor = EditRequest(pageId: key == "new" ? nil : key)
      },
      onOpenPage: { app.router.open(.page($0)) },
      onSeeAll: { app.router.show(.changes) },
      onBrowse: { app.router.open(.space(app.prefs.homeSpace)) },
      onRetry: { app.retry() },
      onRefresh: { refreshing($refresh, app, said: Words.Home.upToDate) })
  }
}

// MARK: - Spaces

struct SpacesRoute: View {
  @Environment(AppModel.self) private var app
  @State private var refresh = false

  var body: some View {
    SpacesView(
      model: SpacesModel(
        loadStatus: app.shown("spaces", .ready),
        spaces: app.forced == .empty
          ? []
          : app.spaces.map { space in
            SpaceRow(
              id: space.id, name: space.name, summary: space.summary,
              count: Words.Space.pages(app.live.filter { $0.spaceId == space.id }.count),
              icon: space.role)
          },
        emptyState: PMEmptyStateProps(
          title: Words.Space.emptyTitle, icon: .folder, description: Words.Space.emptyBody),
        refreshing: refresh),
      actions: SpacesActions(
        onOpen: { app.router.open(.space($0)) },
        onNewPage: { app.router.newPage = NewPageRequest(spaceId: app.prefs.homeSpace) },
        onRetry: { app.retry() },
        onRefresh: { refreshing($refresh, app) })
    )
    .task { await app.visit("spaces") }
  }
}

// MARK: - Recent changes

struct ChangesRoute: View {
  @Environment(AppModel.self) private var app
  @State private var kind: String?
  @State private var space: String?
  @State private var person: String?
  @State private var page = 1
  @State private var refresh = false

  private static let size = 20

  var body: some View {
    let all = app.events
    let shown = app.forced == .empty
      ? []
      : all.filter { event in
        (kind == nil || event.kind.rawValue == kind)
          && (space == nil || app.page(event.pageId)?.spaceId == space)
          && (person == nil || event.by == person)
      }
    let paged = Paged(shown, page: page, size: Self.size)
    let filtered = kind != nil || space != nil || person != nil
    ChangesView(
      model: ChangesModel(
        loadStatus: app.shown("changes", shown.isEmpty ? .empty : .ready),
        kind: kind ?? "",
        kindOptions: [.option(PMSelectOption(value: "", label: Words.Activity.allKinds))]
          + WikiEvent.Kind.allCases.map {
            .option(PMSelectOption(value: $0.rawValue, label: Words.Activity.kindOption($0)))
          },
        space: space ?? "", spaceOptions: spaceOptions(app, any: Words.Activity.anySpace),
        person: person ?? "", personOptions: personOptions(app, any: Words.Activity.anyone),
        isFiltered: filtered,
        resultCount: PMFilterResultCount(shown: Double(shown.count), total: Double(all.count)),
        rows: paged.items.map { event in
          ChangeRow(
            id: event.id, title: app.page(event.pageId)?.title ?? "",
            description: Words.Activity.line(app.firstName(event.by), event.kind)
              + (event.detail.isEmpty ? "" : ": " + Events.brief(event.detail, 90)),
            meta: app.clock.ago(event.at), person: app.name(event.by))
        },
        page: Double(paged.page), pageCount: Double(paged.pageCount),
        emptyState: PMEmptyStateProps(
          title: Words.Activity.emptyTitle, icon: .filter, description: Words.Activity.emptyBody,
          action: filtered
            ? AnyView(
              PMButton(
                label: Words.Search.reset, appearance: .outlineNeutral,
                onClick: { clear() }))
            : nil),
        refreshing: refresh),
      actions: ChangesActions(
        onKindChange: { kind = blank($0); page = 1 },
        onSpaceChange: { space = blank($0); page = 1 },
        onPersonChange: { person = blank($0); page = 1 },
        onClearFilters: clear,
        onOpen: { id in
          guard let event = all.first(where: { $0.id == id }) else { return }
          if event.kind == .edited, let version = event.version {
            app.router.open(.page(event.pageId, version: version))
          } else {
            app.router.open(.page(event.pageId))
          }
        },
        onPageChange: { page = Int($0) },
        onRetry: { app.retry() },
        onRefresh: { refreshing($refresh, app, said: Words.Home.upToDate) })
    )
    .task { await app.visit("changes") }
  }

  private func clear() {
    kind = nil
    space = nil
    person = nil
    page = 1
  }
}

/// A Select's value with the empty choice read as no filter.
func blank(_ value: String?) -> String? {
  value.flatMap { $0.isEmpty ? nil : $0 }
}

@MainActor
func spaceOptions(_ app: AppModel, any: String) -> [PMSelectOptionEntry] {
  [.option(PMSelectOption(value: "", label: any))]
    + app.spaces.map { .option(PMSelectOption(value: $0.id, label: $0.name)) }
}

@MainActor
func personOptions(_ app: AppModel, any: String) -> [PMSelectOptionEntry] {
  [.option(PMSelectOption(value: "", label: any))]
    + app.people.sorted { $0.name < $1.name }.map {
      .option(PMSelectOption(value: $0.id, label: $0.name))
    }
}

// MARK: - People

struct PeopleRoute: View {
  @Environment(AppModel.self) private var app
  @State private var query = ""
  @State private var team: String?
  @State private var refresh = false

  var body: some View {
    let words = Search.terms(query)
    let shown = app.forced == .empty
      ? []
      : app.people.filter { person in
        (team == nil || person.team == team)
          && words.allSatisfy {
            "\(person.name) \(person.role) \(person.team)".lowercased().contains($0)
          }
      }.sorted { $0.name < $1.name }
    let teams = Set(app.people.map(\.team)).sorted()
    PeopleView(
      model: PeopleModel(
        loadStatus: app.shown("people", shown.isEmpty ? .empty : .ready),
        query: query, team: team ?? "",
        teamOptions: [.option(PMSelectOption(value: "", label: Words.People.anyTeam))]
          + teams.map { .option(PMSelectOption(value: $0, label: $0)) },
        isFiltered: !words.isEmpty || team != nil,
        resultCount: PMFilterResultCount(shown: Double(shown.count), total: Double(app.people.count)),
        people: shown.map { person in
          PersonRow(
            id: person.id, name: person.name, role: "\(person.role), \(person.team)",
            wrote: Words.People.wrote(app.live.filter { Search.contributors($0).contains(person.id) }.count))
        },
        emptyState: PMEmptyStateProps(
          title: Words.People.emptyTitle, icon: .user, description: Words.People.emptyBody),
        refreshing: refresh),
      actions: PeopleActions(
        onQueryChange: { query = $0 },
        onTeamChange: { team = blank($0) },
        onClearFilters: {
          query = ""
          team = nil
        },
        onOpen: { app.router.open(.person($0)) },
        onRetry: { app.retry() },
        onRefresh: { refreshing($refresh, app) })
    )
    .task { await app.visit("people") }
  }
}

// MARK: - Templates

struct TemplatesRoute: View {
  @Environment(AppModel.self) private var app

  var body: some View {
    TemplatesView(
      model: TemplatesModel(
        loadStatus: app.shown("templates", app.forced == .empty ? .empty : .ready),
        templates: app.forced == .empty
          ? []
          : app.templates.map { template in
            TemplateRow(
              id: template.id, name: template.name, summary: template.summary,
              outline: Words.Templates.startsWith(template.outline), icon: template.role)
          },
        emptyState: PMEmptyStateProps(title: Words.Templates.title, icon: .document)),
      actions: TemplatesActions(
        onUse: { id in
          app.router.newPage = NewPageRequest(spaceId: app.prefs.homeSpace, templateId: id)
        },
        onBlank: { app.router.newPage = NewPageRequest(spaceId: app.prefs.homeSpace) },
        onRetry: { app.retry() })
    )
    .task { await app.visit("templates") }
  }
}

// MARK: - More

struct MoreRoute: View {
  @Environment(AppModel.self) private var app

  var body: some View {
    let person = app.person
    MoreView(
      model: MoreModel(
        loadStatus: .ready, name: person?.name ?? "",
        role: person.map { "\($0.role), \($0.team)" } ?? "",
        archived: app.archived.isEmpty ? "" : String(app.archived.count),
        emptyState: PMEmptyStateProps(title: Words.More.title)),
      actions: MoreActions(
        onProfile: { app.router.open(.person(app.meId)) },
        onPeople: { app.router.open(.people) },
        onTemplates: { app.router.open(.templates) },
        onArchive: { app.router.open(.archive) },
        onHelp: { app.router.open(.help) },
        onSettings: { app.router.open(.settings) },
        onSignOut: { app.signOut() }))
  }
}
