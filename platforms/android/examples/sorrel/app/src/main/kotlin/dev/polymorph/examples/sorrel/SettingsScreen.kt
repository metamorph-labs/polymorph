// Emitted from a screen spec (`polymorph-screen/1`): `SettingsScreen`, for Android. The screen is
// the spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The
// app renders it from a store that owns the model, its coroutines and its router, and implements
// the actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.sorrel

import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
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
    val name: String,
    val addresses: List<AddressRow>,
    val pairing: String?,
    val pairingOptions: List<PMSelectOptionEntry>,
    val mode: PMModePreference,
    val modeMessages: PMModeSwitchMessages,
    val undo: String?,
    val undoOptions: List<PMSelectOptionEntry>,
    val markRead: Boolean,
    val afterArchive: String?,
    val afterArchiveOptions: List<PMSelectOptionEntry>,
    val liveReplies: Boolean,
    val resetOpen: Boolean,
    val signedInAs: String,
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
    fun onRetry()
    fun onNameCommit(value: String)
    fun onCopy(email: String)
    fun onPairingChange(value: String?)
    fun onModeChange(value: PMModePreference)
    fun onUndoChange(value: String?)
    fun onMarkReadChange(next: Boolean)
    fun onAfterArchiveChange(value: String?)
    fun onLiveRepliesChange(next: Boolean)
    fun onLabels()
    fun onReplies()
    fun onFilters()
    fun onResetOpenChange(open: Boolean)
    fun onResetAsk()
    fun onReset()
    fun onSignOutOpenChange(open: Boolean)
    fun onSignOutAsk()
    fun onSignOut()
}

/**
 * Sorrel's settings: the name people see, the look, how mail behaves, the pages for labels, replies
 * and filters, resetting the demo and signing out.
 */
@Composable
fun SettingsScreen(model: SettingsModel, actions: SettingsActions) {
    PMSettingsPage(
        loadStatus = model.loadStatus,
        onRetry = actions::onRetry,
        title = model.words.TITLE,
        description = model.words.DESCRIPTION,
    ) {
        PMSettingsRowGroup(title = model.words.PROFILE) {
            PMSettingsRow(
                label = model.words.NAME,
                control = {
                    PMInlineEdit(
                        value = model.name,
                        onCommit = actions::onNameCommit,
                        label = model.words.NAME,
                        required = true,
                    )
                },
                description = model.words.NAME_HELP,
            )
            model.addresses.forEach { address ->
                key(address.email) {
                    PMSettingsRow(
                        label = address.label,
                        control = {
                            PMButton(
                                label = address.copyLabel,
                                appearance = PMButtonAppearance.GhostNeutral,
                                icon = PMIconRole.Copy,
                                iconOnly = true,
                                onClick = { actions.onCopy(address.email) },
                            )
                        },
                        description = address.email,
                    )
                }
            }
        }
        PMSettingsRowGroup(title = model.words.APPEARANCE) {
            PMSettingsRow(
                label = model.words.THEME,
                control = {
                    PMSelect(
                        options = model.pairingOptions,
                        value = model.pairing,
                        onChange = actions::onPairingChange,
                        ariaLabel = model.words.THEME,
                    )
                },
                description = model.words.THEME_HELP,
            )
            PMSettingsRow(
                label = model.words.MODE,
                control = {
                    PMModeSwitch(
                        label = model.words.MODE,
                        value = model.mode,
                        onChange = actions::onModeChange,
                        messages = model.modeMessages,
                    )
                },
            )
        }
        PMSettingsRowGroup(title = model.words.MAIL) {
            PMSettingsRow(
                label = model.words.UNDO,
                control = {
                    PMSelect(
                        options = model.undoOptions,
                        value = model.undo,
                        onChange = actions::onUndoChange,
                        ariaLabel = model.words.UNDO,
                    )
                },
                description = model.words.UNDO_HELP,
            )
            PMSettingsRow(
                label = model.words.MARK_READ,
                control = {
                    PMSwitch(
                        checked = model.markRead,
                        onCheckedChange = actions::onMarkReadChange,
                        ariaLabel = model.words.MARK_READ,
                    )
                },
                description = model.words.MARK_READ_HELP,
            )
            PMSettingsRow(
                label = model.words.AFTER_ARCHIVE,
                control = {
                    PMSelect(
                        options = model.afterArchiveOptions,
                        value = model.afterArchive,
                        onChange = actions::onAfterArchiveChange,
                        ariaLabel = model.words.AFTER_ARCHIVE,
                    )
                },
                description = model.words.AFTER_ARCHIVE_HELP,
            )
            PMSettingsRow(
                label = model.words.LIVE_REPLIES,
                control = {
                    PMSwitch(
                        checked = model.liveReplies,
                        onCheckedChange = actions::onLiveRepliesChange,
                        ariaLabel = model.words.LIVE_REPLIES,
                    )
                },
                description = model.words.LIVE_REPLIES_HELP,
            )
        }
        PMSettingsRowGroup(title = model.words.MORE) {
            PMSettingsRow(
                label = model.words.LABELS,
                control = {
                    PMButton(
                        label = model.words.LABELS,
                        appearance = PMButtonAppearance.GhostNeutral,
                        icon = PMIconRole.Next,
                        iconOnly = true,
                        onClick = actions::onLabels,
                    )
                },
                description = model.words.LABELS_HELP,
            )
            PMSettingsRow(
                label = model.words.REPLIES,
                control = {
                    PMButton(
                        label = model.words.REPLIES,
                        appearance = PMButtonAppearance.GhostNeutral,
                        icon = PMIconRole.Next,
                        iconOnly = true,
                        onClick = actions::onReplies,
                    )
                },
                description = model.words.REPLIES_HELP,
            )
            PMSettingsRow(
                label = model.words.FILTERS,
                control = {
                    PMButton(
                        label = model.words.FILTERS,
                        appearance = PMButtonAppearance.GhostNeutral,
                        icon = PMIconRole.Next,
                        iconOnly = true,
                        onClick = actions::onFilters,
                    )
                },
                description = model.words.FILTERS_HELP,
            )
        }
        PMSettingsRowGroup(title = model.words.DEMO) {
            PMSettingsRow(
                label = model.words.RESET,
                control = {
                    PMButton(
                        label = model.words.RESET_ACTION,
                        appearance = PMButtonAppearance.OutlineDanger,
                        onClick = actions::onResetAsk,
                    )
                },
                description = model.words.RESET_HELP,
            )
        }
        PMSettingsRowGroup(title = model.words.SESSION) {
            PMSettingsRow(
                label = model.signedInAs,
                control = {
                    PMButton(
                        label = model.words.SIGN_OUT,
                        appearance = PMButtonAppearance.OutlineDanger,
                        icon = PMIconRole.Signout,
                        onClick = actions::onSignOutAsk,
                    )
                },
                description = model.words.SIGN_OUT_HELP,
            )
        }
        PMConfirmDialog(
            title = model.words.RESET_TITLE,
            confirmLabel = model.words.RESET_ACTION,
            onConfirm = actions::onReset,
            description = model.words.RESET_BODY,
            tone = PMConfirmDialogTone.Danger,
            cancelLabel = model.words.RESET_CANCEL,
            open = model.resetOpen,
            onOpenChange = actions::onResetOpenChange,
        )
        PMConfirmDialog(
            title = model.words.SIGN_OUT_TITLE,
            confirmLabel = model.words.SIGN_OUT,
            onConfirm = actions::onSignOut,
            description = model.words.SIGN_OUT_BODY,
            tone = PMConfirmDialogTone.Danger,
            cancelLabel = model.words.STAY,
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
    override fun onRetry() {}
    override fun onNameCommit(value: String) {}
    override fun onCopy(email: String) {}
    override fun onPairingChange(value: String?) {}
    override fun onModeChange(value: PMModePreference) {}
    override fun onUndoChange(value: String?) {}
    override fun onMarkReadChange(next: Boolean) {}
    override fun onAfterArchiveChange(value: String?) {}
    override fun onLiveRepliesChange(next: Boolean) {}
    override fun onLabels() {}
    override fun onReplies() {}
    override fun onFilters() {}
    override fun onResetOpenChange(open: Boolean) {}
    override fun onResetAsk() {}
    override fun onReset() {}
    override fun onSignOutOpenChange(open: Boolean) {}
    override fun onSignOutAsk() {}
    override fun onSignOut() {}
}
