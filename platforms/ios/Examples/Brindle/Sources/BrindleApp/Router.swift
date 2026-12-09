// Where the app is: the tab shown, the screens pushed on each tab's stack,
// and what is presented over them. A page pushes the next with
// `navigationDestination(item:)` bound to `pushed(_:on:)`, so the system
// draws Back and takes the edge swipe.

import Observation
import PolymorphUI
import SwiftUI

/// The five tabs, in the bar's order.
enum Tab: String, CaseIterable, Codable, Hashable, Sendable {
  case home, spaces, search, changes, more

  var label: String {
    switch self {
    case .home: Words.Tabs.home
    case .spaces: Words.Tabs.spaces
    case .search: Words.Tabs.search
    case .changes: Words.Tabs.changes
    case .more: Words.Tabs.more
    }
  }

  /// The tab's glyph in the bar.
  var icon: PMIconRole {
    switch self {
    case .home: .home
    case .spaces: .folder
    case .search: .search
    case .changes: .time
    case .more: .menu
    }
  }
}

/// A screen pushed over a tab's first one.
enum Destination: Hashable, Sendable {
  /// A page, at its current version or at an older one.
  case page(String, version: Int? = nil)
  case space(String)
  case history(String)
  case person(String)
  case people, templates, archive, help, settings
}

/// What the editor is writing: a new version of a page, or a new page.
struct EditRequest: Hashable, Identifiable, Sendable {
  /// The page, or `nil` for a page that does not exist yet.
  var pageId: String?
  var id: String { pageId ?? "new" }
}

/// How the new-page form starts.
struct NewPageRequest: Hashable, Identifiable, Sendable {
  var spaceId: String?
  var parentId: String?
  var templateId: String?
  var id: String { "\(spaceId ?? "")-\(parentId ?? "")-\(templateId ?? "")" }
}

/// What the one sheet over the tabs shows.
enum Sheet: Hashable, Identifiable, Sendable {
  case newPage(NewPageRequest)
  case editor(EditRequest)

  var id: String {
    switch self {
    case .newPage(let request): "new-\(request.id)"
    case .editor(let request): "edit-\(request.id)"
    }
  }
}

@MainActor @Observable
final class Router {
  var tab: Tab = .home
  private(set) var stacks: [Tab: [Destination]] = [:]
  /// What a sheet shows over the tabs: the new-page form or the editor. One
  /// sheet holds either, so the form hands over to the editor in place.
  var sheet: Sheet?

  /// The editor, while it is open.
  var editor: EditRequest? {
    get { if case .editor(let request)? = sheet { request } else { nil } }
    set {
      if let newValue { sheet = .editor(newValue) } else if editor != nil { sheet = nil }
    }
  }

  /// The new-page form, while it is open.
  var newPage: NewPageRequest? {
    get { if case .newPage(let request)? = sheet { request } else { nil } }
    set {
      if let newValue { sheet = .newPage(newValue) } else if newPage != nil { sheet = nil }
    }
  }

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

  /// Every stack emptied, for the next person to sign in.
  func reset(to tab: Tab) {
    self.tab = tab
    stacks = [:]
    sheet = nil
  }
}
