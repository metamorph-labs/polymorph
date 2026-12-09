// Emitted from a screen spec (`polymorph-screen/1`): `EpisodesScreen`, for Android. The screen is
// the spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The
// app renders it from a store that owns the model, its coroutines and its router, and implements
// the actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.fernlight

import androidx.compose.runtime.Composable
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMDataTable
import dev.polymorph.ui.PMDataTableColumn
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMFilterBar
import dev.polymorph.ui.PMFilterBarFold
import dev.polymorph.ui.PMFilterBarMessages
import dev.polymorph.ui.PMFilterResultCount
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMListPage
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMSearchInput
import dev.polymorph.ui.PMSegmentedControl
import dev.polymorph.ui.PMSegmentedControlOption
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSelectOptionEntry

/** What `EpisodesScreen` shows. `loadStatus` says which of the four load states it is in. */
data class EpisodesModel(
    val loadStatus: PMLoadStatus,
    /** The screen's words. */
    val words: EpisodesWords,
    val refreshing: Boolean,
    val emptyState: PMEmptyStateProps,
    val isFiltered: Boolean,
    val resultCount: PMFilterResultCount,
    val filterMessages: PMFilterBarMessages,
    val query: String,
    /** The state shown: all, draft, scheduled or published. */
    val state: String,
    val stateOptions: List<PMSegmentedControlOption>,
    val sort: String,
    val sortOptions: List<PMSelectOptionEntry>,
    val columns: List<PMDataTableColumn<EpisodeRow>>,
    /** Already filtered and sorted. */
    val rows: List<EpisodeRow>,
) {
    /**
     * The app extends it with values of its own: `EpisodesModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `EpisodesScreen`, one function per action. */
interface EpisodesActions {
    fun onRetry()
    /** Pull to refresh: reads the show again. */
    fun onRefresh()
    /** Opens the form that starts an episode. */
    fun onNew()
    fun onClearFilters()
    fun onQueryChange(value: String)
    fun onStateChange(value: String)
    fun onSortChange(value: String?)
    fun getRowId(row: EpisodeRow): String
    fun getRowLabel(row: EpisodeRow): String
    fun onRowClick(row: EpisodeRow)
}

/**
 * Tideline Postcards' episodes, filtered by state and words, sorted, each opening its page; and the
 * way to start a new one.
 */
@Composable
fun EpisodesScreen(model: EpisodesModel, actions: EpisodesActions) {
    PMListPage(
        loadStatus = model.loadStatus,
        onRetry = actions::onRetry,
        title = model.words.title,
        emptyState = model.emptyState,
        description = model.words.description,
        actions = {
            PMButton(
                label = model.words.new,
                appearance = PMButtonAppearance.SolidAccent,
                icon = PMIconRole.Add,
                onClick = actions::onNew,
            )
        },
        onRefresh = actions::onRefresh,
        refreshing = model.refreshing,
        filters = {
            PMFilterBar(
                isFiltered = model.isFiltered,
                onClear = actions::onClearFilters,
                search = {
                    PMSearchInput(
                        value = model.query,
                        onChange = actions::onQueryChange,
                        placeholder = model.words.search,
                        ariaLabel = model.words.searchLabel,
                    )
                },
                resultCount = model.resultCount,
                fold = PMFilterBarFold.Narrow,
                messages = model.filterMessages,
            ) {
                PMSegmentedControl(
                    options = model.stateOptions,
                    label = model.words.state,
                    value = model.state,
                    onChange = actions::onStateChange,
                )
                PMSelect(
                    options = model.sortOptions,
                    value = model.sort,
                    onChange = actions::onSortChange,
                    ariaLabel = model.words.sort,
                )
            }
        },
    ) {
        PMDataTable(
            columns = model.columns,
            data = model.rows,
            getRowId = actions::getRowId,
            emptyState = model.emptyState,
            label = model.words.table,
            getRowLabel = actions::getRowLabel,
            onRowClick = actions::onRowClick,
        )
    }
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object EpisodesInert : EpisodesActions {
    override fun onRetry() {}
    override fun onRefresh() {}
    override fun onNew() {}
    override fun onClearFilters() {}
    override fun onQueryChange(value: String) {}
    override fun onStateChange(value: String) {}
    override fun onSortChange(value: String?) {}
    override fun getRowId(row: EpisodeRow): String = ""
    override fun getRowLabel(row: EpisodeRow): String = ""
    override fun onRowClick(row: EpisodeRow) {}
}
