// One project, as a Dashboard written by hand: its numbers, four charts and
// the latest changes. A project with no issues draws an EmptyState where the
// charts would be, with the way to write the first issue; a key no project
// has draws the missing record.

import PolymorphUI
import SwiftUI

struct ProjectScreen: View {
  @Environment(AppModel.self) private var app
  let id: String
  @State private var refreshing = false

  var body: some View {
    Group {
      if let project = app.project(id) {
        page(project)
      } else {
        PMDetailPage(loadStatus: .ready, title: Words.ProjectPage.notFoundTitle) {
          PMEmptyState(
            title: Words.ProjectPage.notFoundTitle, icon: .folder,
            description: Words.ProjectPage.notFoundBody,
            action: {
              PMButton(
                label: Words.ProjectPage.notFoundAction, appearance: .outlineNeutral,
                onClick: { app.router.back() })
            })
        }
      }
    }
    .task { await app.visit("project") }
  }

  private func page(_ project: Project) -> some View {
    let mine = app.issues.filter { $0.projectId == project.id }
    return PMDashboard(
      loadStatus: app.shown("project", .ready), onRetry: { app.retry() }, title: project.name,
      primary: {
        if mine.isEmpty {
          PMDashboard.Panel {
            PMEmptyState(
              title: Words.ProjectPage.emptyTitle, icon: .folder,
              description: Words.ProjectPage.emptyBody,
              action: {
                PMButton(
                  label: Words.ProjectPage.emptyAction, icon: .add,
                  onClick: { app.startIssue(NewIssueRequest(projectId: project.id)) })
              })
          }
        } else {
          PMDashboard.Panel(title: Words.ProjectPage.flow) { flow(mine) }
          PMDashboard.Panel(title: Words.ProjectPage.status) { byStatus(mine) }
        }
      },
      description: project.summary,
      actions: {
        PMInline(gap: .s3, wrap: true) {
          PMButton(
            label: Words.ProjectPage.board, icon: .table,
            onClick: { app.router.open(.board(project.id)) })
          PMButton(
            label: Words.ProjectPage.issues, appearance: .outlineNeutral, icon: .listBulleted,
            onClick: {
              var filters = Filters()
              filters.projectId = project.id
              app.showIssues(filters)
            })
          PMButton(
            label: Words.Create.button, appearance: .outlineNeutral, icon: .add,
            onClick: { app.startIssue(NewIssueRequest(projectId: project.id)) })
        }
      },
      onRefresh: {
        Task {
          refreshing = true
          await app.refresh()
          refreshing = false
        }
      }, refreshing: refreshing, stats: stats(mine),
      secondary: {
        if !mine.isEmpty {
          PMDashboard.Panel(title: Words.ProjectPage.load) { load(mine, project) }
        }
        PMDashboard.Panel(title: Words.ProjectPage.recent) { recent(mine, project) }
        PMDashboard.Panel(title: Words.ProjectPage.about) { about(project) }
      })
  }

  private func stats(_ mine: [Issue]) -> [PMStatProps] {
    let open = mine.filter(\.isOpen)
    let (done, before) = Logic.completed(mine, clock: app.clock, days: 30)
    let lead = Logic.medianLeadDays(mine, clock: app.clock, days: 90)
    let overdue = open.filter { $0.isOverdue(today: app.clock.todayDay) }.count
    return [
      PMStatProps(
        label: Words.ProjectPage.open, value: String(open.count), numeric: true,
        description: Words.ProjectPage.openDetail(open.reduce(0) { $0 + ($1.estimate ?? 0) })),
      PMStatProps(
        label: Words.ProjectPage.done, value: String(done), numeric: true,
        delta: done == before
          ? nil
          : PMStatDelta(
            value: String(abs(done - before)), direction: done > before ? .up : .down),
        description: Words.ProjectPage.doneDelta(before)),
      PMStatProps(
        label: Words.ProjectPage.lead,
        value: lead.map(Words.ProjectPage.leadValue) ?? Words.ProjectPage.leadNone,
        numeric: lead != nil, description: Words.ProjectPage.leadDetail),
      PMStatProps(
        label: Words.ProjectPage.overdue, value: String(overdue), numeric: true,
        description: Words.ProjectPage.overdueDetail),
    ]
  }

  private func flow(_ mine: [Issue]) -> some View {
    let weeks = Logic.weeklyFlow(mine, clock: app.clock, weeks: 12)
    return PMAreaChart(
      data: weeks.map {
        [
          "week": .text($0.week.iso), "created": .number(Double($0.created)),
          "completed": .number(Double($0.completed)),
        ]
      },
      series: [
        PMChartSeries(key: "created", label: Words.ProjectPage.flowCreated),
        PMChartSeries(key: "completed", label: Words.ProjectPage.flowCompleted, tone: .success),
      ],
      x: PMChartXAxis(key: "week", scale: .time), label: Words.ProjectPage.flow,
      y: PMChartYAxis(label: Words.ProjectPage.flowAxis), locale: "en-GB")
  }

  private func byStatus(_ mine: [Issue]) -> some View {
    let open = mine.filter(\.isOpen)
    return PMDonutChart(
      segments: Status.open.map { status in
        PMDonutSegment(
          key: status.rawValue, label: Words.status(status),
          value: Double(open.filter { $0.status == status }.count))
      }, label: Words.ProjectPage.status,
      center: PMDonutCenter(value: String(open.count), label: Words.ProjectPage.statusCentre),
      locale: "en-GB")
  }

  private func load(_ mine: [Issue], _ project: Project) -> some View {
    let people = app.people.filter { project.memberIds.contains($0.id) }
    let loads = Logic.workload(mine, people: people, today: app.clock.todayDay)
    return PMBarChart(
      data: loads.map {
        ["person": .text($0.person.firstName), "points": .number(Double($0.points))]
      },
      series: [PMChartSeries(key: "points", label: Words.ProjectPage.loadSeries)],
      x: PMChartXAxis(key: "person", scale: .band), label: Words.ProjectPage.load,
      orientation: .horizontal, locale: "en-GB")
  }

  private func recent(_ mine: [Issue], _ project: Project) -> some View {
    let entries = mine.flatMap { issue in issue.activity.map { (issue, $0) } }
      .sorted { $0.1.at > $1.1.at }.prefix(6)
    return Group {
      if entries.isEmpty {
        PMText(Words.ProjectPage.recentEmpty, tone: .secondary)
      } else {
        PMTimeline(
          events: entries.map { issue, entry in
            PMTimelineEvent(
              title: Words.MyWork.activityLine(issue.id, app.sentence(entry)),
              time: entry.at.formatted(.relative(presentation: .named)), detail: issue.title,
              icon: app.icon(entry), tone: app.tone(entry),
              onSelect: { app.router.open(.issue(issue.id)) })
          }, label: Words.ProjectPage.recentLabel(project.name))
      }
    }
  }

  private func about(_ project: Project) -> some View {
    PMDescriptionList(
      items: [
        (Words.ProjectPage.key, project.key),
        (Words.ProjectPage.leadTerm, app.name(project.leadId)),
        (Words.ProjectPage.started, app.clock.label(project.startedOn)),
        (
          Words.ProjectPage.people,
          ListFormatter.localizedString(
            byJoining: project.memberIds.compactMap { app.person($0)?.firstName })
        ),
      ].map { PMDescriptionListItem(term: $0.0, detail: AnyView(PMText($0.1))) })
  }
}
