// The app's state for one session: who is signed in, what they chose in
// Settings, and their trips, which the booking flow, a cancelled booking and
// the assistant's approval change. Nothing is stored between launches and
// nothing is fetched: every value starts from `data.json`.

import Observation
import PolymorphTokens
import PolymorphUI
import SwiftUI

/// The four tabs, in the order `data.json` names them.
enum Tab: Int, CaseIterable, Hashable, Sendable {
  case explore, trips, assistant, settings

  /// The tab's glyph in the bar.
  var icon: PMIconRole {
    switch self {
    case .explore: .search
    case .trips: .calendar
    case .assistant: .comment
    case .settings: .settings
    }
  }
}

/// A screen pushed over a tab's first one.
enum Destination: Hashable, Sendable {
  case stay(String)
  case book(String)
  case itinerary(String)
  case budget(String)
}

/// Where the app is: the tab shown, and the screens pushed on each tab's stack.
@MainActor @Observable
final class Router {
  var tab: Tab = .explore
  var explore: [Destination] = []
  var trips: [Destination] = []

  /// The screen pushed `depth` screens above `tab`'s first one, as the
  /// binding a page's `navigationDestination(item:)` reads. The system's Back
  /// and edge swipe set it to `nil`, which pops it and every screen above it.
  func pushed(_ depth: Int, on tab: Tab) -> Binding<Destination?> {
    Binding(
      get: { self.stack(tab).indices.contains(depth) ? self.stack(tab)[depth] : nil },
      set: { next in
        var stack = Array(self.stack(tab).prefix(depth))
        if let next { stack.append(next) }
        self.setStack(stack, of: tab)
      })
  }

  /// How many screens are pushed on `tab`'s stack.
  func depth(of tab: Tab) -> Int {
    stack(tab).count
  }

  private func stack(_ tab: Tab) -> [Destination] {
    switch tab {
    case .explore: explore
    case .trips: trips
    case .assistant, .settings: []
    }
  }

  private func setStack(_ stack: [Destination], of tab: Tab) {
    switch tab {
    case .explore: explore = stack
    case .trips: trips = stack
    case .assistant, .settings: break
    }
  }

  /// Pushes a screen on the stack of the tab it belongs to.
  func open(_ destination: Destination) {
    switch destination {
    case .stay, .book: explore.append(destination)
    case .itinerary, .budget: trips.append(destination)
    }
  }

  /// Back to the screen before, on the tab shown.
  func back() {
    switch tab {
    case .explore: if !explore.isEmpty { explore.removeLast() }
    case .trips: if !trips.isEmpty { trips.removeLast() }
    case .assistant, .settings: break
    }
  }

  /// A tab's first screen.
  func show(_ tab: Tab) {
    self.tab = tab
    switch tab {
    case .explore: explore = []
    case .trips: trips = []
    case .assistant, .settings: break
    }
  }
}

/// A toast the app is showing. A new `id` shows the card again.
struct Notice: Hashable, Sendable {
  var id: Int
  var title: String
}

/// The mode the person chose in Settings.
enum Mode: String, CaseIterable, Sendable {
  case system, light, dark
}

@MainActor @Observable
final class AppModel {
  let data: TripData
  let clock: Clock
  let router = Router()

  var signedIn = false
  var name: String
  var currencyCode: String
  /// The pairing worn, as its theme's `system_palette`.
  var pairing: String
  var mode: Mode = .system
  var notifyDelays = true
  var notifyReminders = true
  var notifyOffers = false

  private(set) var trips: [Trip]
  /// A load state every data screen shows in place of its own, so each
  /// archetype's loading, empty and failed drawing can be seen without a
  /// network to fail. A launch sets it; the failed state's retry clears it.
  var forced: PMLoadStatus?
  private(set) var notice: Notice?
  private var booked = 0

  init(data: TripData, clock: Clock = Clock()) {
    self.data = data
    self.clock = clock
    name = data.person.name
    currencyCode = data.person.currency
    pairing = Self.key(PMTheme.default)
    trips = data.trips
  }

  var words: Words { data.words }

  // MARK: The theme

  static func key(_ theme: PMTheme) -> String { "\(theme.system)_\(theme.palette)" }

  /// The pairing the app wears. `.pmTheme` at the root installs it and sets the
  /// system controls' tint from it.
  var theme: PMTheme {
    PMTheme.catalogue.first { Self.key($0) == pairing } ?? .default
  }

  /// The mode handed to SwiftUI: the person's choice, else the pairing's own.
  var colorScheme: ColorScheme? {
    switch mode {
    case .system: theme.preferredColorScheme
    case .light: .light
    case .dark: .dark
    }
  }

  // MARK: Money

  var money: Money {
    Money(currency: data.currencies.first { $0.code == currencyCode } ?? data.currencies[0])
  }

  // MARK: Records

  func stay(_ id: String) -> Stay? { data.stays.first { $0.id == id } }
  func trip(_ id: String) -> Trip? { trips.first { $0.id == id } }

  /// Adds a booked trip, and gives it its id.
  @discardableResult
  func add(_ trip: Trip) -> Trip {
    booked += 1
    var trip = trip
    trip.id = "trip-booked-\(booked)"
    trips.append(trip)
    return trip
  }

  /// Removes one booking from a trip's itinerary.
  func cancelBooking(_ item: String, in trip: String) {
    guard let index = trips.firstIndex(where: { $0.id == trip }) else { return }
    trips[index].items.removeAll { $0.id == item }
  }

  /// Adds what the assistant booked: an itinerary item and what it cost.
  /// The item is added once; approving the same turn again changes nothing.
  func add(_ item: Trip.Item, spending: Trip.Spending, to trip: String) {
    guard let index = trips.firstIndex(where: { $0.id == trip }),
      !trips[index].items.contains(where: { $0.id == item.id })
    else { return }
    trips[index].items.append(item)
    trips[index].items.sort { ($0.day, $0.time) < ($1.day, $1.time) }
    // The script counts a purchase's day from today; a trip's rows count from its start.
    var spending = spending
    spending.day -= trips[index].startInDays
    trips[index].spending.append(spending)
  }

  // MARK: The toast

  /// The state a data screen shows: the forced one while one is set.
  func shown(_ natural: PMLoadStatus) -> PMLoadStatus {
    forced ?? natural
  }

  /// What a failed screen's retry does.
  func retry() {
    forced = nil
  }

  func announce(_ title: String) {
    notice = Notice(id: (notice?.id ?? 0) + 1, title: title)
  }

  func dismissNotice() {
    notice = nil
  }

  // MARK: Signing in and out

  func signIn() {
    signedIn = true
  }

  /// Signs out, and puts the app back on its first screen for the next person.
  func signOut() {
    signedIn = false
    router.show(.explore)
    router.trips = []
  }
}
