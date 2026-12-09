// Emitted from a screen spec (`polymorph-screen/1`): `AuditView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `AuditView` shows. `loadStatus` says which of the four load states it is in.
struct AuditModel {
  var loadStatus: PMLoadStatus
  /// The screen's words.
  var words: AuditWords
  var query: String
  var actor: String?
  var actors: [PMSelectOptionEntry]
  var kind: String?
  var kinds: [PMSelectOptionEntry]
  var filtered: Bool
  /// How many entries match, while a filter is set; empty otherwise.
  var summary: String
  /// The window of entries shown, newest first.
  var events: [AuditRow]
  var hasPrevious: Bool
  var hasNext: Bool
  /// Whether the next window is on its way.
  var pending: Bool
  var position: String?
  var pageMessages: PMCursorPaginationMessages
  var emptyState: PMEmptyStateProps
}

/// The code the app supplies to `AuditView`, one closure per action.
struct AuditActions {
  let onQueryChange: @MainActor (String) -> Void
  let onActorChange: @MainActor (String?) -> Void
  let onKindChange: @MainActor (String?) -> Void
  let onClear: @MainActor () -> Void
  let onOpen: @MainActor (String) -> Void
  let onPrevious: @MainActor () -> Void
  let onNext: @MainActor () -> Void
  /// Loads the screen again after it failed.
  let onRetry: @MainActor () -> Void
}

/// The audit trail, a window of twenty entries at a time, asked for by cursor as a growing list is.
@MainActor
struct AuditView: View {
  let model: AuditModel
  let actions: AuditActions

  var body: some View {
    PMListPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: model.words.title,
        emptyState: model.emptyState,
        description: model.words.description,
        summary: model.filtered
          ? AnyView(
            PMText(
              props: .init(
                size: .sm,
                tone: .secondary,
                children: AnyView(Text(verbatim: model.summary))
              )
            )
          )
          : nil,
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
              messages: PMFilterBarMessages(clear: model.words.clear),
              children: AnyView(
                Group {
                  PMSelect(
                    props: .init(
                      options: model.actors,
                      size: .sm,
                      emptyOption: model.words.anyActor,
                      value: model.actor,
                      onChange: actions.onActorChange,
                      ariaLabel: model.words.actor
                    )
                  )
                  PMSelect(
                    props: .init(
                      options: model.kinds,
                      size: .sm,
                      emptyOption: model.words.anyKind,
                      value: model.kind,
                      onChange: actions.onKindChange,
                      ariaLabel: model.words.kind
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
                        ForEach(model.events, id: \.id) { event in
                          PMList.Item(
                            props: .init(
                              title: event.title,
                              description: event.line,
                              onSelect: { actions.onOpen(event.id) },
                              trailing: AnyView(
                                PMBadge(props: .init(variant: .outline, children: event.source))
                              )
                            )
                          )
                        }
                      )
                    )
                  )
                  PMCursorPagination(
                    props: .init(
                      hasPrevious: model.hasPrevious,
                      hasNext: model.hasNext,
                      onNext: actions.onNext,
                      position: model.position,
                      pending: model.pending,
                      label: model.words.pages,
                      messages: model.pageMessages,
                      onPrevious: actions.onPrevious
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

extension AuditActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onQueryChange: { _ in },
    onActorChange: { _ in },
    onKindChange: { _ in },
    onClear: {},
    onOpen: { _ in },
    onPrevious: {},
    onNext: {},
    onRetry: {}
  )
}
