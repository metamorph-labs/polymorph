// The app's state: the destination shown, the item pushed over Home, the
// pairing and mode the person chose, and the load state a launch can hold
// every page in.

import Foundation
import Observation
import PolymorphTokens
import PolymorphUI
import SwiftUI

/// The app's destinations, in the bar's order.
enum Destination: String, CaseIterable {
  case home, settings
}

/// The mode the person chose in Settings: the pairing's own, or one of the two.
enum Mode: String, CaseIterable {
  case system, light, dark
}

/// One row of the first page.
struct Item: Hashable, Identifiable {
  var id: String
  var title: String
  var detail: String
}

@MainActor @Observable
final class Store {
  var destination = Destination.home
  /// The item whose page is pushed over Home. The system's Back sets it to nil.
  var item: Item.ID?
  /// The pairing worn, as `system/palette`.
  var pairing = Store.name(PMTheme.default)
  var mode = Mode.system
  let items = ["First", "Second", "Third", "Fourth"].map {
    Item(id: $0.lowercased(), title: "\($0) item", detail: "A row of the list the app shows first.")
  }
  /// The load state every page is held in, or nil while each page says its own.
  private(set) var held: PMLoadStatus?

  static func name(_ theme: PMTheme) -> String { "\(theme.system)/\(theme.palette)" }

  var theme: PMTheme { PMTheme.catalogue.first { Self.name($0) == pairing } ?? .default }

  /// The mode handed to SwiftUI: the person's choice, else the pairing's own.
  var colorScheme: ColorScheme? {
    switch mode {
    case .system: theme.preferredColorScheme
    case .light: .light
    case .dark: .dark
    }
  }

  /// A page's load state: the held one, or empty or ready from its own data.
  func status(empty: Bool) -> PMLoadStatus {
    held ?? (empty ? .empty : .ready)
  }

  /// A failed page's retry, which ends a hold.
  func retry() {
    held = nil
  }

  /// What a launch asks for, as arguments, which `UserDefaults` reads:
  /// `-screen` (`home`, `item`, `settings`), `-pairing` (`system/palette`)
  /// and `-state` (`loading`, `empty`, `failed`). A value that names nothing
  /// is left alone.
  func launch(_ argument: (String) -> String? = UserDefaults.standard.string(forKey:)) {
    switch argument("screen") {
    case "item": item = items.first?.id
    case let screen?: destination = Destination(rawValue: screen) ?? destination
    case nil: break
    }
    if let pairing = argument("pairing"),
      PMTheme.catalogue.contains(where: { Self.name($0) == pairing })
    {
      self.pairing = pairing
    }
    switch argument("state") {
    case "loading": held = .loading
    case "empty": held = .empty
    case "failed": held = .failed(message: Self.failed)
    default: break
    }
  }

  /// The failed state's words. Nothing in the app can fail, so only a launch shows them.
  static let failed = "This did not load."
}
