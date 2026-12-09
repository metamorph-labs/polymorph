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
  /// The name on the mail the person sends.
  var name: String
  var workEmail: String
  var personalEmail: String
  /// The pairing the app wears, as `system_palette`.
  var pairing: String?
  var pairings: [PMSelectOptionEntry]
  /// `system`, `light` or `dark`.
  var mode: String
  var modes: [PMSegmentedControlOption]
  var density: String?
  var densities: [PMSelectOptionEntry]
  var undoSeconds: String?
  var undoOptions: [PMSelectOptionEntry]
  var markRead: Bool
  var afterArchive: String?
  var afterOptions: [PMSelectOptionEntry]
  var liveReplies: Bool
  /// Whether the reset confirmation is open.
  var resetting: Bool
  var signedInAs: String
  /// Whether the sign-out confirmation is open.
  var signingOut: Bool
}

/// The code the app supplies to `SettingsView`, one closure per action.
struct SettingsActions {
  let onNameCommit: @MainActor (String) -> Void
  let onPairingChange: @MainActor (String?) -> Void
  let onModeChange: @MainActor (String) -> Void
  let onDensityChange: @MainActor (String?) -> Void
  let onUndoChange: @MainActor (String?) -> Void
  let onMarkReadChange: @MainActor (Bool) -> Void
  let onAfterArchiveChange: @MainActor (String?) -> Void
  let onLiveRepliesChange: @MainActor (Bool) -> Void
  let onOpenLabels: @MainActor () -> Void
  let onOpenReplies: @MainActor () -> Void
  let onOpenFilters: @MainActor () -> Void
  let onResettingChange: @MainActor (Bool) -> Void
  let onReset: @MainActor () -> Void
  let onConfirmReset: @MainActor () -> Void
  let onSigningOutChange: @MainActor (Bool) -> Void
  let onSignOut: @MainActor () -> Void
  let onConfirmSignOut: @MainActor () -> Void
  /// Loads the screen again after it failed.
  let onRetry: @MainActor () -> Void
}

/// Sorrel's settings: the profile, the theme, mode and density, how mail behaves, the pages that
/// organise it, resetting the demo and signing out.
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
                title: model.words.profile,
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
                              maxLength: 80
                            )
                          )
                        ),
                        description: model.words.nameHelp
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: model.words.workAddress,
                        control: AnyView(
                          PMCopyButton(
                            props: .init(
                              value: model.workEmail,
                              label: model.words.copyWork,
                              copiedLabel: model.words.copied,
                              size: .sm
                            )
                          )
                        ),
                        description: model.workEmail
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: model.words.personalAddress,
                        control: AnyView(
                          PMCopyButton(
                            props: .init(
                              value: model.personalEmail,
                              label: model.words.copyPersonal,
                              copiedLabel: model.words.copied,
                              size: .sm
                            )
                          )
                        ),
                        description: model.personalEmail
                      )
                    )
                  }
                )
              )
            )
            PMSettingsRow.Group(
              props: .init(
                title: model.words.appearance,
                children: AnyView(
                  Group {
                    PMSettingsRow(
                      props: .init(
                        label: model.words.theme,
                        control: AnyView(
                          PMSelect(
                            props: .init(
                              options: model.pairings,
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
                        )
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
                title: model.words.mail,
                children: AnyView(
                  Group {
                    PMSettingsRow(
                      props: .init(
                        label: model.words.undo,
                        control: AnyView(
                          PMSelect(
                            props: .init(
                              options: model.undoOptions,
                              value: model.undoSeconds,
                              onChange: actions.onUndoChange
                            )
                          )
                        ),
                        description: model.words.undoHelp
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: model.words.markRead,
                        control: AnyView(
                          PMSwitch(
                            props: .init(
                              checked: model.markRead,
                              onCheckedChange: actions.onMarkReadChange
                            )
                          )
                        ),
                        description: model.words.markReadHelp
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: model.words.afterArchive,
                        control: AnyView(
                          PMSelect(
                            props: .init(
                              options: model.afterOptions,
                              value: model.afterArchive,
                              onChange: actions.onAfterArchiveChange
                            )
                          )
                        ),
                        description: model.words.afterArchiveHelp
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: model.words.liveReplies,
                        control: AnyView(
                          PMSwitch(
                            props: .init(
                              checked: model.liveReplies,
                              onCheckedChange: actions.onLiveRepliesChange
                            )
                          )
                        ),
                        description: model.words.liveRepliesHelp
                      )
                    )
                  }
                )
              )
            )
            PMSettingsRow.Group(
              props: .init(
                title: model.words.more,
                children: AnyView(
                  Group {
                    PMSettingsRow(
                      props: .init(
                        label: model.words.labels,
                        control: AnyView(
                          PMButton(
                            props: .init(
                              label: model.words.openLabels,
                              appearance: .outlineNeutral,
                              size: .sm,
                              trailingIcon: .next,
                              onClick: actions.onOpenLabels
                            )
                          )
                        ),
                        description: model.words.labelsHelp
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: model.words.replies,
                        control: AnyView(
                          PMButton(
                            props: .init(
                              label: model.words.openReplies,
                              appearance: .outlineNeutral,
                              size: .sm,
                              trailingIcon: .next,
                              onClick: actions.onOpenReplies
                            )
                          )
                        ),
                        description: model.words.repliesHelp
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: model.words.filters,
                        control: AnyView(
                          PMButton(
                            props: .init(
                              label: model.words.openFilters,
                              appearance: .outlineNeutral,
                              size: .sm,
                              trailingIcon: .next,
                              onClick: actions.onOpenFilters
                            )
                          )
                        ),
                        description: model.words.filtersHelp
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
                  PMSettingsRow(
                    props: .init(
                      label: model.words.reset,
                      control: AnyView(
                        PMConfirmDialog(
                          props: .init(
                            title: model.words.resetTitle,
                            confirmLabel: model.words.resetAction,
                            onConfirm: actions.onConfirmReset,
                            description: model.words.resetBody,
                            tone: .danger,
                            cancelLabel: model.words.resetCancel,
                            trigger: AnyView(
                              PMButton(
                                props: .init(
                                  label: model.words.resetAction,
                                  appearance: .outlineDanger,
                                  size: .sm,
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
                      description: model.words.resetHelp
                    )
                  )
                )
              )
            )
            PMSettingsRow.Group(
              props: .init(
                title: model.words.session,
                children: AnyView(
                  PMSettingsRow(
                    props: .init(
                      label: model.signedInAs,
                      control: AnyView(
                        PMConfirmDialog(
                          props: .init(
                            title: model.words.signOutTitle,
                            confirmLabel: model.words.signOut,
                            onConfirm: actions.onConfirmSignOut,
                            description: model.words.signOutBody,
                            tone: .danger,
                            cancelLabel: model.words.stay,
                            trigger: AnyView(
                              PMButton(
                                props: .init(
                                  label: model.words.signOut,
                                  appearance: .outlineDanger,
                                  size: .sm,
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
                      description: model.words.signOutHelp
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
    onUndoChange: { _ in },
    onMarkReadChange: { _ in },
    onAfterArchiveChange: { _ in },
    onLiveRepliesChange: { _ in },
    onOpenLabels: {},
    onOpenReplies: {},
    onOpenFilters: {},
    onResettingChange: { _ in },
    onReset: {},
    onConfirmReset: {},
    onSigningOutChange: { _ in },
    onSignOut: {},
    onConfirmSignOut: {},
    onRetry: {}
  )
}
