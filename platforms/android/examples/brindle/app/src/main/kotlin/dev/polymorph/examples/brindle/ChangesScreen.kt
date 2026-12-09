// Emitted from a screen spec (`polymorph-screen/1`): `ChangesScreen`, for Android. The screen is
// the spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The
// app renders it from a store that owns the model, its coroutines and its router, and implements
// the actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.brindle

import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMFilterBar
import dev.polymorph.ui.PMFilterBarFold
import dev.polymorph.ui.PMFilterBarMessages
import dev.polymorph.ui.PMFilterResultCount
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMListPage
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMPagination
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSelectOptionEntry
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack

/** What `ChangesScreen` shows. `loadStatus` says which of the four load states it is in. */
data class ChangesModel(
    val loadStatus: PMLoadStatus,
    /** The screen's words. */
    val words: ChangesWords,
    val refreshing: Boolean,
    val emptyState: PMEmptyStateProps,
    val isFiltered: Boolean,
    val resultCount: PMFilterResultCount,
    /** The filter bar's words: its clear control, its fold control and its count. */
    val filterMessages: PMFilterBarMessages,
    val kind: String,
    val kindOptions: List<PMSelectOptionEntry>,
    val space: String,
    val spaceOptions: List<PMSelectOptionEntry>,
    val person: String,
    val personOptions: List<PMSelectOptionEntry>,
    /** The changes on this page of the list. A row's id is the change's; its page is `pageId`. */
    val changes: List<PageRow>,
    val page: Double,
    val pageCount: Double,
) {
    /**
     * The app extends it with values of its own: `ChangesModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `ChangesScreen`, one function per action. */
interface ChangesActions {
    fun onRetry()
    fun onRefresh()
    fun onClearFilters()
    fun onKindChange(value: String?)
    fun onSpaceChange(value: String?)
    fun onPersonChange(value: String?)
    fun onOpen(rowId: String)
    fun onPageChange(page: Double)
}

/**
 * Recent changes: every page written, edited and commented on, newest first, narrowed by kind,
 * space and person, a page at a time.
 */
@Composable
fun ChangesScreen(model: ChangesModel, actions: ChangesActions) {
    PMListPage(
        loadStatus = model.loadStatus,
        onRetry = actions::onRetry,
        title = model.words.title,
        emptyState = model.emptyState,
        description = model.words.description,
        onRefresh = actions::onRefresh,
        refreshing = model.refreshing,
        filters = {
            PMFilterBar(
                isFiltered = model.isFiltered,
                onClear = actions::onClearFilters,
                resultCount = model.resultCount,
                fold = PMFilterBarFold.Narrow,
                messages = model.filterMessages,
            ) {
                PMSelect(
                    options = model.kindOptions,
                    value = model.kind,
                    onChange = actions::onKindChange,
                    ariaLabel = model.words.kind,
                )
                PMSelect(
                    options = model.spaceOptions,
                    value = model.space,
                    onChange = actions::onSpaceChange,
                    ariaLabel = model.words.space,
                )
                PMSelect(
                    options = model.personOptions,
                    value = model.person,
                    onChange = actions::onPersonChange,
                    ariaLabel = model.words.person,
                )
            }
        },
    ) {
        PMStack(gap = PMSpaceStep.S4) {
            PMList(label = model.words.list) {
                model.changes.forEach { row ->
                    key(row.id) {
                        PMListItem(
                            title = row.title,
                            description = row.detail,
                            meta = row.meta,
                            onSelect = { actions.onOpen(row.id) },
                        )
                    }
                }
            }
            PMPagination(
                page = model.page,
                pageCount = model.pageCount,
                onPageChange = actions::onPageChange,
                label = model.words.pages,
            )
        }
    }
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object ChangesInert : ChangesActions {
    override fun onRetry() {}
    override fun onRefresh() {}
    override fun onClearFilters() {}
    override fun onKindChange(value: String?) {}
    override fun onSpaceChange(value: String?) {}
    override fun onPersonChange(value: String?) {}
    override fun onOpen(rowId: String) {}
    override fun onPageChange(page: Double) {}
}
