// Segments: the emitted page's model and actions (`Screens/segments.json`). A row presents the
// segment's rules in a sheet. Its menu pushes the accounts it holds onto this tab's stack, so Back
// returns to the list; starts a trend over it on the Reports tab, where a report is saved; or
// deletes it after a question, with Undo. Each row's Meter is the segment's share of all accounts as they stand on the last day
// of data, the count the rules give.

import PolymorphUI
import SwiftUI

/// The segments page's words.
struct SegmentsWords {
  var title = Words.Segments.title
  var description = Words.Segments.description
  var new = Words.Segments.new
  var table = Words.Segments.table
  var nobody = Words.Segments.nobody
  var deleteConfirm = Words.Segments.deleteConfirm
  var cancel = Words.Common.cancel
}

/// One segment as the list shows it.
struct SegmentRow {
  var id: String
  var name: String
  /// What it is for, and how many saved reports use it.
  var detail: String
  /// Whether it holds anyone: a segment that holds nobody shows a Badge in place of its Meter.
  var matches: Bool
  var size: Double
  /// Every account, the Meter's end.
  var total: Double
  /// The Meter's name for VoiceOver.
  var shareLabel: String
  /// Its share and its size in words: "43.2%, 1,204 accounts".
  var shareText: String
  var menuLabel: String
  var menu: [PMMenuEntry]
}

/// The list's logic, apart from the screen so a test can read it.
enum SegmentList {
  /// The saved reports that read a segment: as their filter, or as a group of a profile.
  static func usedBy(_ reports: [SavedReport], _ segmentId: String) -> Int {
    reports.filter { report in
      if report.def.segmentId == segmentId { return true }
      if case .profile(let profile) = report.def, profile.by == .segment {
        return profile.groups.contains(segmentId)
      }
      return false
    }.count
  }

  /// What a segment is for, then how many saved reports use it when any do.
  static func detail(_ segment: Segment, usedBy: Int) -> String {
    let use = usedBy > 0 ? "\(Words.Segments.usedBy(usedBy))." : nil
    let about = segment.description.isEmpty ? Words.Segments.rules(segment.rules.count, segment.match) + "." : segment.description
    return [about, use].compactMap { $0 }.joined(separator: " ")
  }

  /// The accounts a segment holds, by index, in the order the data holds them.
  static func members(_ context: any QueryContext, _ segmentId: String) -> [Int] {
    Query.segmentAccounts(context, segmentId)?.indexes ?? []
  }

  /// A new trend over one segment: the trend a new report starts from, narrowed to it.
  static func trend(segmentId: String, lastDay: Int) -> ReportDef {
    var def = Reports.blank(.trend, lastDay)
    def.segmentId = segmentId
    return def
  }

  /// The key a new report's definition is kept under while it is unsaved.
  static let trendDraft = "new:\(ReportKind.trend.rawValue)"
}

struct SegmentsRoute: View {
  @Environment(Tidemark.self) private var app
  /// The segment the delete question is about, or nil with the question closed.
  @State private var deleting: String?

  static let key = "segments"

  var body: some View {
    if let session = app.session {
      page(session)
        .task { await app.load(Self.key) }
    }
  }

  private func page(_ session: Session) -> some View {
    let state = session.state
    let doomed = state.segment(deleting)
    return SegmentsView(
      model: SegmentsModel(
        loadStatus: app.status(Self.key, empty: state.segments.isEmpty),
        words: SegmentsWords(),
        emptyState: PMEmptyStateProps(
          title: Words.Segments.Empty.title, icon: .filter, description: Words.Segments.Empty.body,
          action: AnyView(
            PMButton(
              label: Words.Segments.new, appearance: .softAccent, icon: .add,
              onClick: { app.router.present(.segment(nil)) }))),
        rows: state.segments.map { row($0, session) },
        deleteOpen: doomed != nil,
        deleteTitle: Words.Segments.deleteTitle(doomed?.name ?? ""),
        deleteBody: Words.Segments.deleteBody(doomed.map { SegmentList.usedBy(state.reports, $0.id) } ?? 0)),
      actions: SegmentsActions(
        onRetry: { app.retry(Self.key) },
        onNew: { app.router.present(.segment(nil)) },
        onOpen: { app.router.present(.segment($0)) },
        onDeleteOpenChange: { open in if !open { deleting = nil } },
        onDelete: delete))
  }

  private func row(_ segment: Segment, _ session: Session) -> SegmentRow {
    let words = Words.Segments.self
    let size = Query.segmentAccounts(session.context, segment.id)?.count ?? 0
    let total = session.data.accounts.count
    let share = total == 0 ? 0 : Double(size) / Double(total)
    return SegmentRow(
      id: segment.id, name: segment.name,
      detail: SegmentList.detail(segment, usedBy: SegmentList.usedBy(session.state.reports, segment.id)),
      matches: size > 0, size: Double(size), total: Double(total),
      shareLabel: words.share(segment.name),
      shareText: words.shareText(session.format.percent(share), size),
      menuLabel: words.actionsFor(segment.name),
      menu: [
        .item(
          PMMenuItemEntry(
            label: words.edit, icon: .edit, onSelect: { app.router.present(.segment(segment.id)) })),
        .item(PMMenuItemEntry(label: words.accounts, icon: .team, onSelect: { openAccounts(segment) })),
        .item(PMMenuItemEntry(label: words.trend, icon: .add, onSelect: { startTrend(segment) })),
        .separator,
        .item(
          PMMenuItemEntry(
            label: words.delete, icon: .delete, tone: .danger, onSelect: { deleting = segment.id })),
      ])
  }

  /// The accounts the segment holds, pushed over the list.
  private func openAccounts(_ segment: Segment) {
    guard let session = app.session else { return }
    app.router.open(
      .accounts(Drill(label: segment.name, accounts: SegmentList.members(session.context, segment.id))))
  }

  /// A new trend narrowed to the segment, on the Reports tab, unsaved until the person saves it.
  /// The Segments tab keeps its place.
  private func startTrend(_ segment: Segment) {
    guard let session = app.session else { return }
    app.dispatch(
      .draft(
        key: SegmentList.trendDraft,
        def: SegmentList.trend(segmentId: segment.id, lastDay: session.data.lastDay)))
    app.router.show(.reports, [.newReport(.trend)])
  }

  private func delete() {
    guard let state = app.state, let segment = state.segment(deleting) else { return }
    deleting = nil
    app.change(
      .deleteSegment(id: segment.id), said: Words.Segments.deleted(segment.name),
      before: Restore(segments: state.segments))
  }
}
