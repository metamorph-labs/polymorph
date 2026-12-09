// Settings: the emitted SettingsPage's model and actions. Every change
// applies at once and is kept with the rest of the state. The web offers a
// design system and a palette apart; iOS carries one pairing for each system,
// so one Select names the pairing.

import PolymorphTokens
import PolymorphUI
import SwiftUI

struct SettingsRoute: View {
  @Environment(AppModel.self) private var app
  @State private var resetting = false
  @State private var signingOut = false

  /// A pairing's name for a person: "Terminal, petrol".
  static func label(_ theme: PMTheme) -> String {
    "\(theme.system.prefix(1).uppercased())\(theme.system.dropFirst()), \(theme.palette)"
  }

  var body: some View {
    SettingsView(model: model, actions: actions)
      .task { await app.load("settings") }
  }

  private var model: SettingsModel {
    let store = app.store
    let words = app.words
    let sw = words.settings
    let settings = store.state.settings
    return SettingsModel(
      loadStatus: app.shown(.ready, page: "settings"),
      words: sw,
      name: store.me.map { store.name(of: $0.id) } ?? "",
      role: store.me?.title ?? "",
      pairing: settings.pairing,
      pairings: PMTheme.catalogue.map {
        .option(PMSelectOption(value: AppModel.key($0), label: Self.label($0)))
      },
      mode: settings.mode.rawValue,
      modes: [
        PMSegmentedControlOption(value: Mode.system.rawValue, label: sw.followDevice),
        PMSegmentedControlOption(value: Mode.light.rawValue, label: sw.light),
        PMSegmentedControlOption(value: Mode.dark.rawValue, label: sw.dark),
      ],
      density: settings.density.rawValue,
      densities: [
        (Density.system, sw.densitySystem), (.compact, sw.compact), (.standard, sw.standard),
        (.comfortable, sw.comfortable),
      ].map { .option(PMSelectOption(value: $0.0.rawValue, label: $0.1)) },
      env: store.env.rawValue,
      envs: Env.allCases.map { .option(PMSelectOption(value: $0.rawValue, label: words.env($0))) },
      clock: settings.clock.rawValue,
      clocks: [
        PMSegmentedControlOption(value: ClockZone.local.rawValue, label: sw.local),
        PMSegmentedControlOption(value: ClockZone.utc.rawValue, label: sw.utc),
      ],
      window: settings.window.rawValue,
      windows: WindowId.allCases.map {
        .option(PMSelectOption(value: $0.rawValue, label: words.window($0)))
      },
      wrap: settings.wrapLogs,
      live: store.state.live,
      notifyDeploys: settings.notifyDeploys,
      notifyIncidents: settings.notifyIncidents,
      resetting: resetting,
      signingOut: signingOut,
      cancel: words.common.cancel)
  }

  private var actions: SettingsActions {
    let store = app.store
    let sw = app.words.settings
    return SettingsActions(
      onNameCommit: { name in
        let trimmed = name.trimmingCharacters(in: .whitespaces)
        guard !trimmed.isEmpty else { return }
        store.state.rename(trimmed)
        app.announce(sw.renamed, tone: .success)
      },
      onSignOut: { signingOut = true },
      onPairingChange: { if let key = $0 { store.state.settings.pairing = key } },
      onModeChange: { if let mode = Mode(rawValue: $0) { store.state.settings.mode = mode } },
      onDensityChange: {
        if let density = $0.flatMap(Density.init(rawValue:)) {
          store.state.settings.density = density
        }
      },
      onEnvChange: { if let env = $0.flatMap(Env.init(rawValue:)) { store.state.env = env } },
      onClockChange: {
        if let clock = ClockZone(rawValue: $0) { store.state.settings.clock = clock }
      },
      onWindowChange: {
        if let window = $0.flatMap(WindowId.init(rawValue:)) {
          store.state.settings.window = window
        }
      },
      onWrapChange: { store.state.settings.wrapLogs = $0 },
      onLiveChange: { store.setLive($0) },
      onNotifyDeploysChange: { store.state.settings.notifyDeploys = $0 },
      onNotifyIncidentsChange: { store.state.settings.notifyIncidents = $0 },
      onReset: { resetting = true },
      onResettingChange: { resetting = $0 },
      onConfirmReset: {
        resetting = false
        store.reset()
        app.announce(sw.resetDone, tone: .success)
      },
      onSigningOutChange: { signingOut = $0 },
      onConfirmSignOut: {
        signingOut = false
        app.signOut()
      },
      onRetry: { app.retry() })
  }
}
