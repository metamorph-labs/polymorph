// Where the app is: the tab shown, the screens pushed on each tab's stack, and
// the sheet over them. A page pushes the next with
// `navigationDestination(item:)` bound to the router, so the system draws Back
// and takes the edge swipe. Create and edit tasks are sheets.

import Observation
import PolymorphUI
import SwiftUI

/// The five destinations of the tab bar.
enum Area: String, CaseIterable, Hashable, Sendable {
  case overview, reports, accounts, segments, annotations

  var icon: PMIconRole {
    switch self {
    case .overview: .home
    case .reports: .document
    case .accounts: .team
    case .segments: .filter
    case .annotations: .comment
    }
  }

  var label: String {
    switch self {
    case .overview: Words.Shell.Nav.home
    case .reports: Words.Shell.Nav.reports
    case .accounts: Words.Shell.Nav.accounts
    case .segments: Words.Shell.Nav.segments
    case .annotations: Words.Shell.Nav.annotations
    }
  }
}

/// A screen pushed over a tab's first one.
enum Destination: Hashable, Sendable {
  case report(String)
  /// A report of a kind that is not saved yet.
  case newReport(ReportKind)
  /// The accounts behind a number someone chose, pushed over the screen they chose it on.
  case accounts(Drill)
  case account(String)
  case settings
  case search
}

/// A task presented as a sheet over the tab.
enum Sheet: Hashable, Identifiable, Sendable {
  /// A segment's rules: an id edits it, `nil` defines a new one.
  case segment(String?)
  /// An annotation: an id edits it, `nil` adds one, on the day given or the last day of data.
  case annotation(id: String?, day: Int?)
  /// A saved report's name, description, folder and tags.
  case details(String)
  /// The seven kinds of report, to start a new one.
  case newReport

  var id: String { "\(self)" }
}

@MainActor @Observable
final class Router {
  var area: Area = .overview
  private(set) var stacks: [Area: [Destination]] = [:]
  var sheet: Sheet?

  /// The screen pushed `depth` screens above `area`'s first one, as the binding
  /// a page's `navigationDestination(item:)` reads. The system's Back and edge
  /// swipe set it to `nil`, which pops it and every screen above it.
  func pushed(_ depth: Int, on area: Area) -> Binding<Destination?> {
    Binding(
      get: { self.stack(area).indices.contains(depth) ? self.stack(area)[depth] : nil },
      set: { next in
        var stack = Array(self.stack(area).prefix(depth))
        if let next { stack.append(next) }
        self.stacks[area] = stack
      })
  }

  func stack(_ area: Area) -> [Destination] { stacks[area] ?? [] }
  func depth(of area: Area) -> Int { stack(area).count }

  /// The screen in front on the tab shown, `nil` on its first screen.
  var top: Destination? { stack(area).last }

  /// Pushes a screen on the tab shown.
  func open(_ destination: Destination) {
    stacks[area, default: []].append(destination)
  }

  /// Back to the screen before, on the tab shown.
  func back() {
    if !stack(area).isEmpty { stacks[area]?.removeLast() }
  }

  /// Replaces the screen in front with another, as saving a new report does.
  func replaceTop(with destination: Destination) {
    var stack = stack(area)
    if stack.isEmpty { stack.append(destination) } else { stack[stack.count - 1] = destination }
    stacks[area] = stack
  }

  /// A tab's first screen.
  func show(_ area: Area) {
    self.area = area
    stacks[area] = []
  }

  /// A tab, with these screens pushed on it.
  func show(_ area: Area, _ destinations: [Destination]) {
    self.area = area
    stacks[area] = destinations
  }

  func present(_ sheet: Sheet) {
    self.sheet = sheet
  }

  func dismiss() {
    sheet = nil
  }

  /// The first screen of the first tab, with nothing pushed or presented.
  func reset() {
    area = .overview
    stacks = [:]
    sheet = nil
  }
}
