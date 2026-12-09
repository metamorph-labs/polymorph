// Emitted from a screen spec (`polymorph-screen/1`): `WriteScreen`, for Android. The screen is the
// spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The app
// renders it from a store that owns the model, its coroutines and its router, and implements the
// actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.cairn

import androidx.compose.runtime.Composable
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMButtonType
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMFormPage
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMTextarea

/** What `WriteScreen` shows. `loadStatus` says which of the four load states it is in. */
data class WriteModel(
    val loadStatus: PMLoadStatus,
    val title: String,
    /** What is being written, and about which issue. */
    val description: String,
    val backLabel: String,
    val fieldLabel: String,
    /** How mentions, links and formatting are written. */
    val hint: String,
    val text: String,
    val placeholder: String,
    /** Why the text cannot be saved yet, or null. */
    val error: String?,
    val saveLabel: String,
    val cancelLabel: String,
) {
    /**
     * The app extends it with values of its own: `WriteModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `WriteScreen`, one function per action. */
interface WriteActions {
    /** Leaves without saving; the text stays as a draft where the product keeps one. */
    fun onBack()
    fun onTextChange(value: String)
    fun onSave()
}

/**
 * Writing an issue's description, a reply or an edit of a comment, as text that becomes a formatted
 * document when it is saved.
 */
@Composable
fun WriteScreen(model: WriteModel, actions: WriteActions) {
    PMFormPage(
        loadStatus = model.loadStatus,
        title = model.title,
        actions = {
            PMButton(
                label = model.cancelLabel,
                appearance = PMButtonAppearance.OutlineNeutral,
                onClick = actions::onBack,
            )
            PMButton(
                label = model.saveLabel,
                appearance = PMButtonAppearance.SolidAccent,
                type = PMButtonType.Submit,
                onClick = actions::onSave,
            )
        },
        description = model.description,
        backLabel = model.backLabel,
        onBack = actions::onBack,
        onSubmit = actions::onSave,
    ) {
        PMFormField(label = model.fieldLabel, description = model.hint, error = model.error) {
            PMTextarea(
                rows = 10.0,
                value = model.text,
                onChange = actions::onTextChange,
                placeholder = model.placeholder,
                autoFocus = true,
                autosize = true,
            )
        }
    }
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object WriteInert : WriteActions {
    override fun onBack() {}
    override fun onTextChange(value: String) {}
    override fun onSave() {}
}
