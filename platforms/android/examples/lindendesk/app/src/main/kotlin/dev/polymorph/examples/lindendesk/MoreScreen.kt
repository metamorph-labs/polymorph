// Emitted from a screen spec (`polymorph-screen/1`): `MoreScreen`, for Android. The screen is the
// spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The app
// renders it from a store that owns the model, its coroutines and its router, and implements the
// actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.lindendesk

import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMSettingsPage

/** What `MoreScreen` shows. `loadStatus` says which of the four load states it is in. */
data class MoreModel(
    val loadStatus: PMLoadStatus,
    /** The screen's words, from `Words.More`. */
    val words: MoreWords,
    /** The pages the role may open, each with what it is for. */
    val pages: List<MorePage>,
) {
    /**
     * The app extends it with values of its own: `MoreModel.placeholder`, the model before anything
     * loads.
     */
    companion object
}

/** The code the app supplies to `MoreScreen`, one function per action. */
interface MoreActions {
    fun onOpen(page: String)
}

/**
 * The pages that do not fit the desk's bar: the rota, the clinics, insights for the practice
 * manager, and settings.
 */
@Composable
fun MoreScreen(model: MoreModel, actions: MoreActions) {
    PMSettingsPage(
        loadStatus = model.loadStatus,
        title = model.words.TITLE,
        description = model.words.DESCRIPTION,
    ) {
        PMList(label = model.words.PAGES) {
            model.pages.forEach { page ->
                key(page.id) {
                    PMListItem(
                        title = page.label,
                        description = page.help,
                        onSelect = { actions.onOpen(page.id) },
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
object MoreInert : MoreActions {
    override fun onOpen(page: String) {}
}
