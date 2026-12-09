// Emitted from a screen spec (`polymorph-screen/1`): `FiltersView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `FiltersView` shows. `loadStatus` says which of the four load states it is in.
struct FiltersModel {
  var loadStatus: PMLoadStatus
  var words: FiltersWords
  var rows: [FilterRow]
  var emptyState: PMEmptyStateProps
  var hasFilters: Bool
}

/// The code the app supplies to `FiltersView`, one closure per action.
struct FiltersActions {
  let onOpen: @MainActor (String) -> Void
  let onAdd: @MainActor () -> Void
  let onRun: @MainActor () -> Void
  /// Loads the screen again after it failed.
  let onRetry: @MainActor () -> Void
}

/// Every filter, what it looks for and what it does; a filter opens to be changed, turned off or
/// deleted, and all of them can sort the inbox now.
@MainActor
struct FiltersView: View {
  let model: FiltersModel
  let actions: FiltersActions

  var body: some View {
    PMListPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: model.words.title,
        emptyState: model.emptyState,
        description: model.words.description,
        actions: AnyView(
          PMInline(
            props: .init(
              gap: .s2,
              wrap: true,
              children: AnyView(
                Group {
                  PMButton(
                    props: .init(
                      label: model.words.add,
                      appearance: .solidAccent,
                      icon: .add,
                      onClick: actions.onAdd
                    )
                  )
                  if model.hasFilters {
                    PMButton(
                      props: .init(
                        label: model.words.run,
                        appearance: .outlineNeutral,
                        icon: .run,
                        onClick: actions.onRun
                      )
                    )
                  }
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
                ForEach(model.rows, id: \.id) { row in
                  PMList.Item(
                    props: .init(
                      title: row.name,
                      description: row.line,
                      meta: row.state,
                      onSelect: { actions.onOpen(row.id) },
                      leading: AnyView(PMIcon(props: .init(name: .filter)))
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

extension FiltersActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onOpen: { _ in },
    onAdd: {},
    onRun: {},
    onRetry: {}
  )
}
