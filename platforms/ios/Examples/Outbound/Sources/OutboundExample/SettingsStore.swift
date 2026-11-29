// Settings: the emitted screen's model and actions, read from and written to
// the app's state. Every change applies at once, the pairing and the mode to
// every screen.

import Foundation
import Observation
import PolymorphTokens
import PolymorphUI

@MainActor @Observable
final class SettingsStore {
  private let app: AppModel
  private(set) var signingOut = false

  init(app: AppModel) {
    self.app = app
  }

  /// A pairing's name for a person: "Plain, neutral".
  static func label(_ theme: PMTheme) -> String {
    "\(theme.system.prefix(1).uppercased())\(theme.system.dropFirst()), \(theme.palette)"
  }

  var model: SettingsModel {
    let words = app.words.settings
    return SettingsModel(
      loadStatus: .ready, name: app.name, currency: app.currencyCode,
      currencyOptions: app.data.currencies.map {
        .option(PMSelectOption(value: $0.code, label: "\($0.code), \($0.name)"))
      },
      pairing: app.pairing,
      pairingOptions: PMTheme.catalogue.map {
        .option(PMSelectOption(value: AppModel.key($0), label: Self.label($0)))
      },
      mode: app.mode.rawValue,
      modeOptions: zip(Mode.allCases, words.modes).map {
        PMSegmentedControlOption(value: $0.rawValue, label: $1)
      },
      notifyDelays: app.notifyDelays, notifyReminders: app.notifyReminders,
      notifyOffers: app.notifyOffers, signingOut: signingOut)
  }

  var actions: SettingsActions {
    SettingsActions(
      onNameCommit: { self.app.name = $0 },
      onCurrencyChange: { if let code = $0 { self.app.currencyCode = code } },
      onPairingChange: { if let key = $0 { self.app.pairing = key } },
      onModeChange: { self.app.mode = Mode(rawValue: $0) ?? .system },
      onNotifyDelaysChange: { self.app.notifyDelays = $0 },
      onNotifyRemindersChange: { self.app.notifyReminders = $0 },
      onNotifyOffersChange: { self.app.notifyOffers = $0 },
      onSigningOutChange: { self.signingOut = $0 },
      onSignOut: { self.signingOut = true },
      onConfirmSignOut: {
        self.signingOut = false
        self.app.signOut()
      })
  }
}
