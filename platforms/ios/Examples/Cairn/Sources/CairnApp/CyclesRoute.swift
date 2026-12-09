// Cycles: the emitted list's model and actions (`Screens/cycles.json`).

import PolymorphUI
import SwiftUI

/// One cycle as a card.
struct CycleRow: Hashable, Sendable {
  var id: String
  var href: String
  var name: String
  var phase: String
  var tone: PMBadgeTone
  var dates: String
  var progress: Double
  var progressLabel: String
  var summary: String
}

extension AppModel {
  func cycleRow(_ cycle: Cycle) -> CycleRow {
    let phase = Logic.phase(cycle, today: clock.todayDay)
    let progress = Logic.progress(Logic.scope(issues, cycle: cycle.id))
    return CycleRow(
      id: cycle.id, href: "cycle:\(cycle.id)", name: cycle.name,
      phase: Words.Cycles.phase(phase),
      tone: phase == .current ? .accent : phase == .next ? .info : .neutral,
      dates: "\(clock.label(cycle.start)) – \(clock.label(cycle.end))",
      progress: progress.percent, progressLabel: Words.Cycles.progress(cycle.name),
      summary: progress.total == 0
        ? Words.Cycles.noIssuesTitle
        : "\(Words.Cycles.summary(progress.done, progress.total)) · \(Words.Cycles.scopeValue(progress.total, progress.points))")
  }
}

struct CyclesRoute: View {
  @Environment(AppModel.self) private var app
  @State private var refreshing = false

  var body: some View {
    CyclesView(model: model, actions: actions)
      .task { await app.visit("cycles") }
  }

  private var model: CyclesModel {
    let rows = app.cycles.reversed().map(app.cycleRow)
    return CyclesModel(
      loadStatus: app.shown("cycles", rows.isEmpty ? .empty : .ready), cycles: rows,
      emptyState: PMEmptyStateProps(title: Words.Cycles.noIssuesTitle, icon: .calendar),
      refreshing: refreshing)
  }

  private var actions: CyclesActions {
    CyclesActions(
      onOpen: { id, _ in app.router.open(.cycle(id)) },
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
