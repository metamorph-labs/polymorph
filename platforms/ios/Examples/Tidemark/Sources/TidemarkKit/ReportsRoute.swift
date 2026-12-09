// The Reports tab: the library, the emitted page's model and actions (`Screens/reports.json`). The
// web's table is a List on a phone, as Segments and Annotations are: each report is a row with its
// kind's icon, its name, the line about what it answers and the day it last changed, and the order
// is a Select in the filters because a list has no column headers. A row opens the report on the
// tab's stack; its menu opens the report, renames and moves it in the details sheet, duplicates
// it, pins or unpins it, and deletes it after a confirmation, with Undo. "New report" asks for the
// kind in a sheet. The search, the filters, the order and the page are kept for the scene, so
// leaving the tab and coming back finds the list as it was left.

import PolymorphUI
import SwiftUI

/// The library's words.
struct LibraryWords {
  var title = Words.Library.title
  var description = Words.Library.description
  var new = Words.Library.new
  var search = Words.Library.search
  var searchPlaceholder = Words.Library.searchPlaceholder
  var kind = Words.Library.kind
  var anyKind = Words.Library.anyKind
  var folder = Words.Library.folder
  var folderLabel = Words.Library.folderLabel
  var anyFolder = Words.Library.anyFolder
  var tags = Words.Library.tags
  var anyTag = Words.Library.anyTag
  var pinnedOnly = Words.Library.pinnedOnly
  var sort = AppWords.librarySort
  var table = Words.Library.table
  var pages = Words.Library.pages
  var deleteBody = Words.Library.deleteBody
  var deleteConfirm = Words.Library.deleteConfirm
  var cancel = Words.Common.cancel
}

/// One saved report as a row of the library.
struct LibraryRow {
  var id: String
  var name: String
  /// Pinned and unsaved marks, then what it answers.
  var detail: String
  /// The day it last changed, short.
  var changed: String
  var icon: PMIconRole
  /// Its kind, the icon's spoken name.
  var kind: String
  var menuLabel: String
  var menu: [PMMenuEntry]
}

struct ReportsRoute: View {
  @Environment(Tidemark.self) private var app
  @SceneStorage("tidemark.library") private var filter = LibraryFilter()
  /// The report the delete confirmation asks about.
  @State private var deleting: String?

  private static let key = "reports"

  var body: some View {
    if let session = app.session {
      library(session)
        .task { await app.load(Self.key) }
    }
  }

  private func library(_ session: Session) -> some View {
    let state = session.state
    let words = Words.Library.self
    let matching = ReportLibrary.matching(state, filter)
    let sorted = ReportLibrary.sorted(matching, by: filter.sort, folders: state.folders)
    let page = ReportLibrary.page(filter.page, of: sorted.count)
    let pages = ReportLibrary.pageCount(sorted.count)
    let status = app.status(Self.key, empty: matching.isEmpty)
    let doomed = deleting.flatMap(state.report)

    return LibraryView(
      model: LibraryModel(
        loadStatus: status,
        words: LibraryWords(),
        query: filter.query,
        kindOptions: options(ReportKind.allCases.map { ($0.rawValue, Words.kindLabel($0)) }),
        kind: filter.kind?.rawValue,
        folders: ReportLibrary.treeItems(folderTree(state.folders)),
        folder: filter.folderId,
        folderName: filter.folderId.map { folderPath(state.folders, $0) },
        tagOptions: ReportLibrary.tags(state.reports).map { PMMultiSelectOption(value: $0, label: $0) },
        tags: filter.tags,
        pinnedOnly: filter.pinnedOnly,
        isFiltered: filter.isFiltered,
        resultCount: PMFilterResultCount(
          shown: Double(status == .empty ? 0 : matching.count), total: Double(state.reports.count)),
        filterMessages: PMFilterBarMessages(
          clear: words.clear,
          resultCount: { words.results(Int($0.shown), Int($0.total ?? $0.shown)) },
          filters: words.filters),
        emptyState: emptyState(none: state.reports.isEmpty || !filter.isFiltered),
        sortOptions: options(LibrarySortKey.allCases.map { ($0.rawValue, $0.label) }),
        sortBy: filter.sort.rawValue,
        rows: ReportLibrary.slice(sorted, page: page).map { row($0, state, session.format) },
        paged: pages > 1,
        page: Double(page),
        pageCount: Double(pages),
        deleting: doomed != nil,
        deleteTitle: words.deleteTitle(doomed?.name ?? "")),
      actions: LibraryActions(
        onRetry: { app.retry(Self.key) },
        onNew: { app.router.present(.newReport) },
        onQueryChange: { query in narrow { $0.query = query } },
        onKindChange: { kind in narrow { $0.kind = kind.flatMap(ReportKind.init(rawValue:)) } },
        onFolderChange: { folder in narrow { $0.folderId = folder } },
        onTagsChange: { tags in narrow { $0.tags = tags } },
        onPinnedOnlyChange: { pinned in narrow { $0.pinnedOnly = pinned } },
        onClear: { filter = filter.cleared },
        onSortByChange: { sort in narrow { $0.sort = sort.flatMap(LibrarySortKey.init(rawValue:)) ?? .updated } },
        onOpen: { app.router.open(.report($0)) },
        onPageChange: { filter.page = Int($0) },
        onDeletingChange: { open in if !open { deleting = nil } },
        onDelete: delete)
    )
  }

  /// Changes the search, a filter or the order, and goes back to the first page.
  private func narrow(_ change: (inout LibraryFilter) -> Void) {
    var next = filter
    change(&next)
    next.page = 1
    filter = next
  }

  /// Nothing saved yet, with the way to start, or nothing the filters keep, with the way out. A
  /// launch that holds the page empty draws the first, since nothing is filtered.
  private func emptyState(none: Bool) -> PMEmptyStateProps {
    let words = Words.Library.self
    if none {
      return PMEmptyStateProps(
        title: words.Empty.none, icon: .document, description: words.Empty.noneBody,
        action: AnyView(
          PMButton(
            label: words.new, appearance: .softAccent, icon: .add,
            onClick: { app.router.present(.newReport) })))
    }
    return PMEmptyStateProps(
      title: words.Empty.title, icon: .search, description: words.Empty.body,
      action: AnyView(
        PMButton(label: words.clear, appearance: .softAccent, onClick: { filter = filter.cleared })),
      secondaryAction: AnyView(
        PMButton(
          label: words.new, appearance: .ghostNeutral, icon: .add,
          onClick: { app.router.present(.newReport) })))
  }

  private func row(_ report: SavedReport, _ state: AppState, _ format: Format) -> LibraryRow {
    let pinned = state.isPinned(report.id)
    return LibraryRow(
      id: report.id, name: report.name,
      detail: ReportLibrary.detail(
        report, pinned: pinned, unsaved: state.drafts[report.id] != nil, folders: state.folders),
      changed: format.shortDay(Time.dayOfMs(report.updatedAt)),
      icon: kindIcon(report.def.kind), kind: Words.kindLabel(report.def.kind),
      menuLabel: Words.Library.actionsFor(report.name),
      menu: menu(report.id, pinned: pinned))
  }

  /// What can be done with one report, behind its overflow button.
  private func menu(_ id: String, pinned: Bool) -> [PMMenuEntry] {
    let words = Words.Library.self
    return [
      .item(PMMenuItemEntry(label: words.open, icon: .forward, onSelect: { app.router.open(.report(id)) })),
      .item(PMMenuItemEntry(label: words.details, icon: .edit, onSelect: { app.router.present(.details(id)) })),
      .item(PMMenuItemEntry(label: words.duplicate, icon: .duplicate, onSelect: { duplicate(id) })),
      .item(PMMenuItemEntry(label: pinned ? words.unpin : words.pin, icon: .pinned, onSelect: { togglePin(id) })),
      .separator,
      .item(PMMenuItemEntry(label: words.delete, icon: .delete, tone: .danger, onSelect: { deleting = id })),
    ]
  }

  // MARK: Changes

  /// Makes a copy under a name no report has, newest first in the library, with Undo.
  private func duplicate(_ id: String) {
    guard let state = app.state, let source = state.report(id) else { return }
    let name = ReportLibrary.copyName(source.name, among: state.reports)
    app.change(
      .duplicateReport(id: id, newId: app.nextId("r"), name: name, at: app.now()),
      said: Words.Library.duplicated(name), before: Restore(reports: state.reports))
  }

  /// Pins a report to the overview, or unpins it with Undo.
  private func togglePin(_ id: String) {
    guard let state = app.state, let report = state.report(id) else { return }
    if state.isPinned(id) {
      app.change(
        .unpin(reportId: id), said: Words.Library.unpinnedToast(report.name),
        before: Restore(pins: state.pins))
    } else {
      app.dispatch(.pinReport(reportId: id))
      app.notify(Words.Library.pinnedToast(report.name))
    }
  }

  /// Deletes the report the confirmation asked about, and its pin, with Undo.
  private func delete() {
    guard let id = deleting, let state = app.state, let report = state.report(id) else { return }
    deleting = nil
    app.change(
      .deleteReports(ids: [id]), said: Words.Library.deleted(1, report.name),
      before: Restore(reports: state.reports, pins: state.pins, drafts: state.drafts))
  }
}
