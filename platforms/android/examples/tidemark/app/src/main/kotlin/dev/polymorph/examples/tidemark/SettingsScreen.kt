// Emitted from a screen spec (`polymorph-screen/1`): `SettingsScreen`, for Android. The screen is
// the spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The
// app renders it from a store that owns the model, its coroutines and its router, and implements
// the actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.tidemark

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMIconRole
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
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextTone

/** What `SettingsScreen` shows. `loadStatus` says which of the four load states it is in. */
data class SettingsModel(
    val loadStatus: PMLoadStatus,
    /** The screen's words, from `Words.Settings`. */
    val words: SettingsWords,
    /** The phone's own words, from `AppWords`. */
    val phone: PhoneWords,
    val mode: PMModePreference,
    val modeMessages: PMModeSwitchMessages,
    /** The pairing worn, as `system/palette`. */
    val pairing: String?,
    val pairingOptions: List<PMSelectOptionEntry>,
    val density: String?,
    val densityOptions: List<PMSelectOptionEntry>,
    val weekStart: String,
    val weekStartOptions: List<PMSegmentedControlOption>,
    val currency: String?,
    val currencyOptions: List<PMSelectOptionEntry>,
    val locale: String?,
    val localeOptions: List<PMSelectOptionEntry>,
    /** How one and a quarter million reads in the chosen format. */
    val localeHelp: String,
    val zone: String?,
    val zoneOptions: List<PMSelectOptionEntry>,
    val load: String,
    val loadOptions: List<PMSegmentedControlOption>,
    val resetOpen: Boolean,
    /** The signed-in person's name. */
    val name: String,
    /** What they do at Ferrule. */
    val title: String,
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
    fun onRetry()
    fun onModeChange(value: PMModePreference)
    fun onPairingChange(value: String?)
    fun onDensityChange(value: String?)
    fun onWeekStartChange(value: String)
    fun onCurrencyChange(value: String?)
    fun onLocaleChange(value: String?)
    fun onZoneChange(value: String?)
    fun onLoadChange(value: String)
    fun onReset()
    fun onResetOpenChange(open: Boolean)
    fun onResetConfirm()
    fun onSignOut()
}

/**
 * How Tidemark looks and writes its numbers, how this demo behaves, and who is signed in. Each
 * change applies at once.
 */
@Composable
fun SettingsScreen(model: SettingsModel, actions: SettingsActions) {
    PMSettingsPage(
        loadStatus = model.loadStatus,
        onRetry = actions::onRetry,
        title = model.words.TITLE,
        description = model.phone.SETTINGS_DESCRIPTION,
        backLabel = model.phone.BACK,
        onBack = actions::onBack,
    ) {
        PMSettingsRowGroup(title = model.words.LOOK) {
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
                description = model.words.MODE_HELP,
            )
            PMSettingsRow(
                label = model.phone.PAIRING,
                control = {
                    PMSelect(
                        options = model.pairingOptions,
                        value = model.pairing,
                        onChange = actions::onPairingChange,
                        ariaLabel = model.phone.PAIRING,
                    )
                },
                description = model.phone.PAIRING_HELP,
            )
            PMSettingsRow(
                label = model.words.DENSITY,
                control = {
                    PMSelect(
                        options = model.densityOptions,
                        value = model.density,
                        onChange = actions::onDensityChange,
                        ariaLabel = model.words.DENSITY,
                    )
                },
                description = model.words.DENSITY_HELP,
            )
        }
        PMSettingsRowGroup(title = model.words.NUMBERS) {
            PMSettingsRow(
                label = model.words.WEEK_START,
                control = {
                    PMSegmentedControl(
                        options = model.weekStartOptions,
                        label = model.words.WEEK_START,
                        value = model.weekStart,
                        onChange = actions::onWeekStartChange,
                    )
                },
                description = model.words.WEEK_START_HELP,
            )
            PMSettingsRow(
                label = model.words.CURRENCY,
                control = {
                    PMSelect(
                        options = model.currencyOptions,
                        value = model.currency,
                        onChange = actions::onCurrencyChange,
                        ariaLabel = model.words.CURRENCY,
                    )
                },
                description = model.words.CURRENCY_HELP,
            )
            PMSettingsRow(
                label = model.words.LOCALE,
                control = {
                    PMSelect(
                        options = model.localeOptions,
                        value = model.locale,
                        onChange = actions::onLocaleChange,
                        ariaLabel = model.words.LOCALE,
                    )
                },
                description = model.localeHelp,
            )
            PMSettingsRow(
                label = model.words.ZONE,
                control = {
                    PMSelect(
                        options = model.zoneOptions,
                        value = model.zone,
                        onChange = actions::onZoneChange,
                        ariaLabel = model.words.ZONE,
                    )
                },
                description = model.words.ZONE_HELP,
            )
        }
        PMSettingsRowGroup(title = model.words.DEMO) {
            PMSettingsRow(
                label = model.words.LOAD,
                control = {
                    PMSegmentedControl(
                        options = model.loadOptions,
                        label = model.words.LOAD,
                        value = model.load,
                        onChange = actions::onLoadChange,
                    )
                },
                description = model.words.LOAD_HELP,
            )
            PMSettingsRow(
                label = model.words.RESET,
                control = {
                    PMButton(
                        label = model.words.RESET_ACTION,
                        appearance = PMButtonAppearance.OutlineDanger,
                        icon = PMIconRole.Refresh,
                        onClick = actions::onReset,
                    )
                },
                description = model.words.RESET_HELP,
            )
        }
        PMSettingsRowGroup(title = model.words.ACCOUNT) {
            PMSettingsRow(
                label = model.words.SIGNED_IN_AS,
                control = { PMText(tone = PMTextTone.Secondary) { Text(model.name) } },
                description = model.title,
            )
            PMSettingsRow(
                label = model.words.SIGN_OUT,
                control = {
                    PMButton(
                        label = model.words.SIGN_OUT,
                        appearance = PMButtonAppearance.OutlineNeutral,
                        icon = PMIconRole.Signout,
                        onClick = actions::onSignOut,
                    )
                },
                description = model.phone.SIGN_OUT_HELP,
            )
        }
        PMConfirmDialog(
            title = model.words.RESET_TITLE,
            confirmLabel = model.words.RESET_CONFIRM,
            onConfirm = actions::onResetConfirm,
            description = model.words.RESET_BODY,
            tone = PMConfirmDialogTone.Danger,
            cancelLabel = model.words.CANCEL,
            open = model.resetOpen,
            onOpenChange = actions::onResetOpenChange,
        )
    }
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object SettingsInert : SettingsActions {
    override fun onBack() {}
    override fun onRetry() {}
    override fun onModeChange(value: PMModePreference) {}
    override fun onPairingChange(value: String?) {}
    override fun onDensityChange(value: String?) {}
    override fun onWeekStartChange(value: String) {}
    override fun onCurrencyChange(value: String?) {}
    override fun onLocaleChange(value: String?) {}
    override fun onZoneChange(value: String?) {}
    override fun onLoadChange(value: String) {}
    override fun onReset() {}
    override fun onResetOpenChange(open: Boolean) {}
    override fun onResetConfirm() {}
    override fun onSignOut() {}
}
