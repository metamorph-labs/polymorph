// Emitted from a screen spec (`polymorph-screen/1`): `SearchScreen`, for Android. The screen is the
// spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The app
// renders it from a store that owns the model, its coroutines and its router, and implements the
// actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.tidemark

import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMHeading
import dev.polymorph.ui.PMHeadingLevel
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMSearchInput
import dev.polymorph.ui.PMSearchPage
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack

/** What `SearchScreen` shows. `loadStatus` says which of the four load states it is in. */
data class SearchModel(
    val loadStatus: PMLoadStatus,
    /** The palette's words, from `Words.Shell.Command`. */
    val words: CommandWords,
    /** The phone's own words, from `AppWords`. */
    val phone: PhoneWords,
    val query: String,
    /** Nothing by that name. */
    val emptyState: PMEmptyStateProps,
    /** What matches, by kind; before a query, the pages and what can be started. */
    val groups: List<SearchGroup>,
) {
    /**
     * The app extends it with values of its own: `SearchModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `SearchScreen`, one function per action. */
interface SearchActions {
    fun onBack()
    fun onRetry()
    fun onQueryChange(value: String)
    fun onOpen(hitId: String)
}

/**
 * The phone's way to the web's command palette: find a report, a segment, an account or a page by
 * name, or start something new.
 */
@Composable
fun SearchScreen(model: SearchModel, actions: SearchActions) {
    PMSearchPage(
        loadStatus = model.loadStatus,
        onRetry = actions::onRetry,
        title = model.phone.SEARCH_TITLE,
        search = {
            PMSearchInput(
                value = model.query,
                onChange = actions::onQueryChange,
                placeholder = model.words.PLACEHOLDER,
                ariaLabel = model.words.LABEL,
            )
        },
        searchLabel = model.words.LABEL,
        emptyState = model.emptyState,
        description = model.phone.SEARCH_DESCRIPTION,
        backLabel = model.phone.BACK,
        onBack = actions::onBack,
        stickySearch = true,
    ) {
        PMStack(gap = PMSpaceStep.S5) {
            model.groups.forEach { group ->
                key(group.key) {
                    PMStack(gap = PMSpaceStep.S2) {
                        PMHeading(level = PMHeadingLevel.Level3, children = group.title)
                        PMList(label = group.title) {
                            group.hits.forEach { hit ->
                                key(hit.id) {
                                    PMListItem(
                                        title = hit.title,
                                        description = hit.detail,
                                        onSelect = { actions.onOpen(hit.id) },
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object SearchInert : SearchActions {
    override fun onBack() {}
    override fun onRetry() {}
    override fun onQueryChange(value: String) {}
    override fun onOpen(hitId: String) {}
}
