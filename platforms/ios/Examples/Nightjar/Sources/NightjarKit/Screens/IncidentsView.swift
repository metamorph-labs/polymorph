// Emitted from a screen spec (`polymorph-screen/1`): `IncidentsView`, for iOS. The view is the
// spec's tree and nothing more: it holds no state, calls nothing asynchronous and navigates
// nowhere. The app renders it from a store that owns the model, its tasks and its router, and
// supplies the actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `IncidentsView` shows. `loadStatus` says which of the four load states it is in.
struct IncidentsModel {
  var loadStatus: PMLoadStatus
  /// The screen's words.
  var words: IncidentsWords
  var description: String
  var query: String
  var show: String
  var shows: [PMSegmentedControlOption]
  var severity: String?
  var severities: [PMSelectOptionEntry]
  var filtered: Bool
  var resultCount: PMFilterResultCount
  var rows: [IncidentRow]
  var emptyState: PMEmptyStateProps
  var refreshing: Bool
}

/// The code the app supplies to `IncidentsView`, one closure per action.
struct IncidentsActions {
  let onQueryChange: @MainActor (String) -> Void
  let onShowChange: @MainActor (String) -> Void
  let onSeverityChange: @MainActor (String?) -> Void
  let onClear: @MainActor () -> Void
  /// How many incidents the filters leave, in words.
  let results: @MainActor (PMFilterResultCount) -> String
  let onOpen: @MainActor (String) -> Void
  let onDeclare: @MainActor () -> Void
  let onRefresh: @MainActor () -> Void
  /// Loads the screen again after it failed.
  let onRetry: @MainActor () -> Void
}

/// Every incident, open ones first, with the filters that find one.
@MainActor
struct IncidentsView: View {
  let model: IncidentsModel
  let actions: IncidentsActions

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
              label: model.words.declare,
              appearance: .solidAccent,
              icon: .warning,
              onClick: actions.onDeclare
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
                  PMSegmentedControl(
                    props: .init(
                      options: model.shows,
                      label: model.words.show,
                      value: model.show,
                      onChange: actions.onShowChange,
                      size: .sm
                    )
                  )
                  PMSelect(
                    props: .init(
                      options: model.severities,
                      size: .sm,
                      emptyOption: model.words.anySeverity,
                      value: model.severity,
                      onChange: actions.onSeverityChange,
                      ariaLabel: model.words.severity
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
                ForEach(model.rows, id: \.id) { row in
                  PMList.Item(
                    props: .init(
                      title: row.title,
                      description: row.line,
                      onSelect: { actions.onOpen(row.id) },
                      trailing: AnyView(
                        PMBadge(props: .init(tone: row.tone, children: row.severity))
                      )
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

extension IncidentsActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onQueryChange: { _ in },
    onShowChange: { _ in },
    onSeverityChange: { _ in },
    onClear: {},
    results: { _ in "" },
    onOpen: { _ in },
    onDeclare: {},
    onRefresh: {},
    onRetry: {}
  )
}
