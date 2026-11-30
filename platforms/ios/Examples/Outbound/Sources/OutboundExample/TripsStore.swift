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
  var stayId: String
  /// The stay and its city.
  var place: String
  var status: Trip.Status
  var statusLabel: String
  /// The first day as a calendar date, in ISO 8601.
  var starts: String
  /// The first and the last day, as text.
  var dates: String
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
      id: trip.id, title: trip.title, stayId: trip.stayId,
      place: stay.map { "\($0.name), \($0.city)" } ?? "",
      status: trip.status,
      statusLabel: app.words.trips.statuses[trip.status.rawValue] ?? trip.status.rawValue,
      starts: app.clock.isoDay(app.clock.day(trip.startInDays)),
      dates: app.clock.range(from: app.clock.day(trip.startInDays), nights: trip.nights),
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

  /// What the list says when the filter keeps no trip.
  var emptyState: PMEmptyStateProps {
    let words = app.words.trips
    let upcoming = filter == .upcoming
    return PMEmptyStateProps(
      title: upcoming ? words.emptyUpcomingTitle : words.emptyPastTitle,
      icon: .calendar,
      description: upcoming ? words.emptyUpcomingBody : words.emptyPastBody,
      action: upcoming
        ? AnyView(
          PMButton(
            props: .init(
              label: words.findStay, icon: .search,
              onClick: { [app] in app.router.show(.explore) })))
        : nil)
  }

  func open(_ row: TripRow) {
    app.router.open(.itinerary(row.id))
  }
}
