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
        children: AnyView(
          Group {
            PMSettingsRow.Group(
              props: .init(
                children: AnyView(
                  Group {
                    PMSettingsRow(
                      props: .init(
                        control: AnyView(
                          PMInlineEdit(
                            props: .init(
                              label: "Name",
                              onCommit: actions.onNameCommit,
                              required: true,
                              value: model.name
                            )
                          )
                        ),
                        label: "Name"
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        control: AnyView(
                          PMSelect(
                            props: .init(
                              onChange: actions.onCurrencyChange,
                              options: model.currencyOptions,
                              value: .some(model.currency)
                            )
                          )
                        ),
                        label: "Currency"
                      )
                    )
                  }
                ),
                title: "Profile"
              )
            )
            PMSettingsRow.Group(
              props: .init(
                children: AnyView(
                  Group {
                    PMSettingsRow(
                      props: .init(
                        control: AnyView(
                          PMSelect(
                            props: .init(
                              onChange: actions.onPairingChange,
                              options: model.pairingOptions,
                              value: .some(model.pairing)
                            )
                          )
                        ),
                        label: "Theme"
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        control: AnyView(
                          PMSegmentedControl(
                            props: .init(
                              label: "Mode",
                              onChange: actions.onModeChange,
                              options: model.modeOptions,
                              value: model.mode
                            )
                          )
                        ),
                        label: "Mode"
                      )
                    )
                  }
                ),
                title: "Appearance"
              )
            )
            PMSettingsRow.Group(
              props: .init(
                children: AnyView(
                  Group {
                    PMSettingsRow(
                      props: .init(
                        control: AnyView(
                          PMSwitch(
                            props: .init(
                              checked: model.notifyDelays,
                              onCheckedChange: actions.onNotifyDelaysChange
                            )
                          )
                        ),
                        label: "Delays and gate changes"
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        control: AnyView(
                          PMSwitch(
                            props: .init(
                              checked: model.notifyReminders,
                              onCheckedChange: actions.onNotifyRemindersChange
                            )
                          )
                        ),
                        label: "Check-in reminders"
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        control: AnyView(
                          PMSwitch(
                            props: .init(
                              checked: model.notifyOffers,
                              onCheckedChange: actions.onNotifyOffersChange
                            )
                          )
                        ),
                        label: "Offers"
                      )
                    )
                  }
                ),
                title: "Notifications"
              )
            )
            PMConfirmDialog(
              props: .init(
                cancelLabel: "Stay signed in",
                confirmLabel: "Sign out",
                description: "",
                onConfirm: actions.onConfirmSignOut,
                onOpenChange: actions.onSigningOutChange,
                open: model.signingOut,
                title: "Sign out of Outbound?",
                trigger: AnyView(
                  PMButton(
                    props: .init(
                      icon: .signin,
                      label: "Sign out",
                      onClick: actions.onSignOut,
                      appearance: .outlineDanger
                    )
                  )
                )
              )
            )
          }
        ),
        title: "Settings"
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
