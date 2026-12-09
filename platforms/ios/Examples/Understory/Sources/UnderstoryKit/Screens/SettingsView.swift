// Emitted from a screen spec (`polymorph-screen/1`): `SettingsView`, for iOS. The view is the
// spec's tree and nothing more: it holds no state, calls nothing asynchronous and navigates
// nowhere. The app renders it from a store that owns the model, its tasks and its router, and
// supplies the actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `SettingsView` shows. `loadStatus` says which of the four load states it is in.
struct SettingsModel {
  var loadStatus: PMLoadStatus
  var words: SettingsWords
  /// Every pairing the tokens ship, desktop and azure first.
  var pairingOptions: [PMSelectOptionEntry]
  var pairing: String
  var mode: String
  /// Light, dark, or as the device is.
  var modeOptions: [PMSegmentedControlOption]
  var densityOptions: [PMSelectOptionEntry]
  var density: String
  var toneOptions: [PMSegmentedControlOption]
  var tone: String
  var lengthOptions: [PMSegmentedControlOption]
  var length: String
  var showReasoning: Bool
  /// The instructions as they stand, or the words for none.
  var instructionsNote: String
  var instructionsOpen: Bool
  var instructions: String
  var signOutNote: String
  var keptNote: String
  var resetOpen: Bool
}

/// The code the app supplies to `SettingsView`, one closure per action.
struct SettingsActions {
  let onRetry: @MainActor () -> Void
  let onPairingChange: @MainActor (String?) -> Void
  let onModeChange: @MainActor (String) -> Void
  let onDensityChange: @MainActor (String?) -> Void
  let onToneChange: @MainActor (String) -> Void
  let onLengthChange: @MainActor (String) -> Void
  let onShowReasoningChange: @MainActor (Bool) -> Void
  let onEditInstructions: @MainActor () -> Void
  let onInstructionsOpenChange: @MainActor (Bool) -> Void
  let onInstructionsChange: @MainActor (String) -> Void
  let onSaveInstructions: @MainActor () -> Void
  let onDiscardInstructions: @MainActor () -> Void
  let onSignOut: @MainActor () -> Void
  let onReset: @MainActor () -> Void
  let onResetOpenChange: @MainActor (Bool) -> Void
  let onResetConfirm: @MainActor () -> Void
}

/// How Understory looks on this phone, how Fern replies to the person signed in, the account, and
/// the demo's reset.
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
                title: model.words.appearance,
                children: AnyView(
                  Group {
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
                        label: model.words.mode,
                        control: AnyView(
                          PMSegmentedControl(
                            props: .init(
                              options: model.modeOptions,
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
                title: model.words.fern,
                children: AnyView(
                  Group {
                    PMSettingsRow(
                      props: .init(
                        label: model.words.tone,
                        control: AnyView(
                          PMSegmentedControl(
                            props: .init(
                              options: model.toneOptions,
                              label: model.words.tone,
                              value: model.tone,
                              onChange: actions.onToneChange
                            )
                          )
                        ),
                        description: model.words.toneHelp
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: model.words.length,
                        control: AnyView(
                          PMSegmentedControl(
                            props: .init(
                              options: model.lengthOptions,
                              label: model.words.length,
                              value: model.length,
                              onChange: actions.onLengthChange
                            )
                          )
                        ),
                        description: model.words.lengthHelp
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: model.words.reasoning,
                        control: AnyView(
                          PMSwitch(
                            props: .init(
                              checked: model.showReasoning,
                              onCheckedChange: actions.onShowReasoningChange,
                              ariaLabel: model.words.reasoning
                            )
                          )
                        ),
                        description: model.words.reasoningHelp
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: model.words.instructions,
                        control: AnyView(
                          PMButton(
                            props: .init(
                              label: model.words.edit,
                              appearance: .outlineNeutral,
                              icon: .edit,
                              onClick: actions.onEditInstructions,
                              ariaLabel: model.words.editInstructions
                            )
                          )
                        ),
                        description: model.instructionsNote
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
                      description: model.signOutNote
                    )
                  )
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
                        label: model.words.kept,
                        control: AnyView(PMIcon(props: .init(name: .local))),
                        description: model.keptNote
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: model.words.reset,
                        control: AnyView(
                          PMButton(
                            props: .init(
                              label: model.words.resetButton,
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
            PMDialog(
              props: .init(
                title: model.words.instructions,
                open: model.instructionsOpen,
                onOpenChange: actions.onInstructionsOpenChange,
                description: model.words.instructionsHelp,
                footer: AnyView(
                  PMInline(
                    props: .init(
                      gap: .s2,
                      justify: .end,
                      wrap: true,
                      children: AnyView(
                        Group {
                          PMButton(
                            props: .init(
                              label: model.words.discard,
                              appearance: .outlineNeutral,
                              onClick: actions.onDiscardInstructions
                            )
                          )
                          PMButton(
                            props: .init(
                              label: model.words.save,
                              appearance: .solidAccent,
                              onClick: actions.onSaveInstructions
                            )
                          )
                        }
                      )
                    )
                  )
                ),
                children: AnyView(
                  PMFormField(
                    props: .init(
                      label: model.words.instructionsLabel,
                      children: AnyView(
                        PMTextarea(
                          props: .init(
                            rows: 5,
                            value: model.instructions,
                            onChange: actions.onInstructionsChange,
                            maxLength: 400
                          )
                        )
                      )
                    )
                  )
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
                cancelLabel: model.words.resetCancel,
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
    onPairingChange: { _ in },
    onModeChange: { _ in },
    onDensityChange: { _ in },
    onToneChange: { _ in },
    onLengthChange: { _ in },
    onShowReasoningChange: { _ in },
    onEditInstructions: {},
    onInstructionsOpenChange: { _ in },
    onInstructionsChange: { _ in },
    onSaveInstructions: {},
    onDiscardInstructions: {},
    onSignOut: {},
    onReset: {},
    onResetOpenChange: { _ in },
    onResetConfirm: {}
  )
}
