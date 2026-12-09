// Emitted from a screen spec (`polymorph-screen/1`): `SettingsView`, for iOS. The view is the
// spec's tree and nothing more: it holds no state, calls nothing asynchronous and navigates
// nowhere. The app renders it from a store that owns the model, its tasks and its router, and
// supplies the actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `SettingsView` shows. `loadStatus` says which of the four load states it is in.
struct SettingsModel {
  var loadStatus: PMLoadStatus
  var theme: String?
  var themeOptions: [PMSelectOptionEntry]
  var density: String?
  var densityOptions: [PMSelectOptionEntry]
  var pageSize: String?
  var pageSizeOptions: [PMSelectOptionEntry]
  var maxSize: String?
  var maxSizeOptions: [PMSelectOptionEntry]
  var ratio: String?
  var ratioOptions: [PMSelectOptionEntry]
  var exportSize: String?
  var exportSizeOptions: [PMSelectOptionEntry]
  var mode: String
  var modeOptions: [PMSegmentedControlOption]
  var confirmDelete: Bool
  var follow: Bool
  /// The five people of Saltmarsh Collective, the person signed in marked.
  var team: [TeamRow]
  /// What the studio holds, in words.
  var kept: String
  /// The bytes the added files take.
  var held: Double
  /// The room the demo allows them.
  var allowance: Double
  /// The bytes held of the room, in words.
  var heldText: String
  var nothingAdded: Bool
  var clearing: Bool
  var resetting: Bool
  /// Who is signed in, in words.
  var signedInAs: String
  var signingOut: Bool
}

/// The code the app supplies to `SettingsView`, one closure per action.
struct SettingsActions {
  let onThemeChange: @MainActor (String?) -> Void
  let onDensityChange: @MainActor (String?) -> Void
  let onPageSizeChange: @MainActor (String?) -> Void
  let onMaxSizeChange: @MainActor (String?) -> Void
  let onRatioChange: @MainActor (String?) -> Void
  let onExportSizeChange: @MainActor (String?) -> Void
  let onModeChange: @MainActor (String) -> Void
  let onConfirmDeleteChange: @MainActor (Bool) -> Void
  let onFollowChange: @MainActor (Bool) -> Void
  let onClearingChange: @MainActor (Bool) -> Void
  let onClear: @MainActor () -> Void
  let onConfirmClear: @MainActor () -> Void
  let onResettingChange: @MainActor (Bool) -> Void
  let onReset: @MainActor () -> Void
  let onConfirmReset: @MainActor () -> Void
  let onSigningOutChange: @MainActor (Bool) -> Void
  let onSignOut: @MainActor () -> Void
  let onConfirmSignOut: @MainActor () -> Void
  let onRetry: @MainActor () -> Void
}

/// Fernlight's settings: how it looks, how the library, the editor and the show behave, the team,
/// the data kept on the phone, and signing out.
@MainActor
struct SettingsView: View {
  let model: SettingsModel
  let actions: SettingsActions

  var body: some View {
    PMSettingsPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: "Settings",
        description: "How Fernlight looks and behaves for you. Each change applies as you make it.",
        children: AnyView(
          Group {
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
                              options: model.themeOptions,
                              value: model.theme,
                              onChange: actions.onThemeChange,
                              ariaLabel: "Theme"
                            )
                          )
                        ),
                        description: "Each theme is a whole look: its shapes, its type and its colours."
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
                        label: "Spacing",
                        control: AnyView(
                          PMSelect(
                            props: .init(
                              options: model.densityOptions,
                              value: model.density,
                              onChange: actions.onDensityChange,
                              ariaLabel: "Spacing"
                            )
                          )
                        ),
                        description: "How much room controls and rows take."
                      )
                    )
                  }
                )
              )
            )
            PMSettingsRow.Group(
              props: .init(
                title: "Library",
                children: AnyView(
                  Group {
                    PMSettingsRow(
                      props: .init(
                        label: "Pictures on a page",
                        control: AnyView(
                          PMSelect(
                            props: .init(
                              options: model.pageSizeOptions,
                              value: model.pageSize,
                              onChange: actions.onPageSizeChange,
                              ariaLabel: "Pictures on a page"
                            )
                          )
                        ),
                        description: "How many pictures the library shows before the next page."
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: "Largest file",
                        control: AnyView(
                          PMSelect(
                            props: .init(
                              options: model.maxSizeOptions,
                              value: model.maxSize,
                              onChange: actions.onMaxSizeChange,
                              ariaLabel: "Largest file"
                            )
                          )
                        ),
                        description: "A picture over this size is refused when you add it."
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: "Ask before deleting",
                        control: AnyView(
                          PMSwitch(
                            props: .init(
                              checked: model.confirmDelete,
                              onCheckedChange: actions.onConfirmDeleteChange,
                              ariaLabel: "Ask before deleting"
                            )
                          )
                        ),
                        description: "Deleted pictures go to Recently deleted and can be put back, so asking is off to begin with."
                      )
                    )
                  }
                )
              )
            )
            PMSettingsRow.Group(
              props: .init(
                title: "Editor",
                children: AnyView(
                  Group {
                    PMSettingsRow(
                      props: .init(
                        label: "Crop to start with",
                        control: AnyView(
                          PMSelect(
                            props: .init(
                              options: model.ratioOptions,
                              value: model.ratio,
                              onChange: actions.onRatioChange,
                              ariaLabel: "Crop to start with"
                            )
                          )
                        ),
                        description: "The shape the editor opens with. You can change it for each picture."
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: "Longest edge of an edit",
                        control: AnyView(
                          PMSelect(
                            props: .init(
                              options: model.exportSizeOptions,
                              value: model.exportSize,
                              onChange: actions.onExportSizeChange,
                              ariaLabel: "Longest edge of an edit"
                            )
                          )
                        ),
                        description: "An edited picture is saved no larger than this."
                      )
                    )
                  }
                )
              )
            )
            PMSettingsRow.Group(
              props: .init(
                title: "The show",
                children: AnyView(
                  PMSettingsRow(
                    props: .init(
                      label: "Follow the spoken line",
                      control: AnyView(
                        PMSwitch(
                          props: .init(
                            checked: model.follow,
                            onCheckedChange: actions.onFollowChange,
                            ariaLabel: "Follow the spoken line"
                          )
                        )
                      ),
                      description: "While an episode plays, its transcript marks the line being spoken."
                    )
                  )
                )
              )
            )
            PMSettingsRow.Group(
              props: .init(
                title: "Team",
                children: AnyView(
                  ForEach(model.team, id: \.id) { person in
                    PMSettingsRow(
                      props: .init(
                        label: person.label,
                        control: AnyView(PMAvatar(props: .init(name: person.name, size: .sm))),
                        description: person.about
                      )
                    )
                  }
                )
              )
            )
            PMSettingsRow.Group(
              props: .init(
                title: "Your data",
                children: AnyView(
                  Group {
                    PMSettingsRow(
                      props: .init(
                        label: "What Fernlight keeps here",
                        control: AnyView(
                          PMMeter(
                            props: .init(
                              label: "Room used by added files",
                              value: model.held,
                              max: model.allowance,
                              valueText: model.heldText
                            )
                          )
                        ),
                        description: model.kept
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: "Clear added files",
                        control: AnyView(
                          PMConfirmDialog(
                            props: .init(
                              title: "Clear the added files?",
                              confirmLabel: "Clear them",
                              onConfirm: actions.onConfirmClear,
                              description: "Every picture you added, every edit you saved and every take you recorded is removed. This cannot be undone.",
                              tone: .danger,
                              cancelLabel: "Keep them",
                              trigger: AnyView(
                                PMButton(
                                  props: .init(
                                    label: "Clear them",
                                    appearance: .outlineNeutral,
                                    icon: .delete,
                                    disabled: model.nothingAdded,
                                    onClick: actions.onClear
                                  )
                                )
                              ),
                              open: model.clearing,
                              onOpenChange: actions.onClearingChange
                            )
                          )
                        ),
                        description: "Removes the pictures, edits and takes you added on this phone. The seeded studio stays."
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: "Reset the demo data",
                        control: AnyView(
                          PMConfirmDialog(
                            props: .init(
                              title: "Reset the demo data?",
                              confirmLabel: "Reset",
                              onConfirm: actions.onConfirmReset,
                              description: "Everything you added, edited, recorded and scheduled is removed. The look you chose stays.",
                              tone: .danger,
                              cancelLabel: "Keep my changes",
                              trigger: AnyView(
                                PMButton(
                                  props: .init(
                                    label: "Reset the demo data",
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
                        description: "Puts the library, the albums and the show back as they were, and removes every file you added."
                      )
                    )
                  }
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
                            title: "Sign out of Fernlight?",
                            confirmLabel: "Sign out",
                            onConfirm: actions.onConfirmSignOut,
                            description: "The studio stays as you left it on this phone. Pick any account to come back.",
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
    onThemeChange: { _ in },
    onDensityChange: { _ in },
    onPageSizeChange: { _ in },
    onMaxSizeChange: { _ in },
    onRatioChange: { _ in },
    onExportSizeChange: { _ in },
    onModeChange: { _ in },
    onConfirmDeleteChange: { _ in },
    onFollowChange: { _ in },
    onClearingChange: { _ in },
    onClear: {},
    onConfirmClear: {},
    onResettingChange: { _ in },
    onReset: {},
    onConfirmReset: {},
    onSigningOutChange: { _ in },
    onSignOut: {},
    onConfirmSignOut: {},
    onRetry: {}
  )
}
