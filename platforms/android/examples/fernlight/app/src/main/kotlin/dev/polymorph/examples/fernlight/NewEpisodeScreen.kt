// Emitted from a screen spec (`polymorph-screen/1`): `NewEpisodeScreen`, for Android. The screen is
// the spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The
// app renders it from a store that owns the model, its coroutines and its router, and implements
// the actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.fernlight

import androidx.compose.runtime.Composable
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMButtonType
import dev.polymorph.ui.PMCombobox
import dev.polymorph.ui.PMComboboxOption
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMFormPage
import dev.polymorph.ui.PMInput
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMNumberInput
import dev.polymorph.ui.PMTagInput
import dev.polymorph.ui.PMTextarea

/** What `NewEpisodeScreen` shows. `loadStatus` says which of the four load states it is in. */
data class NewEpisodeModel(
    val loadStatus: PMLoadStatus,
    val words: NewEpisodeWords,
    val backLabel: String,
    val title: String,
    val titleError: String?,
    val number: Double?,
    val numberError: String?,
    val summary: String,
    /** The team, each a host. */
    val hostOptions: List<PMComboboxOption>,
    val host: String?,
    val hostError: String?,
    val guests: List<String>,
) {
    /**
     * The app extends it with values of its own: `NewEpisodeModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `NewEpisodeScreen`, one function per action. */
interface NewEpisodeActions {
    fun onBack()
    fun onTitleChange(value: String)
    fun onNumberChange(value: Double?)
    fun onSummaryChange(value: String)
    fun onHostChange(value: String?)
    fun onGuestsChange(value: List<String>)
    fun removeGuestLabel(guest: String): String
    /** Starts the episode when every field is lawful, and opens it. */
    fun onSubmit()
}

/**
 * Starts an episode of Tideline Postcards as a draft: its title, number, summary, host and guests.
 */
@Composable
fun NewEpisodeScreen(model: NewEpisodeModel, actions: NewEpisodeActions) {
    PMFormPage(
        loadStatus = model.loadStatus,
        title = model.words.title,
        actions = {
            PMButton(
                label = model.words.submit,
                appearance = PMButtonAppearance.SolidAccent,
                type = PMButtonType.Submit,
            )
        },
        description = model.words.description,
        backLabel = model.backLabel,
        onBack = actions::onBack,
        onSubmit = actions::onSubmit,
    ) {
        PMFormField(label = model.words.name, error = model.titleError, required = true) {
            PMInput(
                value = model.title,
                onChange = actions::onTitleChange,
                placeholder = model.words.namePlaceholder,
            )
        }
        PMFormField(label = model.words.number, error = model.numberError, required = true) {
            PMNumberInput(
                value = model.number,
                onChange = actions::onNumberChange,
                min = 1.0,
                step = 1.0,
            )
        }
        PMFormField(label = model.words.summary, description = model.words.summaryHelp) {
            PMTextarea(rows = 3.0, value = model.summary, onChange = actions::onSummaryChange)
        }
        PMFormField(label = model.words.host, error = model.hostError, required = true) {
            PMCombobox(
                options = model.hostOptions,
                value = model.host,
                onChange = actions::onHostChange,
                emptyMessage = model.words.hostEmpty,
                placeholder = model.words.hostPlaceholder,
            )
        }
        PMFormField(label = model.words.guests, description = model.words.guestsHelp) {
            PMTagInput(
                value = model.guests,
                onChange = actions::onGuestsChange,
                placeholder = model.words.guestPlaceholder,
                removeLabel = actions::removeGuestLabel,
            )
        }
    }
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object NewEpisodeInert : NewEpisodeActions {
    override fun onBack() {}
    override fun onTitleChange(value: String) {}
    override fun onNumberChange(value: Double?) {}
    override fun onSummaryChange(value: String) {}
    override fun onHostChange(value: String?) {}
    override fun onGuestsChange(value: List<String>) {}
    override fun removeGuestLabel(guest: String): String = ""
    override fun onSubmit() {}
}
