// Emitted from a screen spec (`polymorph-screen/1`): `NewDeployScreen`, for Android. The screen is
// the spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The
// app renders it from a store that owns the model, its coroutines and its router, and implements
// the actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.nightjar

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import dev.polymorph.ui.PMAlert
import dev.polymorph.ui.PMAlertTone
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMButtonType
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMDurationInput
import dev.polymorph.ui.PMDurationUnit
import dev.polymorph.ui.PMErrorSummary
import dev.polymorph.ui.PMErrorSummaryError
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMFormPage
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMRadioGroup
import dev.polymorph.ui.PMRadioOption
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSelectOptionEntry
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMTextarea

/** What `NewDeployScreen` shows. `loadStatus` says which of the four load states it is in. */
data class NewDeployModel(
    val loadStatus: PMLoadStatus,
    val words: NewDeployWords,
    /** What stops the form, after a submit that failed. */
    val errors: List<PMErrorSummaryError>,
    val serviceId: String?,
    val serviceOptions: List<PMSelectOptionEntry>,
    val serviceError: String?,
    val env: String,
    val envOptions: List<PMRadioOption>,
    val version: String?,
    val versionOptions: List<PMSelectOptionEntry>,
    val versionError: String?,
    val versionHelp: String,
    val strategy: String,
    val strategyOptions: List<PMRadioOption>,
    /** Whether the strategy is canary, which asks how long to watch. */
    val canary: Boolean,
    val bakeSeconds: Double?,
    val bakeError: String?,
    val note: String,
    val hasSummary: Boolean,
    /** What the deploy will do, once a service and a release are chosen. */
    val summary: String,
) {
    /**
     * The app extends it with values of its own: `NewDeployModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `NewDeployScreen`, one function per action. */
interface NewDeployActions {
    /** Leaves the form without saving. */
    fun onBack()
    /** Checks the form and, when it holds, saves it. */
    fun onSubmit()
    fun onServiceChange(value: String?)
    fun onEnvChange(value: String)
    fun onVersionChange(value: String?)
    fun onStrategyChange(value: String)
    fun onBakeChange(value: Double?)
    fun onNoteChange(value: String)
}

/**
 * Start a deploy: the service, the environment, the release, the strategy and a canary's watch, and
 * a note.
 */
@Composable
fun NewDeployScreen(model: NewDeployModel, actions: NewDeployActions) {
    PMFormPage(
        loadStatus = model.loadStatus,
        title = model.words.title,
        actions = {
            PMButton(
                label = model.words.cancel,
                appearance = PMButtonAppearance.OutlineNeutral,
                onClick = actions::onBack,
            )
            PMButton(
                label = model.words.submit,
                appearance = PMButtonAppearance.SolidAccent,
                type = PMButtonType.Submit,
            )
        },
        description = model.words.description,
        backLabel = model.words.back,
        onBack = actions::onBack,
        onSubmit = actions::onSubmit,
    ) {
        PMErrorSummary(title = model.words.errorsTitle, errors = model.errors)
        PMCard {
            PMStack(gap = PMSpaceStep.S5) {
                PMFormField(
                    label = model.words.service,
                    error = model.serviceError,
                    required = true,
                    id = "service",
                ) {
                    PMSelect(
                        options = model.serviceOptions,
                        placeholder = model.words.servicePlaceholder,
                        value = model.serviceId,
                        onChange = actions::onServiceChange,
                    )
                }
                PMFormField(label = model.words.environment) {
                    PMRadioGroup(
                        options = model.envOptions,
                        value = model.env,
                        onChange = actions::onEnvChange,
                    )
                }
                PMFormField(
                    label = model.words.version,
                    description = model.versionHelp,
                    error = model.versionError,
                    required = true,
                    id = "version",
                ) {
                    PMSelect(
                        options = model.versionOptions,
                        placeholder = model.words.versionPlaceholder,
                        value = model.version,
                        onChange = actions::onVersionChange,
                    )
                }
            }
        }
        PMCard {
            PMStack(gap = PMSpaceStep.S5) {
                PMFormField(label = model.words.strategy) {
                    PMRadioGroup(
                        options = model.strategyOptions,
                        value = model.strategy,
                        onChange = actions::onStrategyChange,
                    )
                }
                if (model.canary) {
                    PMFormField(
                        label = model.words.bake,
                        description = model.words.bakeHelp,
                        error = model.bakeError,
                        id = "bake",
                    ) {
                        PMDurationInput(
                            value = model.bakeSeconds,
                            onChange = actions::onBakeChange,
                            units = listOf(PMDurationUnit.Minutes, PMDurationUnit.Seconds),
                            min = 10.0,
                            max = 1800.0,
                        )
                    }
                }
                PMFormField(label = model.words.note, description = model.words.noteHelp) {
                    PMTextarea(
                        rows = 3.0,
                        value = model.note,
                        onChange = actions::onNoteChange,
                        placeholder = model.words.notePlaceholder,
                        autosize = true,
                    )
                }
            }
        }
        if (model.hasSummary) {
            PMAlert(tone = PMAlertTone.Info) { Text(model.summary) }
        }
    }
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object NewDeployInert : NewDeployActions {
    override fun onBack() {}
    override fun onSubmit() {}
    override fun onServiceChange(value: String?) {}
    override fun onEnvChange(value: String) {}
    override fun onVersionChange(value: String?) {}
    override fun onStrategyChange(value: String) {}
    override fun onBakeChange(value: Double?) {}
    override fun onNoteChange(value: String) {}
}
