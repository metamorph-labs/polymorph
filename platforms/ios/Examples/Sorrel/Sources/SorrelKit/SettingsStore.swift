// Settings: the emitted screen's model and actions, read from and written to
// the store. Every change applies at once: the pairing, the mode and the
// density to every screen, the mail preferences to the next act.

import PolymorphTokens
import PolymorphUI
import SwiftUI

/// The seconds a sent message waits for an Undo, as the web offers them.
let undoChoices = [5, 10, 20, 30]

struct SettingsRoute: View {
  @Environment(AppModel.self) private var app
  @State private var resetting = false
  @State private var signingOut = false

  /// A pairing's name for a person: "Plain, neutral".
  static func label(_ theme: PMTheme) -> String {
    "\(theme.system.prefix(1).uppercased())\(theme.system.dropFirst()), \(theme.palette)"
  }

  var body: some View {
    SettingsView(model: model, actions: actions)
      .task { app.store.load() }
  }

  private var model: SettingsModel {
    let store = app.store
    let words = app.words.settings
    let preferences = store.preferences
    let persona = store.persona
    return SettingsModel(
      loadStatus: app.shown(store.loaded ? .ready : .loading),
      words: words,
      name: preferences.name,
      workEmail: persona?.account(.work).email ?? "",
      personalEmail: persona?.account(.personal).email ?? "",
      pairing: store.pairing,
      pairings: PMTheme.catalogue.map {
        .option(PMSelectOption(value: AppModel.key($0), label: Self.label($0)))
      },
      mode: store.mode.rawValue,
      modes: Mode.allCases.map {
        PMSegmentedControlOption(value: $0.rawValue, label: words.modes[$0] ?? "")
      },
      density: preferences.density.rawValue,
      densities: DensityChoice.allCases.map {
        .option(PMSelectOption(value: $0.rawValue, label: words.densities[$0] ?? ""))
      },
      undoSeconds: String(preferences.undoSeconds),
      undoOptions: undoChoices.map {
        .option(PMSelectOption(value: String($0), label: words.seconds($0)))
      },
      markRead: preferences.markReadOnOpen,
      afterArchive: preferences.afterArchive.rawValue,
      afterOptions: AfterArchive.allCases.map {
        .option(PMSelectOption(value: $0.rawValue, label: words.afterOptions[$0] ?? ""))
      },
      liveReplies: preferences.liveReplies,
      resetting: resetting,
      signedInAs: words.signedInAs(preferences.name),
      signingOut: signingOut)
  }

  private var actions: SettingsActions {
    let store = app.store
    let words = app.words.settings
    return SettingsActions(
      onNameCommit: { name in
        let clean = name.trimmingCharacters(in: .whitespaces)
        guard !clean.isEmpty else { return }
        store.update { $0.name = clean }
        app.announce(words.renamed, tone: .success)
      },
      onPairingChange: { if let key = $0 { store.pairing = key } },
      onModeChange: { store.mode = Mode(rawValue: $0) ?? .system },
      onDensityChange: { next in
        if let density = next.flatMap(DensityChoice.init(rawValue:)) {
          store.update { $0.density = density }
        }
      },
      onUndoChange: { next in
        if let seconds = next.flatMap(Int.init) { store.update { $0.undoSeconds = seconds } }
      },
      onMarkReadChange: { on in store.update { $0.markReadOnOpen = on } },
      onAfterArchiveChange: { next in
        if let after = next.flatMap(AfterArchive.init(rawValue:)) {
          store.update { $0.afterArchive = after }
        }
      },
      onLiveRepliesChange: { on in store.update { $0.liveReplies = on } },
      onOpenLabels: { app.router.open(.labels) },
      onOpenReplies: { app.router.open(.replies) },
      onOpenFilters: { app.router.open(.filters) },
      onResettingChange: { resetting = $0 },
      onReset: { resetting = true },
      onConfirmReset: {
        resetting = false
        store.reset()
        app.router.show(.settings)
        app.announce(words.resetDone, tone: .success)
      },
      onSigningOutChange: { signingOut = $0 },
      onSignOut: { signingOut = true },
      onConfirmSignOut: {
        signingOut = false
        app.signOut()
      }, onRetry: { app.retry() })
  }
}
