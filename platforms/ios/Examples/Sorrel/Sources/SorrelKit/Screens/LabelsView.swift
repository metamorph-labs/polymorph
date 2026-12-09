// Emitted from a screen spec (`polymorph-screen/1`): `LabelsView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `LabelsView` shows. `loadStatus` says which of the four load states it is in.
struct LabelsModel {
  var loadStatus: PMLoadStatus
  var words: LabelsWords
  var rows: [LabelRow]
  var emptyState: PMEmptyStateProps
}

/// The code the app supplies to `LabelsView`, one closure per action.
struct LabelsActions {
  let onOpen: @MainActor (String) -> Void
  let onAdd: @MainActor () -> Void
  /// Loads the screen again after it failed.
  let onRetry: @MainActor () -> Void
}

/// Every label, with how many conversations carry it; a label opens to be renamed, recoloured or
/// deleted.
@MainActor
struct LabelsView: View {
  let model: LabelsModel
  let actions: LabelsActions

  var body: some View {
    PMListPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: model.words.title,
        emptyState: model.emptyState,
        description: model.words.description,
        actions: AnyView(
          PMButton(
            props: .init(
              label: model.words.add,
              appearance: .solidAccent,
              icon: .add,
              onClick: actions.onAdd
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
                      description: row.count,
                      meta: row.tone,
                      onSelect: { actions.onOpen(row.id) },
                      leading: AnyView(PMIcon(props: .init(name: .tag)))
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

extension LabelsActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onOpen: { _ in },
    onAdd: {},
    onRetry: {}
  )
}
