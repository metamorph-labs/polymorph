// Where the app is: the tab shown, the screens pushed on each tab's stack, and
// the sheet over them. A page pushes the next with `navigationDestination(item:)`
// bound to `pushed(_:on:)`, so the system draws Back and takes the edge swipe.
// The project form and the add-sources form are sheets, as a phone's create
// and edit forms are; the other destinations are pushed.

import Observation
import PolymorphUI
import SwiftUI

extension Tab {
  var label: String {
    switch self {
    case .projects: Words.Shell.projects
    case .artifacts: Words.Shell.artifacts
    case .history: Words.Shell.history
    case .settings: Words.Shell.settings
    }
  }

  /// The tab's glyph in the bar.
  var icon: PMIconRole {
    switch self {
    case .projects: .folder
    case .artifacts: .artifact
    case .history: .time
    case .settings: .settings
    }
  }
}

/// What the one sheet over the tabs shows.
enum Sheet: Hashable, Identifiable {
  /// The project form: a new project when the id is nil.
  case projectForm(String?)
  case addSources(String)

  var id: String {
    switch self {
    case .projectForm(let id): "project-\(id ?? "new")"
    case .addSources(let id): "add-\(id)"
    }
  }
}

@MainActor @Observable
final class Router {
  var tab: Tab = .projects
  private(set) var stacks: [Tab: [Destination]] = [:]
  var sheet: Sheet?

  func stack(_ tab: Tab) -> [Destination] { stacks[tab] ?? [] }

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

  func depth(of tab: Tab) -> Int { stack(tab).count }

  /// The screen on top of the tab shown, or nil on its first screen.
  var top: Destination? { stack(tab).last }

  /// Opens a destination over the tab shown: a form as the sheet, any other
  /// screen pushed. Opening the screen already on top does nothing.
  func open(_ destination: Destination) {
    switch destination {
    case .projectForm(let id): sheet = .projectForm(id)
    case .addSources(let id): sheet = .addSources(id)
    default:
      if top != destination { stacks[tab, default: []].append(destination) }
    }
  }

  /// Puts another screen in place of the one on top, as a project's tabs do.
  func replace(_ destination: Destination) {
    var stack = stack(tab)
    if !stack.isEmpty { stack.removeLast() }
    stack.append(destination)
    stacks[tab] = stack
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

  /// A tab with these screens pushed over it, as a launch option opens it.
  func show(_ next: Tab, _ destinations: Destination...) {
    tab = next
    stacks[next] = destinations
  }

  /// Back to Projects with nothing open, as signing in does.
  func reset() {
    tab = .projects
    stacks = [:]
    sheet = nil
  }
}
