// Trips: the emitted list's model and actions. The trips are the app's; the
// store keeps the filter and the load, which waits a moment, as a request
// would, so the list shows its Skeletons. The status is `.empty` while the
// filter holds no trip, the state that offers to find a stay.

import Foundation
import Observation
import PolymorphUI
import SwiftUI

/// One trip as the list shows it.
struct TripRow: Hashable, Sendable {
  var id: String
  var title: String
  /// The stay and its city.
  var place: String
  var status: Trip.Status
  var statusLabel: String
  /// The first day, as ISO 8601 text.
  var starts: String
  /// The nights and the guests, as text.
  var length: String
}

@MainActor @Observable
final class TripsStore {
  enum Filter: String, CaseIterable, Sendable {
    case upcoming, past
  }

  private let app: AppModel
  /// The wait a load takes. The app sleeps; a test returns at once.
  private let wait: @Sendable () async -> Void
  private(set) var filter: Filter = .upcoming
  private(set) var loaded = false

  init(
    app: AppModel,
    wait: @escaping @Sendable () async -> Void = { try? await Task.sleep(for: .milliseconds(900)) }
  ) {
    self.app = app
    self.wait = wait
  }

  /// Loads the trips again, Skeletons first.
  func load() async {
    loaded = false
    await wait()
    loaded = true
  }

  /// Loads again under what is shown, as a pull to refresh does.
  func refresh() async {
    await wait()
    loaded = true
  }

  func choose(_ filter: Filter) {
    self.filter = filter
  }

  /// The trips the filter keeps: upcoming soonest first, past latest first.
  var rows: [TripRow] {
    let kept = app.trips.filter { $0.isUpcoming == (filter == .upcoming) }
    let sorted = kept.sorted {
      filter == .upcoming ? $0.startInDays < $1.startInDays : $0.startInDays > $1.startInDays
    }
    return sorted.map(row)
  }

  private func row(_ trip: Trip) -> TripRow {
    let stay = app.stay(trip.stayId)
    return TripRow(
      id: trip.id, title: trip.title,
      place: stay.map { "\($0.name), \($0.city)" } ?? "",
      status: trip.status,
      statusLabel: app.words.trips.statuses[trip.status.rawValue] ?? trip.status.rawValue,
      starts: Clock.iso(app.clock.day(trip.startInDays)),
      length: "\(trip.nights) nights, \(trip.guests) \(trip.guests == 1 ? "guest" : "guests")")
  }

  var status: PMLoadStatus {
    if !loaded { return .loading }
    return rows.isEmpty ? .empty : .ready
  }

  static func tone(_ status: Trip.Status) -> PMBadgeTone {
    switch status {
    case .confirmed: .success
    case .pending: .info
    case .delayed: .warning
    case .completed: .neutral
    case .cancelled: .danger
    }
  }

  /// The list's columns. The first is the row's title; DataTable's list form
  /// stacks the others under it as a term and its value.
  static let columns: [PMDataTableColumn<TripRow>] = [
    PMDataTableColumn(key: "trip", header: "Trip", value: { $0.title }),
    PMDataTableColumn(
      key: "status", header: "Status", value: { $0.statusLabel },
      cell: { row in
        AnyView(PMBadge(props: .init(children: row.statusLabel, tone: tone(row.status))))
      }),
    PMDataTableColumn(
      key: "starts", header: "Starts", value: { $0.starts },
      cell: { row in AnyView(PMRelativeTime(props: .init(value: row.starts))) }),
    PMDataTableColumn(key: "stay", header: "Stay", value: { $0.place }),
    PMDataTableColumn(key: "length", header: "Length", value: { $0.length }),
  ]

  var model: TripsModel {
    let words = app.words.trips
    let upcoming = filter == .upcoming
    return TripsModel(
      loadStatus: status, filter: filter.rawValue,
      filterOptions: zip(Filter.allCases, words.filters).map {
        PMSegmentedControlOption(value: $0.rawValue, label: $1)
      },
      trips: rows, columns: Self.columns,
      emptyState: PMEmptyStateProps(
        action: upcoming
          ? AnyView(
            PMButton(
              props: .init(
                icon: .search, label: words.findStay,
                onClick: { [app] in app.router.show(.explore) })))
          : nil,
        description: upcoming ? words.emptyUpcomingBody : words.emptyPastBody,
        icon: .calendar,
        title: upcoming ? words.emptyUpcomingTitle : words.emptyPastTitle))
  }

  var actions: TripsActions {
    TripsActions(
      onFilterChange: { self.choose(Filter(rawValue: $0) ?? .upcoming) },
      getRowId: { $0.id },
      getRowName: { $0.title },
      onOpenTrip: { self.app.router.open(.itinerary($0.id)) },
      onRetry: { Task { await self.load() } })
  }
}
