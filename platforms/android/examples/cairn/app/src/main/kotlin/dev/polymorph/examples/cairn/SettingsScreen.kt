// Emitted from a screen spec (`polymorph-screen/1`): `SettingsScreen`, for Android. The screen is
// the spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The
// app renders it from a store that owns the model, its coroutines and its router, and implements
// the actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.cairn

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInlineEdit
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMModePreference
import dev.polymorph.ui.PMModeSwitch
import dev.polymorph.ui.PMModeSwitchMessages
import dev.polymorph.ui.PMSegmentedControl
import dev.polymorph.ui.PMSegmentedControlOption
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSelectOptionEntry
import dev.polymorph.ui.PMSettingsPage
import dev.polymorph.ui.PMSettingsRow
import dev.polymorph.ui.PMSettingsRowGroup
import dev.polymorph.ui.PMSwitch
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextTone

/** What `SettingsScreen` shows. `loadStatus` says which of the four load states it is in. */
data class SettingsModel(
    val loadStatus: PMLoadStatus,
    val title: String,
    val description: String,
    val backLabel: String,
    /** The screen's words. */
    val words: SettingsWords,
    val name: String,
    /** Why the name typed cannot be used, or null. */
    val nameError: String?,
    val role: String,
    val email: String,
    /** The pairing worn, as system/palette. */
    val pairing: String,
    val pairingOptions: List<PMSelectOptionEntry>,
    val mode: PMModePreference,
    val modeMessages: PMModeSwitchMessages,
    val density: String,
    val densityOptions: List<PMSelectOptionEntry>,
    val startPage: String,
    val startPageOptions: List<PMSelectOptionEntry>,
    val perPage: String,
    val perPageOptions: List<PMSegmentedControlOption>,
    val notifyAssigned: Boolean,
    val notifyMentions: Boolean,
    val notifyStatus: Boolean,
    val resetOpen: Boolean,
    val signOutHelp: String,
    val signOutOpen: Boolean,
) {
    /**
     * The app extends it with values of its own: `SettingsModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `SettingsScreen`, one function per action. */
interface SettingsActions {
    fun onBack()
    fun onNameCommit(value: String)
    fun onPairingChange(value: String?)
    fun onModeChange(value: PMModePreference)
    fun onDensityChange(value: String?)
    fun onStartPageChange(value: String?)
    fun onPerPageChange(value: String)
    fun onNotifyAssignedChange(next: Boolean)
    fun onNotifyMentionsChange(next: Boolean)
    fun onNotifyStatusChange(next: Boolean)
    fun onResetAsk()
    fun onResetOpenChange(open: Boolean)
    /** Puts the workspace back to the seed. */
    fun onReset()
    fun onSignOutAsk()
    fun onSignOutOpenChange(open: Boolean)
    fun onSignOut()
}

/**
 * Settings: the person's name, the look of the app, where it opens, what notifies them, the demo
 * data and signing out.
 */
@Composable
fun SettingsScreen(model: SettingsModel, actions: SettingsActions) {
    PMSettingsPage(
        loadStatus = model.loadStatus,
        title = model.title,
        description = model.description,
        backLabel = model.backLabel,
        onBack = actions::onBack,
    ) {
        PMSettingsRowGroup(title = model.words.profile) {
            PMSettingsRow(
                label = model.words.name,
                control = {
                    PMInlineEdit(
                        value = model.name,
                        onCommit = actions::onNameCommit,
                        label = model.words.nameLabel,
                        error = model.nameError,
                        required = true,
                    )
                },
            )
            PMSettingsRow(
                label = model.words.role,
                control = { PMText(tone = PMTextTone.Secondary) { Text(model.role) } },
            )
            PMSettingsRow(
                label = model.words.email,
                control = { PMText(tone = PMTextTone.Secondary) { Text(model.email) } },
            )
        }
        PMSettingsRowGroup(title = model.words.appearance) {
            PMSettingsRow(
                label = model.words.theme,
                control = {
                    PMSelect(
                        options = model.pairingOptions,
                        value = model.pairing,
                        onChange = actions::onPairingChange,
                        ariaLabel = model.words.theme,
                    )
                },
                description = model.words.themeHelp,
            )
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
        PMSettingsRowGroup(title = model.words.preferences) {
            PMSettingsRow(
                label = model.words.startPage,
                control = {
                    PMSelect(
                        options = model.startPageOptions,
                        value = model.startPage,
                        onChange = actions::onStartPageChange,
                        ariaLabel = model.words.startPage,
                    )
                },
                description = model.words.startPageHelp,
            )
            PMSettingsRow(
                label = model.words.perPage,
                control = {
                    PMSegmentedControl(
                        options = model.perPageOptions,
                        label = model.words.perPage,
                        value = model.perPage,
                        onChange = actions::onPerPageChange,
                    )
                },
                description = model.words.perPageHelp,
            )
        }
        PMSettingsRowGroup(title = model.words.notifications) {
            PMSettingsRow(
                label = model.words.notifyAssigned,
                control = {
                    PMSwitch(
                        checked = model.notifyAssigned,
                        onCheckedChange = actions::onNotifyAssignedChange,
                        ariaLabel = model.words.notifyAssigned,
                    )
                },
            )
            PMSettingsRow(
                label = model.words.notifyMentions,
                control = {
                    PMSwitch(
                        checked = model.notifyMentions,
                        onCheckedChange = actions::onNotifyMentionsChange,
                        ariaLabel = model.words.notifyMentions,
                    )
                },
            )
            PMSettingsRow(
                label = model.words.notifyStatus,
                control = {
                    PMSwitch(
                        checked = model.notifyStatus,
                        onCheckedChange = actions::onNotifyStatusChange,
                        ariaLabel = model.words.notifyStatus,
                    )
                },
            )
        }
        PMSettingsRowGroup(title = model.words.data) {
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
        }
        PMSettingsRowGroup(title = model.words.account) {
            PMSettingsRow(
                label = model.words.signOut,
                control = {
                    PMButton(
                        label = model.words.signOut,
                        appearance = PMButtonAppearance.OutlineNeutral,
                        icon = PMIconRole.Signout,
                        onClick = actions::onSignOutAsk,
                    )
                },
                description = model.signOutHelp,
            )
        }
        PMConfirmDialog(
            title = model.words.resetTitle,
            confirmLabel = model.words.resetConfirm,
            onConfirm = actions::onReset,
            description = model.words.resetBody,
            tone = PMConfirmDialogTone.Danger,
            cancelLabel = model.words.resetCancel,
            open = model.resetOpen,
            onOpenChange = actions::onResetOpenChange,
        )
        PMConfirmDialog(
            title = model.words.signOutTitle,
            confirmLabel = model.words.signOutConfirm,
            onConfirm = actions::onSignOut,
            description = model.words.signOutBody,
            tone = PMConfirmDialogTone.Accent,
            cancelLabel = model.words.signOutCancel,
            open = model.signOutOpen,
            onOpenChange = actions::onSignOutOpenChange,
        )
    }
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object SettingsInert : SettingsActions {
    override fun onBack() {}
    override fun onNameCommit(value: String) {}
    override fun onPairingChange(value: String?) {}
    override fun onModeChange(value: PMModePreference) {}
    override fun onDensityChange(value: String?) {}
    override fun onStartPageChange(value: String?) {}
    override fun onPerPageChange(value: String) {}
    override fun onNotifyAssignedChange(next: Boolean) {}
    override fun onNotifyMentionsChange(next: Boolean) {}
    override fun onNotifyStatusChange(next: Boolean) {}
    override fun onResetAsk() {}
    override fun onResetOpenChange(open: Boolean) {}
    override fun onReset() {}
    override fun onSignOutAsk() {}
    override fun onSignOutOpenChange(open: Boolean) {}
    override fun onSignOut() {}
}
