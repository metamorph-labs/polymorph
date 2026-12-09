// An issue as a list draws it: My work's, the issue list's and a cycle's
// DataTable rows, and the columns they share. On a phone a DataTable is a
// list whose first column is the row's title and whose other columns follow
// under it as a term and its value.

import PolymorphUI
import SwiftUI

/// One issue as a row.
struct IssueRow: Hashable, Sendable {
  var id: String
  var title: String
  var status: Status
  var priority: Priority
  var assignee: String?
  var due: Day?
  var overdue: Bool
  var updated: Date
  var estimate: Int?

  /// The row's name for VoiceOver: "MOB-123, Rework onboarding…".
  var name: String { "\(id), \(title)" }
}

extension AppModel {
  func row(_ issue: Issue) -> IssueRow {
    IssueRow(
      id: issue.id, title: issue.title, status: issue.status, priority: issue.priority,
      assignee: person(issue.assigneeId)?.name, due: issue.due,
      overdue: issue.isOverdue(today: clock.todayDay), updated: issue.updatedAt,
      estimate: issue.estimate)
  }

  /// The columns a list of issues draws. `sortable` turns on the sort bar.
  func issueColumns(sortable: Bool = false, updated: Bool = false, points: Bool = false)
    -> [PMDataTableColumn<IssueRow>]
  {
    let clock = clock
    var columns: [PMDataTableColumn<IssueRow>] = [
      PMDataTableColumn(
        key: "id", header: Words.IssueList.keyColumn, value: { $0.name },
        cell: { row in
          AnyView(
            PMStack(gap: .s1) {
              PMText(row.title, lines: 2)
              PMText(
                [row.id, row.assignee ?? Words.Person.unassigned].joined(separator: " · "),
                size: .sm, tone: .secondary, lines: 1)
            })
        }, sortable: sortable ? true : nil),
      PMDataTableColumn(
        key: "status", header: Words.IssueList.statusColumn, value: { Words.status($0.status) },
        cell: { AnyView(StatusBadge(status: $0.status)) }, sortable: sortable ? true : nil),
      PMDataTableColumn(
        key: "priority", header: Words.IssueList.priorityColumn,
        value: { Words.priority($0.priority) },
        cell: { AnyView(PriorityBadge(priority: $0.priority)) }, sortable: sortable ? true : nil),
      PMDataTableColumn(
        key: "due", header: Words.IssueList.dueColumn,
        value: { row in row.due.map(clock.label) ?? "" },
        cell: { row in AnyView(DueText(due: row.due, overdue: row.overdue)) },
        sortable: sortable ? true : nil),
    ]
    if points {
      columns.append(
        PMDataTableColumn(
          key: "estimate", header: Words.IssueList.estimateColumn,
          value: { $0.estimate.map(String.init) ?? "–" }, sortable: sortable ? true : nil,
          numeric: true))
    }
    if updated {
      columns.append(
        PMDataTableColumn(
          key: "updated", header: Words.IssueList.updatedColumn,
          value: { $0.updated.formatted(.relative(presentation: .named)) },
          cell: { row in AnyView(PMText(size: .sm) { PMRelativeTime(value: Clock.iso(row.updated)) }) },
          sortable: sortable ? true : nil))
    }
    return columns
  }
}

/// An issue's status as a Badge, toned by how far along it is.
struct StatusBadge: View {
  let status: Status

  var body: some View {
    PMBadge(Words.status(status), tone: Self.tone(status), icon: Self.icon(status))
  }

  static func tone(_ status: Status) -> PMBadgeTone {
    switch status {
    case .backlog: .neutral
    case .todo: .info
    case .inProgress: .warning
    case .inReview: .info
    case .done: .success
    case .cancelled: .neutral
    }
  }

  static func icon(_ status: Status) -> PMIconRole {
    switch status {
    case .backlog: .archive
    case .todo: .pinned
    case .inProgress: .run
    case .inReview: .visible
    case .done: .success
    case .cancelled: .close
    }
  }
}

/// An issue's priority as a Badge: the two most pressing stand out.
struct PriorityBadge: View {
  let priority: Priority

  var body: some View {
    PMBadge(
      Words.priority(priority), variant: .outline, tone: Self.tone(priority),
      icon: priority == .urgent ? .warning : nil)
  }

  static func tone(_ priority: Priority) -> PMBadgeTone {
    switch priority {
    case .urgent: .danger
    case .high: .warning
    default: .neutral
    }
  }
}

/// A due date, marked when it has passed.
struct DueText: View {
  @Environment(AppModel.self) private var app
  let due: Day?
  let overdue: Bool

  var body: some View {
    if let due, overdue {
      PMBadge(app.clock.label(due), variant: .soft, tone: .danger, icon: .warning)
    } else if let due {
      PMText(app.clock.label(due), size: .sm)
    } else {
      PMText("–", size: .sm, tone: .secondary)
    }
  }
}
