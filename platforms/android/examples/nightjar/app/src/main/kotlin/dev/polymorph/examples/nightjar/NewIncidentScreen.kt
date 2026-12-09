// Emitted from a screen spec (`polymorph-screen/1`): `NewIncidentScreen`, for Android. The screen
// is the spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere.
// The app renders it from a store that owns the model, its coroutines and its router, and
// implements the actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.nightjar

import androidx.compose.runtime.Composable
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMButtonType
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMErrorSummary
import dev.polymorph.ui.PMErrorSummaryError
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMFormPage
import dev.polymorph.ui.PMInput
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMMultiSelect
import dev.polymorph.ui.PMMultiSelectOption
import dev.polymorph.ui.PMRadioGroup
import dev.polymorph.ui.PMRadioOption
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSelectOptionEntry
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMTextarea

/** What `NewIncidentScreen` shows. `loadStatus` says which of the four load states it is in. */
data class NewIncidentModel(
    val loadStatus: PMLoadStatus,
    val words: NewIncidentWords,
    /** What stops the form, after a submit that failed. */
    val errors: List<PMErrorSummaryError>,
    val name: String,
    val nameError: String?,
    val severity: String,
    val severityOptions: List<PMRadioOption>,
    val severityHelp: String,
    val env: String?,
    val envOptions: List<PMSelectOptionEntry>,
    val services: List<String>,
    val serviceOptions: List<PMMultiSelectOption>,
    val servicesError: String?,
    val summary: String,
    val summaryError: String?,
) {
    /**
     * The app extends it with values of its own: `NewIncidentModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `NewIncidentScreen`, one function per action. */
interface NewIncidentActions {
    /** Leaves the form without saving. */
    fun onBack()
    /** Checks the form and, when it holds, saves it. */
    fun onSubmit()
    fun onNameChange(value: String)
    fun onSeverityChange(value: String)
    fun onEnvChange(value: String?)
    fun onServicesChange(value: List<String>)
    fun onSummaryChange(value: String)
}

/**
 * Declare an incident: what is happening, its severity, the environment, the services it touches
 * and what is known so far.
 */
@Composable
fun NewIncidentScreen(model: NewIncidentModel, actions: NewIncidentActions) {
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
                appearance = PMButtonAppearance.SolidDanger,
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
                    label = model.words.name,
                    description = model.words.nameHelp,
                    error = model.nameError,
                    required = true,
                    id = "name",
                ) {
                    PMInput(
                        value = model.name,
                        onChange = actions::onNameChange,
                        placeholder = model.words.namePlaceholder,
                        maxLength = 140.0,
                    )
                }
                PMFormField(label = model.words.severity, description = model.severityHelp) {
                    PMRadioGroup(
                        options = model.severityOptions,
                        value = model.severity,
                        onChange = actions::onSeverityChange,
                    )
                }
                PMFormField(label = model.words.environment) {
                    PMSelect(
                        options = model.envOptions,
                        value = model.env,
                        onChange = actions::onEnvChange,
                    )
                }
                PMFormField(
                    label = model.words.services,
                    error = model.servicesError,
                    required = true,
                    id = "services",
                ) {
                    PMMultiSelect(
                        options = model.serviceOptions,
                        value = model.services,
                        onChange = actions::onServicesChange,
                        placeholder = model.words.servicesPlaceholder,
                    )
                }
                PMFormField(
                    label = model.words.summary,
                    description = model.words.summaryHelp,
                    error = model.summaryError,
                    required = true,
                    id = "summary",
                ) {
                    PMTextarea(
                        rows = 4.0,
                        value = model.summary,
                        onChange = actions::onSummaryChange,
                        placeholder = model.words.summaryPlaceholder,
                        autosize = true,
                    )
                }
            }
        }
    }
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object NewIncidentInert : NewIncidentActions {
    override fun onBack() {}
    override fun onSubmit() {}
    override fun onNameChange(value: String) {}
    override fun onSeverityChange(value: String) {}
    override fun onEnvChange(value: String?) {}
    override fun onServicesChange(value: List<String>) {}
    override fun onSummaryChange(value: String) {}
}
