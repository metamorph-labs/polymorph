// Emitted from a screen spec (`polymorph-screen/1`): `SettingsView`, for iOS. The view is the
// spec's tree and nothing more: it holds no state, calls nothing asynchronous and navigates
// nowhere. The app renders it from a store that owns the model, its tasks and its router, and
// supplies the actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `SettingsView` shows. `loadStatus` says which of the four load states it is in.
struct SettingsModel {
  var loadStatus: PMLoadStatus
  /// The screen's words.
  var words: SettingsWords
  var name: String
  var role: String
  var pairing: String?
  var pairings: [PMSelectOptionEntry]
  var mode: String
  var modes: [PMSegmentedControlOption]
  var density: String?
  var densities: [PMSelectOptionEntry]
  var env: String?
  var envs: [PMSelectOptionEntry]
  var clock: String
  var clocks: [PMSegmentedControlOption]
  var window: String?
  var windows: [PMSelectOptionEntry]
  var wrap: Bool
  var live: Bool
  var notifyDeploys: Bool
  var notifyIncidents: Bool
  var resetting: Bool
  var signingOut: Bool
  var cancel: String
}

/// The code the app supplies to `SettingsView`, one closure per action.
struct SettingsActions {
  let onNameCommit: @MainActor (String) -> Void
  /// Asks to confirm signing out.
  let onSignOut: @MainActor () -> Void
  let onPairingChange: @MainActor (String?) -> Void
  let onModeChange: @MainActor (String) -> Void
  let onDensityChange: @MainActor (String?) -> Void
  let onEnvChange: @MainActor (String?) -> Void
  let onClockChange: @MainActor (String) -> Void
  let onWindowChange: @MainActor (String?) -> Void
  let onWrapChange: @MainActor (Bool) -> Void
  let onLiveChange: @MainActor (Bool) -> Void
  let onNotifyDeploysChange: @MainActor (Bool) -> Void
  let onNotifyIncidentsChange: @MainActor (Bool) -> Void
  /// Asks to confirm the reset.
  let onReset: @MainActor () -> Void
  let onResettingChange: @MainActor (Bool) -> Void
  let onConfirmReset: @MainActor () -> Void
  let onSigningOutChange: @MainActor (Bool) -> Void
  let onConfirmSignOut: @MainActor () -> Void
  let onRetry: @MainActor () -> Void
}

/// The person's account, how the console looks, what it shows, what it tells them, the demo data
/// and signing out.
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
                title: model.words.account,
                children: AnyView(
                  Group {
                    PMSettingsRow(
                      props: .init(
                        label: model.words.name,
                        control: AnyView(
                          PMInlineEdit(
                            props: .init(
                              value: model.name,
                              onCommit: actions.onNameCommit,
                              label: model.words.name,
                              required: true,
                              maxLength: 60
                            )
                          )
                        ),
                        description: model.words.nameHelp
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: model.words.role,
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
            PMSettingsRow.Group(
              props: .init(
                title: model.words.look,
                children: AnyView(
                  Group {
                    PMSettingsRow(
                      props: .init(
                        label: model.words.system,
                        control: AnyView(
                          PMSelect(
                            props: .init(
                              options: model.pairings,
                              value: model.pairing,
                              onChange: actions.onPairingChange,
                              ariaLabel: model.words.system
                            )
                          )
                        ),
                        description: model.words.systemHelp
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: model.words.mode,
                        control: AnyView(
                          PMSegmentedControl(
                            props: .init(
                              options: model.modes,
                              label: model.words.mode,
                              value: model.mode,
                              onChange: actions.onModeChange
                            )
                          )
                        ),
                        description: model.words.modeHelp
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: model.words.density,
                        control: AnyView(
                          PMSelect(
                            props: .init(
                              options: model.densities,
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
                title: model.words.console,
                children: AnyView(
                  Group {
                    PMSettingsRow(
                      props: .init(
                        label: model.words.environment,
                        control: AnyView(
                          PMSelect(
                            props: .init(
                              options: model.envs,
                              value: model.env,
                              onChange: actions.onEnvChange,
                              ariaLabel: model.words.environment
                            )
                          )
                        ),
                        description: model.words.environmentHelp
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: model.words.clock,
                        control: AnyView(
                          PMSegmentedControl(
                            props: .init(
                              options: model.clocks,
                              label: model.words.clock,
                              value: model.clock,
                              onChange: actions.onClockChange
                            )
                          )
                        ),
                        description: model.words.clockHelp
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: model.words.window,
                        control: AnyView(
                          PMSelect(
                            props: .init(
                              options: model.windows,
                              value: model.window,
                              onChange: actions.onWindowChange,
                              ariaLabel: model.words.window
                            )
                          )
                        ),
                        description: model.words.windowHelp
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: model.words.wrap,
                        control: AnyView(
                          PMSwitch(
                            props: .init(checked: model.wrap, onCheckedChange: actions.onWrapChange)
                          )
                        ),
                        description: model.words.wrapHelp
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: model.words.live,
                        control: AnyView(
                          PMSwitch(
                            props: .init(checked: model.live, onCheckedChange: actions.onLiveChange)
                          )
                        ),
                        description: model.words.liveHelp
                      )
                    )
                  }
                )
              )
            )
            PMSettingsRow.Group(
              props: .init(
                title: model.words.notify,
                children: AnyView(
                  Group {
                    PMSettingsRow(
                      props: .init(
                        label: model.words.deploys,
                        control: AnyView(
                          PMSwitch(
                            props: .init(
                              checked: model.notifyDeploys,
                              onCheckedChange: actions.onNotifyDeploysChange
                            )
                          )
                        ),
                        description: model.words.deploysHelp
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: model.words.incidents,
                        control: AnyView(
                          PMSwitch(
                            props: .init(
                              checked: model.notifyIncidents,
                              onCheckedChange: actions.onNotifyIncidentsChange
                            )
                          )
                        ),
                        description: model.words.incidentsHelp
                      )
                    )
                  }
                )
              )
            )
            PMSettingsRow.Group(
              props: .init(
                title: model.words.data,
                children: AnyView(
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
                )
              )
            )
            PMConfirmDialog(
              props: .init(
                title: model.words.resetTitle,
                confirmLabel: model.words.resetConfirm,
                onConfirm: actions.onConfirmReset,
                description: model.words.resetBody,
                tone: .danger,
                cancelLabel: model.cancel,
                open: model.resetting,
                onOpenChange: actions.onResettingChange
              )
            )
            PMConfirmDialog(
              props: .init(
                title: model.words.signOutTitle,
                confirmLabel: model.words.signOut,
                onConfirm: actions.onConfirmSignOut,
                description: model.words.signOutBody,
                tone: .accent,
                cancelLabel: model.cancel,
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
    onSignOut: {},
    onPairingChange: { _ in },
    onModeChange: { _ in },
    onDensityChange: { _ in },
    onEnvChange: { _ in },
    onClockChange: { _ in },
    onWindowChange: { _ in },
    onWrapChange: { _ in },
    onLiveChange: { _ in },
    onNotifyDeploysChange: { _ in },
    onNotifyIncidentsChange: { _ in },
    onReset: {},
    onResettingChange: { _ in },
    onConfirmReset: {},
    onSigningOutChange: { _ in },
    onConfirmSignOut: {},
    onRetry: {}
  )
}
