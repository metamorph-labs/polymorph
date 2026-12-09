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
  var role: String
  var email: String
  /// The pairing the app wears, as `system_palette`.
  var pairing: String?
  var pairingOptions: [PMSelectOptionEntry]
  /// `system`, `light` or `dark`.
  var mode: String
  var modeOptions: [PMSegmentedControlOption]
  /// `theme`, `compact`, `standard` or `comfortable`.
  var density: String?
  var densityOptions: [PMSelectOptionEntry]
  var startPage: String?
  var startPageOptions: [PMSelectOptionEntry]
  var perPage: String?
  var perPageOptions: [PMSelectOptionEntry]
  var notifyAssigned: Bool
  var notifyMentions: Bool
  var notifyStatus: Bool
  /// Whether the reset confirmation is open.
  var resetting: Bool
  /// Whether the sign-out confirmation is open.
  var signingOut: Bool
  /// Who is signed in, under the sign-out row.
  var signedInAs: String
}

/// The code the app supplies to `SettingsView`, one closure per action.
struct SettingsActions {
  let onNameCommit: @MainActor (String) -> Void
  let onPairingChange: @MainActor (String?) -> Void
  let onModeChange: @MainActor (String) -> Void
  let onDensityChange: @MainActor (String?) -> Void
  let onStartPageChange: @MainActor (String?) -> Void
  let onPerPageChange: @MainActor (String?) -> Void
  let onNotifyAssignedChange: @MainActor (Bool) -> Void
  let onNotifyMentionsChange: @MainActor (Bool) -> Void
  let onNotifyStatusChange: @MainActor (Bool) -> Void
  let onResettingChange: @MainActor (Bool) -> Void
  let onReset: @MainActor () -> Void
  let onConfirmReset: @MainActor () -> Void
  let onSigningOutChange: @MainActor (Bool) -> Void
  let onSignOut: @MainActor () -> Void
  let onConfirmSignOut: @MainActor () -> Void
}

/// Cairn's settings: the person's name, the theme, mode and density, where the app opens and how
/// long a page is, the notification switches, resetting the demo data and signing out.
@MainActor
struct SettingsView: View {
  let model: SettingsModel
  let actions: SettingsActions

  var body: some View {
    PMSettingsPage(
      props: .init(
        loadStatus: model.loadStatus,
        title: "Settings",
        description: "Each change applies at once.",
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
                              required: true,
                              maxLength: 60
                            )
                          )
                        )
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: "Role",
                        control: AnyView(
                          PMText(
                            props: .init(
                              tone: .secondary,
                              children: AnyView(Text(verbatim: model.role))
                            )
                          )
                        )
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: "Email",
                        control: AnyView(
                          PMText(
                            props: .init(
                              tone: .secondary,
                              children: AnyView(Text(verbatim: model.email))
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
                              value: model.pairing,
                              onChange: actions.onPairingChange,
                              ariaLabel: "Theme"
                            )
                          )
                        ),
                        description: "Each theme brings its own colour, type and shape."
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
                    PMSettingsRow(
                      props: .init(
                        label: "Density",
                        control: AnyView(
                          PMSelect(
                            props: .init(
                              options: model.densityOptions,
                              value: model.density,
                              onChange: actions.onDensityChange,
                              ariaLabel: "Density"
                            )
                          )
                        ),
                        description: "How much room rows and controls take."
                      )
                    )
                  }
                )
              )
            )
            PMSettingsRow.Group(
              props: .init(
                title: "Preferences",
                children: AnyView(
                  Group {
                    PMSettingsRow(
                      props: .init(
                        label: "Start page",
                        control: AnyView(
                          PMSelect(
                            props: .init(
                              options: model.startPageOptions,
                              value: model.startPage,
                              onChange: actions.onStartPageChange,
                              ariaLabel: "Start page"
                            )
                          )
                        ),
                        description: "Where Cairn opens after you sign in."
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: "Rows on a page",
                        control: AnyView(
                          PMSelect(
                            props: .init(
                              options: model.perPageOptions,
                              value: model.perPage,
                              onChange: actions.onPerPageChange,
                              ariaLabel: "Rows on a page"
                            )
                          )
                        ),
                        description: "How many issues a page of a list holds."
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
                        label: "When an issue is assigned to me",
                        control: AnyView(
                          PMSwitch(
                            props: .init(
                              checked: model.notifyAssigned,
                              onCheckedChange: actions.onNotifyAssignedChange,
                              ariaLabel: "When an issue is assigned to me"
                            )
                          )
                        )
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: "When someone mentions me",
                        control: AnyView(
                          PMSwitch(
                            props: .init(
                              checked: model.notifyMentions,
                              onCheckedChange: actions.onNotifyMentionsChange,
                              ariaLabel: "When someone mentions me"
                            )
                          )
                        )
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: "When one of my issues changes status",
                        control: AnyView(
                          PMSwitch(
                            props: .init(
                              checked: model.notifyStatus,
                              onCheckedChange: actions.onNotifyStatusChange,
                              ariaLabel: "When one of my issues changes status"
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
                title: "Demo data",
                children: AnyView(
                  PMSettingsRow(
                    props: .init(
                      label: "Reset the demo data",
                      control: AnyView(
                        PMConfirmDialog(
                          props: .init(
                            title: "Reset the demo data?",
                            confirmLabel: "Reset everything",
                            onConfirm: actions.onConfirmReset,
                            description: "Everything you created, changed or deleted goes back to the seeded state.",
                            tone: .danger,
                            cancelLabel: "Keep my changes",
                            trigger: AnyView(
                              PMButton(
                                props: .init(
                                  label: "Reset",
                                  appearance: .outlineDanger,
                                  icon: .refresh,
                                  onClick: actions.onReset
                                )
                              )
                            ),
                            open: model.resetting,
                            onOpenChange: actions.onResettingChange
                          )
                        )
                      ),
                      description: "Puts every issue, view and notification back to how it started."
                    )
                  )
                )
              )
            )
            PMSettingsRow.Group(
              props: .init(
                title: "Account",
                children: AnyView(
                  PMSettingsRow(
                    props: .init(
                      label: "Sign out",
                      control: AnyView(
                        PMConfirmDialog(
                          props: .init(
                            title: "Sign out of Cairn?",
                            confirmLabel: "Sign out",
                            onConfirm: actions.onConfirmSignOut,
                            description: "Your changes stay on this phone.",
                            tone: .danger,
                            cancelLabel: "Stay",
                            trigger: AnyView(
                              PMButton(
                                props: .init(
                                  label: "Sign out",
                                  appearance: .outlineNeutral,
                                  icon: .signout,
                                  onClick: actions.onSignOut
                                )
                              )
                            ),
                            open: model.signingOut,
                            onOpenChange: actions.onSigningOutChange
                          )
                        )
                      ),
                      description: model.signedInAs
                    )
                  )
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
    onNameCommit: { _ in },
    onPairingChange: { _ in },
    onModeChange: { _ in },
    onDensityChange: { _ in },
    onStartPageChange: { _ in },
    onPerPageChange: { _ in },
    onNotifyAssignedChange: { _ in },
    onNotifyMentionsChange: { _ in },
    onNotifyStatusChange: { _ in },
    onResettingChange: { _ in },
    onReset: {},
    onConfirmReset: {},
    onSigningOutChange: { _ in },
    onSignOut: {},
    onConfirmSignOut: {}
  )
}
