// Inbox: the emitted list's model and actions (`Screens/inbox.json`). Opening
// a notification marks it read; archiving offers undo.

import PolymorphUI
import SwiftUI

/// One notification as a row.
struct NoticeRow: Hashable, Sendable {
  var id: String
  var issueId: String
  var line: String
  var title: String
  var kind: Notice.Kind
  var at: Date
  var read: Bool

  var name: String { "\(read ? "" : Words.Inbox.unread + ", ")\(line), \(issueId)" }
}

struct InboxRoute: View {
  @Environment(AppModel.self) private var app
  @State private var show = "all"
  @State private var selection: Set<String> = []
  @State private var refreshing = false

  var body: some View {
    InboxView(model: model, actions: actions)
      .task { await app.visit("inbox") }
  }

  private var rows: [NoticeRow] {
    app.inbox.filter { show == "all" || !$0.read }.map { notice in
      NoticeRow(
        id: notice.id, issueId: notice.issueId,
        line: Words.Inbox.line(
          app.person(notice.actorId)?.firstName ?? Words.History.someone, notice.summary),
        title: app.issue(notice.issueId)?.title ?? notice.issueId, kind: notice.kind,
        at: notice.at, read: notice.read)
    }
  }

  private var columns: [PMDataTableColumn<NoticeRow>] {
    [
      PMDataTableColumn(
        key: "line", header: Words.Inbox.list, value: { $0.name },
        cell: { row in
          AnyView(
            PMStack(gap: .s1) {
              PMInline(gap: .s2, align: .center, wrap: true) {
                if !row.read { PMBadge(dot: true) }
                PMText(row.line, lines: 2)
              }
              PMText("\(row.issueId) · \(row.title)", size: .sm, tone: .secondary, lines: 2)
            })
        }),
      PMDataTableColumn(
        key: "kind", header: Words.Inbox.kindColumn, value: { Words.Inbox.kind($0.kind) },
        cell: { row in
          AnyView(
            PMBadge(
              Words.Inbox.kind(row.kind), variant: .soft,
              tone: row.kind == .mentioned ? .accent : .neutral))
        }),
      PMDataTableColumn(
        key: "at", header: Words.Inbox.whenColumn,
        value: { $0.at.formatted(.relative(presentation: .named)) },
        cell: { row in AnyView(PMText(size: .sm) { PMRelativeTime(value: Clock.iso(row.at)) }) }),
    ]
  }

  private var model: InboxModel {
    let rows = rows
    let natural: PMLoadStatus = rows.isEmpty ? .empty : .ready
    return InboxModel(
      loadStatus: app.shown("inbox", natural),
      description: Words.Inbox.description(app.unread), allRead: app.unread == 0,
      show: show,
      showOptions: [
        PMSegmentedControlOption(value: "all", label: Words.Inbox.all),
        PMSegmentedControlOption(value: "unread", label: Words.Inbox.unreadOnly),
      ],
      rows: rows, columns: columns, selection: selection.intersection(rows.map(\.id)),
      emptyState: show == "unread" && !app.inbox.isEmpty
        ? PMEmptyStateProps(
          title: Words.Inbox.noUnreadTitle, icon: .success, description: Words.Inbox.noUnreadBody,
          action: AnyView(
            PMButton(
              label: Words.Inbox.showAll, appearance: .outlineNeutral, onClick: { show = "all" })))
        : PMEmptyStateProps(
          title: Words.Inbox.zeroTitle, icon: .inbox, description: Words.Inbox.zeroBody),
      refreshing: refreshing)
  }

  private var actions: InboxActions {
    InboxActions(
      onMarkAllRead: { app.markAllRead() },
      onShowChange: {
        show = $0
        selection = []
      },
      onSelectionChange: { selection = $0 },
      getRowId: { $0.id },
      getRowName: { $0.name },
      onOpen: { row in
        app.markRead([row.id], true)
        app.router.open(.issue(row.issueId))
      },
      onMarkRead: {
        app.markRead(Array(selection), true)
        selection = []
      },
      onMarkUnread: {
        app.markRead(Array(selection), false)
        selection = []
      },
      onArchive: {
        app.archive(Array(selection))
        selection = []
      },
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
