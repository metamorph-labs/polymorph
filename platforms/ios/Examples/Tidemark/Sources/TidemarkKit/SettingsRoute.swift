// Settings (`screens/SettingsPage.tsx`): the emitted page's model and actions
// (`Screens/settings.json`), pushed from the account menu. Every change applies at once and is
// kept with the state. The mode is a SegmentedControl, because ModeSwitch has no SwiftUI
// rendering. The design system and the palette are one choice, the twelve pairings the iOS
// package carries, kept as `system/palette`. The web's keyboard shortcuts row is left out: a phone
// has no shortcuts to list. Resetting the demo data and signing out each ask first.

import PolymorphTokens
import PolymorphUI
import SwiftUI

/// Settings' words.
struct SettingsWords {
  private typealias W = Words.Settings
  var title = W.title
  var description = AppWords.settingsDescription
  var look = W.look
  var mode = W.mode
  var modeHelp = W.modeHelp
  var theme = AppWords.pairing
  var themeHelp = AppWords.pairingHelp
  var density = W.density
  var densityHelp = W.densityHelp
  var numbers = W.numbers
  var weekStart = W.weekStart
  var weekStartHelp = W.weekStartHelp
  var currency = W.currency
  var currencyHelp = W.currencyHelp
  var locale = W.locale
  var zone = W.zone
  var zoneHelp = W.zoneHelp
  var demo = W.demo
  var load = W.load
  var loadHelp = W.loadHelp
  var reset = W.reset
  var resetHelp = W.resetHelp
  var resetAction = W.resetAction
  var resetTitle = W.resetTitle
  var resetBody = W.resetBody
  var resetConfirm = W.resetConfirm
  var cancel = W.cancel
  var account = W.account
  var signedInAs = W.signedInAs
  var signOut = W.signOut
  var signOutHelp = AppWords.signOutHelp
  var signOutTitle = AppWords.signOutTitle
  var signOutBody = AppWords.signOutBody
}

/// The choices Settings offers, each as a value and its label, in the order its control lists them.
enum SettingsOptions {
  typealias Choice = (value: String, label: String)

  static var modes: [Choice] { ModeChoice.allCases.map { ($0.rawValue, Words.Settings.mode($0)) } }

  /// The pairings the iOS package carries, "Flint, cobalt", each kept as `flint/cobalt`.
  @MainActor static var pairings: [Choice] {
    PMTheme.catalogue.map { (Tidemark.key($0), AppWords.pairingName(system: $0.system, palette: $0.palette)) }
  }

  static var densities: [Choice] { Density.allCases.map { ($0.rawValue, Words.Settings.density($0)) } }

  /// Monday, Sunday and Saturday, kept as the day `Date` counts: `1`, `0` and `6`.
  static var weekStarts: [Choice] { WeekStart.allCases.map { ($0.value, Words.Settings.weekStart($0)) } }

  /// "USD · US dollar".
  static var currencies: [Choice] {
    Currency.allCases.map { ($0.rawValue, AppWords.currencyName($0.rawValue, Words.Settings.currency($0))) }
  }

  static var locales: [Choice] { NumberLocale.allCases.map { ($0.rawValue, Words.Settings.locale($0)) } }

  static var zones: [Choice] { Formats.zones.map { ($0.key, $0.label) } }

  static var loads: [Choice] { LoadSpeed.allCases.map { ($0.rawValue, Words.Settings.load($0)) } }

  /// One and a quarter million US dollars, in the currency and the number format chosen.
  static func sample(_ format: Format) -> String {
    format.value(1_250_000 * format.rate, .money)
  }

  /// A Select's options.
  static func listed(_ choices: [Choice]) -> [PMSelectOptionEntry] { options(choices.map { ($0.value, $0.label) }) }
}

struct SettingsRoute: View {
  @Environment(Tidemark.self) private var app

  var body: some View {
    if let session = app.session {
      SettingsView(model: model(session), actions: actions)
    }
  }

  private func model(_ session: Session) -> SettingsModel {
    let settings = session.state.settings
    let preferences = settings.preferences
    return SettingsModel(
      loadStatus: .ready, words: SettingsWords(),
      mode: settings.mode.rawValue,
      modeOptions: SettingsOptions.modes.map { PMSegmentedControlOption(value: $0.value, label: $0.label) },
      pairing: Tidemark.key(app.theme), pairingOptions: SettingsOptions.listed(SettingsOptions.pairings),
      density: settings.density.rawValue, densityOptions: SettingsOptions.listed(SettingsOptions.densities),
      weekStart: preferences.weekStart.value, weekStartOptions: SettingsOptions.listed(SettingsOptions.weekStarts),
      currency: preferences.currency.rawValue, currencyOptions: SettingsOptions.listed(SettingsOptions.currencies),
      locale: preferences.locale.rawValue, localeOptions: SettingsOptions.listed(SettingsOptions.locales),
      localeHelp: Words.Settings.localeHelp(SettingsOptions.sample(session.format)),
      zone: preferences.zone, zoneOptions: SettingsOptions.listed(SettingsOptions.zones),
      load: settings.load.rawValue, loadOptions: SettingsOptions.listed(SettingsOptions.loads),
      name: session.me.name, role: session.me.title)
  }

  private var actions: SettingsActions {
    SettingsActions(
      onModeChange: { value in
        guard let mode = ModeChoice(rawValue: value) else { return }
        settle { $0.mode = mode }
      },
      onPairingChange: { value in
        guard let pairing = value else { return }
        settle { $0.pairing = pairing }
      },
      onDensityChange: { value in
        guard let density = value.flatMap(Density.init(rawValue:)) else { return }
        settle { $0.density = density }
      },
      onWeekStartChange: { value in
        guard let start = value.flatMap(Int.init).flatMap(WeekStart.of) else { return }
        prefer { $0.weekStart = start }
      },
      onCurrencyChange: { value in
        guard let currency = value.flatMap(Currency.init(rawValue:)) else { return }
        prefer { $0.currency = currency }
      },
      onLocaleChange: { value in
        guard let locale = value.flatMap(NumberLocale.init(rawValue:)) else { return }
        prefer { $0.locale = locale }
      },
      onZoneChange: { value in
        guard let zone = value else { return }
        prefer { $0.zone = zone }
      },
      onLoadChange: { value in
        guard let load = value.flatMap(LoadSpeed.init(rawValue:)) else { return }
        settle { $0.load = load }
      },
      onReset: {
        // Seeding again builds the stream for today away from the screen; the overview shows it.
        Task {
          await app.reset()
          app.notify(Words.Settings.resetDone)
        }
      },
      onSignOut: { app.signOut() })
  }

  private func settle(_ change: @escaping @Sendable (inout WorkspaceSettings) -> Void) {
    app.dispatch(
      .setSettings { settings in
        var next = settings
        change(&next)
        return next
      })
  }

  private func prefer(_ change: @escaping @Sendable (inout Preferences) -> Void) {
    app.dispatch(
      .setPreferences { preferences in
        var next = preferences
        change(&next)
        return next
      })
  }
}
