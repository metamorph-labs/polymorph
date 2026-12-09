// A report on a phone: the answer first, then how it is defined, then the same numbers as a
// table, and what the report is under them all. One card holds the headline numbers, so the chart
// is not a screen down; the definition folds away under the chart, open for a new report and for
// one that cannot run; the table is folded, because its rows draw as a list longer than the chart
// they repeat. The view holds no state: `ReportRoute` holds it and passes what to draw.
//
// Written by hand for the route's reason: a definition with each kind's own controls, a draft
// beside the saved report, and a chart whose marks open other screens.

import PolymorphUI
import SwiftUI

private typealias Page = Words.ReportPage
private typealias ResultWords = Words.ReportPage.Result

struct ReportModel {
  var loadStatus: PMLoadStatus
  var title: String
  var def: ReportDef
  var session: Session
  /// The saved report, or nil for a new one.
  var saved: SavedReport?
  /// Whether the definition differs from the saved one, or a new report has been changed.
  var dirty: Bool
  var pinned: Bool
  /// Why the definition cannot run, or nil when it can.
  var fault: String?
  /// The last answer, while the definition runs.
  var result: ReportResult?
  /// Whether the answer shown is not yet the definition's: its numbers show as loading.
  var busy: Bool
  var refreshing: Bool
  var defining: Bool
  var tableOpen: Bool
  var sort: PMDataTableSort?
  var page: Int
  var filterEdit: ReportFilterEdit?
  var saveForm: ReportSaveForm?
  var saveError: String?
  var folders: [PMTreeItem]
  var deleting: Bool
}

struct ReportActions {
  let onRetry: @MainActor () -> Void
  let onRefresh: @MainActor () -> Void
  let set: @MainActor (ReportDef) -> Void
  let onDefiningChange: @MainActor (Bool) -> Void
  let onTableOpenChange: @MainActor (Bool) -> Void
  let onSort: @MainActor (PMDataTableSort) -> Void
  let onPage: @MainActor (Int) -> Void
  let onFix: @MainActor () -> Void
  let onSave: @MainActor () -> Void
  let onSaveChanges: @MainActor () -> Void
  let onDiscard: @MainActor () -> Void
  let onTogglePin: @MainActor () -> Void
  let onSaveCopy: @MainActor () -> Void
  let onDetails: @MainActor () -> Void
  let onAnnotate: @MainActor () -> Void
  let onShare: @MainActor (ResultTable) -> Void
  let onCopyDefinition: @MainActor () -> Void
  let onDelete: @MainActor () -> Void
  let onDeleteOpenChange: @MainActor (Bool) -> Void
  let onConfirmDelete: @MainActor () -> Void
  let onEditFilter: @MainActor (Dim?) -> Void
  let onFilterChange: @MainActor (ReportFilterEdit) -> Void
  let onApplyFilter: @MainActor (Filter) -> Void
  let onRemoveFilter: @MainActor (Dim) -> Void
  let onCloseFilter: @MainActor () -> Void
  let onClearFilters: @MainActor () -> Void
  let onFormChange: @MainActor (ReportSaveForm) -> Void
  let onFormSubmit: @MainActor () -> Void
  let onFormClose: @MainActor () -> Void
  let onDrill: @MainActor (Drill) -> Void
  let onAccount: @MainActor (String) -> Void
  let onRange: @MainActor (Int, Int) -> Void
}

struct ReportPageView: View {
  let model: ReportModel
  let actions: ReportActions

  var body: some View {
    PMDetailPage(
      loadStatus: model.loadStatus, onRetry: actions.onRetry, title: model.title,
      meta: { meta }, actions: { pageActions },
      aside: { ReportAbout(model: model) },
      onRefresh: actions.onRefresh, refreshing: model.refreshing, refreshLabel: Page.refresh
    ) {
      PMStack(gap: .s5) {
        if let fault = model.fault {
          broken(fault)
        } else {
          outcome
        }
      }
    }
    .overlay {
      ReportFilterDrawer(
        edit: model.filterEdit, free: model.def.freeDims, onChange: actions.onFilterChange,
        onApply: actions.onApplyFilter, onRemove: actions.onRemoveFilter, onClose: actions.onCloseFilter)
      ReportSaveDialog(
        form: model.saveForm, error: model.saveError, folders: model.folders, onChange: actions.onFormChange,
        onSubmit: actions.onFormSubmit, onClose: actions.onFormClose)
      PMConfirmDialog(
        title: Page.deleteTitle(model.saved?.name ?? ""), confirmLabel: Words.Library.deleteConfirm,
        onConfirm: actions.onConfirmDelete, description: Page.deleteBody, tone: .danger,
        cancelLabel: Words.Common.cancel, open: model.deleting, onOpenChange: actions.onDeleteOpenChange)
    }
  }

  // MARK: The header

  @ViewBuilder
  private var meta: some View {
    PMBadge(Words.kindLabel(model.def.kind), tone: .neutral, icon: kindIcon(model.def.kind))
    if model.saved == nil {
      PMBadge(Page.notSaved, tone: .warning)
    } else if model.dirty {
      PMBadge(Page.unsaved, tone: .warning)
    }
    if model.pinned {
      PMBadge(Words.Library.pinned, tone: .accent, icon: .pinned)
    }
  }

  private var pageActions: some View {
    PMInline(gap: .s2, align: .center, wrap: true) {
      if model.saved == nil {
        PMButton(
          label: Page.save, appearance: .solidAccent, icon: .confirm, disabled: model.fault != nil,
          onClick: actions.onSave)
      } else {
        // A phone has no room for a control that does nothing yet: saving shows only with a change to save.
        if model.dirty {
          PMButton(
            label: Page.saveChanges, appearance: .solidAccent, icon: .confirm, disabled: model.fault != nil,
            onClick: actions.onSaveChanges)
        }
        PMButton(
          label: model.pinned ? Page.unpin : Page.pin, appearance: .outlineNeutral, icon: .pinned,
          onClick: actions.onTogglePin, pressed: model.pinned)
        if model.dirty {
          PMButton(label: Page.discard, appearance: .ghostNeutral, onClick: actions.onDiscard)
        }
      }
      PMMenu(
        trigger: { PMButton(label: Page.more, appearance: .ghostNeutral, icon: .overflow, iconOnly: true) },
        items: menu, align: .end)
    }
  }

  private var menu: [PMMenuEntry] {
    var items: [PMMenuEntry] = []
    if model.saved != nil {
      items.append(.item(PMMenuItemEntry(label: Page.saveCopy, icon: .duplicate, onSelect: actions.onSaveCopy)))
      items.append(.item(PMMenuItemEntry(label: Page.details, icon: .edit, onSelect: actions.onDetails)))
    }
    if model.def.kind == .trend {
      items.append(
        .item(PMMenuItemEntry(label: Page.Define.annotate, icon: .comment, onSelect: actions.onAnnotate)))
    }
    let table = model.result?.table
    items.append(
      .item(
        PMMenuItemEntry(
          label: AppWords.shareCsv, icon: .share, disabled: table?.rows.isEmpty ?? true,
          onSelect: { if let table { actions.onShare(table) } })))
    items.append(
      .item(PMMenuItemEntry(label: AppWords.copyDefinition, icon: .copy, onSelect: actions.onCopyDefinition)))
    if model.saved != nil {
      items.append(.separator)
      items.append(
        .item(PMMenuItemEntry(label: Page.delete, icon: .delete, tone: .danger, onSelect: actions.onDelete)))
    }
    return items
  }

  // MARK: The body

  private var definition: some View {
    PMCollapsible(label: Page.Define.title, open: model.defining, onOpenChange: actions.onDefiningChange) {
      ReportDefinition(
        def: model.def, session: model.session, set: actions.set, onAnnotate: actions.onAnnotate,
        onEditFilter: actions.onEditFilter)
    }
  }

  /// A definition that cannot run: why, a way to mend it or to delete the report, and the
  /// definition open to change.
  @ViewBuilder
  private func broken(_ fault: String) -> some View {
    PMAlert(
      fault, tone: .danger, title: Page.Broken.title,
      action: {
        if model.def.fixable {
          PMButton(label: Page.Broken.fix, appearance: .solidAccent, size: .sm, onClick: actions.onFix)
        }
      },
      secondaryAction: {
        if model.saved != nil {
          PMButton(label: Page.Broken.delete, appearance: .ghostDanger, size: .sm, onClick: actions.onDelete)
        }
      })
    definition
    PMCard(title: ResultWords.chart) {
      PMEmptyState(
        title: Page.Broken.chart, icon: .warning, headingLevel: .headingLevel3, description: Page.Broken.chartBody)
    }
  }

  /// The headline numbers, the chart and the table of a definition that runs.
  @ViewBuilder
  private var outcome: some View {
    if let result = model.result {
      if !result.empty && !result.headlines.isEmpty {
        ReportHeadlines(headlines: result.headlines, format: model.session.format, busy: model.busy)
      }
      PMCard(title: ResultWords.chart) {
        if result.empty {
          PMEmptyState(
            title: ResultWords.emptyTitle, icon: .search, headingLevel: .headingLevel3,
            description: ResultWords.emptyBody,
            action: {
              if model.def.narrowed {
                PMButton(
                  label: ResultWords.clearFilters, appearance: .softAccent, icon: .filter,
                  onClick: actions.onClearFilters)
              }
            })
        } else {
          chart(result)
        }
      }
      definition
      if !result.empty {
        PMCollapsible(label: ResultWords.table, open: model.tableOpen, onOpenChange: actions.onTableOpenChange) {
          ReportTableView(
            table: result.table, name: model.title, format: model.session.format, busy: model.busy,
            sort: model.sort, page: model.page, onSort: actions.onSort, onPage: actions.onPage,
            onShare: actions.onShare, onDrill: actions.onDrill, onAccount: actions.onAccount)
        }
      }
    } else {
      PMCard(title: ResultWords.chart) {
        PMStack(gap: .s3, py: .s8, align: .center) {
          PMSpinner(label: ResultWords.loading)
          PMText(ResultWords.loading, size: .sm, tone: .secondary)
        }
      }
      definition
    }
  }

  private func chart(_ result: ReportResult) -> some View {
    PMStack(gap: .s3) {
      ReportChart(
        result: result, label: model.title, format: model.session.format, size: .lg, loading: model.busy,
        onDrill: result.drills ? actions.onDrill : nil, onAccount: actions.onAccount,
        onRange: result.brushes ? actions.onRange : nil)
      ForEach(result.notes, id: \.self) { ReportNote($0) }
      if result.drills {
        ReportNote(result.scatter ? ResultWords.pointHint : ResultWords.drillHint)
      }
      if result.brushes {
        ReportNote(AppWords.Report.brushHint)
      }
    }
  }
}

/// The headline numbers in one card, two to a row where the column is wide enough.
private struct ReportHeadlines: View {
  let headlines: [Headline]
  let format: Format
  let busy: Bool

  var body: some View {
    PMCard {
      PMGrid(columns: .columns2, gap: .s4) {
        ForEach(Array(headlines.enumerated()), id: \.offset) { _, headline in
          PMStat(
            label: headline.label, value: reportHeadlineText(headline, format), numeric: headline.unit != .text,
            delta: reportHeadlineDelta(headline, format), loading: busy, loadingLabel: ResultWords.loading)
        }
      }
    }
  }
}

/// The report's numbers as a table, a page at a time, sorted by any column, copied or shared.
/// A row opens the accounts behind it, or the account it is about.
private struct ReportTableView: View {
  let table: ResultTable
  let name: String
  let format: Format
  let busy: Bool
  let sort: PMDataTableSort?
  let page: Int
  let onSort: @MainActor (PMDataTableSort) -> Void
  let onPage: @MainActor (Int) -> Void
  let onShare: @MainActor (ResultTable) -> Void
  let onDrill: @MainActor (Drill) -> Void
  let onAccount: @MainActor (String) -> Void

  var body: some View {
    let shown = ReportTable.page(ReportTable.sorted(table.rows, by: sort), page)
    let opens = ReportTable.opens(table)
    let accounts = opens && table.rows.allSatisfy { $0.accountId != nil }
    PMStack(gap: .s3) {
      tools
      if opens {
        ReportNote(accounts ? AppWords.Report.rowsOpenAccount : AppWords.Report.rowsOpen)
      }
      rows(shown.rows, page: shown.page, count: shown.count, opens: opens)
    }
  }

  /// Copy, share and how many rows there are.
  private var tools: some View {
    PMInline(gap: .s2, align: .center, wrap: true) {
      PMCopyButton(
        value: Reports.tableText(table, "\t"), label: AppWords.copyTable, copiedLabel: AppWords.tableCopied,
        size: .sm, disabled: table.rows.isEmpty)
      PMButton(
        label: AppWords.shareCsv, appearance: .ghostNeutral, size: .sm, icon: .share,
        disabled: table.rows.isEmpty, onClick: { onShare(table) })
      PMText(ResultWords.rows(table.rows.count), size: .sm, tone: .secondary)
    }
  }

  private func rows(_ rows: [ResultRow], page: Int, count: Int, opens: Bool) -> some View {
    var click: (@MainActor (ResultRow) -> Void)?
    if opens {
      click = { row in follow(row) }
    }
    let empty = PMEmptyStateProps(
      title: ResultWords.emptyTitle, icon: .table, description: ResultWords.emptyBody)
    let label = "\(name): \(ResultWords.table.lowercased())"
    return PMDataTable<ResultRow>(
      columns: columns, data: rows, getRowId: { $0.id }, emptyState: empty, label: label, sort: sort,
      onSortChange: onSort, getRowName: { ReportTable.name($0, table) }, onRowClick: click, loading: busy,
      pagination: {
        if count > 1 {
          PMPagination(
            page: Double(page), pageCount: Double(count), onPageChange: { onPage(Int($0)) },
            label: ResultWords.pages)
        }
      })
  }

  private var columns: [PMDataTableColumn<ResultRow>] {
    table.columns.enumerated().map { index, column in
      PMDataTableColumn(
        key: column.key, header: column.header, value: { ReportTable.text($0, column, format) }, sortable: true,
        numeric: column.unit != .text, width: index == 0 ? .fill : nil)
    }
  }

  private func follow(_ row: ResultRow) {
    if let account = row.accountId {
      onAccount(account)
    } else if let drill = row.drill?() {
      onDrill(drill)
    }
  }
}

/// What the report is: its details, its definition as text, how it is computed and the annotated
/// dates it covers.
private struct ReportAbout: View {
  let model: ReportModel

  private typealias About = Words.ReportPage.About
  private typealias Reading = Words.ReportPage.Reading

  var body: some View {
    let state = model.session.state
    let format = model.session.format
    let annotations = model.result.map { reportAnnotations(state.annotations, in: $0.range) } ?? []
    PMStack(gap: .s4) {
      PMCard(title: About.title) {
        if let saved = model.saved {
          PMStack(gap: .s4) {
            if !saved.description.isEmpty { PMText(saved.description) }
            PMDescriptionList(items: details(saved, state, format))
          }
        } else {
          PMStack(gap: .s3) {
            PMText(Words.kindHelp(model.def.kind))
            ReportNote(About.notSavedBody)
          }
        }
      }
      PMAccordion(
        items: [
          PMAccordionItem(
            value: "definition", label: Reading.definition,
            content: AnyView(
              PMCodeBlock(
                Reports.describe(model.def, state.segments), label: Reading.definitionLabel, copyable: true,
                copyLabel: Reading.copy, copiedLabel: Reading.copied))),
          PMAccordionItem(
            value: "method", label: Reading.method,
            content: AnyView(PMText(Page.method(model.def.kind), size: .sm))),
          PMAccordionItem(
            value: "annotations", label: Reading.annotations,
            content: AnyView(annotationList(annotations, format))),
        ],
        defaultValue: ["definition"])
    }
  }

  private func details(_ saved: SavedReport, _ state: AppState, _ format: Format) -> [PMDescriptionListItem] {
    var items = [
      PMDescriptionListItem(
        term: About.folder,
        detail: AnyView(PMText(saved.folderId.map { folderPath(state.folders, $0) } ?? About.noFolder))),
      PMDescriptionListItem(term: About.tags, detail: AnyView(tags(saved.tags))),
      PMDescriptionListItem(
        term: About.owner,
        detail: AnyView(
          PMInline(gap: .s2, align: .center) {
            PMAvatar(name: personName(saved.ownerId), size: .sm)
            PMText(personName(saved.ownerId), size: .sm)
          })),
      PMDescriptionListItem(
        term: About.changed,
        detail: AnyView(PMRelativeTime(value: reportInstant(saved.updatedAt), locale: format.locale.rawValue))),
    ]
    if let result = model.result {
      items.append(
        PMDescriptionListItem(
          term: About.covers, detail: AnyView(PMText(format.range(result.range.start, result.range.end)))))
    }
    return items
  }

  @ViewBuilder
  private func tags(_ tags: [String]) -> some View {
    if tags.isEmpty {
      PMText(About.noTags)
    } else {
      PMInline(gap: .s1, wrap: true) {
        ForEach(tags, id: \.self) { PMBadge($0, variant: .outline) }
      }
    }
  }

  @ViewBuilder
  private func annotationList(_ annotations: [Annotation], _ format: Format) -> some View {
    if annotations.isEmpty {
      ReportNote(Reading.noAnnotations)
    } else {
      PMTimeline(
        events: annotations.map { annotation in
          PMTimelineEvent(
            title: annotation.label, time: format.day(Time.dayOfIso(annotation.date) ?? 0),
            detail: Words.annotationKind(annotation.kind), icon: annotationIcon(annotation.kind),
            tone: annotationTone(annotation.kind))
        },
        label: Reading.annotations)
    }
  }
}

/// The save dialog: a new report's details, or a copy's. It shows while `form` is set.
private struct ReportSaveDialog: View {
  let form: ReportSaveForm?
  let error: String?
  let folders: [PMTreeItem]
  let onChange: @MainActor (ReportSaveForm) -> Void
  let onSubmit: @MainActor () -> Void
  let onClose: @MainActor () -> Void

  private typealias Details = Words.Details

  var body: some View {
    PMDialog(
      title: form?.mode == .copy ? Details.copyTitle : Details.saveTitle, open: form != nil,
      onOpenChange: { open in if !open { onClose() } }, description: Details.description,
      footer: {
        PMInline(gap: .s2, align: .center, justify: .end, wrap: true) {
          PMButton(label: Details.cancel, appearance: .ghostNeutral, onClick: onClose)
          PMButton(label: Details.save, appearance: .solidAccent, icon: .confirm, onClick: onSubmit)
        }
      }
    ) {
      if let form {
        PMStack(gap: .s5) {
          PMFormField(label: Details.name, error: error, required: true) {
            PMInput(
              invalid: error != nil, value: form.name,
              onChange: { name in
                var next = form
                next.name = name
                onChange(next)
              },
              placeholder: Details.namePlaceholder, maxLength: 80)
          }
          PMFormField(label: Details.about) {
            PMTextarea(
              rows: 2, value: form.description,
              onChange: { text in
                var next = form
                next.description = text
                onChange(next)
              },
              placeholder: Details.aboutPlaceholder, maxLength: 200)
          }
          PMFormField(label: Details.folder) {
            PMTreeSelect(
              label: Details.folder, items: folders, value: form.folderId,
              onChange: { folderId in
                var next = form
                next.folderId = folderId
                onChange(next)
              },
              emptyOption: Details.noFolder)
          }
          PMFormField(label: Details.tags, description: AppWords.Report.tagsHelp) {
            PMTagInput(
              value: form.tags,
              onChange: { tags in
                var next = form
                next.tags = tags
                onChange(next)
              },
              max: 6, removeLabel: { Details.removeTag($0) })
          }
        }
      }
    }
  }
}

/// A report that is not in the workspace: deleted, or an address from somewhere else.
struct ReportMissingView: View {
  let onBack: @MainActor () -> Void

  var body: some View {
    PMDetailPage(loadStatus: .ready, title: AppWords.Report.missingPage) {
      PMEmptyState(
        title: Page.Missing.title, icon: .document, description: Page.Missing.body,
        action: {
          PMButton(label: Page.Missing.action, appearance: .softAccent, onClick: onBack)
        })
    }
  }
}
