// Emitted from a screen spec (`polymorph-screen/1`): `NewPageScreen`, for Android. The screen is
// the spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The
// app renders it from a store that owns the model, its coroutines and its router, and implements
// the actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.brindle

import androidx.compose.runtime.Composable
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMButtonType
import dev.polymorph.ui.PMChoiceCard
import dev.polymorph.ui.PMChoiceCardOption
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMFormPage
import dev.polymorph.ui.PMInput
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSelectOptionEntry
import dev.polymorph.ui.PMTreeItem
import dev.polymorph.ui.PMTreeSelect

/** What `NewPageScreen` shows. `loadStatus` says which of the four load states it is in. */
data class NewPageModel(
    val loadStatus: PMLoadStatus,
    /** The screen's words. */
    val words: NewPageWords,
    val backLabel: String,
    val templates: List<PMChoiceCardOption>,
    val template: String,
    val space: String,
    val spaceOptions: List<PMSelectOptionEntry>,
    /** The live pages of the space picked, as a tree. */
    val parents: List<PMTreeItem>,
    val parent: String?,
    val parentLabel: String,
    val title: String,
    val titleError: String?,
) {
    /**
     * The app extends it with values of its own: `NewPageModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `NewPageScreen`, one function per action. */
interface NewPageActions {
    fun onBack()
    fun onTemplateChange(value: String)
    fun onSpaceChange(value: String?)
    fun onParentChange(value: String?)
    fun onTitleChange(value: String)
    /** Keeps the new page as a draft and opens it to write. */
    fun onSubmit()
}

/**
 * A new page: the template it starts from, its space, the page it sits under and its title, before
 * it is written.
 */
@Composable
fun NewPageScreen(model: NewPageModel, actions: NewPageActions) {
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
        PMFormField(label = model.words.titleField, error = model.titleError, required = true) {
            PMInput(
                value = model.title,
                onChange = actions::onTitleChange,
                placeholder = model.words.titlePlaceholder,
            )
        }
        PMChoiceCard(
            options = model.templates,
            label = model.words.template,
            value = model.template,
            onChange = actions::onTemplateChange,
        )
        PMFormField(label = model.words.space) {
            PMSelect(
                options = model.spaceOptions,
                value = model.space,
                onChange = actions::onSpaceChange,
            )
        }
        PMFormField(label = model.words.parent, description = model.words.parentHelp) {
            PMTreeSelect(
                label = model.words.parent,
                items = model.parents,
                value = model.parent,
                onChange = actions::onParentChange,
                valueLabel = model.parentLabel,
                emptyOption = model.words.top,
            )
        }
    }
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object NewPageInert : NewPageActions {
    override fun onBack() {}
    override fun onTemplateChange(value: String) {}
    override fun onSpaceChange(value: String?) {}
    override fun onParentChange(value: String?) {}
    override fun onTitleChange(value: String) {}
    override fun onSubmit() {}
}
