// Where the app is: the tab shown and the screens pushed on each tab's stack.
// A page pushes the next with `navigationDestination(item:)` bound to
// `pushed(_:on:)`, so the system draws Back and takes the edge swipe.

import Observation
import PolymorphUI
import SwiftUI

/// The five tabs, in the bar's order: the web's sidebar.
enum Tab: String, CaseIterable, Codable, Hashable, Sendable {
  case overview, pipeline, forecast, accounts, team

  var label: String {
    switch self {
    case .overview: Words.Shell.overview
    case .pipeline: Words.Shell.pipeline
    case .forecast: Words.Shell.forecast
    case .accounts: Words.Shell.accounts
    case .team: Words.Shell.team
    }
  }

  /// The tab's glyph in the bar.
  var icon: PMIconRole {
    switch self {
    case .overview: .home
    case .pipeline: .table
    case .forecast: .calendar
    case .accounts: .folder
    case .team: .team
    }
  }
}

/// A screen pushed over a tab's first one.
enum Destination: Hashable, Sendable {
  case deal(String)
  case account(String)
  case settings
  /// The command palette's place on a phone: one search over pages, deals and accounts.
  case search
}

@MainActor @Observable
final class Router {
  var tab: Tab = .overview
  private(set) var stacks: [Tab: [Destination]] = [:]

  func stack(_ tab: Tab) -> [Destination] { stacks[tab] ?? [] }

  /// The screen pushed `depth` screens above `tab`'s first one, as the
  /// binding a page's `navigationDestination(item:)` reads. The system's Back
  /// and edge swipe set it to `nil`, which pops it and every screen above it.
  func pushed(_ depth: Int, on tab: Tab) -> Binding<Destination?> {
    Binding(
      get: { self.stack(tab).indices.contains(depth) ? self.stack(tab)[depth] : nil },
      set: { next in
        var stack = Array(self.stack(tab).prefix(depth))
        if let next { stack.append(next) }
        self.stacks[tab] = stack
      })
  }

  func depth(of tab: Tab) -> Int { stack(tab).count }

  /// The screen in front on the tab shown, or `nil` on its first screen.
  var top: Destination? { stack(tab).last }

  /// Pushes a screen on the tab shown. The screen already in front is not pushed twice.
  func open(_ destination: Destination) {
    guard top != destination else { return }
    stacks[tab, default: []].append(destination)
  }

  /// Opens a screen over a tab's first screen, as a search result opens on the tab it belongs to.
  func open(_ destination: Destination, on tab: Tab) {
    self.tab = tab
    stacks[tab] = [destination]
  }

  /// Replaces the screen in front, as a saved new deal gives way to its own page.
  func replace(with destination: Destination) {
    if !stack(tab).isEmpty { stacks[tab]?.removeLast() }
    stacks[tab, default: []].append(destination)
  }

  /// Back to the screen before, on the tab shown.
  func back() {
    if !stack(tab).isEmpty { stacks[tab]?.removeLast() }
  }

  /// Closes every pushed screen `where` holds for, on every tab, as a deleted deal's page closes.
  func close(where match: (Destination) -> Bool) {
    for (tab, stack) in stacks { stacks[tab] = stack.filter { !match($0) } }
  }

  /// A tab's first screen. Choosing the tab shown again returns to its first
  /// screen, as the system's tab bars do.
  func select(_ next: Tab) {
    if next == tab { stacks[next] = [] }
    tab = next
  }

  /// A tab's first screen, and nothing pushed on it.
  func show(_ next: Tab) {
    tab = next
    stacks[next] = []
  }

  /// Every stack emptied, for the next person to sign in.
  func reset() {
    tab = .overview
    stacks = [:]
  }
}
