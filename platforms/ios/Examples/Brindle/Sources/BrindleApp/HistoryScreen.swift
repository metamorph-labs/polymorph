// A page's history: its versions, newest first, in a MasterDetailPage, and
// the version picked with what it changed as a Diff against the version
// before it or any other. An old version can be read or put back; putting it
// back publishes a new version, with undo.

import PolymorphUI
import SwiftUI

struct HistoryScreen: View {
  @Environment(AppModel.self) private var app
  let id: String
  @State private var selected: Int?
  @State private var against: Int?
  @State private var restoring = false

  var body: some View {
    Group {
      if let page = app.page(id) {
        screen(page)
      } else {
        PageMissing()
      }
    }
    .task(id: id) { await app.visit("history") }
  }

  private func screen(_ page: Page) -> some View {
    let versions = page.versions.reversed()
    let chosen = selected.flatMap { number in page.versions.first { $0.number == number } }
    // The props carry the detail as optional: the convenience initializer
    // counts a detail that draws nothing as given (findings.md).
    return PMMasterDetailPage(
      props: PMMasterDetailPageProps(
      loadStatus: app.shown("history", .ready),
      onRetry: { app.retry() },
      title: Words.History.title(page.title),
      list: PMContent(
        PMList(label: Words.History.listLabel) {
          ForEach(Array(versions), id: \.number) { version in
            PMList.Item(
              title: Words.History.version(version.number), description: version.note,
              meta: Words.History.by(app.firstName(version.by), app.clock.dayText(version.at)),
              onSelect: {
                selected = version.number
                against = nil
              }, current: selected == version.number,
              trailing: {
                if version.number == page.latest {
                  PMBadge(Words.History.current, variant: .soft, tone: .accent)
                }
              })
          }
        }),
      listLabel: Words.History.listLabel,
      emptyState: PMEmptyStateProps(
        title: Words.History.noneTitle, icon: .time, description: Words.History.noneBody),
      backLabel: Words.History.back,
      onBack: { selected = nil },
      description: Words.History.description(page.versions.count),
      detail: chosen.map { PMContent(detail(page, $0)) }))
  }

  private func detail(_ page: Page, _ version: Version) -> some View {
    let earlier = page.versions.filter { $0.number < version.number }.reversed()
    let base = against ?? earlier.first?.number ?? 0
    let from = page.versions.first { $0.number == base }
    let before = from.map { Doc.asLines(title: $0.title, $0.body) } ?? ""
    let after = Doc.asLines(title: version.title, version.body)
    let counts = Doc.lineChanges(before, after)
    let fromName = from.map { Words.History.version($0.number) } ?? Words.History.nothingBefore
    return PMStack(gap: .s5) {
      PMStack(gap: .s2) {
        PMHeading(Words.History.version(version.number), level: .level2, size: .lg)
        PMText(version.note)
        PMText(
          Words.History.by(app.name(version.by), app.clock.fullTime(version.at)), size: .sm,
          tone: .secondary)
      }
      PMInline(gap: .s2, wrap: true) {
        PMButton(
          label: Words.History.read, appearance: .outlineNeutral, icon: .visible,
          onClick: { app.router.open(.page(page.id, version: version.number)) })
        if version.number != page.latest, page.isLive {
          PMConfirmDialog(
            title: Words.History.confirmTitle(version.number), confirmLabel: Words.History.confirm,
            onConfirm: {
              restoring = false
              app.restoreVersion(page.id, version.number)
              selected = nil
            }, description: Words.History.confirmBody, cancelLabel: Words.History.cancel,
            trigger: {
              PMButton(
                label: Words.History.restore, appearance: .outlineNeutral, icon: .undo,
                onClick: { restoring = true })
            }, open: restoring, onOpenChange: { restoring = $0 })
        }
      }
      if version.number == page.latest {
        PMText(Words.History.isCurrent, size: .sm, tone: .secondary)
      }
      PMFormField(label: Words.History.compare) {
        PMSelect(
          options: page.versions.filter { $0.number != version.number }.reversed().map {
            .option(
              PMSelectOption(
                value: String($0.number), label: Words.History.compareOption($0.number, $0.note)))
          } + [.option(PMSelectOption(value: "0", label: Words.History.nothingBefore))],
          value: String(base), onChange: { against = $0.flatMap { Int($0) } })
      }
      PMText(
        counts.added + counts.removed == 0
          ? Words.History.same : Words.History.lines(counts.added, counts.removed),
        size: .sm, tone: .secondary)
      if counts.added + counts.removed > 0 {
        PMDiff(
          before: before, after: after, display: .lines,
          label: Words.History.diffLabel(fromName, Words.History.version(version.number)),
          context: 2, messages: diffMessages)
      }
    }
  }
}
