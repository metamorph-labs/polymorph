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
                control = {
                    PMInlineEdit(
                        label = model.words.nameLabel,
                        onCommit = actions::onNameCommit,
                        required = true,
                        value = model.name,
                    )
                },
                label = model.words.nameLabel,
            )
            PMSettingsRow(
                control = {
                    PMSelect(
                        ariaLabel = model.words.currencyLabel,
                        onChange = actions::onCurrencyChange,
                        options = model.currencyOptions,
                        value = PMSome(model.currency),
                    )
                },
                label = model.words.currencyLabel,
            )
        }
        PMSettingsRowGroup(title = model.words.appearance) {
            PMSettingsRow(
                control = {
                    PMSelect(
                        ariaLabel = model.words.pairingLabel,
                        onChange = actions::onPairingChange,
                        options = model.pairingOptions,
                        value = PMSome(model.pairing),
                    )
                },
                label = model.words.pairingLabel,
            )
            PMSettingsRow(
                control = {
                    PMModeSwitch(
                        label = model.words.modeLabel,
                        messages = model.modeMessages,
                        onChange = actions::onModeChange,
                        size = PMModeSwitchSize.Sm,
                        value = model.mode,
                    )
                },
                label = model.words.modeLabel,
            )
        }
        PMSettingsRowGroup(title = model.words.notifications) {
            PMSettingsRow(
                control = {
                    PMSwitch(
                        ariaLabel = model.words.notifyDelays,
                        checked = model.notifyDelays,
                        onCheckedChange = actions::onNotifyDelaysChange,
                    )
                },
                label = model.words.notifyDelays,
            )
            PMSettingsRow(
                control = {
                    PMSwitch(
                        ariaLabel = model.words.notifyReminders,
                        checked = model.notifyReminders,
                        onCheckedChange = actions::onNotifyRemindersChange,
                    )
                },
                label = model.words.notifyReminders,
            )
            PMSettingsRow(
                control = {
                    PMSwitch(
                        ariaLabel = model.words.notifyOffers,
                        checked = model.notifyOffers,
                        onCheckedChange = actions::onNotifyOffersChange,
                    )
                },
                label = model.words.notifyOffers,
            )
        }
        PMSettingsRowGroup(title = model.accountTitle) {
            PMSettingsRow(
                control = {
                    PMButton(
                        ariaLabel = model.words.signOut,
                        label = model.words.signOut,
                        onClick = actions::onSignOutAsk,
                        appearance = PMButtonAppearance.OutlineDanger,
                    )
                },
                label = model.name,
            )
        }
        PMConfirmDialog(
            cancelLabel = model.words.stayAction,
            confirmLabel = model.words.signOutAction,
            description = model.signOutBody,
            onConfirm = actions::onSignOut,
            onOpenChange = actions::onSignOutOpenChange,
            open = model.signOutOpen,
            title = model.words.signOutTitle,
            tone = PMConfirmDialogTone.Danger,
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
