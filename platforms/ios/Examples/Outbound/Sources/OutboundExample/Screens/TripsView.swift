// Emitted from a screen spec (`polymorph-screen/1`): `TripsView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `TripsView` shows. `loadStatus` says which of the four load states it is in.
struct TripsModel {
  var loadStatus: PMLoadStatus
  /// `upcoming` or `past`.
  var filter: String
  var filterOptions: [PMSegmentedControlOption]
  /// The trips the filter keeps, soonest first for upcoming and latest first for past.
  var trips: [TripRow]
  /// Cell renderers are code, so they arrive as an input.
  var columns: [PMDataTableColumn<TripRow>]
  /// The words for the filter that holds no trip.
  var emptyState: PMEmptyStateProps
}

/// The code the app supplies to `TripsView`, one closure per action.
struct TripsActions {
  let onFilterChange: @MainActor (String) -> Void
  let getRowId: @MainActor (TripRow) -> String
  let getRowName: @MainActor (TripRow) -> String
  let onOpenTrip: @MainActor (TripRow) -> Void
  let onRetry: @MainActor () -> Void
}

/// The person's trips, upcoming or past, each with its status and when it starts.
@MainActor
struct TripsView: View {
  let model: TripsModel
  let actions: TripsActions

  var body: some View {
    PMListPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        children: AnyView(
          PMDataTable(
            props: .init(
              columns: model.columns,
              data: model.trips,
              emptyState: model.emptyState,
              getRowId: actions.getRowId,
              getRowName: actions.getRowName,
              label: "Trips",
              onRowClick: actions.onOpenTrip
            )
          )
        ),
        emptyState: model.emptyState,
        filters: AnyView(
          PMSegmentedControl(
            props: .init(
              label: "Trips",
              onChange: actions.onFilterChange,
              options: model.filterOptions,
              value: model.filter
            )
          )
        ),
        title: "Trips"
      )
    )
  }
}

extension TripsActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onFilterChange: { _ in },
    getRowId: { _ in "" },
    getRowName: { _ in "" },
    onOpenTrip: { _ in },
    onRetry: {}
  )
}
