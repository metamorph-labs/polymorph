// Team: the emitted list's model and actions (`Screens/team.json`), and a
// person's profile in a Drawer beside it, which a phone draws as a sheet.

import PolymorphUI
import SwiftUI

/// One person as a card.
struct PersonRow: Hashable, Sendable {
  var id: String
  var href: String
  var name: String
  var title: String
  var profile: String
  var role: String
  var points: Double
  var loadLabel: String
  var loadText: String
  var counts: String
}

struct TeamRoute: View {
  @Environment(AppModel.self) private var app
  @State private var team = "all"
  @State private var refreshing = false

  var body: some View {
    TeamView(model: model, actions: actions)
      .task { await app.visit("team") }
      .background { ProfileDrawer() }
  }

  private var teams: [String] {
    Array(Set(app.people.map(\.team))).sorted()
  }

  private var model: TeamModel {
    let loads = Logic.workload(app.issues, people: app.people, today: app.clock.todayDay)
      .filter { team == "all" || $0.person.team == team }
    let rows = loads.map { load in
      PersonRow(
        id: load.person.id, href: "person:\(load.person.id)", name: load.person.name,
        title: load.person.id == app.meId ? Words.Team.named(load.person.name) : load.person.name,
        profile: Words.Team.profile(load.person.name),
        role: "\(load.person.role) · \(load.person.team)",
        points: Double(min(load.points, 60)), loadLabel: Words.Team.load(load.person.firstName),
        loadText: Words.Team.loadText(load.points, load.open),
        counts: [
          "\(Words.Team.review): \(load.inReview)", "\(Words.Team.overdue): \(load.overdue)",
        ].joined(separator: " · "))
    }
    return TeamModel(
      loadStatus: app.shown("team", rows.isEmpty ? .empty : .ready), team: team,
      teamOptions: [.option(PMSelectOption(value: "all", label: Words.Team.everyone))]
        + teams.map { .option(PMSelectOption(value: $0, label: $0)) },
      people: rows,
      emptyState: PMEmptyStateProps(title: Words.Team.nothing, icon: .team),
      refreshing: refreshing)
  }

  private var actions: TeamActions {
    TeamActions(
      onTeamChange: { team = $0 ?? "all" },
      onOpen: { id, _ in app.router.person = id },
      onRetry: { app.retry() },
      onRefresh: {
        Task {
          refreshing = true
          await app.refresh()
          refreshing = false
        }
      })
  }
}

/// A person's profile: who they are, what they carry, and their open issues.
struct ProfileDrawer: View {
  @Environment(AppModel.self) private var app

  var body: some View {
    let person = app.person(app.router.person)
    PMDrawer(
      title: person?.name ?? "", open: person != nil,
      onOpenChange: { if !$0 { app.router.person = nil } },
      description: person?.about, closeLabel: Words.Team.close
    ) {
      if let person { content(person) }
    }
  }

  private func content(_ person: Person) -> some View {
    let open = Logic.sort(
      app.issues.filter { $0.assigneeId == person.id && $0.isOpen },
      Sort(key: .priority, direction: .asc), people: app.people)
    let projects = app.projects.filter { $0.memberIds.contains(person.id) }.map(\.name)
    return PMStack(gap: .s5) {
      PMInline(gap: .s3, align: .center) {
        PMAvatar(name: person.name, size: .lg)
        PMStack(gap: .s1) {
          PMText(person.role)
          PMText(person.team, size: .sm, tone: .secondary)
        }
      }
      PMDescriptionList(
        items: [
          (Words.Team.place, person.place), (Words.Team.email, person.email),
          (Words.Team.projects, ListFormatter.localizedString(byJoining: projects)),
          (Words.Team.open, String(open.count)),
          (Words.Team.review, String(open.filter { $0.status == .inReview }.count)),
          (Words.Team.overdue, String(open.filter { $0.isOverdue(today: app.clock.todayDay) }.count)),
        ].map { PMDescriptionListItem(term: $0.0, detail: AnyView(PMText($0.1))) })
      PMHeading(Words.Team.theirIssues, level: .level3, size: .md)
      if open.isEmpty {
        PMText(Words.Team.nothing, tone: .secondary)
      } else {
        PMList(label: Words.Team.theirIssues) {
          ForEach(open.prefix(6)) { issue in
            PMList.Item(
              title: issue.title, description: issue.id, meta: Words.status(issue.status),
              onSelect: {
                app.router.person = nil
                app.router.open(.issue(issue.id))
              })
          }
        }
      }
      PMButton(
        label: Words.Team.seeIssues(person.firstName), appearance: .outlineNeutral,
        trailingIcon: .next,
        onClick: {
          var filters = Filters()
          filters.status = "open"
          filters.assigneeId = person.id == app.meId ? "me" : person.id
          app.router.person = nil
          app.showIssues(filters)
        })
    }
  }
}
