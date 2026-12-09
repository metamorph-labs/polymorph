// Emitted from a screen spec (`polymorph-screen/1`): `AccountsView`, for iOS. The view is the
// spec's tree and nothing more: it holds no state, calls nothing asynchronous and navigates
// nowhere. The app renders it from a store that owns the model, its tasks and its router, and
// supplies the actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `AccountsView` shows. `loadStatus` says which of the four load states it is in.
struct AccountsModel {
  var loadStatus: PMLoadStatus
  /// The page's words.
  var words: AccountsWords
  /// How many accounts Ferrule has.
  var description: String
  /// Whether the list is narrowed to the accounts behind a mark.
  var drilled: Bool
  /// How many accounts are behind the mark.
  var drillTitle: String
  /// Which number the mark is.
  var drillBody: String
  var query: String
  var segmentOptions: [PMSelectOptionEntry]
  /// The segment kept, or every account.
  var segment: String?
  var planOptions: [PMSelectOptionEntry]
  /// The plan kept, or every plan.
  var plan: String?
  var isFiltered: Bool
  var resultCount: PMFilterResultCount
  var filterMessages: PMFilterBarMessages
  /// Nothing the filters keep, with the way to clear them, or no account at all.
  var emptyState: PMEmptyStateProps
  /// The page of accounts shown, in order.
  var rows: [AccountsRow]
  /// The name with the plan and the country, the monthly revenue, and the day it signed up.
  var columns: [PMDataTableColumn<AccountsRow>]
  var sort: PMDataTableSort
  /// Whether the accounts kept fill more than one page.
  var paged: Bool
  var page: Double
  var pageCount: Double
}

/// The code the app supplies to `AccountsView`, one closure per action.
struct AccountsActions {
  /// Loads the accounts again after a failure.
  let onRetry: @MainActor () -> Void
  let onQueryChange: @MainActor (String) -> Void
  let onSegmentChange: @MainActor (String?) -> Void
  let onPlanChange: @MainActor (String?) -> Void
  /// Clears the search and both filters, and goes back to the first page.
  let onClear: @MainActor () -> Void
  let getRowId: @MainActor (AccountsRow) -> String
  let getRowName: @MainActor (AccountsRow) -> String
  /// Opens the account.
  let onRowClick: @MainActor (AccountsRow) -> Void
  let onSortChange: @MainActor (PMDataTableSort) -> Void
  let onPageChange: @MainActor (Double) -> Void
}

/// The accounts behind the numbers: every account, or the ones behind a mark someone chose on a
/// chart, found by name or id, narrowed by segment and plan, sorted and paged. A row opens the
/// account.
@MainActor
struct AccountsView: View {
  let model: AccountsModel
  let actions: AccountsActions

  var body: some View {
    PMListPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: model.words.title,
        emptyState: model.emptyState,
        description: model.description,
        summary: model.drilled
          ? AnyView(
            PMAlert(
              props: .init(
                tone: .info,
                title: model.drillTitle,
                children: AnyView(Text(verbatim: model.drillBody))
              )
            )
          )
          : nil,
        filters: AnyView(
          PMFilterBar(
            props: .init(
              isFiltered: model.isFiltered,
              onClear: actions.onClear,
              search: AnyView(
                PMSearchInput(
                  props: .init(
                    value: model.query,
                    onChange: actions.onQueryChange,
                    placeholder: model.words.searchPlaceholder,
                    size: .sm,
                    ariaLabel: model.words.search
                  )
                )
              ),
              resultCount: model.resultCount,
              fold: .narrow,
              messages: model.filterMessages,
              children: AnyView(
                Group {
                  PMSelect(
                    props: .init(
                      options: model.segmentOptions,
                      size: .sm,
                      emptyOption: model.words.everyone,
                      value: model.segment,
                      onChange: actions.onSegmentChange,
                      ariaLabel: model.words.segment
                    )
                  )
                  PMSelect(
                    props: .init(
                      options: model.planOptions,
                      size: .sm,
                      emptyOption: model.words.anyPlan,
                      value: model.plan,
                      onChange: actions.onPlanChange,
                      ariaLabel: model.words.plan
                    )
                  )
                }
              )
            )
          )
        ),
        children: AnyView(
          PMDataTable(
            props: .init(
              columns: model.columns,
              data: model.rows,
              getRowId: actions.getRowId,
              emptyState: nil,
              label: model.words.list,
              sort: model.sort,
              onSortChange: actions.onSortChange,
              getRowName: actions.getRowName,
              onRowClick: actions.onRowClick,
              pagination: model.paged
                ? AnyView(
                  PMPagination(
                    props: .init(
                      page: model.page,
                      pageCount: model.pageCount,
                      onPageChange: actions.onPageChange,
                      label: model.words.pages
                    )
                  )
                )
                : nil
            )
          )
        )
      )
    )
  }
}

extension AccountsActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onRetry: {},
    onQueryChange: { _ in },
    onSegmentChange: { _ in },
    onPlanChange: { _ in },
    onClear: {},
    getRowId: { _ in "" },
    getRowName: { _ in "" },
    onRowClick: { _ in },
    onSortChange: { _ in },
    onPageChange: { _ in }
  )
}
