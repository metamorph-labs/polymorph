// The pipeline (`screens/PipelinePage.tsx`): the open deals as a board or a
// list, through the owner, region, closing and health filters. Written by
// hand: the board's stage tabs, the cards' menus and the list's selection
// change with the layout chosen, which a spec does not choose.
//
// A phone has room for one of the board's four columns, so the board shows
// one stage at a time, chosen by Tabs that carry each stage's count.

import PolymorphUI
import SwiftUI

struct PipelineScreen: View {
  @Environment(AppModel.self) private var app
  @State private var sort = DealSort.value
  @State private var ascending = false
  @State private var page = 1
  @State private var selection: Set<String> = []
  @State private var refreshing = false

  private static let key = "pipeline"

  var body: some View {
    let state = app.state
    let view = state.pipeline
    let open = app.forced == .empty ? [] : state.deals.filter(\.isOpen)
    let filtered = app.forced == .empty ? [] : Queries.pipeline(state, today: app.today)
    let sorted = Queries.sorted(filtered, state, by: sort, ascending: ascending)
    PMListPage(
      loadStatus: app.shown(Self.key, filtered.isEmpty ? .empty : .ready),
      onRetry: { app.retry() },
      title: Words.Pipeline.title,
      emptyState: emptyState(none: open.isEmpty),
      description: Words.Pipeline.description(open.count, Format.short(open.reduce(0) { $0 + $1.value })),
      actions: {
        PMSegmentedControl(
          options: [
            PMSegmentedControlOption(value: PipelineLayout.board.rawValue, label: Words.Pipeline.board, icon: .table),
            PMSegmentedControlOption(value: PipelineLayout.table.rawValue, label: Words.Pipeline.table, icon: .listBulleted),
          ],
          label: Words.Pipeline.layout, value: view.layout.rawValue,
          onChange: { value in
            guard let layout = PipelineLayout(rawValue: value) else { return }
            set { $0.layout = layout }
          })
      },
      onRefresh: {
        Task {
          refreshing = true
          await app.refresh()
          refreshing = false
        }
      },
      refreshing: refreshing,
      filters: { filters(view, shown: filtered.count, total: open.count) },
      body: .bare
    ) {
      switch view.layout {
      case .board: board(sorted)
      case .table: table(sorted)
      }
    }
    .task { await app.visit(Self.key) }
  }

  /// A change to the filters: back to the first page, with nothing selected.
  private func set(_ change: @escaping (inout PipelineView) -> Void) {
    app.dispatch(.pipeline(change))
    page = 1
    selection = []
  }

  private func clear() {
    set { view in
      view.query = ""
      view.ownerId = nil
      view.region = nil
      view.closing = .any
      view.health = .any
    }
  }

  private func emptyState(none: Bool) -> PMEmptyStateProps {
    if none {
      return PMEmptyStateProps(
        title: Words.Pipeline.noneTitle, icon: .table, description: Words.Pipeline.noneBody,
        action: AnyView(
          PMButton(
            label: Words.Shell.newDeal, appearance: .softAccent, icon: .add,
            onClick: { app.overlay = .form(dealId: nil) })))
    }
    return PMEmptyStateProps(
      title: Words.Pipeline.emptyTitle, icon: .search, description: Words.Pipeline.emptyBody,
      action: AnyView(
        PMButton(label: Words.Pipeline.clear, appearance: .outlineNeutral, onClick: { clear() })))
  }

  private func filters(_ view: PipelineView, shown: Int, total: Int) -> some View {
    PMFilterBar(
      isFiltered: Queries.isFiltered(view), onClear: { clear() },
      search: {
        PMSearchInput(
          value: view.query, onChange: { query in set { $0.query = query } },
          placeholder: Words.Pipeline.searchPlaceholder, size: .sm, ariaLabel: Words.Pipeline.search)
      },
      resultCount: PMFilterResultCount(shown: Double(shown), total: Double(total)),
      fold: .always,
      messages: PMFilterBarMessages(
        clear: Words.Pipeline.clear,
        resultCount: { count in Words.Pipeline.results(Int(count.shown), Int(count.total ?? count.shown)) },
        filters: Words.Pipeline.filters)
    ) {
      PMSelect(
        options: options(app.state.reps.map { ($0.id, $0.name) }), size: .sm,
        emptyOption: Words.Pipeline.anyOwner, value: view.ownerId,
        onChange: { owner in set { $0.ownerId = owner } }, ariaLabel: Words.Pipeline.owner)
      PMSelect(
        options: options(Region.allCases.map { ($0.rawValue, Words.region($0)) }), size: .sm,
        emptyOption: Words.Pipeline.anyRegion, value: view.region?.rawValue,
        onChange: { region in set { $0.region = region.flatMap(Region.init(rawValue:)) } },
        ariaLabel: Words.Pipeline.region)
      PMSelect(
        options: options([Closing.period, .overdue].map { ($0.rawValue, Words.Pipeline.closing($0)) }),
        size: .sm, emptyOption: Words.Pipeline.closing(.any),
        value: view.closing == .any ? nil : view.closing.rawValue,
        onChange: { closing in set { $0.closing = closing.flatMap(Closing.init(rawValue:)) ?? .any } },
        ariaLabel: Words.Pipeline.closing)
      PMSelect(
        options: options([(Health.attention.rawValue, Words.Pipeline.health(.attention))]),
        size: .sm, emptyOption: Words.Pipeline.health(.any),
        value: view.health == .any ? nil : view.health.rawValue,
        onChange: { health in set { $0.health = health.flatMap(Health.init(rawValue:)) ?? .any } },
        ariaLabel: Words.Pipeline.health)
    }
  }

  // MARK: The board

  private func board(_ deals: [Deal]) -> some View {
    let stage = app.state.pipeline.stage.isOpen ? app.state.pipeline.stage : .lead
    return PMTabs(
      tabs: Stage.open.map { option in
        PMTabDescriptor(
          value: option.rawValue, label: Words.stage(option),
          count: Double(deals.filter { $0.stage == option }.count))
      },
      value: stage.rawValue,
      onChange: { value in
        guard let chosen = Stage(rawValue: value) else { return }
        app.dispatch(.pipeline { $0.stage = chosen })
      }
    ) {
      ForEach(Stage.open, id: \.self) { option in
        PMTabs.Content(value: option.rawValue) {
          column(option, deals.filter { $0.stage == option })
        }
      }
    }
  }

  /// One stage of the board: its count and value, a way to start a deal in it, and its deals.
  private func column(_ stage: Stage, _ here: [Deal]) -> some View {
    PMStack(gap: .s4) {
      PMInline(gap: .s2, align: .center, justify: .between) {
        PMText(
          Words.Pipeline.column(Words.stage(stage), here.count, Format.short(here.reduce(0) { $0 + $1.value })),
          size: .sm, tone: .secondary)
        PMButton(
          label: Words.Pipeline.addTo(Words.stage(stage)), appearance: .ghostNeutral, size: .sm,
          icon: .add, iconOnly: true,
          onClick: { app.overlay = .form(dealId: nil, stage: stage) })
      }
      if here.isEmpty {
        PMText(Words.Pipeline.columnEmpty(Words.stage(stage)), tone: .secondary)
      } else {
        ForEach(here) { deal in DealCard(deal: deal) }
      }
    }
  }

  // MARK: The list

  private func table(_ sorted: [Deal]) -> some View {
    let today = app.today
    let pages = max(1, (sorted.count + Queries.pageSize - 1) / Queries.pageSize)
    let at = min(page, pages)
    let chosen = selection.filter { id in sorted.contains { $0.id == id } }
    let shown = Array(sorted.dropFirst((at - 1) * Queries.pageSize).prefix(Queries.pageSize))
    let state = app.state
    return PMDataTable(
      columns: [
        PMDataTableColumn(
          key: DealSort.deal.rawValue, header: Words.Pipeline.colDeal, value: { $0.name },
          sortable: true, width: .fill),
        PMDataTableColumn(
          key: DealSort.stage.rawValue, header: Words.Pipeline.colStage,
          value: { Words.stage($0.stage) }, cell: { AnyView(StageBadge(stage: $0.stage)) },
          sortable: true, hideOrder: 4),
        PMDataTableColumn(
          key: DealSort.owner.rawValue, header: Words.Pipeline.colOwner,
          value: { state.person($0.ownerId)?.name ?? "" }, sortable: true, hideOrder: 2),
        PMDataTableColumn(
          key: DealSort.value.rawValue, header: Words.Pipeline.colValue,
          value: { Format.short($0.value) }, sortable: true, numeric: true),
        PMDataTableColumn(
          key: DealSort.close.rawValue, header: Words.Pipeline.colClose,
          value: { deal in
            deal.close < today ? Words.Pipeline.overdue(today - deal.close) : Format.dayShort(deal.close)
          },
          sortable: true, hideOrder: 3),
      ],
      data: shown, getRowId: { $0.id }, emptyState: nil, label: Words.Pipeline.tableLabel,
      sort: PMDataTableSort(key: sort.rawValue, direction: ascending ? .asc : .desc),
      onSortChange: { next in
        if let key = DealSort(rawValue: next.key) { sort = key }
        ascending = next.direction == .asc
        page = 1
      },
      selection: selection, onSelectionChange: { selection = $0 },
      getRowLabel: { Words.Pipeline.selectRow($0.name) }, getRowName: { $0.name },
      onRowClick: { app.router.open(.deal($0.id)) },
      bulkActions: {
        PMInline(gap: .s2, wrap: true) {
          PMMenu(
            trigger: {
              PMButton(
                label: Words.Pipeline.move, appearance: .outlineNeutral, size: .sm, icon: .next,
                trailingIcon: .down)
            },
            items: Stage.open.map { stage in
              .item(
                PMMenuItemEntry(
                  label: Words.stage(stage),
                  onSelect: {
                    app.move(chosen, to: stage)
                    selection = []
                  }))
            })
          PMButton(
            label: Words.Pipeline.delete, appearance: .outlineDanger, size: .sm, icon: .delete,
            onClick: {
              app.overlay = .remove(chosen)
              selection = []
            })
        }
      },
      pagination: {
        if pages > 1 {
          PMPagination(
            page: Double(at), pageCount: Double(pages), onPageChange: { page = Int($0) },
            label: Words.Pipeline.pages)
        }
      },
      messages: PMDataTableMessages(
        selected: { Words.Pipeline.selected(Int($0)) }, selectAll: Words.Pipeline.selectAll,
        selectRow: Words.Pipeline.selectAll))
  }
}

/// A deal on the board: its value, owner, close and category, and a menu of what can be done to it.
struct DealCard: View {
  @Environment(AppModel.self) private var app
  let deal: Deal

  var body: some View {
    let today = app.today
    let open = { app.router.open(.deal(deal.id)) }
    PMCard(
      title: deal.name,
      trailing: {
        PMMenu(
          trigger: {
            PMButton(
              label: Words.Pipeline.actionsFor(deal.name), appearance: .ghostNeutral, size: .sm,
              icon: .overflow, iconOnly: true)
          },
          items: app.dealEntries(deal, open: open), align: .end)
      },
      size: .sm, href: "deal:\(deal.id)",
      // The covering link has no text of its own: the deal's name says where it goes.
      label: deal.name, onNavigate: { _ in open() }
    ) {
      PMStack(gap: .s2) {
        PMInline(gap: .s2, align: .center, justify: .between) {
          PMText(Format.money(deal.value))
          if let owner = app.state.person(deal.ownerId) {
            PMText(owner.name, size: .sm, tone: .secondary)
          }
        }
        PMInline(gap: .s2, align: .center, wrap: true) {
          if deal.close < today {
            PMBadge(Words.Pipeline.overdue(today - deal.close), tone: .danger)
          } else {
            PMText(
              Words.Pipeline.closes(Words.Common.fromToday(deal.close - today)), size: .sm,
              tone: .secondary)
          }
          ForecastBadge(forecast: deal.forecast)
        }
      }
    }
  }
}
