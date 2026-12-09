// Emitted from a screen spec (`polymorph-screen/1`): `AccountsScreen`, for Android. The screen is
// the spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The
// app renders it from a store that owns the model, its coroutines and its router, and implements
// the actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.tidemark

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import dev.polymorph.ui.PMAlert
import dev.polymorph.ui.PMAlertTone
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMFilterBar
import dev.polymorph.ui.PMFilterBarFold
import dev.polymorph.ui.PMFilterBarMessages
import dev.polymorph.ui.PMFilterResultCount
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMListPage
import dev.polymorph.ui.PMListPageBody
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMPagination
import dev.polymorph.ui.PMSearchInput
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSelectOptionEntry
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack

/** What `AccountsScreen` shows. `loadStatus` says which of the four load states it is in. */
data class AccountsModel(
    val loadStatus: PMLoadStatus,
    /** The screen's words, from `Words.Accounts`. */
    val words: AccountsWords,
    /** How many accounts there are. */
    val description: String,
    val refreshing: Boolean,
    /** The list is narrowed to the accounts behind a mark. */
    val drilled: Boolean,
    val drillTitle: String,
    val drillBody: String,
    val query: String,
    val segmentOptions: List<PMSelectOptionEntry>,
    val segment: String?,
    val planOptions: List<PMSelectOptionEntry>,
    val plan: String?,
    val sortOptions: List<PMSelectOptionEntry>,
    val sort: String,
    val isFiltered: Boolean,
    val resultCount: PMFilterResultCount,
    val filterMessages: PMFilterBarMessages,
    /** Nothing matches, with a way to clear the filters. */
    val emptyState: PMEmptyStateProps,
    /** The page of accounts shown. */
    val rows: List<AccountRow>,
    val page: Double,
    val pageCount: Double,
    val hasPages: Boolean,
) {
    /**
     * The app extends it with values of its own: `AccountsModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `AccountsScreen`, one function per action. */
interface AccountsActions {
    fun onRetry()
    fun onRefresh()
    fun onDrillClear()
    fun onQueryChange(value: String)
    fun onSegmentChange(value: String?)
    fun onPlanChange(value: String?)
    fun onSortChange(value: String?)
    fun onClear()
    fun onOpen(accountId: String)
    fun onPageChange(page: Double)
}

/**
 * The accounts behind the numbers: every account, or the ones behind a mark someone chose on a
 * chart, found by name and narrowed by segment and plan, a page at a time.
 */
@Composable
fun AccountsScreen(model: AccountsModel, actions: AccountsActions) {
    PMListPage(
        loadStatus = model.loadStatus,
        onRetry = actions::onRetry,
        title = model.words.TITLE,
        emptyState = model.emptyState,
        description = model.description,
        onRefresh = actions::onRefresh,
        refreshing = model.refreshing,
        summary = if (model.drilled) {
            {
                PMAlert(
                    tone = PMAlertTone.Info,
                    title = model.drillTitle,
                    action = {
                        PMButton(
                            label = model.words.DRILL_CLEAR,
                            appearance = PMButtonAppearance.GhostNeutral,
                            size = PMControlSize.Sm,
                            onClick = actions::onDrillClear,
                        )
                    },
                ) {
                    Text(model.drillBody)
                }
            }
        } else {
            null
        },
        filters = {
            PMFilterBar(
                isFiltered = model.isFiltered,
                onClear = actions::onClear,
                search = {
                    PMSearchInput(
                        value = model.query,
                        onChange = actions::onQueryChange,
                        placeholder = model.words.SEARCH_PLACEHOLDER,
                        size = PMControlSize.Sm,
                        ariaLabel = model.words.SEARCH,
                    )
                },
                resultCount = model.resultCount,
                fold = PMFilterBarFold.Always,
                messages = model.filterMessages,
            ) {
                PMSelect(
                    options = model.segmentOptions,
                    size = PMControlSize.Sm,
                    emptyOption = model.words.EVERYONE,
                    value = model.segment,
                    onChange = actions::onSegmentChange,
                    ariaLabel = model.words.SEGMENT,
                )
                PMSelect(
                    options = model.planOptions,
                    size = PMControlSize.Sm,
                    emptyOption = model.words.ANY_PLAN,
                    value = model.plan,
                    onChange = actions::onPlanChange,
                    ariaLabel = model.words.PLAN,
                )
                PMSelect(
                    options = model.sortOptions,
                    size = PMControlSize.Sm,
                    value = model.sort,
                    onChange = actions::onSortChange,
                    ariaLabel = model.words.SORT,
                )
            }
        },
        body = PMListPageBody.Bare,
    ) {
        PMStack(gap = PMSpaceStep.S5) {
            PMList(label = model.words.LIST) {
                model.rows.forEach { row ->
                    key(row.id) {
                        PMListItem(
                            title = row.name,
                            description = row.detail,
                            meta = row.mrr,
                            onSelect = { actions.onOpen(row.id) },
                        )
                    }
                }
            }
            if (model.hasPages) {
                PMPagination(
                    page = model.page,
                    pageCount = model.pageCount,
                    onPageChange = actions::onPageChange,
                    label = model.words.PAGES,
                )
            }
        }
    }
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object AccountsInert : AccountsActions {
    override fun onRetry() {}
    override fun onRefresh() {}
    override fun onDrillClear() {}
    override fun onQueryChange(value: String) {}
    override fun onSegmentChange(value: String?) {}
    override fun onPlanChange(value: String?) {}
    override fun onSortChange(value: String?) {}
    override fun onClear() {}
    override fun onOpen(accountId: String) {}
    override fun onPageChange(page: Double) {}
}
