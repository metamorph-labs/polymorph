// One cycle, as a Dashboard written by hand: its numbers, its burn-up, its
// issues, and moving what is unfinished to the next cycle, with undo.

import PolymorphUI
import SwiftUI

struct CycleScreen: View {
  @Environment(AppModel.self) private var app
  let id: String
  @State private var refreshing = false

  var body: some View {
    Group {
      if let cycle = app.cycle(id) {
        page(cycle)
      } else {
        PMDetailPage(loadStatus: .ready, title: Words.Cycles.title) {
          PMEmptyState(
            title: Words.Cycles.notFound, icon: .calendar,
            action: {
              PMButton(
                label: Words.Cycles.title, appearance: .outlineNeutral,
                onClick: { app.router.back() })
            })
        }
      }
    }
    .task { await app.visit("cycle") }
  }

  /// The cycle after this one that has not ended.
  private func following(_ cycle: Cycle) -> Cycle? {
    app.cycles.first { $0.number == cycle.number + 1 }
  }

  private func page(_ cycle: Cycle) -> some View {
    let scope = Logic.scope(app.issues, cycle: cycle.id)
    let progress = Logic.progress(scope)
    let phase = Logic.phase(cycle, today: app.clock.todayDay)
    let unfinished = scope.filter(\.isOpen).map(\.id)
    let next = following(cycle)
    return PMDashboard(
      loadStatus: app.shown("cycle", .ready), onRetry: { app.retry() }, title: cycle.name,
      primary: {
        PMDashboard.Panel(title: Words.Cycles.burn) {
          if scope.isEmpty {
            PMEmptyState(
              title: Words.Cycles.noIssuesTitle, icon: .calendar,
              description: Words.Cycles.noIssuesBody)
          } else {
            burnUp(cycle, scope)
          }
        }
      },
      description:
        "\(Words.Cycles.phase(phase)) · \(app.clock.label(cycle.start)) – \(app.clock.label(cycle.end))",
      actions: {
        PMInline(gap: .s3, wrap: true) {
          PMButton(
            label: Words.Cycles.openInIssues, appearance: .outlineNeutral, icon: .listBulleted,
            onClick: {
              var filters = Filters()
              filters.cycleId = cycle.id
              app.showIssues(filters)
            })
          if let next, phase != .next, !unfinished.isEmpty {
            PMButton(
              label: Words.Cycles.moveOpen(next.name), appearance: .outlineNeutral,
              icon: .forward,
              onClick: {
                app.edit(
                  unfinished, IssuePatch(cycleId: .some(next.id)),
                  said: Words.Cycles.moved(unfinished.count, next.name))
              })
          }
        }
      },
      onRefresh: {
        Task {
          refreshing = true
          await app.refresh()
          refreshing = false
        }
      }, refreshing: refreshing,
      stats: [
        PMStatProps(
          label: Words.Cycles.scope, value: String(progress.total), numeric: true,
          description: Words.Cycles.scopeValue(progress.total, progress.points)),
        PMStatProps(
          label: Words.Cycles.done, value: "\(Int(progress.percent))%", numeric: true,
          description: Words.Cycles.summary(progress.done, progress.total)),
        PMStatProps(
          label: Words.Cycles.left,
          value: phase == .past
            ? Words.Cycles.ended
            : phase == .next
              ? Words.Cycles.starts : Words.Cycles.leftValue(Logic.daysLeft(cycle, clock: app.clock)),
          numeric: phase == .current),
      ],
      secondary: {
        PMDashboard.Panel(title: Words.Cycles.issuesTitle) {
          PMDataTable(
            columns: app.issueColumns(points: true).filter {
              ["id", "status", "priority", "estimate"].contains($0.key)
            },
            data: Logic.sort(scope, Sort(key: .status, direction: .asc), people: app.people)
              .map(app.row),
            getRowId: { $0.id },
            emptyState: PMEmptyStateProps(
              title: Words.Cycles.noIssuesTitle, icon: .calendar,
              description: Words.Cycles.noIssuesBody),
            label: Words.Cycles.table(cycle.name), getRowName: { $0.name },
            onRowClick: { app.router.open(.issue($0.id)) })
        }
      })
  }

  private func burnUp(_ cycle: Cycle, _ scope: [Issue]) -> some View {
    let points = Logic.burnUp(cycle, scope: scope, clock: app.clock)
    return PMLineChart(
      data: points.map { point in
        [
          "day": .text(point.day.iso),
          "done": point.done.map { .number(Double($0)) },
          "ideal": .number(point.ideal),
        ]
      },
      series: [
        PMChartSeries(key: "done", label: Words.Cycles.burnDone),
        PMChartSeries(key: "ideal", label: Words.Cycles.burnIdeal),
      ],
      x: PMChartXAxis(key: "day", scale: .time), label: Words.Cycles.burn,
      y: PMChartYAxis(label: Words.Cycles.burnAxis), locale: "en-GB")
  }
}
