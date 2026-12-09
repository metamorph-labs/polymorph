// Where the app is: the tab shown, the screens pushed on each tab's stack,
// and the sheet over them. A page pushes the next with
// `navigationDestination(item:)` bound to `pushed(_:on:)`, so the system
// draws Back and takes the edge swipe.

import Observation
import PolymorphUI
import SwiftUI

/// The five tabs, in the bar's order.
enum Tab: String, CaseIterable, Codable, Hashable, Sendable {
  case home, library, albums, episodes, settings

  var label: String {
    switch self {
    case .home: Words.Tabs.home
    case .library: Words.Tabs.library
    case .albums: Words.Tabs.albums
    case .episodes: Words.Tabs.episodes
    case .settings: Words.Tabs.settings
    }
  }

  /// The tab's glyph in the bar.
  var icon: PMIconRole {
    switch self {
    case .home: .home
    case .library: .folder
    case .albums: .duplicate
    case .episodes: .record
    case .settings: .settings
    }
  }
}

/// The part of an episode its page opens on.
enum EpisodePart: String, CaseIterable, Hashable, Sendable {
  case chapters, notes, transcript, takes, release
}

/// A screen pushed over a tab's first one.
enum Destination: Hashable, Sendable {
  case photo(String)
  case album(String)
  case episode(String, part: EpisodePart = .chapters)
}

/// What the one sheet over the tabs shows.
enum Sheet: Hashable, Identifiable, Sendable {
  /// Adding pictures, into an album when one is named.
  case add(album: String?)
  /// The editor over a picture: saving a version, or a copy, starting at a ratio.
  case edit(picture: String, copy: Bool, ratio: Ratio?)
  case newEpisode

  var id: String {
    switch self {
    case .add(let album): "add-\(album ?? "")"
    case .edit(let picture, let copy, let ratio): "edit-\(picture)-\(copy)-\(ratio?.rawValue ?? "")"
    case .newEpisode: "new-episode"
    }
  }
}

@MainActor @Observable
final class Router {
  var tab: Tab = .home
  private(set) var stacks: [Tab: [Destination]] = [:]
  var sheet: Sheet?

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

  /// Pushes a screen on the tab shown.
  func open(_ destination: Destination) {
    stacks[tab, default: []].append(destination)
  }

  /// Puts a screen in place of the one on top, as the previous and next pictures do.
  func replace(with destination: Destination) {
    guard !stack(tab).isEmpty else { return open(destination) }
    stacks[tab]?[stack(tab).count - 1] = destination
  }

  /// Back to the screen before, on the tab shown.
  func back() {
    if !stack(tab).isEmpty { stacks[tab]?.removeLast() }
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

  /// Opens an address the studio's activity and show notes name: a
  /// picture, an album or an episode is pushed on the tab shown, and a list
  /// is its tab.
  func go(_ href: String) {
    let parts = href.split(separator: "/").map(String.init)
    switch parts.first {
    case "photos" where parts.count > 1: open(.photo(parts[1]))
    case "albums" where parts.count > 1: open(.album(parts[1]))
    case "episodes" where parts.count > 1: open(.episode(parts[1]))
    case "albums": show(.albums)
    case "episodes": show(.episodes)
    case "library": show(.library)
    default: show(.home)
    }
  }

  /// Every stack emptied, for the next person to sign in.
  func reset(to tab: Tab) {
    self.tab = tab
    stacks = [:]
    sheet = nil
  }
}
