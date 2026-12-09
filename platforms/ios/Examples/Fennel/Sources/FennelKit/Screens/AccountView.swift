// Emitted from a screen spec (`polymorph-screen/1`): `AccountView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `AccountView` shows. `loadStatus` says which of the four load states it is in.
struct AccountModel {
  var loadStatus: PMLoadStatus
  /// The screen's words.
  var words: AccountWords
  var name: String
  var nameError: String?
  var email: String
  var emailError: String?
  var role: String
  var businessName: String
  var country: String?
  var countries: [PMSelectOptionEntry]
  var currency: String?
  var currencies: [PMSelectOptionEntry]
  var terms: String?
  var termsOptions: [PMSelectOptionEntry]
  var invites: [String]
  var reminders: Bool
  /// Starter has no automatic reminders.
  var remindersLocked: Bool
  var remindersDescription: String
  var weekly: Bool
  /// The plan the account is on, in words.
  var planLine: String
  var passwordDescription: String
  var passwordAction: String
  var mode: String
  var modes: [PMSegmentedControlOption]
  var pairing: String?
  var pairings: [PMSelectOptionEntry]
  var density: String?
  var densities: [PMSelectOptionEntry]
  var resetting: Bool
  var signedInAs: String
  var deleting: Bool
  /// The address to type.
  var confirmWith: String
  var confirmWithLabel: String
  var cancel: String
}

/// The code the app supplies to `AccountView`, one closure per action.
struct AccountActions {
  let onNameCommit: @MainActor (String) -> Void
  let onEmailCommit: @MainActor (String) -> Void
  let onRoleCommit: @MainActor (String) -> Void
  let onBusinessNameCommit: @MainActor (String) -> Void
  let onCountryChange: @MainActor (String?) -> Void
  let onCurrencyChange: @MainActor (String?) -> Void
  let onTermsChange: @MainActor (String?) -> Void
  let onInvitesChange: @MainActor ([String]) -> Void
  /// Why an address cannot be invited, or nothing.
  let validateInvite: @MainActor (String) -> String?
  /// The name of the button that removes an address.
  let removeInvite: @MainActor (String) -> String
  let onRemindersChange: @MainActor (Bool) -> Void
  let onWeeklyChange: @MainActor (Bool) -> Void
  let onPlan: @MainActor () -> Void
  let onPassword: @MainActor () -> Void
  let onModeChange: @MainActor (String) -> Void
  let onPairingChange: @MainActor (String?) -> Void
  let onDensityChange: @MainActor (String?) -> Void
  let onTour: @MainActor () -> Void
  let onExport: @MainActor () -> Void
  let onSample: @MainActor () -> Void
  let onResettingChange: @MainActor (Bool) -> Void
  let onReset: @MainActor () -> Void
  let onSignOut: @MainActor () -> Void
  let onDeletingChange: @MainActor (Bool) -> Void
  let onDelete: @MainActor () -> Void
}

/// The account: who the person is, their business and team, reminders, the plan, the password, how
/// Fennel looks, their data, resetting the demo, signing out and deleting the account.
@MainActor
struct AccountView: View {
  let model: AccountModel
  let actions: AccountActions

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
                title: model.words.you,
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
                              error: model.nameError,
                              required: true
                            )
                          )
                        ),
                        description: model.words.nameDescription
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: model.words.email,
                        control: AnyView(
                          PMInlineEdit(
                            props: .init(
                              value: model.email,
                              onCommit: actions.onEmailCommit,
                              label: model.words.email,
                              error: model.emailError,
                              required: true
                            )
                          )
                        ),
                        description: model.words.emailDescription
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: model.words.role,
                        control: AnyView(
                          PMInlineEdit(
                            props: .init(
                              value: model.role,
                              onCommit: actions.onRoleCommit,
                              label: model.words.role,
                              placeholder: model.words.notSet
                            )
                          )
                        ),
                        description: model.words.roleDescription
                      )
                    )
                  }
                )
              )
            )
            PMSettingsRow.Group(
              props: .init(
                title: model.words.business,
                children: AnyView(
                  Group {
                    PMSettingsRow(
                      props: .init(
                        label: model.words.businessName,
                        control: AnyView(
                          PMInlineEdit(
                            props: .init(
                              value: model.businessName,
                              onCommit: actions.onBusinessNameCommit,
                              label: model.words.businessName,
                              placeholder: model.words.notSet
                            )
                          )
                        ),
                        description: model.words.businessNameDescription
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: model.words.country,
                        control: AnyView(
                          PMSelect(
                            props: .init(
                              options: model.countries,
                              size: .sm,
                              value: model.country,
                              onChange: actions.onCountryChange,
                              ariaLabel: model.words.country
                            )
                          )
                        ),
                        description: model.words.countryDescription
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: model.words.currency,
                        control: AnyView(
                          PMSelect(
                            props: .init(
                              options: model.currencies,
                              size: .sm,
                              value: model.currency,
                              onChange: actions.onCurrencyChange,
                              ariaLabel: model.words.currency
                            )
                          )
                        ),
                        description: model.words.currencyDescription
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: model.words.terms,
                        control: AnyView(
                          PMSelect(
                            props: .init(
                              options: model.termsOptions,
                              size: .sm,
                              value: model.terms,
                              onChange: actions.onTermsChange,
                              ariaLabel: model.words.terms
                            )
                          )
                        ),
                        description: model.words.termsDescription
                      )
                    )
                  }
                )
              )
            )
            PMSettingsRow.Group(
              props: .init(
                title: model.words.team,
                children: AnyView(
                  Group {
                    PMSettingsRow(
                      props: .init(
                        label: model.words.invites,
                        control: AnyView(
                          PMTagInput(
                            props: .init(
                              value: model.invites,
                              onChange: actions.onInvitesChange,
                              placeholder: model.words.invitesPlaceholder,
                              validate: actions.validateInvite,
                              size: .sm,
                              removeLabel: actions.removeInvite,
                              ariaLabel: model.words.invites
                            )
                          )
                        ),
                        description: model.words.invitesDescription
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: model.words.reminders,
                        control: AnyView(
                          PMSwitch(
                            props: .init(
                              checked: model.reminders,
                              onCheckedChange: actions.onRemindersChange,
                              disabled: model.remindersLocked,
                              ariaLabel: model.words.reminders
                            )
                          )
                        ),
                        description: model.remindersDescription
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: model.words.weekly,
                        control: AnyView(
                          PMSwitch(
                            props: .init(
                              checked: model.weekly,
                              onCheckedChange: actions.onWeeklyChange,
                              ariaLabel: model.words.weekly
                            )
                          )
                        ),
                        description: model.words.weeklyDescription
                      )
                    )
                  }
                )
              )
            )
            PMSettingsRow.Group(
              props: .init(
                title: model.words.plan,
                children: AnyView(
                  PMSettingsRow(
                    props: .init(
                      label: model.planLine,
                      control: AnyView(
                        PMButton(
                          props: .init(
                            label: model.words.manage,
                            appearance: .outlineNeutral,
                            size: .sm,
                            icon: .next,
                            onClick: actions.onPlan
                          )
                        )
                      )
                    )
                  )
                )
              )
            )
            PMSettingsRow.Group(
              props: .init(
                title: model.words.security,
                children: AnyView(
                  PMSettingsRow(
                    props: .init(
                      label: model.words.password,
                      control: AnyView(
                        PMButton(
                          props: .init(
                            label: model.passwordAction,
                            appearance: .outlineNeutral,
                            size: .sm,
                            icon: .key,
                            onClick: actions.onPassword
                          )
                        )
                      ),
                      description: model.passwordDescription
                    )
                  )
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
                        label: model.words.mode,
                        control: AnyView(
                          PMSegmentedControl(
                            props: .init(
                              options: model.modes,
                              label: model.words.mode,
                              value: model.mode,
                              onChange: actions.onModeChange,
                              size: .sm
                            )
                          )
                        ),
                        description: model.words.modeDescription
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: model.words.pairing,
                        control: AnyView(
                          PMSelect(
                            props: .init(
                              options: model.pairings,
                              size: .sm,
                              value: model.pairing,
                              onChange: actions.onPairingChange,
                              ariaLabel: model.words.pairing
                            )
                          )
                        ),
                        description: model.words.pairingDescription
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: model.words.density,
                        control: AnyView(
                          PMSelect(
                            props: .init(
                              options: model.densities,
                              size: .sm,
                              value: model.density,
                              onChange: actions.onDensityChange,
                              ariaLabel: model.words.density
                            )
                          )
                        ),
                        description: model.words.densityDescription
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: model.words.tour,
                        control: AnyView(
                          PMButton(
                            props: .init(
                              label: model.words.tourAction,
                              appearance: .outlineNeutral,
                              size: .sm,
                              icon: .help,
                              onClick: actions.onTour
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
                title: model.words.data,
                children: AnyView(
                  Group {
                    PMSettingsRow(
                      props: .init(
                        label: model.words.export,
                        control: AnyView(
                          PMButton(
                            props: .init(
                              label: model.words.exportAction,
                              appearance: .outlineNeutral,
                              size: .sm,
                              icon: .download,
                              onClick: actions.onExport
                            )
                          )
                        ),
                        description: model.words.exportDescription
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: model.words.sample,
                        control: AnyView(
                          PMButton(
                            props: .init(
                              label: model.words.sampleAction,
                              appearance: .outlineNeutral,
                              size: .sm,
                              icon: .add,
                              onClick: actions.onSample
                            )
                          )
                        ),
                        description: model.words.sampleDescription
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
                            confirmLabel: model.words.reset,
                            onConfirm: actions.onReset,
                            description: model.words.resetBody,
                            tone: .danger,
                            cancelLabel: model.cancel,
                            trigger: AnyView(
                              PMButton(
                                props: .init(
                                  label: model.words.resetAction,
                                  appearance: .outlineNeutral,
                                  size: .sm,
                                  icon: .refresh
                                )
                              )
                            ),
                            open: model.resetting,
                            onOpenChange: actions.onResettingChange
                          )
                        )
                      ),
                      description: model.words.resetDescription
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
                      label: model.words.signOut,
                      control: AnyView(
                        PMButton(
                          props: .init(
                            label: model.words.signOut,
                            appearance: .outlineNeutral,
                            size: .sm,
                            icon: .signout,
                            onClick: actions.onSignOut
                          )
                        )
                      ),
                      description: model.signedInAs
                    )
                  )
                )
              )
            )
            PMSettingsRow.Group(
              props: .init(
                title: model.words.danger,
                children: AnyView(
                  PMSettingsRow(
                    props: .init(
                      label: model.words.delete,
                      control: AnyView(
                        PMConfirmDialog(
                          props: .init(
                            title: model.words.deleteTitle,
                            confirmLabel: model.words.deleteAction,
                            onConfirm: actions.onDelete,
                            description: model.words.deleteBody,
                            tone: .danger,
                            cancelLabel: model.cancel,
                            trigger: AnyView(
                              PMButton(
                                props: .init(
                                  label: model.words.deleteAction,
                                  appearance: .outlineDanger,
                                  size: .sm,
                                  icon: .delete
                                )
                              )
                            ),
                            open: model.deleting,
                            onOpenChange: actions.onDeletingChange,
                            confirmWith: model.confirmWith,
                            confirmWithLabel: model.confirmWithLabel,
                            confirmWithError: model.words.mismatch
                          )
                        )
                      ),
                      description: model.words.deleteDescription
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

extension AccountActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onNameCommit: { _ in },
    onEmailCommit: { _ in },
    onRoleCommit: { _ in },
    onBusinessNameCommit: { _ in },
    onCountryChange: { _ in },
    onCurrencyChange: { _ in },
    onTermsChange: { _ in },
    onInvitesChange: { _ in },
    validateInvite: { _ in nil },
    removeInvite: { _ in "" },
    onRemindersChange: { _ in },
    onWeeklyChange: { _ in },
    onPlan: {},
    onPassword: {},
    onModeChange: { _ in },
    onPairingChange: { _ in },
    onDensityChange: { _ in },
    onTour: {},
    onExport: {},
    onSample: {},
    onResettingChange: { _ in },
    onReset: {},
    onSignOut: {},
    onDeletingChange: { _ in },
    onDelete: {}
  )
}
