// My work: the emitted Dashboard's model and actions (`Screens/my-work.json`),
// read from the signed-in person's issues. Every figure follows the issues at
// once, because the model is built from the app's state on each draw.

import PolymorphUI
import SwiftUI

extension AppModel {
  /// The signed-in person's open issues, most pressing first.
  var myOpenIssues: [Issue] {
    Logic.sort(
      issues.filter { $0.assigneeId == meId && $0.isOpen }, Sort(key: .priority, direction: .asc),
      people: people)
  }

  /// The four numbers at the top of My work.
  var myStats: [PMStatProps] {
    let mine = myOpenIssues
    let today = clock.todayDay
    let weekEnd = clock.day(7)
    let dueSoon = mine.filter { $0.due.map { $0 >= today && $0 <= weekEnd } == true }
    let overdue = mine.filter { $0.isOverdue(today: today) }
    let review = mine.filter { $0.status == .inReview }
    let done = currentCycle.map { cycle in
      issues.filter { $0.assigneeId == meId && $0.cycleId == cycle.id && $0.status == .done }
    } ?? []
    let points = { (list: [Issue]) in list.reduce(0) { $0 + ($1.estimate ?? 0) } }
    return [
      PMStatProps(
        label: Words.MyWork.open, value: String(mine.count), numeric: true, icon: .user,
        description: Words.MyWork.openDetail(points(mine))),
      PMStatProps(
        label: Words.MyWork.due, value: String(dueSoon.count), numeric: true, icon: .calendar,
        description: Words.MyWork.overdue(overdue.count)),
      PMStatProps(
        label: Words.MyWork.review, value: String(review.count), numeric: true, icon: .visible,
        description: Words.MyWork.reviewDetail),
      PMStatProps(
        label: Words.MyWork.done, value: String(done.count), numeric: true, icon: .success,
        description: Words.MyWork.doneDetail(points(done))),
    ]
  }

  /// The latest changes on the person's issues, by someone else, newest first.
  func myActivity(limit: Int = 6) -> [PMTimelineEvent] {
    let mine = issues.filter { $0.assigneeId == meId || $0.reporterId == meId }
    let entries = mine.flatMap { issue in issue.activity.map { (issue, $0) } }
      .filter { $0.1.actorId != meId }
      .sorted { $0.1.at > $1.1.at }
      .prefix(limit)
    return entries.map { issue, entry in
      PMTimelineEvent(
        title: Words.MyWork.activityLine(issue.id, sentence(entry)),
        time: entry.at.formatted(.relative(presentation: .named)),
        detail: issue.title, icon: icon(entry), tone: tone(entry),
        onSelect: { [router] in router.open(.issue(issue.id)) })
    }
  }

  /// One entry of a history as a sentence: "Tomasz moved the status".
  func sentence(_ entry: Activity) -> String {
    let who = person(entry.actorId)?.firstName ?? Words.History.someone
    switch entry.kind {
    case .created: return Words.History.created(who)
    case .commented: return Words.History.commented(who)
    case .changed:
      let field = Words.field(entry.field ?? "")
      let from = entry.from ?? ""
      let to = entry.to ?? ""
      if entry.field == "description" || entry.field == "title" {
        return Words.History.edited(who, field)
      }
      if from.isEmpty { return Words.History.set(who, field) }
      if to.isEmpty { return Words.History.cleared(who, field) }
      return Words.History.changed(who, field)
    }
  }

  func icon(_ entry: Activity) -> PMIconRole {
    switch entry.kind {
    case .created: .add
    case .commented: .comment
    case .changed:
      switch entry.field {
      case "status": .run
      case "assignee": .user
      case "labels": .tag
      case "due": .calendar
      default: .edit
      }
    }
  }

  func tone(_ entry: Activity) -> PMTimelineTone {
    entry.field == "status" && entry.to == Words.status(.done) ? .success : .neutral
  }

  /// The other ways to start an issue, as a SplitButton's menu.
  var newIssueEntries: [PMMenuEntry] {
    [
      .item(
        PMMenuItemEntry(
          label: Words.Create.bug, icon: .error,
          onSelect: { [weak self] in self?.startIssue(NewIssueRequest(template: .bug)) })),
      .item(
        PMMenuItemEntry(
          label: Words.Create.feature, icon: .favorite,
          onSelect: { [weak self] in self?.startIssue(NewIssueRequest(template: .feature)) })),
    ]
  }
}

struct MyWorkRoute: View {
  @Environment(AppModel.self) private var app
  @State private var refreshing = false

  var body: some View {
    MyWorkView(model: model, actions: actions)
      .task { await app.visit("my-work") }
  }

  private var model: MyWorkModel {
    let mine = app.myOpenIssues
    let cycle = app.currentCycle
    let progress = Logic.progress(cycle.map { Logic.scope(app.issues, cycle: $0.id) } ?? [])
    let natural: PMLoadStatus = .ready
    return MyWorkModel(
      loadStatus: app.shown("my-work", natural),
      title: Words.MyWork.title(app.me.firstName),
      description: cycle.map {
        Words.MyWork.description($0.name, Logic.daysLeft($0, clock: app.clock) - 1)
      } ?? Words.MyWork.noCycle,
      stats: app.myStats, newIssueEntries: app.newIssueEntries,
      mine: mine.prefix(5).map(app.row), columns: Array(app.issueColumns().prefix(3)),
      mineEmpty: PMEmptyStateProps(
        title: Words.MyWork.mineEmptyTitle, icon: .success,
        description: Words.MyWork.mineEmptyBody,
        action: AnyView(
          PMButton(
            label: Words.MyWork.mineEmptyAction, appearance: .outlineNeutral,
            onClick: {
              var filters = Filters()
              filters.status = Status.backlog.rawValue
              app.showIssues(filters)
            }))),
      seeAllLabel: mine.count > 5 ? Words.MyWork.seeAll + " (\(mine.count))" : Words.MyWork.seeAll,
      cycleTitle: cycle?.name ?? Words.MyWork.noCycle, cycleProgress: progress.percent,
      cycleSummary: Words.MyWork.cycleProgress(progress.done, progress.total),
      activity: app.myActivity(), refreshing: refreshing)
  }

  private var actions: MyWorkActions {
    MyWorkActions(
      onNewIssue: { app.startIssue() },
      getRowId: { $0.id },
      getRowName: { $0.name },
      onOpenIssue: { app.router.open(.issue($0.id)) },
      onSeeAll: {
        var filters = Filters()
        filters.status = "open"
        filters.assigneeId = "me"
        app.showIssues(filters)
        app.setSort(Sort(key: .priority, direction: .asc))
      },
      onOpenCycle: {
        if let cycle = app.currentCycle { app.router.open(.cycle(cycle.id)) }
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
