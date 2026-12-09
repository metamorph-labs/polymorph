// Projects: the emitted list's model and actions (`Screens/projects.json`).

import PolymorphUI
import SwiftUI

/// One project as a card.
struct ProjectRow: Hashable, Sendable {
  var id: String
  var href: String
  var name: String
  var key: String
  var summary: String
  var lead: String
  var progress: Double
  var progressLabel: String
  var counts: String
}

extension AppModel {
  func projectRow(_ project: Project) -> ProjectRow {
    let mine = issues.filter { $0.projectId == project.id }
    let done = mine.filter { $0.status == .done }.count
    let open = mine.filter(\.isOpen).count
    return ProjectRow(
      id: project.id, href: "project:\(project.id)", name: project.name, key: project.key,
      summary: project.summary, lead: Words.Projects.lead(name(project.leadId)),
      progress: mine.isEmpty ? 0 : Double(done) / Double(mine.count) * 100,
      progressLabel: Words.Projects.progress(project.name),
      counts: mine.isEmpty
        ? Words.Projects.none
        : "\(Words.Projects.open(open)) · \(Words.Projects.done(done))")
  }
}

struct ProjectsRoute: View {
  @Environment(AppModel.self) private var app
  @State private var refreshing = false

  var body: some View {
    ProjectsView(model: model, actions: actions)
      .task { await app.visit("projects") }
  }

  private var model: ProjectsModel {
    let rows = app.projects.map(app.projectRow)
    return ProjectsModel(
      loadStatus: app.shown("projects", rows.isEmpty ? .empty : .ready), projects: rows,
      emptyState: PMEmptyStateProps(title: Words.Projects.none, icon: .folder),
      refreshing: refreshing)
  }

  private var actions: ProjectsActions {
    ProjectsActions(
      onOpen: { id, _ in app.router.open(.project(id)) },
      onTeam: { app.router.open(.team) },
      onCycles: { app.router.open(.cycles) },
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
