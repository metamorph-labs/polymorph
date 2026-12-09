// Emitted from a screen spec (`polymorph-screen/1`): `SettingsScreen`, for Android. The screen is
// the spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The
// app renders it from a store that owns the model, its coroutines and its router, and implements
// the actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.fernlight

import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import dev.polymorph.ui.PMAvatar
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMMeter
import dev.polymorph.ui.PMModePreference
import dev.polymorph.ui.PMModeSwitch
import dev.polymorph.ui.PMModeSwitchMessages
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSelectOptionEntry
import dev.polymorph.ui.PMSettingsPage
import dev.polymorph.ui.PMSettingsRow
import dev.polymorph.ui.PMSettingsRowGroup
import dev.polymorph.ui.PMSwitch

/** What `SettingsScreen` shows. `loadStatus` says which of the four load states it is in. */
data class SettingsModel(
    val loadStatus: PMLoadStatus,
    val words: SettingsWords,
    val pairing: String,
    val pairingOptions: List<PMSelectOptionEntry>,
    val mode: PMModePreference,
    val modeMessages: PMModeSwitchMessages,
    val density: String,
    val densityOptions: List<PMSelectOptionEntry>,
    val pageSize: String,
    val pageSizeOptions: List<PMSelectOptionEntry>,
    val maxSize: String,
    val maxSizeOptions: List<PMSelectOptionEntry>,
    val confirmDelete: Boolean,
    val ratio: String,
    val ratioOptions: List<PMSelectOptionEntry>,
    val exportSize: String,
    val exportSizeOptions: List<PMSelectOptionEntry>,
    val follow: Boolean,
    /** The five people of Saltmarsh Collective, the person signed in first. */
    val team: List<TeamRow>,
    /** Megabytes the files added on this phone take. */
    val storageUsed: Double,
    /** The demo's allowance, in megabytes. */
    val storageRoom: Double,
    val storageText: String,
    val nothingAdded: Boolean,
    val clearOpen: Boolean,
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
    fun onPairingChange(value: String?)
    fun onModeChange(value: PMModePreference)
    fun onDensityChange(value: String?)
    fun onPageSizeChange(value: String?)
    fun onMaxSizeChange(value: String?)
    fun onConfirmDeleteChange(next: Boolean)
    fun onRatioChange(value: String?)
    fun onExportSizeChange(value: String?)
    fun onFollowChange(next: Boolean)
    fun onClearAsk()
    fun onClearOpenChange(open: Boolean)
    fun onClear()
    fun onResetAsk()
    fun onResetOpenChange(open: Boolean)
    fun onReset()
    fun onSignOutAsk()
    fun onSignOutOpenChange(open: Boolean)
    fun onSignOut()
}

/**
 * Fernlight's settings: the look, the library, the editor and the show for the person signed in,
 * the team, what this phone keeps with the way to start again, and signing out.
 */
@Composable
fun SettingsScreen(model: SettingsModel, actions: SettingsActions) {
    PMSettingsPage(
        loadStatus = model.loadStatus,
        title = model.words.title,
        description = model.words.description,
    ) {
        PMSettingsRowGroup(title = model.words.look) {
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
        PMSettingsRowGroup(title = model.words.library) {
            PMSettingsRow(
                label = model.words.pageSize,
                control = {
                    PMSelect(
                        options = model.pageSizeOptions,
                        value = model.pageSize,
                        onChange = actions::onPageSizeChange,
                        ariaLabel = model.words.pageSize,
                    )
                },
                description = model.words.pageSizeHelp,
            )
            PMSettingsRow(
                label = model.words.maxSize,
                control = {
                    PMSelect(
                        options = model.maxSizeOptions,
                        value = model.maxSize,
                        onChange = actions::onMaxSizeChange,
                        ariaLabel = model.words.maxSize,
                    )
                },
                description = model.words.maxSizeHelp,
            )
            PMSettingsRow(
                label = model.words.confirmDelete,
                control = {
                    PMSwitch(
                        checked = model.confirmDelete,
                        onCheckedChange = actions::onConfirmDeleteChange,
                        ariaLabel = model.words.confirmDelete,
                    )
                },
                description = model.words.confirmDeleteHelp,
            )
        }
        PMSettingsRowGroup(title = model.words.editor) {
            PMSettingsRow(
                label = model.words.ratio,
                control = {
                    PMSelect(
                        options = model.ratioOptions,
                        value = model.ratio,
                        onChange = actions::onRatioChange,
                        ariaLabel = model.words.ratio,
                    )
                },
                description = model.words.ratioHelp,
            )
            PMSettingsRow(
                label = model.words.exportSize,
                control = {
                    PMSelect(
                        options = model.exportSizeOptions,
                        value = model.exportSize,
                        onChange = actions::onExportSizeChange,
                        ariaLabel = model.words.exportSize,
                    )
                },
                description = model.words.exportSizeHelp,
            )
        }
        PMSettingsRowGroup(title = model.words.show) {
            PMSettingsRow(
                label = model.words.follow,
                control = {
                    PMSwitch(
                        checked = model.follow,
                        onCheckedChange = actions::onFollowChange,
                        ariaLabel = model.words.follow,
                    )
                },
                description = model.words.followHelp,
            )
        }
        PMSettingsRowGroup(title = model.words.team) {
            model.team.forEach { person ->
                key(person.id) {
                    PMSettingsRow(
                        label = person.name,
                        control = { PMAvatar(name = person.name, size = PMControlSize.Md) },
                        description = person.detail,
                    )
                }
            }
        }
        PMSettingsRowGroup(title = model.words.data) {
            PMSettingsRow(
                label = model.words.storage,
                control = {
                    PMMeter(
                        label = model.words.storageLabel,
                        value = model.storageUsed,
                        max = model.storageRoom,
                        warning = 35.0,
                        danger = 45.0,
                        valueText = model.storageText,
                    )
                },
                description = model.words.storageAbout,
            )
            PMSettingsRow(
                label = model.words.clear,
                control = {
                    PMButton(
                        label = model.words.clearButton,
                        appearance = PMButtonAppearance.OutlineDanger,
                        disabled = model.nothingAdded,
                        onClick = actions::onClearAsk,
                    )
                },
                description = model.words.clearHelp,
            )
            PMSettingsRow(
                label = model.words.reset,
                control = {
                    PMButton(
                        label = model.words.resetButton,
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
            title = model.words.clearTitle,
            confirmLabel = model.words.clearButton,
            onConfirm = actions::onClear,
            description = model.words.clearBody,
            tone = PMConfirmDialogTone.Danger,
            cancelLabel = model.words.resetCancel,
            open = model.clearOpen,
            onOpenChange = actions::onClearOpenChange,
        )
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
            confirmLabel = model.words.signOut,
            onConfirm = actions::onSignOut,
            description = model.words.signOutBody,
            tone = PMConfirmDialogTone.Accent,
            cancelLabel = model.words.signOutKeep,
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
    override fun onPairingChange(value: String?) {}
    override fun onModeChange(value: PMModePreference) {}
    override fun onDensityChange(value: String?) {}
    override fun onPageSizeChange(value: String?) {}
    override fun onMaxSizeChange(value: String?) {}
    override fun onConfirmDeleteChange(next: Boolean) {}
    override fun onRatioChange(value: String?) {}
    override fun onExportSizeChange(value: String?) {}
    override fun onFollowChange(next: Boolean) {}
    override fun onClearAsk() {}
    override fun onClearOpenChange(open: Boolean) {}
    override fun onClear() {}
    override fun onResetAsk() {}
    override fun onResetOpenChange(open: Boolean) {}
    override fun onReset() {}
    override fun onSignOutAsk() {}
    override fun onSignOutOpenChange(open: Boolean) {}
    override fun onSignOut() {}
}
