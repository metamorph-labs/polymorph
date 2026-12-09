// Emitted from a screen spec (`polymorph-screen/1`): `ArtifactsView`, for iOS. The view is the
// spec's tree and nothing more: it holds no state, calls nothing asynchronous and navigates
// nowhere. The app renders it from a store that owns the model, its tasks and its router, and
// supplies the actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `ArtifactsView` shows. `loadStatus` says which of the four load states it is in.
struct ArtifactsModel {
  var loadStatus: PMLoadStatus
  var words: ArtifactsWords
  var refreshing: Bool
  var emptyState: PMEmptyStateProps
  var isFiltered: Bool
  var resultCount: PMFilterResultCount
  var filterMessages: PMFilterBarMessages
  var kindOptions: [PMSelectOptionEntry]
  var kind: String
  var projectOptions: [PMSelectOptionEntry]
  var project: String
  var orderOptions: [PMSelectOptionEntry]
  var order: String
  /// Each artifact with its kind, its project and its versions.
  var artifacts: [ArtifactRow]
}

/// The code the app supplies to `ArtifactsView`, one closure per action.
struct ArtifactsActions {
  let onRetry: @MainActor () -> Void
  let onRefresh: @MainActor () -> Void
  let onClearFilters: @MainActor () -> Void
  let onKindChange: @MainActor (String?) -> Void
  let onProjectChange: @MainActor (String?) -> Void
  let onOrderChange: @MainActor (String?) -> Void
  let onOpen: @MainActor (String) -> Void
}

/// Everything Fern or the person wrote, from every project, filtered by kind and project and put in
/// an order, each opening its versions.
@MainActor
struct ArtifactsView: View {
  let model: ArtifactsModel
  let actions: ArtifactsActions

  var body: some View {
    PMListPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: model.words.title,
        emptyState: model.emptyState,
        description: model.words.description,
        onRefresh: actions.onRefresh,
        refreshing: model.refreshing,
        filters: AnyView(
          PMFilterBar(
            props: .init(
              isFiltered: model.isFiltered,
              onClear: actions.onClearFilters,
              resultCount: model.resultCount,
              fold: .narrow,
              messages: model.filterMessages,
              children: AnyView(
                Group {
                  PMSelect(
                    props: .init(
                      options: model.kindOptions,
                      value: model.kind,
                      onChange: actions.onKindChange,
                      ariaLabel: model.words.kind
                    )
                  )
                  PMSelect(
                    props: .init(
                      options: model.projectOptions,
                      value: model.project,
                      onChange: actions.onProjectChange,
                      ariaLabel: model.words.project
                    )
                  )
                  PMSelect(
                    props: .init(
                      options: model.orderOptions,
                      value: model.order,
                      onChange: actions.onOrderChange,
                      ariaLabel: model.words.order
                    )
                  )
                }
              )
            )
          )
        ),
        children: AnyView(
          PMList(
            props: .init(
              label: model.words.list,
              children: AnyView(
                ForEach(model.artifacts, id: \.id) { artifact in
                  PMList.Item(
                    props: .init(
                      title: artifact.title,
                      description: artifact.detail,
                      meta: artifact.meta,
                      onSelect: { actions.onOpen(artifact.id) },
                      leading: AnyView(PMIcon(props: .init(name: artifact.icon)))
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

extension ArtifactsActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onRetry: {},
    onRefresh: {},
    onClearFilters: {},
    onKindChange: { _ in },
    onProjectChange: { _ in },
    onOrderChange: { _ in },
    onOpen: { _ in }
  )
}
