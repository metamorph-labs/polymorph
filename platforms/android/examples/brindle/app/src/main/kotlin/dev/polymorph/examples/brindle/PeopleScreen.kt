// Emitted from a screen spec (`polymorph-screen/1`): `PeopleScreen`, for Android. The screen is the
// spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The app
// renders it from a store that owns the model, its coroutines and its router, and implements the
// actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.brindle

import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import dev.polymorph.ui.PMAvatar
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMFilterBar
import dev.polymorph.ui.PMFilterBarFold
import dev.polymorph.ui.PMFilterBarMessages
import dev.polymorph.ui.PMFilterResultCount
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMListPage
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMSearchInput
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSelectOptionEntry

/** What `PeopleScreen` shows. `loadStatus` says which of the four load states it is in. */
data class PeopleModel(
    val loadStatus: PMLoadStatus,
    /** The screen's words. */
    val words: PeopleWords,
    val backLabel: String,
    val emptyState: PMEmptyStateProps,
    val isFiltered: Boolean,
    val resultCount: PMFilterResultCount,
    /** The filter bar's words: its clear control, its fold control and its count. */
    val filterMessages: PMFilterBarMessages,
    val query: String,
    val team: String,
    val teamOptions: List<PMSelectOptionEntry>,
    val people: List<PersonRow>,
) {
    /**
     * The app extends it with values of its own: `PeopleModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `PeopleScreen`, one function per action. */
interface PeopleActions {
    fun onBack()
    fun onRetry()
    fun onClearFilters()
    fun onQueryChange(value: String)
    fun onTeamChange(value: String?)
    fun onOpen(personId: String)
}

/** Everyone at Marlow Transit, found by name, role or team, each opening their profile. */
@Composable
fun PeopleScreen(model: PeopleModel, actions: PeopleActions) {
    PMListPage(
        loadStatus = model.loadStatus,
        onRetry = actions::onRetry,
        title = model.words.title,
        emptyState = model.emptyState,
        description = model.words.description,
        backLabel = model.backLabel,
        onBack = actions::onBack,
        filters = {
            PMFilterBar(
                isFiltered = model.isFiltered,
                onClear = actions::onClearFilters,
                search = {
                    PMSearchInput(
                        value = model.query,
                        onChange = actions::onQueryChange,
                        placeholder = model.words.searchPlaceholder,
                        ariaLabel = model.words.search,
                    )
                },
                resultCount = model.resultCount,
                fold = PMFilterBarFold.Narrow,
                messages = model.filterMessages,
            ) {
                PMSelect(
                    options = model.teamOptions,
                    value = model.team,
                    onChange = actions::onTeamChange,
                    ariaLabel = model.words.team,
                )
            }
        },
    ) {
        PMList(label = model.words.list) {
            model.people.forEach { person ->
                key(person.id) {
                    PMListItem(
                        title = person.name,
                        description = person.detail,
                        meta = person.meta,
                        onSelect = { actions.onOpen(person.id) },
                        leading = { PMAvatar(name = person.name, size = PMControlSize.Md) },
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
object PeopleInert : PeopleActions {
    override fun onBack() {}
    override fun onRetry() {}
    override fun onClearFilters() {}
    override fun onQueryChange(value: String) {}
    override fun onTeamChange(value: String?) {}
    override fun onOpen(personId: String) {}
}
