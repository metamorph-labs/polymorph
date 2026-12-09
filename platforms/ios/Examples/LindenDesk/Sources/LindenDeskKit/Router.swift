// Where the app is: the tab shown, the screens pushed on each tab's stack, and
// the sheet over them. A page pushes the next with
// `navigationDestination(item:)` bound to the router, so the system draws Back
// and takes the edge swipe. Create and edit tasks are sheets.

import Observation
import PolymorphUI
import SwiftUI

/// The tabs. A role sees the ones `LindenDeskRoot` lists for it, at most five.
enum Tab: String, CaseIterable, Hashable, Sendable {
  case today, calendar, patients, waitlist, more

  var icon: PMIconRole {
    switch self {
    case .today: .home
    case .calendar: .calendar
    case .patients: .team
    case .waitlist: .time
    case .more: .menu
    }
  }
}

/// A screen pushed over a tab's first one.
enum Destination: Hashable, Sendable {
  case visit(String)
  case patient(String)
  case entry(String)
  case rota
  case clinics
  case insights
  case settings
  /// The status page for a page the role does not have, by the page's name.
  case notYours(String)
}

/// A task presented as a sheet over the tab.
enum Sheet: Hashable, Identifiable, Sendable {
  /// The booking flow, from its draft.
  case book
  /// The patient form: `nil` registers someone new, an id edits them.
  case intake(String?)
  case addWait
  case cancel(String)
  case move(String)
  /// A shift: an id edits it, `nil` adds one on the day for the person, at the clinic shown.
  case shift(id: String?, day: String, staffId: String?, clinicId: String?)
  /// A service: an id edits it, `nil` adds one.
  case service(String?)
  case pin

  var id: String { "\(self)" }
}

@MainActor @Observable
final class Router {
  var tab: Tab = .today
  private(set) var stacks: [Tab: [Destination]] = [:]
  var sheet: Sheet?

  /// The screen pushed `depth` screens above `tab`'s first one, as the binding
  /// a page's `navigationDestination(item:)` reads. The system's Back and edge
  /// swipe set it to `nil`, which pops it and every screen above it.
  func pushed(_ depth: Int, on tab: Tab) -> Binding<Destination?> {
    Binding(
      get: { self.stack(tab).indices.contains(depth) ? self.stack(tab)[depth] : nil },
      set: { next in
        var stack = Array(self.stack(tab).prefix(depth))
        if let next { stack.append(next) }
        self.stacks[tab] = stack
      })
  }

  func stack(_ tab: Tab) -> [Destination] { stacks[tab] ?? [] }
  func depth(of tab: Tab) -> Int { stack(tab).count }

  /// Pushes a screen on the tab shown.
  func open(_ destination: Destination) {
    stacks[tab, default: []].append(destination)
  }

  /// Back to the screen before, on the tab shown.
  func back() {
    if !stack(tab).isEmpty { stacks[tab]?.removeLast() }
  }

  /// A tab's first screen.
  func show(_ tab: Tab) {
    self.tab = tab
    stacks[tab] = []
  }

  /// A tab, with these screens pushed on it.
  func show(_ tab: Tab, _ destinations: [Destination]) {
    self.tab = tab
    stacks[tab] = destinations
  }

  func present(_ sheet: Sheet) {
    self.sheet = sheet
  }

  func dismiss() {
    sheet = nil
  }

  /// The first screen of the first tab, with nothing pushed or presented.
  func reset() {
    tab = .today
    stacks = [:]
    sheet = nil
  }
}
