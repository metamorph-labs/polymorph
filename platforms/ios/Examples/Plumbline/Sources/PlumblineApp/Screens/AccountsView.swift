// Emitted from a screen spec (`polymorph-screen/1`): `AccountsView`, for iOS. The view is the
// spec's tree and nothing more: it holds no state, calls nothing asynchronous and navigates
// nowhere. The app renders it from a store that owns the model, its tasks and its router, and
// supplies the actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `AccountsView` shows. `loadStatus` says which of the four load states it is in.
struct AccountsModel {
  var loadStatus: PMLoadStatus
  /// The screen's words, from `Words.Accounts`.
  var words: AccountsWords
  /// How many accounts there are.
  var description: String
  var refreshing: Bool
  var query: String
  var regionOptions: [PMSelectOptionEntry]
  var region: String?
  var industryOptions: [PMSelectOptionEntry]
  var industry: String?
  var ownerOptions: [PMSelectOptionEntry]
  var owner: String?
  var sortOptions: [PMSelectOptionEntry]
  var sort: String
  var isFiltered: Bool
  var resultCount: PMFilterResultCount
  var filterMessages: PMFilterBarMessages
  /// Nothing matches, with a way to clear the filters.
  var emptyState: PMEmptyStateProps
  /// The page of accounts shown.
  var rows: [AccountItem]
  var page: Double
  var pageCount: Double
  var hasPages: Bool
}

/// The code the app supplies to `AccountsView`, one closure per action.
struct AccountsActions {
  let onRetry: @MainActor () -> Void
  let onRefresh: @MainActor () -> Void
  let onQueryChange: @MainActor (String) -> Void
  let onRegionChange: @MainActor (String?) -> Void
  let onIndustryChange: @MainActor (String?) -> Void
  let onOwnerChange: @MainActor (String?) -> Void
  let onSortChange: @MainActor (String?) -> Void
  let onClear: @MainActor () -> Void
  let onOpen: @MainActor (String) -> Void
  let onPageChange: @MainActor (Double) -> Void
}

/// Every account Corvane sells to, with what is open and what has been won, found by name or city
/// and narrowed by region, industry and owner, a page at a time.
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
        onRefresh: actions.onRefresh,
        refreshing: model.refreshing,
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
              fold: .always,
              messages: model.filterMessages,
              children: AnyView(
                Group {
                  PMSelect(
                    props: .init(
                      options: model.regionOptions,
                      size: .sm,
                      emptyOption: model.words.anyRegion,
                      value: model.region,
                      onChange: actions.onRegionChange,
                      ariaLabel: model.words.region
                    )
                  )
                  PMSelect(
                    props: .init(
                      options: model.industryOptions,
                      size: .sm,
                      emptyOption: model.words.anyIndustry,
                      value: model.industry,
                      onChange: actions.onIndustryChange,
                      ariaLabel: model.words.industry
                    )
                  )
                  PMSelect(
                    props: .init(
                      options: model.ownerOptions,
                      size: .sm,
                      emptyOption: model.words.anyOwner,
                      value: model.owner,
                      onChange: actions.onOwnerChange,
                      ariaLabel: model.words.owner
                    )
                  )
                  PMSelect(
                    props: .init(
                      options: model.sortOptions,
                      size: .sm,
                      value: model.sort,
                      onChange: actions.onSortChange,
                      ariaLabel: model.words.sort
                    )
                  )
                }
              )
            )
          )
        ),
        body: .bare,
        children: AnyView(
          PMStack(
            props: .init(
              gap: .s5,
              children: AnyView(
                Group {
                  PMList(
                    props: .init(
                      label: model.words.list,
                      children: AnyView(
                        ForEach(model.rows, id: \.id) { row in
                          PMList.Item(
                            props: .init(
                              title: row.name,
                              description: row.detail,
                              meta: row.pipeline,
                              onSelect: { actions.onOpen(row.id) }
                            )
                          )
                        }
                      )
                    )
                  )
                  if model.hasPages {
                    PMPagination(
                      props: .init(
                        page: model.page,
                        pageCount: model.pageCount,
                        onPageChange: actions.onPageChange,
                        label: model.words.pages
                      )
                    )
                  }
                }
              )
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
    onRefresh: {},
    onQueryChange: { _ in },
    onRegionChange: { _ in },
    onIndustryChange: { _ in },
    onOwnerChange: { _ in },
    onSortChange: { _ in },
    onClear: {},
    onOpen: { _ in },
    onPageChange: { _ in }
  )
}
