// Emitted from a screen spec (`polymorph-screen/1`): `InboxView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `InboxView` shows. `loadStatus` says which of the four load states it is in.
struct InboxModel {
  var loadStatus: PMLoadStatus
  /// Already filtered and sorted.
  var tickets: [Ticket]
  /// The queue's four numbers, derived by the container from the whole collection rather than from
  /// the filtered view — which is why the band outlives the empty story.
  var summary: QueueStats
  /// Cell renderers are code, so they arrive as an input.
  var columns: [PMDataTableColumn<Ticket>]
  var sort: PMDataTableSort
  var isFiltered: Bool
  var resultCount: PMFilterResultCount
  var query: String
  var status: String?
  var statusOptions: [PMSelectOptionEntry]
  var priority: String?
  var priorityOptions: [PMSelectOptionEntry]
  var emptyState: PMEmptyStateProps
}

/// The code the app supplies to `InboxView`, one closure per action.
struct InboxActions {
  let onSortChange: @MainActor (PMDataTableSort) -> Void
  let getRowId: @MainActor (Ticket) -> String
  let onRowClick: @MainActor (Ticket) -> Void
  let onNewTicket: @MainActor () -> Void
  /// Loads the queue again after a load failed.
  let onRetry: @MainActor () -> Void
  let onClearFilters: @MainActor () -> Void
  let onQueryChange: @MainActor (String) -> Void
  let onStatusChange: @MainActor (String?) -> Void
  let onPriorityChange: @MainActor (String?) -> Void
}

/// Relay's ticket queue — a filtered, sortable table under a page header.
@MainActor
struct InboxView: View {
  let model: InboxModel
  let actions: InboxActions

  var body: some View {
    PMListPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: "Inbox",
        emptyState: PMEmptyStateProps(
          title: "No tickets match these filters",
          icon: .search,
          description: "Every conversation is still here — the filters are hiding them.",
          secondaryAction: AnyView(
            PMButton(
              props: .init(
                label: "Clear filters",
                appearance: .ghostNeutral,
                onClick: actions.onClearFilters
              )
            )
          )
        ),
        actions: AnyView(
          PMButton(props: .init(label: "New ticket", icon: .add, onClick: actions.onNewTicket))
        ),
        summary: AnyView(
          PMGrid(
            props: .init(
              columns: .columns4,
              gap: .s6,
              children: AnyView(
                Group {
                  PMCard(
                    props: .init(
                      children: AnyView(
                        PMStat(
                          props: .init(
                            label: model.summary.open.label,
                            value: model.summary.open.value,
                            trend: model.summary.open.trend,
                            footer: model.summary.open.footer
                          )
                        )
                      )
                    )
                  )
                  PMCard(
                    props: .init(
                      children: AnyView(
                        PMStat(
                          props: .init(
                            label: model.summary.urgent.label,
                            value: model.summary.urgent.value,
                            trend: model.summary.urgent.trend,
                            footer: model.summary.urgent.footer
                          )
                        )
                      )
                    )
                  )
                  PMCard(
                    props: .init(
                      children: AnyView(
                        PMStat(
                          props: .init(
                            label: model.summary.response.label,
                            value: model.summary.response.value,
                            trend: model.summary.response.trend,
                            footer: model.summary.response.footer
                          )
                        )
                      )
                    )
                  )
                  PMCard(
                    props: .init(
                      children: AnyView(
                        PMStat(
                          props: .init(
                            label: model.summary.solved.label,
                            value: model.summary.solved.value,
                            trend: model.summary.solved.trend,
                            footer: model.summary.solved.footer
                          )
                        )
                      )
                    )
                  )
                }
              )
            )
          )
        ),
        filters: AnyView(
          PMFilterBar(
            props: .init(
              isFiltered: model.isFiltered,
              onClear: actions.onClearFilters,
              search: AnyView(
                PMSearchInput(
                  props: .init(
                    value: model.query,
                    onChange: actions.onQueryChange,
                    placeholder: "Search tickets…",
                    size: .sm,
                    ariaLabel: "Search tickets"
                  )
                )
              ),
              resultCount: model.resultCount,
              children: AnyView(
                Group {
                  PMSelect(
                    props: .init(
                      options: model.statusOptions,
                      size: .sm,
                      emptyOption: "Any status",
                      value: .some(model.status),
                      onChange: actions.onStatusChange,
                      ariaLabel: "Filter by status"
                    )
                  )
                  PMSelect(
                    props: .init(
                      options: model.priorityOptions,
                      size: .sm,
                      emptyOption: "Any priority",
                      value: .some(model.priority),
                      onChange: actions.onPriorityChange,
                      ariaLabel: "Filter by priority"
                    )
                  )
                }
              )
            )
          )
        ),
        children: AnyView(
          // Rung 2, declared: A queue is scanned rather than read, so more rows in the same
          // viewport is worth more here than the breathing room the rest of the product gets.
          // Nothing new is invented: this is the same theme in its compact variant, applied to a
          // region.
          PMDensityScope(
            props: .init(
              value: .compact,
              as: .section,
              children: AnyView(
                PMDataTable(
                  props: .init(
                    columns: model.columns,
                    data: model.tickets,
                    getRowId: actions.getRowId,
                    emptyState: model.emptyState,
                    label: "Tickets",
                    sort: model.sort,
                    onSortChange: actions.onSortChange,
                    onRowClick: actions.onRowClick,
                    stickyHeader: true
                  )
                )
              )
            )
          )
        )
      )
    )
  }
}

extension InboxActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onSortChange: { _ in },
    getRowId: { _ in "" },
    onRowClick: { _ in },
    onNewTicket: {},
    onRetry: {},
    onClearFilters: {},
    onQueryChange: { _ in },
    onStatusChange: { _ in },
    onPriorityChange: { _ in }
  )
}
