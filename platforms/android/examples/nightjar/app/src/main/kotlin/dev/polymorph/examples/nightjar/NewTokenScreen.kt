// Emitted from a screen spec (`polymorph-screen/1`): `NewTokenScreen`, for Android. The screen is
// the spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The
// app renders it from a store that owns the model, its coroutines and its router, and implements
// the actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.nightjar

import androidx.compose.runtime.Composable
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMButtonType
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMCheckboxGroup
import dev.polymorph.ui.PMCheckboxGroupOption
import dev.polymorph.ui.PMErrorSummary
import dev.polymorph.ui.PMErrorSummaryError
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMFormPage
import dev.polymorph.ui.PMInput
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMRadioGroup
import dev.polymorph.ui.PMRadioOption
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack

/** What `NewTokenScreen` shows. `loadStatus` says which of the four load states it is in. */
data class NewTokenModel(
    val loadStatus: PMLoadStatus,
    val words: NewTokenWords,
    /** What stops the form, after a submit that failed. */
    val errors: List<PMErrorSummaryError>,
    val name: String,
    val nameError: String?,
    val scopes: List<String>,
    val scopeOptions: List<PMCheckboxGroupOption>,
    val scopesError: String?,
    val expiry: String,
    val expiryOptions: List<PMRadioOption>,
) {
    /**
     * The app extends it with values of its own: `NewTokenModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `NewTokenScreen`, one function per action. */
interface NewTokenActions {
    /** Leaves the form without saving. */
    fun onBack()
    /** Checks the form and, when it holds, saves it. */
    fun onSubmit()
    fun onNameChange(value: String)
    fun onScopesChange(value: List<String>)
    fun onExpiryChange(value: String)
}

/** Create an API token: its name, the scopes it may use and when it expires. */
@Composable
fun NewTokenScreen(model: NewTokenModel, actions: NewTokenActions) {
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
                        maxLength = 80.0,
                    )
                }
                PMFormField(
                    label = model.words.scopes,
                    error = model.scopesError,
                    required = true,
                    id = "scopes",
                ) {
                    PMCheckboxGroup(
                        options = model.scopeOptions,
                        value = model.scopes,
                        onChange = actions::onScopesChange,
                    )
                }
                PMFormField(label = model.words.expiry) {
                    PMRadioGroup(
                        options = model.expiryOptions,
                        value = model.expiry,
                        onChange = actions::onExpiryChange,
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
object NewTokenInert : NewTokenActions {
    override fun onBack() {}
    override fun onSubmit() {}
    override fun onNameChange(value: String) {}
    override fun onScopesChange(value: List<String>) {}
    override fun onExpiryChange(value: String) {}
}
