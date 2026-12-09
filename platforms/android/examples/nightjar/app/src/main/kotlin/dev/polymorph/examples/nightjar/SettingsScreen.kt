// Emitted from a screen spec (`polymorph-screen/1`): `SettingsScreen`, for Android. The screen is
// the spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The
// app renders it from a store that owns the model, its coroutines and its router, and implements
// the actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.nightjar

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
    val words: SettingsWords,
    val name: String,
    val nameError: String?,
    val role: String,
    val pairing: String,
    val pairingOptions: List<PMSelectOptionEntry>,
    val mode: PMModePreference,
    val modeMessages: PMModeSwitchMessages,
    val density: String,
    val densityOptions: List<PMSelectOptionEntry>,
    val env: String,
    val envOptions: List<PMSelectOptionEntry>,
    val clock: String,
    val clockOptions: List<PMSegmentedControlOption>,
    val window: String,
    val windowOptions: List<PMSelectOptionEntry>,
    val wrap: Boolean,
    val live: Boolean,
    val notifyDeploys: Boolean,
    val notifyIncidents: Boolean,
    val resetOpen: Boolean,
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
    fun onEnvChange(value: String?)
    fun onClockChange(value: String)
    fun onWindowChange(value: String?)
    fun onWrapChange(next: Boolean)
    fun onLiveChange(next: Boolean)
    fun onNotifyDeploysChange(next: Boolean)
    fun onNotifyIncidentsChange(next: Boolean)
    fun onResetAsk()
    fun onResetOpenChange(open: Boolean)
    fun onReset()
    fun onSignOutAsk()
    fun onSignOutOpenChange(open: Boolean)
    fun onSignOut()
}

/**
 * Settings: the person's name, the look, the console's clock, window and live data, what notifies
 * them, the demo data and signing out.
 */
@Composable
fun SettingsScreen(model: SettingsModel, actions: SettingsActions) {
    PMSettingsPage(
        loadStatus = model.loadStatus,
        title = model.words.title,
        description = model.words.description,
        backLabel = model.words.back,
        onBack = actions::onBack,
    ) {
        PMSettingsRowGroup(title = model.words.account) {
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
                label = model.words.role,
                control = { PMText(tone = PMTextTone.Secondary) { Text(model.role) } },
            )
        }
        PMSettingsRowGroup(title = model.words.look) {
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
                label = model.words.mode,
                control = {
                    PMModeSwitch(
                        label = model.words.modeLabel,
                        value = model.mode,
                        onChange = actions::onModeChange,
                        messages = model.modeMessages,
                    )
                },
                description = model.words.modeHelp,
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
        PMSettingsRowGroup(title = model.words.console) {
            PMSettingsRow(
                label = model.words.environment,
                control = {
                    PMSelect(
                        options = model.envOptions,
                        value = model.env,
                        onChange = actions::onEnvChange,
                        ariaLabel = model.words.environment,
                    )
                },
                description = model.words.environmentHelp,
            )
            PMSettingsRow(
                label = model.words.live,
                control = {
                    PMSwitch(
                        checked = model.live,
                        onCheckedChange = actions::onLiveChange,
                        ariaLabel = model.words.live,
                    )
                },
                description = model.words.liveHelp,
            )
            PMSettingsRow(
                label = model.words.clock,
                control = {
                    PMSegmentedControl(
                        options = model.clockOptions,
                        label = model.words.clock,
                        value = model.clock,
                        onChange = actions::onClockChange,
                    )
                },
                description = model.words.clockHelp,
            )
            PMSettingsRow(
                label = model.words.window,
                control = {
                    PMSelect(
                        options = model.windowOptions,
                        value = model.window,
                        onChange = actions::onWindowChange,
                        ariaLabel = model.words.window,
                    )
                },
                description = model.words.windowHelp,
            )
            PMSettingsRow(
                label = model.words.wrap,
                control = {
                    PMSwitch(
                        checked = model.wrap,
                        onCheckedChange = actions::onWrapChange,
                        ariaLabel = model.words.wrap,
                    )
                },
                description = model.words.wrapHelp,
            )
        }
        PMSettingsRowGroup(title = model.words.notify) {
            PMSettingsRow(
                label = model.words.notifyDeploys,
                control = {
                    PMSwitch(
                        checked = model.notifyDeploys,
                        onCheckedChange = actions::onNotifyDeploysChange,
                        ariaLabel = model.words.notifyDeploys,
                    )
                },
                description = model.words.notifyDeploysHelp,
            )
            PMSettingsRow(
                label = model.words.notifyIncidents,
                control = {
                    PMSwitch(
                        checked = model.notifyIncidents,
                        onCheckedChange = actions::onNotifyIncidentsChange,
                        ariaLabel = model.words.notifyIncidents,
                    )
                },
                description = model.words.notifyIncidentsHelp,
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
                description = model.words.signOutHelp,
            )
        }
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
            title = model.words.signOutTitle,
            confirmLabel = model.words.signOut,
            onConfirm = actions::onSignOut,
            description = model.words.signOutBody,
            tone = PMConfirmDialogTone.Accent,
            cancelLabel = model.words.cancel,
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
    override fun onEnvChange(value: String?) {}
    override fun onClockChange(value: String) {}
    override fun onWindowChange(value: String?) {}
    override fun onWrapChange(next: Boolean) {}
    override fun onLiveChange(next: Boolean) {}
    override fun onNotifyDeploysChange(next: Boolean) {}
    override fun onNotifyIncidentsChange(next: Boolean) {}
    override fun onResetAsk() {}
    override fun onResetOpenChange(open: Boolean) {}
    override fun onReset() {}
    override fun onSignOutAsk() {}
    override fun onSignOutOpenChange(open: Boolean) {}
    override fun onSignOut() {}
}
