// A report, saved or new (`apps/analytics/src/screens/ReportPage.tsx`): this route holds what the
// page shows and does, and `ReportPageView` draws it. The definition being changed is a draft in the
// state, kept under the report's id or `new:<kind>`, so it outlives the page and the Reports list
// can say a report has unsaved changes. Every change runs the report again away from the main
// thread; the last answer stays on screen, its numbers marked as loading, until the next arrives.
//
// Written by hand: a screen spec cannot name a definition with a different set of controls for
// each kind, a draft kept apart from the saved report, or a chart whose marks open other screens.

import PolymorphUI
import SwiftUI

#if canImport(UIKit)
  import UIKit
#elseif canImport(AppKit)
  import AppKit
#endif

struct ReportRoute: View {
  let reportId: String?
  let kind: ReportKind?

  @Environment(Tidemark.self) private var app
  /// The last answer, and the definition it answers.
  @State private var answer: (def: ReportDef, run: Run)?
  /// Counts the presses of Run again, so each runs the report anew.
  @State private var runs = 0
  @State private var refreshing = false
  /// Whether the definition is open; nil until the person opens or closes it.
  @State private var defining: Bool?
  @State private var tableOpen = false
  @State private var sort: PMDataTableSort?
  @State private var page = 1
  @State private var filterEdit: ReportFilterEdit?
  @State private var saveForm: ReportSaveForm?
  @State private var deleting = false
  /// The report as it was while the page leaves after a delete, so it does not show as missing.
  @State private var leaving: SavedReport?

  static let key = "report"

  var body: some View {
    if let session = app.session {
      let def = definition(session)
      page(session, def)
        .task { await app.load(Self.key) }
        .task(id: ReportRunAsk(def: def, key: session.runKey, runs: runs)) {
          let next = await session.run(def)
          guard !Task.isCancelled else { return }
          answer = (def, next)
          if refreshing {
            try? await Task.sleep(for: .milliseconds(max(session.loadMillis, 400)))
            refreshing = false
          }
        }
    }
  }

  // MARK: What the page shows

  private var draftKey: String { reportId ?? "new:\((kind ?? .trend).rawValue)" }

  private func saved(_ state: AppState) -> SavedReport? {
    reportId.flatMap(state.report) ?? leaving
  }

  private func definition(_ session: Session) -> ReportDef {
    session.state.drafts[draftKey] ?? saved(session.state)?.def
      ?? Reports.blank(kind ?? .trend, session.data.lastDay)
  }

  @ViewBuilder
  private func page(_ session: Session, _ def: ReportDef) -> some View {
    let state = session.state
    if reportId != nil, saved(state) == nil {
      ReportMissingView(onBack: { app.router.show(.reports) })
    } else {
      ReportPageView(model: model(session, def), actions: actions(session, def))
    }
  }

  private func model(_ session: Session, _ def: ReportDef) -> ReportModel {
    let state = session.state
    let saved = saved(state)
    let fault = Reports.fault(def)
    let current = answer.flatMap { $0.def == def ? $0.run : nil }
    let shown = answer?.run.result.map { app.hold == .empty ? $0.emptied : $0 }
    let name = saved?.name ?? Words.ReportPage.newTitle(Words.kindLabel(def.kind))
    return ReportModel(
      loadStatus: app.status(Self.key),
      title: name, def: def, session: session, saved: saved,
      dirty: state.drafts[draftKey] != nil,
      pinned: saved.map { state.isPinned($0.id) } ?? false,
      fault: fault, result: fault == nil ? shown : nil,
      busy: current == nil || refreshing || app.isLoading(Self.key),
      refreshing: refreshing,
      defining: defining ?? (saved == nil || fault != nil),
      tableOpen: tableOpen, sort: sort, page: page,
      filterEdit: filterEdit, saveForm: saveForm,
      saveError: saveForm.flatMap { form in form.tried ? reportNameError(form.name, among: state.reports) : nil },
      folders: reportFolderItems(folderTree(state.folders)),
      deleting: deleting)
  }

  private func actions(_ session: Session, _ def: ReportDef) -> ReportActions {
    let state = session.state
    let saved = saved(state)
    let key = draftKey
    let format = session.format
    let set: @MainActor (ReportDef) -> Void = { next in
      app.dispatch(.draft(key: key, def: reportDraft(next, saved: saved)))
      page = 1
    }
    return ReportActions(
      onRetry: { app.retry(Self.key) },
      onRefresh: {
        refreshing = true
        runs += 1
      },
      set: set,
      onDefiningChange: { defining = $0 },
      onTableOpenChange: { tableOpen = $0 },
      onSort: { next in
        sort = next
        page = 1
      },
      onPage: { page = $0 },
      onFix: {
        set(def.fixed)
        app.notify(Words.ReportPage.Broken.fixed)
      },
      onSave: { saveForm = ReportSaveForm(.save, from: nil) },
      onSaveChanges: {
        guard let saved else { return }
        app.dispatch(.updateReport(id: saved.id, def: def, at: app.now()))
        app.notify(Words.ReportPage.changesSaved)
      },
      onDiscard: {
        app.dispatch(.draft(key: key, def: nil))
        app.notify(Words.ReportPage.discarded, success: false)
      },
      onTogglePin: {
        guard let saved else { return }
        let pinned = state.isPinned(saved.id)
        app.dispatch(pinned ? .unpin(reportId: saved.id) : .pinReport(reportId: saved.id))
        app.notify(pinned ? Words.ReportPage.unpinned : Words.ReportPage.pinned)
      },
      onSaveCopy: { saveForm = ReportSaveForm(.copy, from: saved, among: state.reports) },
      onDetails: {
        guard let saved else { return }
        app.router.present(.details(saved.id))
      },
      onAnnotate: {
        let day = answer?.run.result?.range.end ?? session.data.lastDay
        app.router.present(.annotation(id: nil, day: day))
      },
      onShare: { table in
        ReportSharing.share(table, named: saved?.name ?? Words.kindLabel(def.kind))
      },
      onCopyDefinition: {
        ReportSharing.copy(Reports.describe(def, state.segments))
        app.notify(AppWords.definitionCopied)
      },
      onDelete: { deleting = true },
      onDeleteOpenChange: { deleting = $0 },
      onConfirmDelete: {
        guard let saved else { return }
        deleting = false
        leaving = saved
        app.change(
          .deleteReports(ids: [saved.id]), said: Words.ReportPage.deleted(saved.name),
          before: Restore(reports: state.reports, pins: state.pins, drafts: state.drafts))
        app.router.back()
      },
      onEditFilter: { dim in filterEdit = ReportFilterEdit(def, editing: dim) },
      onFilterChange: { filterEdit = $0 },
      onApplyFilter: { filter in
        filterEdit = nil
        set(def.filtering(filter))
      },
      onRemoveFilter: { dim in
        filterEdit = nil
        set(def.unfiltering(dim))
      },
      onCloseFilter: { filterEdit = nil },
      onClearFilters: { set(def.unfiltered) },
      onFormChange: { saveForm = $0 },
      onFormSubmit: { submit(def, state) },
      onFormClose: { saveForm = nil },
      onDrill: { app.router.open(.accounts($0)) },
      onAccount: { app.router.open(.account($0)) },
      onRange: { one, other in
        set(def.scoped(ReportRange.dates(one, other), def.filters, def.segmentId))
        app.notify(Words.ReportPage.Result.zoomed(format.range(min(one, other), max(one, other))), success: false)
      })
  }

  /// Saves the report, or a copy of it, under the name in the dialog. A new report's page becomes
  /// the saved report's; a copy opens over the report it copies.
  private func submit(_ def: ReportDef, _ state: AppState) {
    guard var form = saveForm else { return }
    guard reportNameError(form.name, among: state.reports) == nil else {
      form.tried = true
      saveForm = form
      return
    }
    let id = app.nextId("r")
    let details = form.details
    app.dispatch(.createReport(id: id, details: details, def: def, from: draftKey, at: app.now()))
    saveForm = nil
    app.notify(Words.ReportPage.saved(details.name))
    switch form.mode {
    case .save: app.router.replaceTop(with: .report(id))
    case .copy: app.router.open(.report(id))
    }
  }
}

/// What a run depends on: the definition, the rest of the state it reads, and Run again.
private struct ReportRunAsk: Hashable {
  var def: ReportDef
  var key: RunKey
  var runs: Int
}

/// The table shared as a file and the definition put on the pasteboard, through the platform's own
/// share sheet and pasteboard, which no member draws.
@MainActor
enum ReportSharing {
  /// The table as a CSV file in the temporary folder, named after the report.
  static func file(_ table: ResultTable, named name: String) -> URL? {
    let url = FileManager.default.temporaryDirectory.appendingPathComponent(reportFileName(name))
    do {
      try Reports.tableText(table, ",").write(to: url, atomically: true, encoding: .utf8)
      return url
    } catch {
      return nil
    }
  }

  static func share(_ table: ResultTable, named name: String) {
    guard let url = file(table, named: name) else { return }
    #if canImport(UIKit)
      let sheet = UIActivityViewController(activityItems: [url], applicationActivities: nil)
      // A Menu runs its command before it closes its own sheet, so the share sheet waits a turn of
      // the run loop for that close to begin, then for it to end.
      DispatchQueue.main.async { present(sheet) }
    #elseif canImport(AppKit)
      NSWorkspace.shared.activateFileViewerSelecting([url])
    #endif
  }

  #if canImport(UIKit)
    /// Presents over whatever is in front once nothing is moving: a sheet on its way out is
    /// waited for.
    private static func present(_ sheet: UIViewController) {
      let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
      guard let window = scenes.flatMap(\.windows).first(where: \.isKeyWindow),
        var top = window.rootViewController
      else { return }
      while let presented = top.presentedViewController, !presented.isBeingDismissed { top = presented }
      if let moving = top.presentedViewController?.transitionCoordinator ?? top.transitionCoordinator {
        moving.animate(alongsideTransition: nil) { _ in present(sheet) }
        return
      }
      // On an iPad the sheet is a popover, which needs a place to point at: the middle of the window.
      sheet.popoverPresentationController?.sourceView = window
      sheet.popoverPresentationController?.sourceRect = CGRect(
        origin: CGPoint(x: window.bounds.midX, y: window.bounds.midY), size: .zero)
      sheet.popoverPresentationController?.permittedArrowDirections = []
      top.present(sheet, animated: true)
    }
  #endif

  static func copy(_ text: String) {
    #if canImport(UIKit)
      UIPasteboard.general.string = text
    #elseif canImport(AppKit)
      NSPasteboard.general.clearContents()
      NSPasteboard.general.setString(text, forType: .string)
    #endif
  }
}
