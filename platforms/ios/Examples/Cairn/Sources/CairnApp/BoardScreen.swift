// One project's board, written by hand: a phone shows one column at a time,
// so the columns are Tabs, each with its count. A card opens its issue; its
// menu, and a long press on it, move it to another status. The web's board
// draws every column side by side, which a phone's width does not hold.

import PolymorphUI
import SwiftUI

struct BoardScreen: View {
  @Environment(AppModel.self) private var app
  let projectId: String
  @State private var column = Status.todo.rawValue
  @State private var refreshing = false

  private static let limit = 10
  private static let columns: [Status] = Status.open + [.done]

  var body: some View {
    let project = app.project(projectId)
    let mine = app.issues.filter { $0.projectId == projectId }
    PMListPage(
      loadStatus: app.shown("board", project == nil || mine.isEmpty ? .empty : .ready),
      onRetry: { app.retry() },
      title: project.map { Words.Board.title($0.name) } ?? Words.ProjectPage.notFoundTitle,
      emptyState: emptyState(project),
      description: Words.Board.description,
      onRefresh: {
        Task {
          refreshing = true
          await app.refresh()
          refreshing = false
        }
      }, refreshing: refreshing, body: .bare
    ) {
      PMTabs(
        tabs: Self.columns.map { status in
          PMTabDescriptor(
            value: status.rawValue, label: Words.status(status),
            count: Double(mine.filter { $0.status == status }.count))
        }, value: column, onChange: { column = $0 }
      ) {
        ForEach(Self.columns, id: \.self) { status in
          PMTabs.Content(value: status.rawValue) { lane(status, mine) }
        }
      }
    }
    .task { await app.visit("board") }
  }

  private func emptyState(_ project: Project?) -> PMEmptyStateProps {
    guard let project else {
      return PMEmptyStateProps(
        title: Words.ProjectPage.notFoundTitle, icon: .folder,
        description: Words.ProjectPage.notFoundBody)
    }
    return PMEmptyStateProps(
      title: Words.Board.emptyTitle, icon: .table, description: Words.Board.emptyBody,
      action: AnyView(
        PMButton(
          label: Words.Board.emptyAction, icon: .add,
          onClick: { app.startIssue(NewIssueRequest(projectId: project.id)) })))
  }

  private func lane(_ status: Status, _ mine: [Issue]) -> some View {
    let list =
      status == .done
      ? mine.filter { $0.status == .done }.sorted {
        ($0.completedAt ?? $0.updatedAt) > ($1.completedAt ?? $1.updatedAt)
      }
      : Logic.sort(
        mine.filter { $0.status == status }, Sort(key: .priority, direction: .asc),
        people: app.people)
    let limit = status == .done ? 8 : Self.limit
    return PMStack(gap: .s4) {
      PMInline(gap: .s3, align: .center, justify: .between, wrap: true) {
        PMHeading(Words.Board.columnLabel(status, list.count), level: .level2, size: .md)
        if status != .done {
          PMButton(
            label: Words.Board.addTo(status), appearance: .ghostNeutral, size: .sm, icon: .add,
            onClick: {
              app.startIssue(NewIssueRequest(projectId: projectId, status: status))
            })
        }
      }
      if list.isEmpty {
        PMEmptyState(
          title: Words.Board.emptyColumnTitle, icon: StatusBadge.icon(status),
          description: Words.Board.emptyColumnBody)
      } else {
        ForEach(list.prefix(limit)) { issue in card(issue) }
      }
      if list.count > limit {
        PMButton(
          label: status == .done
            ? Words.Board.moreDone(list.count - limit) : Words.Board.more(list.count - limit),
          appearance: .ghostNeutral, size: .sm, trailingIcon: .forward,
          onClick: {
            var filters = Filters()
            filters.projectId = projectId
            filters.status = status.rawValue
            app.showIssues(filters)
          })
      }
    }
  }

  private func moves(_ issue: Issue) -> [PMMenuEntry] {
    [.label(PMMenuLabelEntry(label: Words.Board.moveTo))]
      + Status.allCases.filter { $0 != issue.status }.map { status in
        .item(
          PMMenuItemEntry(
            label: Words.status(status), icon: StatusBadge.icon(status),
            onSelect: { app.setStatus([issue.id], status) }))
      }
  }

  /// A card opens its issue from its title, a link, because a card with `href` is one pressable
  /// layer and its menu would sit under it.
  private func card(_ issue: Issue) -> some View {
    PMContextMenu(entries: moves(issue)) {
      PMCard {
        PMStack(gap: .s3) {
          PMInline(gap: .s2, align: .center, justify: .between) {
            PMText(issue.id, size: .sm, tone: .secondary)
            PMMenu(
              trigger: {
                PMButton(
                  label: Words.Board.actionsFor(issue.id), appearance: .ghostNeutral, size: .sm,
                  icon: .overflow, iconOnly: true)
              }, items: moves(issue))
          }
          PMLink(
            issue.title, href: "issue:\(issue.id)",
            onNavigate: { _ in app.router.open(.issue(issue.id)) }, variant: .standalone)
          PMInline(gap: .s2, align: .center, justify: .between, wrap: true) {
            PMInline(gap: .s2, align: .center, wrap: true) {
              PriorityBadge(priority: issue.priority)
              if let due = issue.due {
                DueText(due: due, overdue: issue.isOverdue(today: app.clock.todayDay))
              }
            }
            if let assignee = app.person(issue.assigneeId) {
              PMAvatar(name: assignee.name, size: .sm)
            }
          }
        }
      }
    }
  }
}
