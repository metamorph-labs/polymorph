// Emitted from a screen spec (`polymorph-screen/1`): `AnnotationsView`, for iOS. The view is the
// spec's tree and nothing more: it holds no state, calls nothing asynchronous and navigates
// nowhere. The app renders it from a store that owns the model, its tasks and its router, and
// supplies the actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `AnnotationsView` shows. `loadStatus` says which of the four load states it is in.
struct AnnotationsModel {
  var loadStatus: PMLoadStatus
  /// The page's words.
  var words: AnnotationsWords
  var kindOptions: [PMSelectOptionEntry]
  /// The kind kept, or every kind.
  var kind: String?
  var isFiltered: Bool
  var resultCount: PMFilterResultCount
  var filterMessages: PMFilterBarMessages
  /// No date is annotated, or none of the kind kept.
  var emptyState: PMEmptyStateProps
  /// The annotations kept, newest first.
  var rows: [AnnotationRow]
  var deleteOpen: Bool
  /// Names the annotation about to be deleted.
  var deleteTitle: String
}

/// The code the app supplies to `AnnotationsView`, one closure per action.
struct AnnotationsActions {
  /// Loads the page again after a failure.
  let onRetry: @MainActor () -> Void
  /// Presents the sheet for a new annotation.
  let onNew: @MainActor () -> Void
  let onKindChange: @MainActor (String?) -> Void
  let onClear: @MainActor () -> Void
  /// Presents the annotation to change it.
  let onEdit: @MainActor (String) -> Void
  let onDeleteOpenChange: @MainActor (Bool) -> Void
  /// Deletes it, with Undo.
  let onDelete: @MainActor () -> Void
}

/// The dates the team has annotated, newest first and narrowed by kind, each with its kind's icon,
/// its words and its date. A row opens it to change it; its menu also opens a daily trend of the
/// sixty days around it, or deletes it after a question.
@MainActor
struct AnnotationsView: View {
  let model: AnnotationsModel
  let actions: AnnotationsActions

  var body: some View {
    PMListPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: model.words.title,
        emptyState: model.emptyState,
        description: model.words.description,
        actions: AnyView(
          PMButton(props: .init(label: model.words.new, icon: .add, onClick: actions.onNew))
        ),
        filters: AnyView(
          PMFilterBar(
            props: .init(
              isFiltered: model.isFiltered,
              onClear: actions.onClear,
              resultCount: model.resultCount,
              messages: model.filterMessages,
              children: AnyView(
                PMSelect(
                  props: .init(
                    options: model.kindOptions,
                    emptyOption: model.words.anyKind,
                    value: model.kind,
                    onChange: actions.onKindChange,
                    ariaLabel: model.words.kind
                  )
                )
              )
            )
          )
        ),
        children: AnyView(
          Group {
            PMList(
              props: .init(
                label: model.words.table,
                children: AnyView(
                  ForEach(model.rows, id: \.id) { row in
                    PMList.Item(
                      props: .init(
                        title: row.label,
                        description: row.date,
                        meta: row.kind,
                        onSelect: { actions.onEdit(row.id) },
                        leading: AnyView(PMIcon(props: .init(name: row.icon))),
                        trailing: AnyView(
                          PMMenu(
                            props: .init(
                              trigger: AnyView(
                                PMButton(
                                  props: .init(
                                    label: row.menuLabel,
                                    appearance: .ghostNeutral,
                                    size: .sm,
                                    icon: .overflow,
                                    iconOnly: true
                                  )
                                )
                              ),
                              items: row.menu,
                              align: .end
                            )
                          )
                        )
                      )
                    )
                  }
                )
              )
            )
            PMConfirmDialog(
              props: .init(
                title: model.deleteTitle,
                confirmLabel: model.words.deleteConfirm,
                onConfirm: actions.onDelete,
                description: model.words.deleteBody,
                tone: .danger,
                cancelLabel: model.words.cancel,
                open: model.deleteOpen,
                onOpenChange: actions.onDeleteOpenChange
              )
            )
          }
        )
      )
    )
  }
}

extension AnnotationsActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onRetry: {},
    onNew: {},
    onKindChange: { _ in },
    onClear: {},
    onEdit: { _ in },
    onDeleteOpenChange: { _ in },
    onDelete: {}
  )
}
