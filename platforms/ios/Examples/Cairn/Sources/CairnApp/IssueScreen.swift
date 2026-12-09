// One issue, as a DetailPage written by hand: a detail page with fields that
// save as they change, a description edited in place, sub-issues, and a
// thread with replies is more than the screen spec's DetailPage composes.
// The title is an InlineEdit; the fields are the page's aside, which a phone
// draws under the body. Each change saves at once and offers undo.
//
// A key no issue has draws the missing record in the page's place. A flaky
// issue fails its first load, so the failed state and its retry can be seen.

import PolymorphUI
import SwiftUI

struct IssueScreen: View {
  @Environment(AppModel.self) private var app
  let id: String
  @State private var tab = "comments"
  @State private var deleting = false
  @State private var refreshing = false

  var body: some View {
    Group {
      if let issue = app.issue(id) {
        page(issue)
      } else {
        IssueMissing(id: id)
      }
    }
    .task(id: id) { await app.ask(id) }
  }

  private func status(_ issue: Issue) -> PMLoadStatus {
    if let forced = app.forced { return forced }
    guard app.visited.contains("issue:\(id)") else { return .loading }
    return app.loads(id) ? .ready : .failed(message: Words.IssuePage.failed(id))
  }

  private func page(_ issue: Issue) -> some View {
    PMDetailPage(
      loadStatus: status(issue),
      onRetry: {
        app.retry()
        app.retry(id)
        Task { await app.ask(id) }
      },
      title: issue.title,
      titleEdit: {
        PMInlineEdit(
          value: issue.title,
          onCommit: { title in
            let clean = title.trimmingCharacters(in: .whitespaces)
            guard !clean.isEmpty, clean != issue.title else { return }
            app.edit([id], IssuePatch(title: clean), said: Words.Said.field(id, Words.field("title")))
          }, label: Words.IssuePage.titleLabel, required: true, maxLength: 140)
      },
      meta: { meta(issue) },
      actions: { actions(issue) },
      aside: { IssueFields(issue: issue) },
      onRefresh: {
        Task {
          refreshing = true
          await app.refresh()
          refreshing = false
        }
      }, refreshing: refreshing
    ) {
      PMStack(gap: .s6) {
        if let parent = app.issue(issue.parentId) {
          PMCard(
            title: parent.title, description: "\(Words.IssuePage.subOf) \(parent.id)",
            href: "issue:\(parent.id)", label: Words.IssuePage.openParent,
            onNavigate: { _ in app.router.open(.issue(parent.id)) }
          ) { EmptyView() }
        }
        DescriptionPanel(issue: issue)
        SubIssuesPanel(issue: issue)
        PMTabs(
          tabs: [
            PMTabDescriptor(
              value: "comments", label: Words.IssuePage.comments,
              count: Double(issue.comments.count)),
            PMTabDescriptor(value: "activity", label: Words.IssuePage.activity),
          ], value: tab, onChange: { tab = $0 }
        ) {
          PMTabs.Content(value: "comments") { CommentsPanel(issue: issue) }
          PMTabs.Content(value: "activity") { HistoryPanel(issue: issue) }
        }
        PMConfirmDialog(
          title: Words.DeleteDialog.title([id]), confirmLabel: Words.DeleteDialog.confirm(1),
          onConfirm: {
            deleting = false
            app.router.back()
            app.delete([id])
          }, description: Words.DeleteDialog.body(1), tone: .danger,
          cancelLabel: Words.DeleteDialog.cancel, open: deleting,
          onOpenChange: { deleting = $0 })
      }
    }
  }

  private func meta(_ issue: Issue) -> some View {
    PMInline(gap: .s2, align: .center, wrap: true) {
      PMBadge(issue.id, variant: .outline, tone: .neutral)
      StatusBadge(status: issue.status)
      PriorityBadge(priority: issue.priority)
      if issue.isOverdue(today: app.clock.todayDay), let due = issue.due {
        PMBadge(
          "\(Words.IssueList.overdue): \(app.clock.label(due))", variant: .soft, tone: .danger,
          icon: .warning)
      }
    }
  }

  private func actions(_ issue: Issue) -> some View {
    PMInline(gap: .s2, wrap: true) {
      PMSelect(
        options: Status.allCases.map { .option(PMSelectOption(value: $0.rawValue, label: Words.status($0))) },
        value: issue.status.rawValue,
        onChange: { value in
          guard let next = value.flatMap(Status.init(rawValue:)), next != issue.status else { return }
          app.setStatus([id], next)
        }, ariaLabel: Words.IssuePage.status)
      PMMenu(
        trigger: {
          PMButton(
            label: Words.IssuePage.more, appearance: .outlineNeutral, icon: .overflow, iconOnly: true)
        },
        items: [
          .item(
            PMMenuItemEntry(
              label: Words.IssuePage.duplicate, icon: .copy,
              onSelect: {
                if let copy = app.duplicate(id) { app.router.open(.issue(copy)) }
              })),
          .item(
            PMMenuItemEntry(
              label: Words.IssuePage.addSub, icon: .add,
              onSelect: {
                app.startIssue(NewIssueRequest(projectId: issue.projectId, parentId: id))
              })),
          .separator,
          .item(
            PMMenuItemEntry(
              label: Words.IssuePage.delete, icon: .delete, tone: .danger,
              onSelect: { deleting = true })),
        ])
    }
  }
}

/// A key no issue has.
struct IssueMissing: View {
  @Environment(AppModel.self) private var app
  let id: String

  var body: some View {
    PMDetailPage(loadStatus: .ready, title: id) {
      PMEmptyState(
        title: Words.IssuePage.notFoundTitle, icon: .search,
        description: Words.IssuePage.notFoundBody,
        action: {
          PMButton(
            label: Words.IssuePage.notFoundAction, appearance: .outlineNeutral,
            onClick: {
              app.router.back()
              app.router.select(.issues)
            })
        })
    }
  }
}

// MARK: The description

private struct DescriptionPanel: View {
  @Environment(AppModel.self) private var app
  let issue: Issue
  @State private var editing = false
  @State private var draft = ""

  var body: some View {
    PMStack(gap: .s3) {
      PMInline(gap: .s3, align: .center, justify: .between, wrap: true) {
        PMHeading(Words.IssuePage.description, level: .level2, size: .md)
        if !editing {
          PMButton(
            label: RichText.isEmpty(issue.description)
              ? Words.IssuePage.addDescription : Words.IssuePage.editDescription,
            appearance: .ghostNeutral, size: .sm, icon: .edit,
            onClick: {
              draft = RichText.markup(issue.description)
              editing = true
            })
        }
      }
      if editing {
        PMFormField(label: Words.IssuePage.description, description: Words.Create.descriptionHelp) {
          PMTextarea(
            rows: 8, value: draft, onChange: { draft = $0 },
            placeholder: Words.Create.descriptionPlaceholder, autoFocus: true, autosize: true)
        }
        PMInline(gap: .s3, justify: .end, wrap: true) {
          PMButton(
            label: Words.IssuePage.cancel, appearance: .ghostNeutral, onClick: { editing = false })
          PMButton(
            label: Words.IssuePage.save,
            onClick: {
              editing = false
              let body = RichText.parse(
                draft, people: app.people, issues: Set(app.issues.map(\.id)))
              guard body != issue.description else { return }
              app.edit(
                [issue.id], IssuePatch(description: body),
                said: Words.Said.field(issue.id, Words.field("description")))
            })
        }
      } else if RichText.isEmpty(issue.description) {
        PMText(Words.IssuePage.noDescription, tone: .secondary)
      } else {
        PMRichTextContent(
          value: issue.description,
          onNavigate: { target in open(target) })
      }
    }
  }

  private func open(_ target: String) {
    if target.hasPrefix("issue:") { app.router.open(.issue(String(target.dropFirst(6)))) }
  }
}

// MARK: Sub-issues

private struct SubIssuesPanel: View {
  @Environment(AppModel.self) private var app
  let issue: Issue
  @State private var title = ""

  var body: some View {
    let subs = app.subIssues(of: issue.id)
    let done = subs.filter { $0.status == .done }.count
    PMStack(gap: .s3) {
      PMHeading(Words.IssuePage.subIssues, level: .level2, size: .md)
      if !subs.isEmpty {
        PMProgress(
          value: Double(done) / Double(subs.count) * 100,
          label: Words.IssuePage.subProgress(done, subs.count))
        PMList(label: Words.IssuePage.subIssues) {
          ForEach(subs) { sub in
            PMList.Item(
              title: sub.title, description: sub.id, meta: Words.status(sub.status),
              onSelect: { app.router.open(.issue(sub.id)) },
              leading: {
                PMCheckbox(
                  checked: sub.status == .done ? .checked : .unchecked,
                  onCheckedChange: { checked in
                    app.setStatus([sub.id], checked == .checked ? .done : .todo)
                  }, ariaLabel: Words.IssuePage.subDone(sub.id, sub.title))
              })
          }
        }
      }
      PMInline(gap: .s2, align: .end, wrap: true) {
        PMFormField(label: Words.IssuePage.addSub) {
          PMInput(
            value: title, onChange: { title = $0 },
            placeholder: Words.IssuePage.addSubPlaceholder)
        }
        PMButton(
          label: Words.IssuePage.addSubAction, appearance: .outlineNeutral, icon: .add,
          disabled: title.trimmingCharacters(in: .whitespaces).isEmpty, onClick: add)
      }
    }
  }

  private func add() {
    let clean = title.trimmingCharacters(in: .whitespaces)
    guard !clean.isEmpty else { return }
    var draft = IssueDraft(projectId: issue.projectId, title: clean)
    draft.parentId = issue.id
    draft.cycleId = issue.cycleId
    let key = app.nextKey(in: issue.projectId).id
    app.create(draft, said: Words.IssuePage.subAdded(key))
    title = ""
  }
}

// MARK: The fields

private struct IssueFields: View {
  @Environment(AppModel.self) private var app
  let issue: Issue

  var body: some View {
    PMCard(title: Words.IssuePage.details, description: Words.IssuePage.fieldsNote) {
      PMStack(gap: .s4) {
        PMFormField(label: Words.IssuePage.priority) {
          PMSelect(
            options: Priority.allCases.map {
              .option(PMSelectOption(value: $0.rawValue, label: Words.priority($0)))
            }, value: issue.priority.rawValue,
            onChange: { value in
              guard let next = value.flatMap(Priority.init(rawValue:)), next != issue.priority
              else { return }
              app.setPriority([issue.id], next)
            })
        }
        PMFormField(label: Words.IssuePage.assignee) {
          PMSelect(
            options: app.assignChoices.map {
              .option(PMSelectOption(value: $0.0 ?? "", label: $0.1))
            }, value: issue.assigneeId ?? "",
            onChange: { value in
              let next = value.flatMap { $0.isEmpty ? nil : $0 }
              guard next != issue.assigneeId else { return }
              app.assign([issue.id], next)
            })
        }
        PMFormField(label: Words.IssuePage.labels, description: Words.IssuePage.labelsHint) {
          PMTagInput(
            value: issue.labels,
            onChange: { labels in
              let clean = Array(NSOrderedSet(array: labels.map(Logic.cleanLabel).filter { !$0.isEmpty }))
                as? [String] ?? []
              guard clean != issue.labels else { return }
              app.edit(
                [issue.id], IssuePatch(labels: clean),
                said: Words.Said.field(issue.id, Words.field("labels")))
            }, placeholder: Words.IssuePage.labelsPlaceholder)
        }
        PMFormField(label: Words.IssuePage.estimate) {
          PMNumberInput(
            value: issue.estimate.map(Double.init),
            onChange: { value in
              let next = value.map { Int($0) }
              guard next != issue.estimate else { return }
              app.edit(
                [issue.id], IssuePatch(estimate: .some(next)),
                said: Words.Said.field(issue.id, Words.field("estimate")))
            }, min: 0, max: 21, step: 1, suffix: Words.Create.estimateSuffix)
        }
        PMFormField(label: Words.IssuePage.due) {
          PMDatePicker(
            value: issue.due.map(app.clock.calendarDate),
            onChange: { value in
              let next = value.map(app.clock.day)
              guard next != issue.due else { return }
              app.edit(
                [issue.id], IssuePatch(due: .some(next)),
                said: Words.Said.field(issue.id, Words.field("due")))
            }, locale: "en-GB", clearable: true)
        }
        PMFormField(label: Words.IssuePage.cycle) {
          PMSelect(
            options: app.cycleChoices.map {
              .option(PMSelectOption(value: $0.0 ?? "", label: $0.1))
            }, value: issue.cycleId ?? "",
            onChange: { value in
              let next = value.flatMap { $0.isEmpty ? nil : $0 }
              guard next != issue.cycleId else { return }
              app.moveToCycle([issue.id], next)
            })
        }
        if let project = app.project(issue.projectId), !project.components.isEmpty {
          PMTreeSelect(
            label: Words.IssuePage.component, items: project.components.map(item),
            value: issue.componentId,
            onChange: { value in
              guard value != issue.componentId else { return }
              app.edit(
                [issue.id], IssuePatch(componentId: .some(value)),
                said: Words.Said.field(issue.id, Words.field("component")))
            }, emptyOption: Words.Create.noComponent)
        }
        PMDescriptionList(items: facts)
      }
    }
  }

  private func item(_ component: Component) -> PMTreeItem {
    PMTreeItem(id: component.id, label: component.name, children: component.children?.map(item))
  }

  private var facts: [PMDescriptionListItem] {
    var facts: [(String, String)] = [
      (Words.IssuePage.project, app.project(issue.projectId)?.name ?? ""),
      (Words.IssuePage.reporter, app.name(issue.reporterId)),
      (Words.IssuePage.created, issue.createdAt.formatted(date: .abbreviated, time: .shortened)),
      (Words.IssuePage.updated, issue.updatedAt.formatted(.relative(presentation: .named))),
    ]
    if let completed = issue.completedAt {
      facts.append(
        (Words.IssuePage.completed, completed.formatted(date: .abbreviated, time: .omitted)))
    }
    return facts.map { PMDescriptionListItem(term: $0.0, detail: AnyView(PMText($0.1))) }
  }
}

// MARK: Comments

private struct CommentsPanel: View {
  @Environment(AppModel.self) private var app
  let issue: Issue
  @State private var replyingTo: String?
  @State private var reply = ""
  @State private var editing: String?
  @State private var edit = ""
  @State private var deleting: String?

  var body: some View {
    PMStack(gap: .s5) {
      if issue.comments.isEmpty {
        PMText(Words.Comments.none, tone: .secondary)
      } else {
        PMCommentThread(label: Words.Comments.label(issue.id)) {
          ForEach(issue.comments) { comment in
            PMCommentThread.Comment(
              author: app.name(comment.authorId),
              avatar: { PMAvatar(name: app.name(comment.authorId), size: .sm) },
              time: { PMRelativeTime(value: Clock.iso(comment.at)) },
              edited: comment.edited,
              actions: { menu(comment.id, comment.authorId, replies: true) },
              replies: {
                ForEach(comment.replies) { held in
                  PMCommentThread.Comment(
                    author: app.name(held.authorId),
                    avatar: { PMAvatar(name: app.name(held.authorId), size: .sm) },
                    time: { PMRelativeTime(value: Clock.iso(held.at)) },
                    edited: held.edited,
                    actions: { menu(held.id, held.authorId, replies: false) }
                  ) { PMRichTextContent(value: held.body) }
                }
                if replyingTo == comment.id { replyField(comment) }
              }
            ) { PMRichTextContent(value: comment.body) }
          }
        }
      }
      composer
        PMDialog(
          title: Words.Comments.editTitle, open: editing != nil,
          onOpenChange: { if !$0 { editing = nil } },
          footer: {
            PMInline(gap: .s3, justify: .end, wrap: true) {
              PMButton(
                label: Words.Comments.cancel, appearance: .ghostNeutral, onClick: { editing = nil })
              PMButton(
                label: Words.Comments.saveEdit,
                disabled: edit.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty,
                onClick: {
                  if let editing { app.editComment(on: issue.id, editing, edit) }
                  editing = nil
                })
            }
          }
        ) {
          PMTextarea(
            rows: 5, value: edit, onChange: { edit = $0 }, autoFocus: true,
            ariaLabel: Words.Comments.editTitle, autosize: true)
        }
        PMConfirmDialog(
          title: Words.Comments.deleteTitle, confirmLabel: Words.Comments.deleteConfirm,
          onConfirm: {
            if let deleting { app.deleteComment(on: issue.id, deleting) }
            deleting = nil
          }, description: Words.Comments.deleteBody, tone: .danger,
          cancelLabel: Words.Comments.deleteCancel, open: deleting != nil,
          onOpenChange: { if !$0 { deleting = nil } })
    }
  }

  private func menu(_ id: String, _ author: String, replies: Bool) -> some View {
    var entries: [PMMenuEntry] = []
    if replies {
      entries.append(
        .item(
          PMMenuItemEntry(
            label: Words.Comments.reply, icon: .comment,
            onSelect: {
              reply = ""
              replyingTo = id
            })))
    }
    if author == app.meId {
      entries.append(
        .item(
          PMMenuItemEntry(
            label: Words.Comments.edit, icon: .edit,
            onSelect: {
              edit = text(id)
              editing = id
            })))
      entries.append(
        .item(
          PMMenuItemEntry(
            label: Words.Comments.delete, icon: .delete, tone: .danger,
            onSelect: { deleting = id })))
    }
    return Group {
      if !entries.isEmpty {
        PMMenu(
          trigger: {
            PMButton(
              label: Words.Comments.actions(app.name(author)), appearance: .ghostNeutral,
              size: .sm, icon: .overflow, iconOnly: true)
          }, items: entries)
      }
    }
  }

  private func text(_ id: String) -> String {
    for comment in issue.comments {
      if comment.id == id { return RichText.markup(comment.body) }
      if let held = comment.replies.first(where: { $0.id == id }) {
        return RichText.markup(held.body)
      }
    }
    return ""
  }

  private func replyField(_ comment: Comment) -> some View {
    PMStack(gap: .s2) {
      PMFormField(label: Words.Comments.replyTo(app.person(comment.authorId)?.firstName ?? "")) {
        PMTextarea(
          rows: 2, value: reply, onChange: { reply = $0 },
          placeholder: Words.Comments.replyPlaceholder, autoFocus: true, autosize: true)
      }
      PMInline(gap: .s2, justify: .end, wrap: true) {
        PMButton(
          label: Words.Comments.cancel, appearance: .ghostNeutral, size: .sm,
          onClick: { replyingTo = nil })
        PMButton(
          label: Words.Comments.reply, size: .sm,
          disabled: reply.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty,
          onClick: {
            app.comment(on: issue.id, reply, replyTo: comment.id)
            replyingTo = nil
            reply = ""
          })
      }
    }
  }

  private var composer: some View {
    @Bindable var app = app
    let draft = app.commentDrafts[issue.id] ?? ""
    return PMStack(gap: .s2) {
      PMFormField(label: Words.Comments.field) {
        PMTextarea(
          rows: 3, value: draft, onChange: { app.commentDrafts[issue.id] = $0 },
          placeholder: Words.Comments.placeholder, autosize: true)
      }
      PMInline(justify: .end) {
        PMButton(
          label: Words.Comments.submit, icon: .send,
          disabled: draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty,
          onClick: { app.comment(on: issue.id, draft) })
      }
    }
  }
}

// MARK: The history

private struct HistoryPanel: View {
  @Environment(AppModel.self) private var app
  let issue: Issue

  var body: some View {
    PMTimeline(
      events: issue.activity.sorted { $0.at > $1.at }.map { entry in
        PMTimelineEvent(
          title: app.sentence(entry),
          time: entry.at.formatted(.relative(presentation: .named)),
          detail: detail(entry), icon: app.icon(entry), tone: app.tone(entry))
      }, label: Words.History.label(issue.id))
  }

  private func detail(_ entry: Activity) -> String? {
    guard entry.kind == .changed, entry.field != "description", entry.field != "title" else {
      return nil
    }
    let from = entry.from.flatMap { $0.isEmpty ? nil : $0 } ?? Words.Create.none
    let to = entry.to.flatMap { $0.isEmpty ? nil : $0 } ?? Words.Create.none
    return Words.History.fromTo(from, to)
  }
}
