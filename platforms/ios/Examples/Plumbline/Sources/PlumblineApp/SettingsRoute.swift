// Settings (`screens/SettingsPage.tsx`): the model and actions of the emitted
// SettingsPage (`Screens/settings.json`). The web chooses the system and the
// palette apart; iOS carries each system with its own palettes, so they are
// one choice here. Mode is a SegmentedControl, since iOS has no ModeSwitch.

import PolymorphTokens
import PolymorphUI
import SwiftUI

/// The settings page's fixed words.
struct SettingsWords {
  typealias W = Words.SettingsPage
  var title = W.title
  var description = W.description
  var look = W.look
  var mode = W.mode
  var modeHelp = W.modeHelp
  var theme = W.theme
  var themeHelp = W.themeHelp
  var density = W.density
  var densityHelp = W.densityHelp
  var selling = W.selling
  var fiscal = W.fiscal
  var stalled = W.stalled
  var stalledHelp = W.stalledHelp
  var demo = W.demo
  var load = W.load
  var loadHelp = W.loadHelp
  var reset = W.reset
  var resetAction = W.resetAction
  var resetHelp = W.resetHelp
  var resetTitle = W.resetTitle
  var resetBody = W.resetBody
  var resetConfirm = W.resetConfirm
  var account = W.account
  var signedInAs = W.signedInAs
  var signOut = W.signOut
  var signOutHelp = W.signOutHelp
  var cancel = Words.Common.cancel
}

struct SettingsRoute: View {
  @Environment(AppModel.self) private var app
  @State private var resetting = false

  /// The days without activity a person may choose before an open deal counts as stalled.
  private static let stalledChoices = [7, 10, 14, 21, 30]

  var body: some View {
    typealias W = Words.SettingsPage
    let settings = app.state.settings
    let me = app.me
    let named = Periods.name(
      of: Periods.quarter(of: app.today, fiscalStart: settings.fiscalStart),
      fiscalStart: settings.fiscalStart)
    let settle = { (change: @escaping (inout Settings) -> Void) in app.dispatch(.settings(change)) }
    return SettingsView(
      model: SettingsModel(
        loadStatus: .ready,
        words: SettingsWords(),
        mode: settings.mode.rawValue,
        modeOptions: Mode.allCases.map { PMSegmentedControlOption(value: $0.rawValue, label: W.mode($0)) },
        pairing: settings.pairing,
        pairingOptions: options(
          PMTheme.catalogue.map {
            (AppModel.key($0), W.pairing(system: $0.system, palette: $0.palette))
          }),
        density: settings.density.rawValue,
        densityOptions: options(Density.allCases.map { ($0.rawValue, W.density($0)) }),
        fiscal: String(settings.fiscalStart),
        fiscalOptions: options(Words.months.enumerated().map { (String($0.offset), $0.element) }),
        fiscalHelp: W.fiscalHelp(
          Words.Common.quarter(named.quarter, named.year, fiscal: settings.fiscalStart != 0)),
        stalled: String(settings.stalledDays),
        stalledOptions: options(Self.stalledChoices.map { (String($0), W.stalledDays($0)) }),
        load: settings.load.rawValue,
        loadOptions: LoadSpeed.allCases.map {
          PMSegmentedControlOption(value: $0.rawValue, label: W.load($0))
        },
        resetOpen: resetting,
        name: me?.name ?? "",
        title: me?.title ?? ""),
      actions: SettingsActions(
        onRetry: {},
        onModeChange: { value in
          if let mode = Mode(rawValue: value) { settle { $0.mode = mode } }
        },
        onPairingChange: { value in
          if let value { settle { $0.pairing = value } }
        },
        onDensityChange: { value in
          if let density = value.flatMap(Density.init(rawValue:)) { settle { $0.density = density } }
        },
        onFiscalChange: { value in
          if let month = value.flatMap(Int.init) { settle { $0.fiscalStart = month } }
        },
        onStalledChange: { value in
          if let days = value.flatMap(Int.init) { settle { $0.stalledDays = days } }
        },
        onLoadChange: { value in
          if let load = LoadSpeed(rawValue: value) { settle { $0.load = load } }
        },
        onReset: { resetting = true },
        onResetOpenChange: { resetting = $0 },
        onResetConfirm: {
          resetting = false
          app.reset()
        },
        onSignOut: { app.signingOut = true }))
  }
}
