// The pages written by hand: one item, pushed over Home, and Settings.

import PolymorphTokens
import PolymorphUI
import SwiftUI

/// One item's page. The system's bar above it draws Back too, because
/// DetailPage always draws its own.
struct ItemPage: View {
  let store: Store
  let item: Item

  var body: some View {
    PMDetailPage(
      loadStatus: store.status(empty: false), onRetry: store.retry, backLabel: "Home",
      onBack: { store.item = nil }, title: item.title
    ) {
      PMText(item.detail)
    }
  }
}

/// The pairing and the mode the app is drawn in.
struct SettingsPage: View {
  let store: Store

  var body: some View {
    PMSettingsPage(loadStatus: store.status(empty: false), onRetry: store.retry, title: "Settings") {
      PMSettingsRow.Group(title: "Appearance") {
        PMSettingsRow(label: "Theme") {
          PMSelect(
            options: PMTheme.catalogue.map {
              .option(PMSelectOption(value: Store.name($0), label: Self.label($0)))
            },
            value: store.pairing, onChange: { if let pairing = $0 { store.pairing = pairing } })
        }
        PMSettingsRow(label: "Mode") {
          PMSegmentedControl(
            options: [
              PMSegmentedControlOption(value: Mode.system.rawValue, label: "System"),
              PMSegmentedControlOption(value: Mode.light.rawValue, label: "Light"),
              PMSegmentedControlOption(value: Mode.dark.rawValue, label: "Dark"),
            ],
            label: "Mode", value: store.mode.rawValue,
            onChange: { store.mode = Mode(rawValue: $0) ?? .system })
        }
      }
    }
  }

  /// A pairing's name for a person: "Plain, neutral".
  static func label(_ theme: PMTheme) -> String {
    "\(theme.system.prefix(1).uppercased())\(theme.system.dropFirst()), \(theme.palette)"
  }
}
