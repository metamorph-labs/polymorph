// Emitted from a screen spec (`polymorph-screen/1`): `AccountScreen`, for Android. The screen is
// the spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The
// app renders it from a store that owns the model, its coroutines and its router, and implements
// the actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.fennel

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCodeBlock
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMCopyButton
import dev.polymorph.ui.PMDialog
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineEdit
import dev.polymorph.ui.PMInlineJustify
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMModePreference
import dev.polymorph.ui.PMModeSwitch
import dev.polymorph.ui.PMModeSwitchMessages
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSelectOptionEntry
import dev.polymorph.ui.PMSettingsPage
import dev.polymorph.ui.PMSettingsRow
import dev.polymorph.ui.PMSettingsRowGroup
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMSwitch
import dev.polymorph.ui.PMTagInput
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone

/** What `AccountScreen` shows. `loadStatus` says which of the four load states it is in. */
data class AccountModel(
    val loadStatus: PMLoadStatus,
    val words: AccountWords,
    val name: String,
    val nameError: String?,
    val email: String,
    val emailError: String?,
    val role: String,
    val business: String,
    val businessError: String?,
    val country: String,
    val countryOptions: List<PMSelectOptionEntry>,
    val currency: String,
    val currencyOptions: List<PMSelectOptionEntry>,
    val terms: String,
    val termsOptions: List<PMSelectOptionEntry>,
    val invites: List<String>,
    /** Who is invited, or that nobody is. */
    val invitesHelp: String,
    val invitesOpen: Boolean,
    val reminders: Boolean,
    val remindersLocked: Boolean,
    val remindersHelp: String,
    val weekly: Boolean,
    val planLabel: String,
    val planHelp: String,
    val passwordHelp: String,
    val passwordAction: String,
    val sessionHelp: String,
    val mode: PMModePreference,
    val modeMessages: PMModeSwitchMessages,
    val pairing: String,
    val pairingOptions: List<PMSelectOptionEntry>,
    val density: String,
    val densityOptions: List<PMSelectOptionEntry>,
    val exportOpen: Boolean,
    val csv: String,
    val csvEmpty: Boolean,
    val resetOpen: Boolean,
    val deleteOpen: Boolean,
    val deleteWith: String,
    val deleteWithLabel: String,
) {
    /**
     * The app extends it with values of its own: `AccountModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `AccountScreen`, one function per action. */
interface AccountActions {
    fun onNameCommit(value: String)
    fun onEmailCommit(value: String)
    fun onRoleCommit(value: String)
    fun onBusinessCommit(value: String)
    fun onCountryChange(value: String?)
    fun onCurrencyChange(value: String?)
    fun onTermsChange(value: String?)
    fun onInvitesChange(value: List<String>)
    /**
     * The address in lower case, or nothing when the text is not an address or is the account's
     * own.
     */
    fun validateInvite(value: String): String?
    fun removeInvite(value: String): String
    fun onInvitesAsk()
    fun onInvitesOpenChange(open: Boolean)
    fun onRemindersChange(next: Boolean)
    fun onWeeklyChange(next: Boolean)
    /** Opens the plans. */
    fun onPlans()
    fun onPassword()
    fun onSignOut()
    fun onModeChange(value: PMModePreference)
    fun onPairingChange(value: String?)
    fun onDensityChange(value: String?)
    fun onExport()
    fun onExportOpenChange(open: Boolean)
    fun onSample()
    fun onTour()
    fun onResetAsk()
    fun onResetOpenChange(open: Boolean)
    fun onReset()
    fun onDeleteAsk()
    fun onDeleteOpenChange(open: Boolean)
    fun onDelete()
}

/**
 * The account: the person, the business, the team, reminders, the plan, security, how Fennel looks,
 * the data, and the demonstration's reset.
 */
@Composable
fun AccountScreen(model: AccountModel, actions: AccountActions) {
    PMSettingsPage(
        loadStatus = model.loadStatus,
        title = model.words.title,
        description = model.words.description,
    ) {
        PMSettingsRowGroup(title = model.words.you) {
            PMSettingsRow(
                label = model.words.name,
                control = {
                    PMInlineEdit(
                        value = model.name,
                        onCommit = actions::onNameCommit,
                        label = model.words.name,
                        error = model.nameError,
                        required = true,
                    )
                },
                description = model.words.nameHelp,
            )
            PMSettingsRow(
                label = model.words.email,
                control = {
                    PMInlineEdit(
                        value = model.email,
                        onCommit = actions::onEmailCommit,
                        label = model.words.email,
                        error = model.emailError,
                        required = true,
                    )
                },
                description = model.words.emailHelp,
            )
            PMSettingsRow(
                label = model.words.role,
                control = {
                    PMInlineEdit(
                        value = model.role,
                        onCommit = actions::onRoleCommit,
                        label = model.words.role,
                    )
                },
                description = model.words.roleHelp,
            )
        }
        PMSettingsRowGroup(title = model.words.businessTitle) {
            PMSettingsRow(
                label = model.words.business,
                control = {
                    PMInlineEdit(
                        value = model.business,
                        onCommit = actions::onBusinessCommit,
                        label = model.words.business,
                        error = model.businessError,
                        required = true,
                    )
                },
                description = model.words.businessHelp,
            )
            PMSettingsRow(
                label = model.words.country,
                control = {
                    PMSelect(
                        options = model.countryOptions,
                        value = model.country,
                        onChange = actions::onCountryChange,
                        ariaLabel = model.words.country,
                    )
                },
                description = model.words.countryHelp,
            )
            PMSettingsRow(
                label = model.words.currency,
                control = {
                    PMSelect(
                        options = model.currencyOptions,
                        value = model.currency,
                        onChange = actions::onCurrencyChange,
                        ariaLabel = model.words.currency,
                    )
                },
                description = model.words.currencyHelp,
            )
            PMSettingsRow(
                label = model.words.terms,
                control = {
                    PMSelect(
                        options = model.termsOptions,
                        value = model.terms,
                        onChange = actions::onTermsChange,
                        ariaLabel = model.words.terms,
                    )
                },
                description = model.words.termsHelp,
            )
        }
        PMSettingsRowGroup(title = model.words.team) {
            PMSettingsRow(
                label = model.words.invites,
                control = {
                    PMButton(
                        label = model.words.invitesAction,
                        appearance = PMButtonAppearance.OutlineNeutral,
                        icon = PMIconRole.Team,
                        onClick = actions::onInvitesAsk,
                    )
                },
                description = model.invitesHelp,
            )
        }
        PMSettingsRowGroup(title = model.words.remindersTitle) {
            PMSettingsRow(
                label = model.words.reminders,
                control = {
                    PMSwitch(
                        checked = model.reminders,
                        onCheckedChange = actions::onRemindersChange,
                        disabled = model.remindersLocked,
                        ariaLabel = model.words.reminders,
                    )
                },
                description = model.remindersHelp,
            )
            PMSettingsRow(
                label = model.words.weekly,
                control = {
                    PMSwitch(
                        checked = model.weekly,
                        onCheckedChange = actions::onWeeklyChange,
                        ariaLabel = model.words.weekly,
                    )
                },
                description = model.words.weeklyHelp,
            )
        }
        PMSettingsRowGroup(title = model.words.plan) {
            PMSettingsRow(
                label = model.planLabel,
                control = {
                    PMButton(
                        label = model.words.changePlan,
                        appearance = PMButtonAppearance.OutlineAccent,
                        onClick = actions::onPlans,
                    )
                },
                description = model.planHelp,
            )
        }
        PMSettingsRowGroup(title = model.words.security) {
            PMSettingsRow(
                label = model.words.password,
                control = {
                    PMButton(
                        label = model.passwordAction,
                        appearance = PMButtonAppearance.OutlineNeutral,
                        icon = PMIconRole.Key,
                        onClick = actions::onPassword,
                    )
                },
                description = model.passwordHelp,
            )
            PMSettingsRow(
                label = model.words.session,
                control = {
                    PMButton(
                        label = model.words.signOut,
                        appearance = PMButtonAppearance.OutlineNeutral,
                        icon = PMIconRole.Signout,
                        onClick = actions::onSignOut,
                    )
                },
                description = model.sessionHelp,
            )
        }
        PMSettingsRowGroup(title = model.words.look) {
            PMSettingsRow(
                label = model.words.mode,
                control = {
                    PMModeSwitch(
                        label = model.words.mode,
                        value = model.mode,
                        onChange = actions::onModeChange,
                        messages = model.modeMessages,
                    )
                },
                description = model.words.modeHelp,
            )
            PMSettingsRow(
                label = model.words.pairing,
                control = {
                    PMSelect(
                        options = model.pairingOptions,
                        value = model.pairing,
                        onChange = actions::onPairingChange,
                        ariaLabel = model.words.pairing,
                    )
                },
                description = model.words.pairingHelp,
            )
            PMSettingsRow(
                label = model.words.density,
                control = {
                    PMSelect(
                        options = model.densityOptions,
                        value = model.density,
                        onChange = actions::onDensityChange,
                        ariaLabel = model.words.density,
                    )
                },
                description = model.words.densityHelp,
            )
        }
        PMSettingsRowGroup(title = model.words.data) {
            PMSettingsRow(
                label = model.words.export,
                control = {
                    PMButton(
                        label = model.words.exportAction,
                        appearance = PMButtonAppearance.OutlineNeutral,
                        icon = PMIconRole.Download,
                        onClick = actions::onExport,
                    )
                },
                description = model.words.exportHelp,
            )
            PMSettingsRow(
                label = model.words.sample,
                control = {
                    PMButton(
                        label = model.words.sampleAction,
                        appearance = PMButtonAppearance.OutlineNeutral,
                        onClick = actions::onSample,
                    )
                },
                description = model.words.sampleHelp,
            )
            PMSettingsRow(
                label = model.words.tour,
                control = {
                    PMButton(
                        label = model.words.tourAction,
                        appearance = PMButtonAppearance.OutlineNeutral,
                        onClick = actions::onTour,
                    )
                },
                description = model.words.tourHelp,
            )
        }
        PMSettingsRowGroup(title = model.words.demo) {
            PMSettingsRow(
                label = model.words.reset,
                control = {
                    PMButton(
                        label = model.words.resetAction,
                        appearance = PMButtonAppearance.OutlineDanger,
                        onClick = actions::onResetAsk,
                    )
                },
                description = model.words.resetHelp,
            )
            PMSettingsRow(
                label = model.words.delete,
                control = {
                    PMButton(
                        label = model.words.deleteAction,
                        appearance = PMButtonAppearance.OutlineDanger,
                        icon = PMIconRole.Delete,
                        onClick = actions::onDeleteAsk,
                    )
                },
                description = model.words.deleteHelp,
            )
        }
        PMText(size = PMTextSize.Sm, tone = PMTextTone.Secondary) { Text(model.words.note) }
        PMDialog(
            title = model.words.invites,
            open = model.invitesOpen,
            onOpenChange = actions::onInvitesOpenChange,
            description = model.words.invitesHelp,
            closeLabel = model.words.exportClose,
        ) {
            PMTagInput(
                value = model.invites,
                onChange = actions::onInvitesChange,
                placeholder = model.words.invitesPlaceholder,
                validate = actions::validateInvite,
                removeLabel = actions::removeInvite,
                ariaLabel = model.words.invites,
            )
        }
        PMDialog(
            title = model.words.exportTitle,
            open = model.exportOpen,
            onOpenChange = actions::onExportOpenChange,
            footer = {
                PMInline(gap = PMSpaceStep.S3, justify = PMInlineJustify.End, wrap = true) {
                    PMCopyButton(
                        value = model.csv,
                        label = model.words.exportCopy,
                        copiedLabel = model.words.exportCopied,
                        disabled = model.csvEmpty,
                    )
                }
            },
            closeLabel = model.words.exportClose,
            children = if (model.csvEmpty) {
                { PMText(tone = PMTextTone.Secondary) { Text(model.words.exportEmpty) } }
            } else if (!model.csvEmpty) {
                {
                    PMCodeBlock(
                        language = "text",
                        label = model.words.exportTitle,
                        children = model.csv,
                    )
                }
            } else {
                null
            },
        )
        PMConfirmDialog(
            title = model.words.resetTitle,
            confirmLabel = model.words.resetConfirm,
            onConfirm = actions::onReset,
            description = model.words.resetBody,
            tone = PMConfirmDialogTone.Danger,
            cancelLabel = model.words.cancel,
            open = model.resetOpen,
            onOpenChange = actions::onResetOpenChange,
        )
        PMConfirmDialog(
            title = model.words.deleteTitle,
            confirmLabel = model.words.deleteConfirm,
            onConfirm = actions::onDelete,
            description = model.words.deleteBody,
            tone = PMConfirmDialogTone.Danger,
            cancelLabel = model.words.cancel,
            open = model.deleteOpen,
            onOpenChange = actions::onDeleteOpenChange,
            confirmWith = model.deleteWith,
            confirmWithLabel = model.deleteWithLabel,
            confirmWithError = model.words.mismatch,
        )
    }
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object AccountInert : AccountActions {
    override fun onNameCommit(value: String) {}
    override fun onEmailCommit(value: String) {}
    override fun onRoleCommit(value: String) {}
    override fun onBusinessCommit(value: String) {}
    override fun onCountryChange(value: String?) {}
    override fun onCurrencyChange(value: String?) {}
    override fun onTermsChange(value: String?) {}
    override fun onInvitesChange(value: List<String>) {}
    override fun validateInvite(value: String): String? = null
    override fun removeInvite(value: String): String = ""
    override fun onInvitesAsk() {}
    override fun onInvitesOpenChange(open: Boolean) {}
    override fun onRemindersChange(next: Boolean) {}
    override fun onWeeklyChange(next: Boolean) {}
    override fun onPlans() {}
    override fun onPassword() {}
    override fun onSignOut() {}
    override fun onModeChange(value: PMModePreference) {}
    override fun onPairingChange(value: String?) {}
    override fun onDensityChange(value: String?) {}
    override fun onExport() {}
    override fun onExportOpenChange(open: Boolean) {}
    override fun onSample() {}
    override fun onTour() {}
    override fun onResetAsk() {}
    override fun onResetOpenChange(open: Boolean) {}
    override fun onReset() {}
    override fun onDeleteAsk() {}
    override fun onDeleteOpenChange(open: Boolean) {}
    override fun onDelete() {}
}
