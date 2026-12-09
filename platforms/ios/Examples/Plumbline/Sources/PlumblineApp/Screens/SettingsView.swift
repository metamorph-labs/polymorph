// Emitted from a screen spec (`polymorph-screen/1`): `SettingsView`, for iOS. The view is the
// spec's tree and nothing more: it holds no state, calls nothing asynchronous and navigates
// nowhere. The app renders it from a store that owns the model, its tasks and its router, and
// supplies the actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `SettingsView` shows. `loadStatus` says which of the four load states it is in.
struct SettingsModel {
  var loadStatus: PMLoadStatus
  /// The screen's words, from `Words.SettingsPage`.
  var words: SettingsWords
  /// System, light or dark.
  var mode: String
  var modeOptions: [PMSegmentedControlOption]
  /// The pairing worn, as `system/palette`.
  var pairing: String?
  var pairingOptions: [PMSelectOptionEntry]
  var density: String?
  var densityOptions: [PMSelectOptionEntry]
  /// The month the fiscal year starts, 0 for January.
  var fiscal: String?
  var fiscalOptions: [PMSelectOptionEntry]
  /// Which quarter today falls in.
  var fiscalHelp: String
  var stalled: String?
  var stalledOptions: [PMSelectOptionEntry]
  var load: String
  var loadOptions: [PMSegmentedControlOption]
  var resetOpen: Bool
  /// The signed-in person's name.
  var name: String
  /// What they do at Corvane.
  var title: String
}

/// The code the app supplies to `SettingsView`, one closure per action.
struct SettingsActions {
  let onRetry: @MainActor () -> Void
  let onModeChange: @MainActor (String) -> Void
  let onPairingChange: @MainActor (String?) -> Void
  let onDensityChange: @MainActor (String?) -> Void
  let onFiscalChange: @MainActor (String?) -> Void
  let onStalledChange: @MainActor (String?) -> Void
  let onLoadChange: @MainActor (String) -> Void
  let onReset: @MainActor () -> Void
  let onResetOpenChange: @MainActor (Bool) -> Void
  let onResetConfirm: @MainActor () -> Void
  let onSignOut: @MainActor () -> Void
}

/// How Plumbline looks, how it counts the fiscal year and a stalled deal, how this demo behaves,
/// and who is signed in. Each change applies at once.
@MainActor
struct SettingsView: View {
  let model: SettingsModel
  let actions: SettingsActions

  var body: some View {
    PMSettingsPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: model.words.title,
        description: model.words.description,
        children: AnyView(
          Group {
            PMSettingsRow.Group(
              props: .init(
                title: model.words.look,
                children: AnyView(
                  Group {
                    PMSettingsRow(
                      props: .init(
                        label: model.words.mode,
                        control: AnyView(
                          PMSegmentedControl(
                            props: .init(
                              options: model.modeOptions,
                              label: model.words.mode,
                              value: model.mode,
                              onChange: actions.onModeChange,
                              size: .sm
                            )
                          )
                        ),
                        description: model.words.modeHelp
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: model.words.theme,
                        control: AnyView(
                          PMSelect(
                            props: .init(
                              options: model.pairingOptions,
                              value: model.pairing,
                              onChange: actions.onPairingChange,
                              ariaLabel: model.words.theme
                            )
                          )
                        ),
                        description: model.words.themeHelp
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: model.words.density,
                        control: AnyView(
                          PMSelect(
                            props: .init(
                              options: model.densityOptions,
                              value: model.density,
                              onChange: actions.onDensityChange,
                              ariaLabel: model.words.density
                            )
                          )
                        ),
                        description: model.words.densityHelp
                      )
                    )
                  }
                )
              )
            )
            PMSettingsRow.Group(
              props: .init(
                title: model.words.selling,
                children: AnyView(
                  Group {
                    PMSettingsRow(
                      props: .init(
                        label: model.words.fiscal,
                        control: AnyView(
                          PMSelect(
                            props: .init(
                              options: model.fiscalOptions,
                              value: model.fiscal,
                              onChange: actions.onFiscalChange,
                              ariaLabel: model.words.fiscal
                            )
                          )
                        ),
                        description: model.fiscalHelp
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: model.words.stalled,
                        control: AnyView(
                          PMSelect(
                            props: .init(
                              options: model.stalledOptions,
                              value: model.stalled,
                              onChange: actions.onStalledChange,
                              ariaLabel: model.words.stalled
                            )
                          )
                        ),
                        description: model.words.stalledHelp
                      )
                    )
                  }
                )
              )
            )
            PMSettingsRow.Group(
              props: .init(
                title: model.words.demo,
                children: AnyView(
                  Group {
                    PMSettingsRow(
                      props: .init(
                        label: model.words.load,
                        control: AnyView(
                          PMSegmentedControl(
                            props: .init(
                              options: model.loadOptions,
                              label: model.words.load,
                              value: model.load,
                              onChange: actions.onLoadChange
                            )
                          )
                        ),
                        description: model.words.loadHelp
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: model.words.reset,
                        control: AnyView(
                          PMButton(
                            props: .init(
                              label: model.words.resetAction,
                              appearance: .outlineDanger,
                              icon: .refresh,
                              onClick: actions.onReset
                            )
                          )
                        ),
                        description: model.words.resetHelp
                      )
                    )
                  }
                )
              )
            )
            PMSettingsRow.Group(
              props: .init(
                title: model.words.account,
                children: AnyView(
                  Group {
                    PMSettingsRow(
                      props: .init(
                        label: model.words.signedInAs,
                        control: AnyView(
                          PMText(
                            props: .init(
                              tone: .secondary,
                              children: AnyView(Text(verbatim: model.name))
                            )
                          )
                        ),
                        description: model.title
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: model.words.signOut,
                        control: AnyView(
                          PMButton(
                            props: .init(
                              label: model.words.signOut,
                              appearance: .outlineNeutral,
                              icon: .signout,
                              onClick: actions.onSignOut
                            )
                          )
                        ),
                        description: model.words.signOutHelp
                      )
                    )
                  }
                )
              )
            )
            PMConfirmDialog(
              props: .init(
                title: model.words.resetTitle,
                confirmLabel: model.words.resetConfirm,
                onConfirm: actions.onResetConfirm,
                description: model.words.resetBody,
                tone: .danger,
                cancelLabel: model.words.cancel,
                open: model.resetOpen,
                onOpenChange: actions.onResetOpenChange
              )
            )
          }
        )
      )
    )
  }
}

extension SettingsActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onRetry: {},
    onModeChange: { _ in },
    onPairingChange: { _ in },
    onDensityChange: { _ in },
    onFiscalChange: { _ in },
    onStalledChange: { _ in },
    onLoadChange: { _ in },
    onReset: {},
    onResetOpenChange: { _ in },
    onResetConfirm: {},
    onSignOut: {}
  )
}
