// Emitted from a screen spec (`polymorph-screen/1`): `ChangesView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `ChangesView` shows. `loadStatus` says which of the four load states it is in.
struct ChangesModel {
  var loadStatus: PMLoadStatus
  /// The kind of change shown, or every kind.
  var kind: String?
  var kindOptions: [PMSelectOptionEntry]
  var space: String?
  var spaceOptions: [PMSelectOptionEntry]
  var person: String?
  var personOptions: [PMSelectOptionEntry]
  var isFiltered: Bool
  var resultCount: PMFilterResultCount
  /// One page of changes.
  var rows: [ChangeRow]
  var page: Double
  var pageCount: Double
  var emptyState: PMEmptyStateProps
  var refreshing: Bool
}

/// The code the app supplies to `ChangesView`, one closure per action.
struct ChangesActions {
  let onKindChange: @MainActor (String?) -> Void
  let onSpaceChange: @MainActor (String?) -> Void
  let onPersonChange: @MainActor (String?) -> Void
  let onClearFilters: @MainActor () -> Void
  /// Opens the change: the page, or the version an edit published.
  let onOpen: @MainActor (String) -> Void
  let onPageChange: @MainActor (Double) -> Void
  let onRetry: @MainActor () -> Void
  let onRefresh: @MainActor () -> Void
}

/// Every page written, edited and commented on, newest first, narrowed by kind, space and person, a
/// page of changes at a time.
@MainActor
struct ChangesView: View {
  let model: ChangesModel
  let actions: ChangesActions

  var body: some View {
    PMListPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: "Recent changes",
        emptyState: model.emptyState,
        description: "Every page written, edited and commented on, newest first.",
        onRefresh: actions.onRefresh,
        refreshing: model.refreshing,
        refreshLabel: "Check for changes",
        filters: AnyView(
          PMFilterBar(
            props: .init(
              isFiltered: model.isFiltered,
              onClear: actions.onClearFilters,
              resultCount: model.resultCount,
              fold: .narrow,
              children: AnyView(
                Group {
                  PMSelect(
                    props: .init(
                      options: model.kindOptions,
                      value: model.kind,
                      onChange: actions.onKindChange,
                      ariaLabel: "Kind of change"
                    )
                  )
                  PMSelect(
                    props: .init(
                      options: model.spaceOptions,
                      value: model.space,
                      onChange: actions.onSpaceChange,
                      ariaLabel: "Space"
                    )
                  )
                  PMSelect(
                    props: .init(
                      options: model.personOptions,
                      value: model.person,
                      onChange: actions.onPersonChange,
                      ariaLabel: "Person"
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
              gap: .s5,
              children: AnyView(
                Group {
                  PMList(
                    props: .init(
                      label: "What changed in the wiki",
                      children: AnyView(
                        ForEach(model.rows, id: \.id) { row in
                          PMList.Item(
                            props: .init(
                              title: row.title,
                              description: row.description,
                              meta: row.meta,
                              onSelect: { actions.onOpen(row.id) },
                              leading: AnyView(PMAvatar(props: .init(name: row.person, size: .sm)))
                            )
                          )
                        }
                      )
                    )
                  )
                  PMPagination(
                    props: .init(
                      page: model.page,
                      pageCount: model.pageCount,
                      onPageChange: actions.onPageChange,
                      label: "Pages of changes"
                    )
                  )
                }
              )
            )
          )
        )
      )
    )
  }
}

extension ChangesActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onKindChange: { _ in },
    onSpaceChange: { _ in },
    onPersonChange: { _ in },
    onClearFilters: {},
    onOpen: { _ in },
    onPageChange: { _ in },
    onRetry: {},
    onRefresh: {}
  )
}
