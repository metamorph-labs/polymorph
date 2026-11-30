// Emitted from a screen spec (`polymorph-screen/1`): `SettingsScreen`, for Android. The screen is
// the spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The
// app renders it from a store that owns the model, its coroutines and its router, and implements
// the actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.outbound

import androidx.compose.runtime.Composable
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMInlineEdit
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMModePreference
import dev.polymorph.ui.PMModeSwitch
import dev.polymorph.ui.PMModeSwitchMessages
import dev.polymorph.ui.PMModeSwitchSize
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSelectOptionEntry
import dev.polymorph.ui.PMSettingsPage
import dev.polymorph.ui.PMSettingsRow
import dev.polymorph.ui.PMSettingsRowGroup
import dev.polymorph.ui.PMSome
import dev.polymorph.ui.PMSwitch

/** What `SettingsScreen` shows. `loadStatus` says which of the four load states it is in. */
data class SettingsModel(
    val loadStatus: PMLoadStatus,
    val title: String,
    val words: SettingsWords,
    val name: String,
    /** The pairing worn, as `system/palette`. */
    val pairing: String?,
    val pairingOptions: List<PMSelectOptionEntry>,
    val mode: PMModePreference,
    /** The three modes' words, from the bundled data. */
    val modeMessages: PMModeSwitchMessages,
    val notifyDelays: Boolean,
    val notifyReminders: Boolean,
    val notifyOffers: Boolean,
    val currency: String?,
    val currencyOptions: List<PMSelectOptionEntry>,
    val accountTitle: String,
    /** The confirm dialog's sentence. The bundled data has a title for it and no body. */
    val signOutBody: String,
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
    fun onNameCommit(value: String)
    fun onPairingChange(value: String?)
    fun onModeChange(value: PMModePreference)
    fun onNotifyDelaysChange(next: Boolean)
    fun onNotifyRemindersChange(next: Boolean)
    fun onNotifyOffersChange(next: Boolean)
    fun onCurrencyChange(value: String?)
    fun onSignOutOpenChange(open: Boolean)
    fun onSignOutAsk()
    fun onSignOut()
}

/**
 * Outbound's settings: the person's name, the pairing and mode, notifications, the currency and
 * signing out.
 */
@Composable
fun SettingsScreen(model: SettingsModel, actions: SettingsActions) {
    PMSettingsPage(loadStatus = model.loadStatus, title = model.title) {
        PMSettingsRowGroup(title = model.words.profile) {
            PMSettingsRow(
                label = model.words.nameLabel,
                control = {
                    PMInlineEdit(
                        value = model.name,
                        onCommit = actions::onNameCommit,
                        label = model.words.nameLabel,
                        required = true,
                    )
                },
            )
            PMSettingsRow(
                label = model.words.currencyLabel,
                control = {
                    PMSelect(
                        options = model.currencyOptions,
                        value = PMSome(model.currency),
                        onChange = actions::onCurrencyChange,
                        ariaLabel = model.words.currencyLabel,
                    )
                },
            )
        }
        PMSettingsRowGroup(title = model.words.appearance) {
            PMSettingsRow(
                label = model.words.pairingLabel,
                control = {
                    PMSelect(
                        options = model.pairingOptions,
                        value = PMSome(model.pairing),
                        onChange = actions::onPairingChange,
                        ariaLabel = model.words.pairingLabel,
                    )
                },
            )
            PMSettingsRow(
                label = model.words.modeLabel,
                control = {
                    PMModeSwitch(
                        label = model.words.modeLabel,
                        value = model.mode,
                        onChange = actions::onModeChange,
                        messages = model.modeMessages,
                        size = PMModeSwitchSize.Sm,
                    )
                },
            )
        }
        PMSettingsRowGroup(title = model.words.notifications) {
            PMSettingsRow(
                label = model.words.notifyDelays,
                control = {
                    PMSwitch(
                        checked = model.notifyDelays,
                        onCheckedChange = actions::onNotifyDelaysChange,
                        ariaLabel = model.words.notifyDelays,
                    )
                },
            )
            PMSettingsRow(
                label = model.words.notifyReminders,
                control = {
                    PMSwitch(
                        checked = model.notifyReminders,
                        onCheckedChange = actions::onNotifyRemindersChange,
                        ariaLabel = model.words.notifyReminders,
                    )
                },
            )
            PMSettingsRow(
                label = model.words.notifyOffers,
                control = {
                    PMSwitch(
                        checked = model.notifyOffers,
                        onCheckedChange = actions::onNotifyOffersChange,
                        ariaLabel = model.words.notifyOffers,
                    )
                },
            )
        }
        PMSettingsRowGroup(title = model.accountTitle) {
            PMSettingsRow(
                label = model.name,
                control = {
                    PMButton(
                        label = model.words.signOut,
                        appearance = PMButtonAppearance.OutlineDanger,
                        onClick = actions::onSignOutAsk,
                        ariaLabel = model.words.signOut,
                    )
                },
            )
        }
        PMConfirmDialog(
            title = model.words.signOutTitle,
            confirmLabel = model.words.signOutAction,
            onConfirm = actions::onSignOut,
            description = model.signOutBody,
            tone = PMConfirmDialogTone.Danger,
            cancelLabel = model.words.stayAction,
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
    override fun onNameCommit(value: String) {}
    override fun onPairingChange(value: String?) {}
    override fun onModeChange(value: PMModePreference) {}
    override fun onNotifyDelaysChange(next: Boolean) {}
    override fun onNotifyRemindersChange(next: Boolean) {}
    override fun onNotifyOffersChange(next: Boolean) {}
    override fun onCurrencyChange(value: String?) {}
    override fun onSignOutOpenChange(open: Boolean) {}
    override fun onSignOutAsk() {}
    override fun onSignOut() {}
}
