// Emitted from a screen spec (`polymorph-screen/1`): `DeploysView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `DeploysView` shows. `loadStatus` says which of the four load states it is in.
struct DeploysModel {
  var loadStatus: PMLoadStatus
  /// The screen's words.
  var words: DeploysWords
  var description: String
  var query: String
  var service: String?
  var services: [PMSelectOptionEntry]
  var status: String?
  var statuses: [PMSelectOptionEntry]
  var filtered: Bool
  var resultCount: PMFilterResultCount
  /// The deploys on the page shown.
  var rows: [DeployRow]
  var page: Double
  var pageCount: Double
  var paged: Bool
  var emptyState: PMEmptyStateProps
  var refreshing: Bool
}

/// The code the app supplies to `DeploysView`, one closure per action.
struct DeploysActions {
  let onQueryChange: @MainActor (String) -> Void
  let onServiceChange: @MainActor (String?) -> Void
  let onStatusChange: @MainActor (String?) -> Void
  let onClear: @MainActor () -> Void
  /// How many deploys the filters leave, in words.
  let results: @MainActor (PMFilterResultCount) -> String
  let onPageChange: @MainActor (Double) -> Void
  let onOpen: @MainActor (String) -> Void
  let onStart: @MainActor () -> Void
  let onRefresh: @MainActor () -> Void
  /// Loads the screen again after it failed.
  let onRetry: @MainActor () -> Void
}

/// Every deploy to the environment shown, newest first, found by text and narrowed by service and
/// status, a page at a time.
@MainActor
struct DeploysView: View {
  let model: DeploysModel
  let actions: DeploysActions

  var body: some View {
    PMListPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: model.words.title,
        emptyState: model.emptyState,
        description: model.description,
        actions: AnyView(
          PMButton(
            props: .init(
              label: model.words.start,
              appearance: .solidAccent,
              icon: .delivery,
              onClick: actions.onStart
            )
          )
        ),
        onRefresh: actions.onRefresh,
        refreshing: model.refreshing,
        filters: AnyView(
          PMFilterBar(
            props: .init(
              isFiltered: model.filtered,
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
              messages: PMFilterBarMessages(clear: model.words.clear, resultCount: actions.results),
              children: AnyView(
                Group {
                  PMSelect(
                    props: .init(
                      options: model.services,
                      size: .sm,
                      emptyOption: model.words.anyService,
                      value: model.service,
                      onChange: actions.onServiceChange,
                      ariaLabel: model.words.service
                    )
                  )
                  PMSelect(
                    props: .init(
                      options: model.statuses,
                      size: .sm,
                      emptyOption: model.words.anyStatus,
                      value: model.status,
                      onChange: actions.onStatusChange,
                      ariaLabel: model.words.status
                    )
                  )
                }
              )
            )
          )
        ),
        children: AnyView(
          PMStack(
            props: .init(
              gap: .s4,
              children: AnyView(
                Group {
                  PMList(
                    props: .init(
                      label: model.words.list,
                      children: AnyView(
                        ForEach(model.rows, id: \.id) { row in
                          PMList.Item(
                            props: .init(
                              title: row.title,
                              description: row.line,
                              onSelect: { actions.onOpen(row.id) },
                              trailing: row.active
                                ? AnyView(
                                  PMProgress(
                                    props: .init(
                                      value: row.percent,
                                      label: row.progress,
                                      shape: .ring
                                    )
                                  )
                                )
                                : !row.active
                                ? AnyView(
                                  PMBadge(props: .init(tone: row.tone, children: row.status))
                                )
                                : nil
                            )
                          )
                        }
                      )
                    )
                  )
                  if model.paged {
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

extension DeploysActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onQueryChange: { _ in },
    onServiceChange: { _ in },
    onStatusChange: { _ in },
    onClear: {},
    results: { _ in "" },
    onPageChange: { _ in },
    onOpen: { _ in },
    onStart: {},
    onRefresh: {},
    onRetry: {}
  )
}
