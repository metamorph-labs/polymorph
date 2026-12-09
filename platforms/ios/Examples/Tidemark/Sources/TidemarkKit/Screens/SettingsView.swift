// Emitted from a screen spec (`polymorph-screen/1`): `SettingsView`, for iOS. The view is the
// spec's tree and nothing more: it holds no state, calls nothing asynchronous and navigates
// nowhere. The app renders it from a store that owns the model, its tasks and its router, and
// supplies the actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `SettingsView` shows. `loadStatus` says which of the four load states it is in.
struct SettingsModel {
  var loadStatus: PMLoadStatus
  /// The page's words.
  var words: SettingsWords
  /// `system`, `light` or `dark`.
  var mode: String
  var modeOptions: [PMSegmentedControlOption]
  /// The pairing worn, as `system/palette`.
  var pairing: String?
  var pairingOptions: [PMSelectOptionEntry]
  var density: String?
  var densityOptions: [PMSelectOptionEntry]
  /// The day a week starts on, as `Date` counts it: `1` is Monday.
  var weekStart: String?
  var weekStartOptions: [PMSelectOptionEntry]
  var currency: String?
  var currencyOptions: [PMSelectOptionEntry]
  var locale: String?
  var localeOptions: [PMSelectOptionEntry]
  /// How one and a quarter million reads in the format chosen.
  var localeHelp: String
  var zone: String?
  var zoneOptions: [PMSelectOptionEntry]
  /// How long a page waits on its first visit.
  var load: String?
  var loadOptions: [PMSelectOptionEntry]
  /// The person signed in.
  var name: String
  /// What they do at Ferrule.
  var role: String
}

/// The code the app supplies to `SettingsView`, one closure per action.
struct SettingsActions {
  let onModeChange: @MainActor (String) -> Void
  let onPairingChange: @MainActor (String?) -> Void
  let onDensityChange: @MainActor (String?) -> Void
  let onWeekStartChange: @MainActor (String?) -> Void
  let onCurrencyChange: @MainActor (String?) -> Void
  let onLocaleChange: @MainActor (String?) -> Void
  let onZoneChange: @MainActor (String?) -> Void
  let onLoadChange: @MainActor (String?) -> Void
  /// Seeds the demo data again, once the person has said yes.
  let onReset: @MainActor () -> Void
  /// Signs out, once the person has said yes.
  let onSignOut: @MainActor () -> Void
}

/// How Tidemark looks and writes its numbers, how this demo behaves, and who is signed in. Each
/// change applies at once and is kept on the phone.
@MainActor
struct SettingsView: View {
  let model: SettingsModel
  let actions: SettingsActions

  var body: some View {
    PMSettingsPage(
      props: .init(
        loadStatus: model.loadStatus,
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
                              onChange: actions.onPairingChange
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
                              onChange: actions.onDensityChange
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
                title: model.words.numbers,
                children: AnyView(
                  Group {
                    PMSettingsRow(
                      props: .init(
                        label: model.words.weekStart,
                        control: AnyView(
                          PMSelect(
                            props: .init(
                              options: model.weekStartOptions,
                              value: model.weekStart,
                              onChange: actions.onWeekStartChange
                            )
                          )
                        ),
                        description: model.words.weekStartHelp
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: model.words.currency,
                        control: AnyView(
                          PMSelect(
                            props: .init(
                              options: model.currencyOptions,
                              value: model.currency,
                              onChange: actions.onCurrencyChange
                            )
                          )
                        ),
                        description: model.words.currencyHelp
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: model.words.locale,
                        control: AnyView(
                          PMSelect(
                            props: .init(
                              options: model.localeOptions,
                              value: model.locale,
                              onChange: actions.onLocaleChange
                            )
                          )
                        ),
                        description: model.localeHelp
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: model.words.zone,
                        control: AnyView(
                          PMSelect(
                            props: .init(
                              options: model.zoneOptions,
                              value: model.zone,
                              onChange: actions.onZoneChange
                            )
                          )
                        ),
                        description: model.words.zoneHelp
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
                          PMSelect(
                            props: .init(
                              options: model.loadOptions,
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
                          PMConfirmDialog(
                            props: .init(
                              title: model.words.resetTitle,
                              confirmLabel: model.words.resetConfirm,
                              onConfirm: actions.onReset,
                              description: model.words.resetBody,
                              tone: .danger,
                              cancelLabel: model.words.cancel,
                              trigger: AnyView(
                                PMButton(
                                  props: .init(
                                    label: model.words.resetAction,
                                    appearance: .outlineDanger,
                                    icon: .refresh
                                  )
                                )
                              )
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
                        description: model.role
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: model.words.signOut,
                        control: AnyView(
                          PMConfirmDialog(
                            props: .init(
                              title: model.words.signOutTitle,
                              confirmLabel: model.words.signOut,
                              onConfirm: actions.onSignOut,
                              description: model.words.signOutBody,
                              tone: .danger,
                              cancelLabel: model.words.cancel,
                              trigger: AnyView(
                                PMButton(
                                  props: .init(
                                    label: model.words.signOut,
                                    appearance: .outlineNeutral,
                                    icon: .signout
                                  )
                                )
                              )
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
    onModeChange: { _ in },
    onPairingChange: { _ in },
    onDensityChange: { _ in },
    onWeekStartChange: { _ in },
    onCurrencyChange: { _ in },
    onLocaleChange: { _ in },
    onZoneChange: { _ in },
    onLoadChange: { _ in },
    onReset: {},
    onSignOut: {}
  )
}
