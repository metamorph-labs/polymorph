// Emitted from a screen spec (`polymorph-screen/1`): `ProjectFormScreen`, for Android. The screen
// is the spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere.
// The app renders it from a store that owns the model, its coroutines and its router, and
// implements the actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.understory

import androidx.compose.runtime.Composable
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMButtonType
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMFormPage
import dev.polymorph.ui.PMInput
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMTextarea

/** What `ProjectFormScreen` shows. `loadStatus` says which of the four load states it is in. */
data class ProjectFormModel(
    val loadStatus: PMLoadStatus,
    val words: ProjectFormWords,
    val title: String,
    val description: String,
    val submitLabel: String,
    val name: String,
    val nameError: String?,
    val summary: String,
) {
    /**
     * The app extends it with values of its own: `ProjectFormModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `ProjectFormScreen`, one function per action. */
interface ProjectFormActions {
    fun onBack()
    /** Creates or saves the project when its name is lawful. */
    fun onSubmit()
    fun onNameChange(value: String)
    fun onSummaryChange(value: String)
}

/**
 * A new project, or an existing one's name and summary: the name is required and kept apart from
 * the others.
 */
@Composable
fun ProjectFormScreen(model: ProjectFormModel, actions: ProjectFormActions) {
    PMFormPage(
        loadStatus = model.loadStatus,
        title = model.title,
        actions = {
            PMButton(
                label = model.submitLabel,
                appearance = PMButtonAppearance.SolidAccent,
                type = PMButtonType.Submit,
            )
        },
        description = model.description,
        backLabel = model.words.back,
        onBack = actions::onBack,
        onSubmit = actions::onSubmit,
    ) {
        PMFormField(label = model.words.name, error = model.nameError, required = true) {
            PMInput(
                value = model.name,
                onChange = actions::onNameChange,
                placeholder = model.words.namePlaceholder,
            )
        }
        PMFormField(label = model.words.summary, description = model.words.summaryHelp) {
            PMTextarea(rows = 3.0, value = model.summary, onChange = actions::onSummaryChange)
        }
    }
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object ProjectFormInert : ProjectFormActions {
    override fun onBack() {}
    override fun onSubmit() {}
    override fun onNameChange(value: String) {}
    override fun onSummaryChange(value: String) {}
}
