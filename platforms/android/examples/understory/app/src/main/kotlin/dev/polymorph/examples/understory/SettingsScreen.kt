// Emitted from a screen spec (`polymorph-screen/1`): `SettingsScreen`, for Android. The screen is
// the spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The
// app renders it from a store that owns the model, its coroutines and its router, and implements
// the actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.understory

import androidx.compose.runtime.Composable
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMDialog
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMIcon
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineJustify
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMModePreference
import dev.polymorph.ui.PMModeSwitch
import dev.polymorph.ui.PMModeSwitchMessages
import dev.polymorph.ui.PMModeSwitchSize
import dev.polymorph.ui.PMSegmentedControl
import dev.polymorph.ui.PMSegmentedControlOption
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSelectOptionEntry
import dev.polymorph.ui.PMSettingsPage
import dev.polymorph.ui.PMSettingsRow
import dev.polymorph.ui.PMSettingsRowGroup
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMSwitch
import dev.polymorph.ui.PMTextarea

/** What `SettingsScreen` shows. `loadStatus` says which of the four load states it is in. */
data class SettingsModel(
    val loadStatus: PMLoadStatus,
    val words: SettingsWords,
    /** Every pairing the tokens ship, desktop and azure first. */
    val pairingOptions: List<PMSelectOptionEntry>,
    val pairing: String,
    val mode: PMModePreference,
    val modeMessages: PMModeSwitchMessages,
    val densityOptions: List<PMSelectOptionEntry>,
    val density: String,
    val toneOptions: List<PMSegmentedControlOption>,
    val tone: String,
    val lengthOptions: List<PMSegmentedControlOption>,
    val length: String,
    val showReasoning: Boolean,
    /** The instructions as they stand, or the words for none. */
    val instructionsNote: String,
    val instructionsOpen: Boolean,
    val instructions: String,
    val signOutNote: String,
    val keptNote: String,
    val resetOpen: Boolean,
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
    fun onToneChange(value: String)
    fun onLengthChange(value: String)
    fun onShowReasoningChange(checked: Boolean)
    fun onEditInstructions()
    fun onInstructionsOpenChange(open: Boolean)
    fun onInstructionsChange(value: String)
    fun onSaveInstructions()
    fun onDiscardInstructions()
    fun onSignOut()
    fun onReset()
    fun onResetOpenChange(open: Boolean)
    fun onResetConfirm()
}

/**
 * How Understory looks on this phone, how Fern replies to the person signed in, the account, and
 * the demo's reset.
 */
@Composable
fun SettingsScreen(model: SettingsModel, actions: SettingsActions) {
    PMSettingsPage(
        loadStatus = model.loadStatus,
        onRetry = actions::onRetry,
        title = model.words.title,
        description = model.words.description,
    ) {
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
                        size = PMModeSwitchSize.Sm,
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
        PMSettingsRowGroup(title = model.words.fern) {
            PMSettingsRow(
                label = model.words.tone,
                control = {
                    PMSegmentedControl(
                        options = model.toneOptions,
                        label = model.words.tone,
                        value = model.tone,
                        onChange = actions::onToneChange,
                    )
                },
                description = model.words.toneHelp,
            )
            PMSettingsRow(
                label = model.words.length,
                control = {
                    PMSegmentedControl(
                        options = model.lengthOptions,
                        label = model.words.length,
                        value = model.length,
                        onChange = actions::onLengthChange,
                    )
                },
                description = model.words.lengthHelp,
            )
            PMSettingsRow(
                label = model.words.reasoning,
                control = {
                    PMSwitch(
                        checked = model.showReasoning,
                        onCheckedChange = actions::onShowReasoningChange,
                        ariaLabel = model.words.reasoning,
                    )
                },
                description = model.words.reasoningHelp,
            )
            PMSettingsRow(
                label = model.words.instructions,
                control = {
                    PMButton(
                        label = model.words.edit,
                        appearance = PMButtonAppearance.OutlineNeutral,
                        icon = PMIconRole.Edit,
                        onClick = actions::onEditInstructions,
                        ariaLabel = model.words.editInstructions,
                    )
                },
                description = model.instructionsNote,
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
                        onClick = actions::onSignOut,
                    )
                },
                description = model.signOutNote,
            )
        }
        PMSettingsRowGroup(title = model.words.demo) {
            PMSettingsRow(
                label = model.words.kept,
                control = { PMIcon(name = PMIconRole.Local) },
                description = model.keptNote,
            )
            PMSettingsRow(
                label = model.words.reset,
                control = {
                    PMButton(
                        label = model.words.resetButton,
                        appearance = PMButtonAppearance.OutlineDanger,
                        icon = PMIconRole.Refresh,
                        onClick = actions::onReset,
                    )
                },
                description = model.words.resetHelp,
            )
        }
        PMDialog(
            title = model.words.instructions,
            open = model.instructionsOpen,
            onOpenChange = actions::onInstructionsOpenChange,
            description = model.words.instructionsHelp,
            footer = {
                PMInline(gap = PMSpaceStep.S2, justify = PMInlineJustify.End, wrap = true) {
                    PMButton(
                        label = model.words.discard,
                        appearance = PMButtonAppearance.OutlineNeutral,
                        onClick = actions::onDiscardInstructions,
                    )
                    PMButton(
                        label = model.words.save,
                        appearance = PMButtonAppearance.SolidAccent,
                        onClick = actions::onSaveInstructions,
                    )
                }
            },
        ) {
            PMFormField(label = model.words.instructionsLabel) {
                PMTextarea(
                    rows = 5.0,
                    value = model.instructions,
                    onChange = actions::onInstructionsChange,
                    maxLength = 400.0,
                )
            }
        }
        PMConfirmDialog(
            title = model.words.resetTitle,
            confirmLabel = model.words.resetConfirm,
            onConfirm = actions::onResetConfirm,
            description = model.words.resetBody,
            tone = PMConfirmDialogTone.Danger,
            cancelLabel = model.words.resetCancel,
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
    override fun onRetry() {}
    override fun onPairingChange(value: String?) {}
    override fun onModeChange(value: PMModePreference) {}
    override fun onDensityChange(value: String?) {}
    override fun onToneChange(value: String) {}
    override fun onLengthChange(value: String) {}
    override fun onShowReasoningChange(checked: Boolean) {}
    override fun onEditInstructions() {}
    override fun onInstructionsOpenChange(open: Boolean) {}
    override fun onInstructionsChange(value: String) {}
    override fun onSaveInstructions() {}
    override fun onDiscardInstructions() {}
    override fun onSignOut() {}
    override fun onReset() {}
    override fun onResetOpenChange(open: Boolean) {}
    override fun onResetConfirm() {}
}
