// Annotated dates: the emitted page's model and actions (`Screens/annotations.json`). The list is
// newest first and narrowed by kind. A row presents the annotation's sheet to change it; its menu
// also opens a daily trend of the sixty days around the date on the Reports tab, where a report is
// saved, or deletes it after a question, with Undo. The kind kept is the page's own and is forgotten when the app
// quits.

import PolymorphUI
import SwiftUI

/// The annotations page's words.
struct AnnotationsWords {
  var title = Words.Annotations.title
  var description = Words.Annotations.description
  var new = Words.Annotations.new
  var table = Words.Annotations.table
  var kind = Words.Annotations.kind
  var anyKind = Words.Annotations.anyKind
  var deleteBody = Words.Annotations.deleteBody
  var deleteConfirm = Words.Annotations.deleteConfirm
  var cancel = Words.Common.cancel
}

/// One annotated date as the list shows it.
struct AnnotationRow {
  var id: String
  var label: String
  /// The date, as the workspace writes a day.
  var date: String
  /// Its kind in words.
  var kind: String
  /// Its kind's icon, beside the words.
  var icon: PMIconRole
  var menuLabel: String
  var menu: [PMMenuEntry]
}

/// The list's logic, apart from the screen so a test can read it.
enum AnnotationList {
  /// The annotations of a kind, or of every kind, newest first. Two on one day keep their order.
  static func kept(_ annotations: [Annotation], kind: AnnotationKind?) -> [Annotation] {
    annotations.enumerated()
      .filter { kind == nil || $0.element.kind == kind }
      .sorted { one, other in
        one.element.date != other.element.date ? one.element.date > other.element.date : one.offset < other.offset
      }
      .map(\.element)
  }

  /// A daily trend of the sixty days around an annotation, kept inside the days that have data,
  /// with no comparison: what "See sign-ups around it" opens.
  static func around(_ annotation: Annotation, firstDay: Int, lastDay: Int) -> ReportDef {
    let day = Time.dayOfIso(annotation.date) ?? lastDay
    guard case .trend(var trend) = Reports.blank(.trend, lastDay) else { return Reports.blank(.trend, lastDay) }
    trend.grain = .day
    trend.compare = false
    trend.range = .dates(
      start: Time.isoOfDay(max(firstDay, day - 30)), end: Time.isoOfDay(min(lastDay, day + 30)))
    return .trend(trend)
  }
}

struct AnnotationsRoute: View {
  @Environment(Tidemark.self) private var app
  /// The kind kept, or every kind.
  @State private var kind: AnnotationKind?
  /// The annotation the delete question is about, or nil with the question closed.
  @State private var deleting: String?

  static let key = "annotations"

  var body: some View {
    if let session = app.session {
      page(session)
        .task { await app.load(Self.key) }
    }
  }

  private func page(_ session: Session) -> some View {
    let words = Words.Annotations.self
    let all = session.state.annotations
    let kept = AnnotationList.kept(all, kind: kind)
    let doomed = all.first { $0.id == deleting }
    return AnnotationsView(
      model: AnnotationsModel(
        loadStatus: app.status(Self.key, empty: kept.isEmpty),
        words: AnnotationsWords(),
        kindOptions: options(AnnotationKind.allCases.map { ($0.rawValue, Words.annotationKind($0)) }),
        kind: kind?.rawValue,
        isFiltered: kind != nil,
        resultCount: PMFilterResultCount(shown: Double(kept.count), total: Double(all.count)),
        filterMessages: PMFilterBarMessages(
          clear: words.clear,
          resultCount: { words.results(Int($0.shown), Int($0.total ?? $0.shown)) },
          filters: words.filters),
        emptyState: emptyState(filtered: !all.isEmpty && kind != nil),
        rows: kept.map { row($0, session) },
        deleteOpen: doomed != nil,
        deleteTitle: words.deleteTitle(doomed?.label ?? "")),
      actions: AnnotationsActions(
        onRetry: { app.retry(Self.key) },
        onNew: { app.router.present(.annotation(id: nil, day: nil)) },
        onKindChange: { kind = $0.flatMap(AnnotationKind.init(rawValue:)) },
        onClear: { kind = nil },
        onEdit: { app.router.present(.annotation(id: $0, day: nil)) },
        onDeleteOpenChange: { open in if !open { deleting = nil } },
        onDelete: delete))
  }

  /// None of the kind kept, with the way to clear it; or, before any date is annotated, the first
  /// annotation.
  private func emptyState(filtered: Bool) -> PMEmptyStateProps {
    let words = Words.Annotations.self
    if filtered {
      return PMEmptyStateProps(
        title: words.Empty.filtered, icon: .search, description: words.Empty.filteredBody,
        action: AnyView(PMButton(label: words.clear, appearance: .outlineNeutral, onClick: { kind = nil })))
    }
    return PMEmptyStateProps(
      title: words.Empty.title, icon: .comment, description: words.Empty.body,
      action: AnyView(
        PMButton(
          label: words.new, appearance: .softAccent, icon: .add,
          onClick: { app.router.present(.annotation(id: nil, day: nil)) })))
  }

  private func row(_ annotation: Annotation, _ session: Session) -> AnnotationRow {
    let words = Words.Annotations.self
    return AnnotationRow(
      id: annotation.id, label: annotation.label,
      date: Time.dayOfIso(annotation.date).map(session.format.day) ?? annotation.date,
      kind: Words.annotationKind(annotation.kind), icon: annotationIcon(annotation.kind),
      menuLabel: words.actionsFor(annotation.label),
      menu: [
        .item(
          PMMenuItemEntry(
            label: words.edit, icon: .edit,
            onSelect: { app.router.present(.annotation(id: annotation.id, day: nil)) })),
        .item(PMMenuItemEntry(label: words.see, icon: .forward, onSelect: { openAround(annotation) })),
        .separator,
        .item(
          PMMenuItemEntry(
            label: words.delete, icon: .delete, tone: .danger, onSelect: { deleting = annotation.id })),
      ])
  }

  /// A new daily trend around the date, on the Reports tab, unsaved until the person saves it.
  /// The Annotations tab keeps its place.
  private func openAround(_ annotation: Annotation) {
    guard let data = app.session?.data else { return }
    app.dispatch(
      .draft(
        key: SegmentList.trendDraft,
        def: AnnotationList.around(annotation, firstDay: data.firstDay, lastDay: data.lastDay)))
    app.router.show(.reports, [.newReport(.trend)])
  }

  private func delete() {
    guard let state = app.state, let annotation = state.annotations.first(where: { $0.id == deleting }) else {
      return
    }
    deleting = nil
    app.change(
      .deleteAnnotation(id: annotation.id), said: Words.Annotations.deleted(annotation.label),
      before: Restore(annotations: state.annotations))
  }
}
