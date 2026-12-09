// Settings: the emitted SettingsPage's model and actions
// (`Screens/settings.json`). Every change applies and saves at once.

import PolymorphTokens
import PolymorphUI
import SwiftUI

struct SettingsRoute: View {
  @Environment(AppModel.self) private var app
  @State private var resetting = false
  @State private var signingOut = false

  var body: some View {
    SettingsView(model: model, actions: actions)
      .task { await app.visit("settings") }
  }

  /// A pairing as a person reads it: "Desktop, azure".
  static func label(_ theme: PMTheme) -> String {
    let words = { (key: String) in
      key.split(separator: "_").joined(separator: " ")
    }
    return "\(words(theme.system).capitalized), \(words(theme.palette))"
  }

  private var model: SettingsModel {
    SettingsModel(
      loadStatus: app.shown("settings", .ready),
      name: app.me.name, role: app.me.role, email: app.me.email,
      pairing: app.pairing,
      pairingOptions: AppModel.pairings.map {
        .option(PMSelectOption(value: AppModel.key($0), label: Self.label($0)))
      },
      mode: app.mode.rawValue,
      modeOptions: zip(Mode.allCases, Words.Settings.modes).map {
        PMSegmentedControlOption(value: $0.rawValue, label: $1)
      },
      density: app.prefs.density ?? "theme",
      densityOptions: zip(["theme", "compact", "standard", "comfortable"], Words.Settings.densities)
        .map { .option(PMSelectOption(value: $0, label: $1)) },
      startPage: app.prefs.startPage.rawValue,
      startPageOptions: [Tab.myWork, .issues, .inbox, .projects].map {
        .option(PMSelectOption(value: $0.rawValue, label: $0.label))
      },
      perPage: String(app.prefs.perPage),
      perPageOptions: Prefs.perPageChoices.map {
        .option(PMSelectOption(value: String($0), label: String($0)))
      },
      notifyAssigned: app.prefs.notifyAssigned, notifyMentions: app.prefs.notifyMentions,
      notifyStatus: app.prefs.notifyStatus,
      resetting: resetting, signingOut: signingOut,
      signedInAs: Words.Settings.signOutHelp(app.me.name))
  }

  private var actions: SettingsActions {
    SettingsActions(
      onNameCommit: { app.rename($0) },
      onPairingChange: { value in if let value { app.pairing = value } },
      onModeChange: { app.mode = Mode(rawValue: $0) ?? .system },
      onDensityChange: { value in
        app.prefs.density = value == "theme" ? nil : value
      },
      onStartPageChange: { value in
        if let tab = value.flatMap(Tab.init(rawValue:)) { app.prefs.startPage = tab }
      },
      onPerPageChange: { value in
        if let count = value.flatMap(Int.init) {
          app.prefs.perPage = count
          app.list.page = 1
        }
      },
      onNotifyAssignedChange: { app.prefs.notifyAssigned = $0 },
      onNotifyMentionsChange: { app.prefs.notifyMentions = $0 },
      onNotifyStatusChange: { app.prefs.notifyStatus = $0 },
      onResettingChange: { resetting = $0 },
      onReset: { resetting = true },
      onConfirmReset: {
        resetting = false
        app.reset()
      },
      onSigningOutChange: { signingOut = $0 },
      onSignOut: { signingOut = true },
      onConfirmSignOut: {
        signingOut = false
        app.signOut()
      })
  }
}
