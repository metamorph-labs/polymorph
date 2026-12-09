// Emitted from a screen spec (`polymorph-screen/1`): `SettingsScreen`, for Android. The screen is
// the spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The
// app renders it from a store that owns the model, its coroutines and its router, and implements
// the actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.lindendesk

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMDialog
import dev.polymorph.ui.PMErrorSummary
import dev.polymorph.ui.PMErrorSummaryError
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineJustify
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMModePreference
import dev.polymorph.ui.PMModeSwitch
import dev.polymorph.ui.PMModeSwitchMessages
import dev.polymorph.ui.PMPasswordInput
import dev.polymorph.ui.PMPasswordInputAutoComplete
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSelectOptionEntry
import dev.polymorph.ui.PMSettingsPage
import dev.polymorph.ui.PMSettingsRow
import dev.polymorph.ui.PMSettingsRowGroup
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextTone

/** What `SettingsScreen` shows. `loadStatus` says which of the four load states it is in. */
data class SettingsModel(
    val loadStatus: PMLoadStatus,
    /** The screen's words, from `Words.Settings`. */
    val words: SettingsWords,
    /** The signed-in person's name. */
    val name: String,
    val role: String,
    val ownClinic: String,
    /** The pairing worn, as `system/palette`. */
    val pairing: String?,
    val pairingOptions: List<PMSelectOptionEntry>,
    val mode: PMModePreference,
    val modeMessages: PMModeSwitchMessages,
    val density: String?,
    val densityOptions: List<PMSelectOptionEntry>,
    val region: String?,
    val regionOptions: List<PMSelectOptionEntry>,
    val clock: String?,
    val clockOptions: List<PMSelectOptionEntry>,
    val weekStart: String?,
    val weekStartOptions: List<PMSelectOptionEntry>,
    /** Today and the time now, written as the choices above write them. */
    val sample: String,
    val clinic: String?,
    val clinicOptions: List<PMSelectOptionEntry>,
    val pinOpen: Boolean,
    val pinDescription: String,
    val pinErrors: List<PMErrorSummaryError>,
    val pinCurrent: String,
    val pinCurrentError: String?,
    val pinNext: String,
    val pinNextError: String?,
    val pinRepeat: String,
    val pinRepeatError: String?,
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
    fun onRetry()
    fun onPairingChange(value: String?)
    fun onModeChange(value: PMModePreference)
    fun onDensityChange(value: String?)
    fun onRegionChange(value: String?)
    fun onClockChange(value: String?)
    fun onWeekStartChange(value: String?)
    fun onClinicChange(value: String?)
    fun onTour()
    fun onLock()
    fun onPinOpenChange(open: Boolean)
    fun onPinAsk()
    fun onPinCurrentChange(value: String)
    fun onPinNextChange(value: String)
    fun onPinRepeatChange(value: String)
    fun onPinSave()
    fun onResetOpenChange(open: Boolean)
    fun onResetAsk()
    fun onReset()
    fun onSignOutOpenChange(open: Boolean)
    fun onSignOutAsk()
    fun onSignOut()
}

/**
 * How Linden Desk looks and reads for the person at the desk: the pairing and mode, density, dates
 * and times, the clinic shown first, the tour, the desk PIN and lock, resetting the demo data and
 * signing out.
 */
@Composable
fun SettingsScreen(model: SettingsModel, actions: SettingsActions) {
    PMSettingsPage(
        loadStatus = model.loadStatus,
        onRetry = actions::onRetry,
        title = model.words.TITLE,
        description = model.words.DESCRIPTION,
    ) {
        PMSettingsRowGroup(title = model.words.YOU) {
            PMSettingsRow(
                label = model.words.ROLE,
                control = { PMText(tone = PMTextTone.Secondary) { Text(model.role) } },
            )
            PMSettingsRow(
                label = model.words.CLINIC,
                control = { PMText(tone = PMTextTone.Secondary) { Text(model.ownClinic) } },
            )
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
            )
        }
        PMSettingsRowGroup(title = model.words.TIME) {
            PMSettingsRow(
                label = model.words.REGION,
                control = {
                    PMSelect(
                        options = model.regionOptions,
                        value = model.region,
                        onChange = actions::onRegionChange,
                        ariaLabel = model.words.REGION,
                    )
                },
            )
            PMSettingsRow(
                label = model.words.CLOCK,
                control = {
                    PMSelect(
                        options = model.clockOptions,
                        value = model.clock,
                        onChange = actions::onClockChange,
                        ariaLabel = model.words.CLOCK,
                    )
                },
            )
            PMSettingsRow(
                label = model.words.WEEK_START,
                control = {
                    PMSelect(
                        options = model.weekStartOptions,
                        value = model.weekStart,
                        onChange = actions::onWeekStartChange,
                        ariaLabel = model.words.WEEK_START,
                    )
                },
            )
            PMSettingsRow(
                label = model.words.SAMPLE,
                control = { PMText(tone = PMTextTone.Secondary) { Text(model.sample) } },
            )
        }
        PMSettingsRowGroup(title = model.words.DESK) {
            PMSettingsRow(
                label = model.words.DEFAULT_CLINIC,
                control = {
                    PMSelect(
                        options = model.clinicOptions,
                        value = model.clinic,
                        onChange = actions::onClinicChange,
                        ariaLabel = model.words.DEFAULT_CLINIC,
                    )
                },
            )
            PMSettingsRow(
                label = model.words.TOUR,
                control = {
                    PMButton(
                        label = model.words.TOUR_ACTION,
                        appearance = PMButtonAppearance.OutlineNeutral,
                        icon = PMIconRole.Help,
                        onClick = actions::onTour,
                    )
                },
            )
        }
        PMSettingsRowGroup(title = model.words.SECURITY) {
            PMSettingsRow(
                label = model.words.PIN,
                control = {
                    PMButton(
                        label = model.words.PIN_ACTION,
                        appearance = PMButtonAppearance.OutlineNeutral,
                        icon = PMIconRole.Key,
                        onClick = actions::onPinAsk,
                    )
                },
            )
            PMSettingsRow(
                label = model.words.LOCK,
                control = {
                    PMButton(
                        label = model.words.LOCK_ACTION,
                        appearance = PMButtonAppearance.OutlineNeutral,
                        icon = PMIconRole.Locked,
                        onClick = actions::onLock,
                    )
                },
            )
        }
        PMSettingsRowGroup(title = model.words.DATA) {
            PMSettingsRow(
                label = model.words.RESET,
                control = {
                    PMButton(
                        label = model.words.RESET_ACTION,
                        appearance = PMButtonAppearance.OutlineDanger,
                        icon = PMIconRole.Refresh,
                        onClick = actions::onResetAsk,
                    )
                },
                description = model.words.RESET_BODY,
            )
        }
        PMSettingsRowGroup(title = model.words.ACCOUNT) {
            PMSettingsRow(
                label = model.name,
                control = {
                    PMButton(
                        label = model.words.SIGN_OUT,
                        appearance = PMButtonAppearance.OutlineDanger,
                        icon = PMIconRole.Signout,
                        onClick = actions::onSignOutAsk,
                    )
                },
            )
        }
        PMDialog(
            title = model.words.PIN_TITLE,
            open = model.pinOpen,
            onOpenChange = actions::onPinOpenChange,
            description = model.pinDescription,
            footer = {
                PMInline(gap = PMSpaceStep.S2, justify = PMInlineJustify.End, wrap = true) {
                    PMButton(
                        label = model.words.PIN_SAVE,
                        appearance = PMButtonAppearance.SolidAccent,
                        onClick = actions::onPinSave,
                    )
                }
            },
        ) {
            PMStack(gap = PMSpaceStep.S5) {
                PMErrorSummary(title = model.words.PIN_ERRORS, errors = model.pinErrors)
                PMFormField(
                    label = model.words.PIN_CURRENT,
                    error = model.pinCurrentError,
                    required = true,
                    id = "pin-current",
                ) {
                    PMPasswordInput(
                        toggleLabel = model.words.PIN_SHOW,
                        value = model.pinCurrent,
                        onChange = actions::onPinCurrentChange,
                        autoComplete = PMPasswordInputAutoComplete.CurrentPassword,
                    )
                }
                PMFormField(
                    label = model.words.PIN_NEXT,
                    error = model.pinNextError,
                    required = true,
                    id = "pin-next",
                ) {
                    PMPasswordInput(
                        toggleLabel = model.words.PIN_SHOW,
                        value = model.pinNext,
                        onChange = actions::onPinNextChange,
                        autoComplete = PMPasswordInputAutoComplete.NewPassword,
                    )
                }
                PMFormField(
                    label = model.words.PIN_REPEAT,
                    error = model.pinRepeatError,
                    required = true,
                    id = "pin-repeat",
                ) {
                    PMPasswordInput(
                        toggleLabel = model.words.PIN_SHOW,
                        value = model.pinRepeat,
                        onChange = actions::onPinRepeatChange,
                        autoComplete = PMPasswordInputAutoComplete.NewPassword,
                    )
                }
            }
        }
        PMConfirmDialog(
            title = model.words.RESET_TITLE,
            confirmLabel = model.words.RESET_CONFIRM,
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
            cancelLabel = model.words.SIGN_OUT_CANCEL,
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
    override fun onPairingChange(value: String?) {}
    override fun onModeChange(value: PMModePreference) {}
    override fun onDensityChange(value: String?) {}
    override fun onRegionChange(value: String?) {}
    override fun onClockChange(value: String?) {}
    override fun onWeekStartChange(value: String?) {}
    override fun onClinicChange(value: String?) {}
    override fun onTour() {}
    override fun onLock() {}
    override fun onPinOpenChange(open: Boolean) {}
    override fun onPinAsk() {}
    override fun onPinCurrentChange(value: String) {}
    override fun onPinNextChange(value: String) {}
    override fun onPinRepeatChange(value: String) {}
    override fun onPinSave() {}
    override fun onResetOpenChange(open: Boolean) {}
    override fun onResetAsk() {}
    override fun onReset() {}
    override fun onSignOutOpenChange(open: Boolean) {}
    override fun onSignOutAsk() {}
    override fun onSignOut() {}
}
