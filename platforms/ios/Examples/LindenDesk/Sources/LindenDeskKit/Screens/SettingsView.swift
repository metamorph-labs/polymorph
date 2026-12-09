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
  /// The person signed in.
  var name: String
  /// Their name without a title, which the Avatar draws initials from.
  var avatarName: String
  /// Their role and their clinics.
  var detail: String
  /// The pairing the app wears, as `system_palette`.
  var pairing: String?
  var pairingOptions: [PMSelectOptionEntry]
  /// `system`, `light` or `dark`.
  var mode: String
  var modeOptions: [PMSegmentedControlOption]
  /// The density chosen; `null` is the theme's own.
  var density: String?
  var densityOptions: [PMSelectOptionEntry]
  var region: String?
  var regionOptions: [PMSelectOptionEntry]
  var clock: String
  var clockOptions: [PMSegmentedControlOption]
  var weekStart: String?
  var weekStartOptions: [PMSelectOptionEntry]
  /// For example: today, the time now and the week's first day, as the choices write them.
  var sample: String
  /// Whether the person chooses the clinic Today opens on: a practitioner's Today is their own.
  var choosesClinic: Bool
  /// The clinic chosen; `null` is the person's own.
  var clinicShown: String?
  var clinicOptions: [PMSelectOptionEntry]
  /// Who is signed in.
  var signOutHelp: String
}

/// The code the app supplies to `SettingsView`, one closure per action.
struct SettingsActions {
  let onPairingChange: @MainActor (String?) -> Void
  let onModeChange: @MainActor (String) -> Void
  let onDensityChange: @MainActor (String?) -> Void
  let onRegionChange: @MainActor (String?) -> Void
  let onClockChange: @MainActor (String) -> Void
  let onWeekStartChange: @MainActor (String?) -> Void
  let onClinicShownChange: @MainActor (String?) -> Void
  /// Starts the tour again on Today.
  let onTour: @MainActor () -> Void
  /// Presents the PIN sheet.
  let onChangePin: @MainActor () -> Void
  let onLock: @MainActor () -> Void
  /// Builds the demo data again.
  let onReset: @MainActor () -> Void
  let onSignOut: @MainActor () -> Void
  /// What the failed state's Try again does.
  let onRetry: @MainActor () -> Void
}

/// Linden Desk's settings: who is signed in, the look, how dates and times read, the clinic shown
/// first, the tour, the desk PIN and the lock, resetting the demo data and signing out.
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
            PMCard(
              props: .init(
                title: model.name,
                description: model.detail,
                leading: AnyView(PMAvatar(props: .init(name: model.avatarName)))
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
                              emptyOption: model.words.densityTheme,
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
            PMStack(
              props: .init(
                gap: .s2,
                children: AnyView(
                  Group {
                    PMSettingsRow.Group(
                      props: .init(
                        title: model.words.time,
                        children: AnyView(
                          Group {
                            PMSettingsRow(
                              props: .init(
                                label: model.words.region,
                                control: AnyView(
                                  PMSelect(
                                    props: .init(
                                      options: model.regionOptions,
                                      value: model.region,
                                      onChange: actions.onRegionChange
                                    )
                                  )
                                ),
                                description: model.words.regionHelp
                              )
                            )
                            PMSettingsRow(
                              props: .init(
                                label: model.words.clock,
                                control: AnyView(
                                  PMSegmentedControl(
                                    props: .init(
                                      options: model.clockOptions,
                                      label: model.words.clock,
                                      value: model.clock,
                                      onChange: actions.onClockChange,
                                      size: .sm
                                    )
                                  )
                                ),
                                description: model.words.clockHelp
                              )
                            )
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
                          }
                        )
                      )
                    )
                    PMText(
                      props: .init(
                        size: .sm,
                        tone: .secondary,
                        children: AnyView(Text(verbatim: model.sample))
                      )
                    )
                  }
                )
              )
            )
            PMSettingsRow.Group(
              props: .init(
                title: model.words.desk,
                children: AnyView(
                  Group {
                    if model.choosesClinic {
                      PMSettingsRow(
                        props: .init(
                          label: model.words.defaultClinic,
                          control: AnyView(
                            PMSelect(
                              props: .init(
                                options: model.clinicOptions,
                                emptyOption: model.words.ownClinic,
                                value: model.clinicShown,
                                onChange: actions.onClinicShownChange
                              )
                            )
                          ),
                          description: model.words.defaultClinicHelp
                        )
                      )
                    }
                    PMSettingsRow(
                      props: .init(
                        label: model.words.tour,
                        control: AnyView(
                          PMButton(
                            props: .init(
                              label: model.words.tourAction,
                              appearance: .outlineNeutral,
                              icon: .refresh,
                              onClick: actions.onTour
                            )
                          )
                        ),
                        description: model.words.tourHelp
                      )
                    )
                  }
                )
              )
            )
            PMSettingsRow.Group(
              props: .init(
                title: model.words.security,
                children: AnyView(
                  Group {
                    PMSettingsRow(
                      props: .init(
                        label: model.words.pin,
                        control: AnyView(
                          PMButton(
                            props: .init(
                              label: model.words.pinAction,
                              appearance: .outlineNeutral,
                              icon: .key,
                              onClick: actions.onChangePin
                            )
                          )
                        ),
                        description: model.words.pinHelp
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: model.words.lock,
                        control: AnyView(
                          PMButton(
                            props: .init(
                              label: model.words.lockAction,
                              appearance: .outlineNeutral,
                              icon: .locked,
                              onClick: actions.onLock
                            )
                          )
                        ),
                        description: model.words.lockHelp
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
                        PMConfirmDialog(
                          props: .init(
                            title: model.words.resetTitle,
                            confirmLabel: model.words.resetConfirm,
                            onConfirm: actions.onReset,
                            description: model.words.resetBody,
                            tone: .danger,
                            cancelLabel: model.words.resetCancel,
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
                        PMConfirmDialog(
                          props: .init(
                            title: model.words.signOutTitle,
                            confirmLabel: model.words.signOutConfirm,
                            onConfirm: actions.onSignOut,
                            description: model.words.signOutBody,
                            tone: .accent,
                            cancelLabel: model.words.signOutCancel,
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
                      description: model.signOutHelp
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
    onPairingChange: { _ in },
    onModeChange: { _ in },
    onDensityChange: { _ in },
    onRegionChange: { _ in },
    onClockChange: { _ in },
    onWeekStartChange: { _ in },
    onClinicShownChange: { _ in },
    onTour: {},
    onChangePin: {},
    onLock: {},
    onReset: {},
    onSignOut: {},
    onRetry: {}
  )
}
