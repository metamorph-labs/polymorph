// Emitted from a screen spec (`polymorph-screen/1`): `SegmentsView`, for iOS. The view is the
// spec's tree and nothing more: it holds no state, calls nothing asynchronous and navigates
// nowhere. The app renders it from a store that owns the model, its tasks and its router, and
// supplies the actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `SegmentsView` shows. `loadStatus` says which of the four load states it is in.
struct SegmentsModel {
  var loadStatus: PMLoadStatus
  /// The page's words.
  var words: SegmentsWords
  /// No segments yet, with the way to make one.
  var emptyState: PMEmptyStateProps
  /// Every segment, in the order they were made.
  var rows: [SegmentRow]
  var deleteOpen: Bool
  /// Names the segment about to be deleted.
  var deleteTitle: String
  /// Whether saved reports use it, and what they count once it is gone.
  var deleteBody: String
}

/// The code the app supplies to `SegmentsView`, one closure per action.
struct SegmentsActions {
  /// Loads the page again after a failure.
  let onRetry: @MainActor () -> Void
  /// Presents the form for a new segment.
  let onNew: @MainActor () -> Void
  /// Presents the segment's rules.
  let onOpen: @MainActor (String) -> Void
  let onDeleteOpenChange: @MainActor (Bool) -> Void
  /// Deletes it, with Undo.
  let onDelete: @MainActor () -> Void
}

/// Every segment, with what it is for and its share of all accounts as a Meter. A row opens its
/// rules; its menu opens its accounts, starts a trend over it, or deletes it after a question.
@MainActor
struct SegmentsView: View {
  let model: SegmentsModel
  let actions: SegmentsActions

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
        children: AnyView(
          Group {
            PMList(
              props: .init(
                label: model.words.table,
                children: AnyView(
                  ForEach(model.rows, id: \.id) { row in
                    PMStack(
                      props: .init(
                        gap: .s0,
                        children: AnyView(
                          Group {
                            PMList.Item(
                              props: .init(
                                title: row.name,
                                description: row.detail,
                                onSelect: { actions.onOpen(row.id) },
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
                            PMStack(
                              props: .init(
                                px: .s4,
                                py: .s2,
                                children: row.matches
                                  ? AnyView(
                                    PMMeter(
                                      props: .init(
                                        label: row.shareLabel,
                                        value: row.size,
                                        max: row.total,
                                        valueText: row.shareText
                                      )
                                    )
                                  )
                                  : !row.matches
                                  ? AnyView(
                                    PMInline(
                                      props: .init(
                                        children: AnyView(
                                          PMBadge(
                                            props: .init(
                                              tone: .warning,
                                              icon: .warning,
                                              children: model.words.nobody
                                            )
                                          )
                                        )
                                      )
                                    )
                                  )
                                  : nil
                              )
                            )
                          }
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
                description: model.deleteBody,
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

extension SegmentsActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onRetry: {},
    onNew: {},
    onOpen: { _ in },
    onDeleteOpenChange: { _ in },
    onDelete: {}
  )
}
