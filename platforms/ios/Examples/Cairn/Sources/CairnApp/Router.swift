// Where the app is: the tab shown, the screens pushed on each tab's stack,
// and what is presented over them. A page pushes the next with
// `navigationDestination(item:)` bound to `pushed(_:on:)`, so the system
// draws Back and takes the edge swipe.

import Observation
import PolymorphUI
import SwiftUI

/// The five tabs, in the bar's order.
enum Tab: String, CaseIterable, Codable, Hashable, Sendable {
  case myWork = "my-work"
  case issues, inbox, projects, settings

  var label: String {
    switch self {
    case .myWork: Words.Tabs.myWork
    case .issues: Words.Tabs.issues
    case .inbox: Words.Tabs.inbox
    case .projects: Words.Tabs.projects
    case .settings: Words.Tabs.settings
    }
  }

  /// The tab's glyph in the bar.
  var icon: PMIconRole {
    switch self {
    case .myWork: .home
    case .issues: .listBulleted
    case .inbox: .inbox
    case .projects: .folder
    case .settings: .settings
    }
  }
}

/// A screen pushed over a tab's first one.
enum Destination: Hashable, Sendable {
  case issue(String)
  case project(String)
  case board(String)
  case cycles
  case cycle(String)
  case team
}

/// How the new-issue form starts.
struct NewIssueRequest: Hashable, Identifiable, Sendable {
  enum Template: String, Sendable {
    case blank, bug, feature
  }

  var template: Template = .blank
  var projectId: String?
  var status: Status?
  /// The issue the new one is a sub-issue of.
  var parentId: String?
  var id: String { "\(template)-\(projectId ?? "")-\(status?.rawValue ?? "")-\(parentId ?? "")" }
}

@MainActor @Observable
final class Router {
  var tab: Tab = .myWork
  private(set) var stacks: [Tab: [Destination]] = [:]
  /// The new-issue form, when it is open.
  var newIssue: NewIssueRequest?
  /// The person whose profile is open.
  var person: String?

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
    newIssue = nil
    person = nil
  }
}
