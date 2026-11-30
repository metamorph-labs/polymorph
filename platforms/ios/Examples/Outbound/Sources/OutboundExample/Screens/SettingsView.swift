// Emitted from a screen spec (`polymorph-screen/1`): `SettingsView`, for iOS. The view is the
// spec's tree and nothing more: it holds no state, calls nothing asynchronous and navigates
// nowhere. The app renders it from a store that owns the model, its tasks and its router, and
// supplies the actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `SettingsView` shows. `loadStatus` says which of the four load states it is in.
struct SettingsModel {
  var loadStatus: PMLoadStatus
  /// The person's name, edited in place.
  var name: String
  /// The code of the currency every price is shown in.
  var currency: String?
  var currencyOptions: [PMSelectOptionEntry]
  /// The pairing the app wears, as `system_palette`.
  var pairing: String?
  var pairingOptions: [PMSelectOptionEntry]
  /// `system`, `light` or `dark`.
  var mode: String
  var modeOptions: [PMSegmentedControlOption]
  var notifyDelays: Bool
  var notifyReminders: Bool
  var notifyOffers: Bool
  /// Whether the sign-out confirmation is open.
  var signingOut: Bool
}

/// The code the app supplies to `SettingsView`, one closure per action.
struct SettingsActions {
  let onNameCommit: @MainActor (String) -> Void
  let onCurrencyChange: @MainActor (String?) -> Void
  let onPairingChange: @MainActor (String?) -> Void
  let onModeChange: @MainActor (String) -> Void
  let onNotifyDelaysChange: @MainActor (Bool) -> Void
  let onNotifyRemindersChange: @MainActor (Bool) -> Void
  let onNotifyOffersChange: @MainActor (Bool) -> Void
  let onSigningOutChange: @MainActor (Bool) -> Void
  let onSignOut: @MainActor () -> Void
  let onConfirmSignOut: @MainActor () -> Void
}

/// Outbound's settings: the person's name and currency, the theme and mode, the notification
/// switches and signing out.
@MainActor
struct SettingsView: View {
  let model: SettingsModel
  let actions: SettingsActions

  var body: some View {
    PMSettingsPage(
      props: .init(
        loadStatus: model.loadStatus,
        title: "Settings",
        children: AnyView(
          Group {
            PMSettingsRow.Group(
              props: .init(
                title: "Profile",
                children: AnyView(
                  Group {
                    PMSettingsRow(
                      props: .init(
                        label: "Name",
                        control: AnyView(
                          PMInlineEdit(
                            props: .init(
                              value: model.name,
                              onCommit: actions.onNameCommit,
                              label: "Name",
                              required: true
                            )
                          )
                        )
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: "Currency",
                        control: AnyView(
                          PMSelect(
                            props: .init(
                              options: model.currencyOptions,
                              value: .some(model.currency),
                              onChange: actions.onCurrencyChange
                            )
                          )
                        )
                      )
                    )
                  }
                )
              )
            )
            PMSettingsRow.Group(
              props: .init(
                title: "Appearance",
                children: AnyView(
                  Group {
                    PMSettingsRow(
                      props: .init(
                        label: "Theme",
                        control: AnyView(
                          PMSelect(
                            props: .init(
                              options: model.pairingOptions,
                              value: .some(model.pairing),
                              onChange: actions.onPairingChange
                            )
                          )
                        )
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: "Mode",
                        control: AnyView(
                          PMSegmentedControl(
                            props: .init(
                              options: model.modeOptions,
                              label: "Mode",
                              value: model.mode,
                              onChange: actions.onModeChange
                            )
                          )
                        )
                      )
                    )
                  }
                )
              )
            )
            PMSettingsRow.Group(
              props: .init(
                title: "Notifications",
                children: AnyView(
                  Group {
                    PMSettingsRow(
                      props: .init(
                        label: "Delays and gate changes",
                        control: AnyView(
                          PMSwitch(
                            props: .init(
                              checked: model.notifyDelays,
                              onCheckedChange: actions.onNotifyDelaysChange
                            )
                          )
                        )
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: "Check-in reminders",
                        control: AnyView(
                          PMSwitch(
                            props: .init(
                              checked: model.notifyReminders,
                              onCheckedChange: actions.onNotifyRemindersChange
                            )
                          )
                        )
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: "Offers",
                        control: AnyView(
                          PMSwitch(
                            props: .init(
                              checked: model.notifyOffers,
                              onCheckedChange: actions.onNotifyOffersChange
                            )
                          )
                        )
                      )
                    )
                  }
                )
              )
            )
            PMConfirmDialog(
              props: .init(
                title: "Sign out of Outbound?",
                confirmLabel: "Sign out",
                onConfirm: actions.onConfirmSignOut,
                description: "",
                cancelLabel: "Stay signed in",
                trigger: AnyView(
                  PMButton(
                    props: .init(
                      label: "Sign out",
                      appearance: .outlineDanger,
                      icon: .signin,
                      onClick: actions.onSignOut
                    )
                  )
                ),
                open: model.signingOut,
                onOpenChange: actions.onSigningOutChange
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
    onNameCommit: { _ in },
    onCurrencyChange: { _ in },
    onPairingChange: { _ in },
    onModeChange: { _ in },
    onNotifyDelaysChange: { _ in },
    onNotifyRemindersChange: { _ in },
    onNotifyOffersChange: { _ in },
    onSigningOutChange: { _ in },
    onSignOut: {},
    onConfirmSignOut: {}
  )
}
