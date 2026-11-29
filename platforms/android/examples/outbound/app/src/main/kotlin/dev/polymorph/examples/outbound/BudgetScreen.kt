// Emitted from a screen spec (`polymorph-screen/1`): `BudgetScreen`, for Android. The screen is the
// spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The app
// renders it from a store that owns the model, its coroutines and its router, and implements the
// actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.outbound

import androidx.compose.runtime.Composable
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMDashboard
import dev.polymorph.ui.PMDataTable
import dev.polymorph.ui.PMDataTableColumn
import dev.polymorph.ui.PMDataTableSort
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMStatProps

/** What `BudgetScreen` shows. `loadStatus` says which of the four load states it is in. */
data class BudgetModel(
    val loadStatus: PMLoadStatus,
    val title: String,
    val tripTitle: String,
    val words: BudgetWords,
    val backLabel: String,
    /** Spent, remaining and per day, in the person's currency. */
    val stats: List<PMStatProps>,
    val categoryColumns: List<PMDataTableColumn<BudgetTotal>>,
    /** Each category's total: the table that stands where the web draws a chart. */
    val categories: List<BudgetTotal>,
    val dayColumns: List<PMDataTableColumn<BudgetTotal>>,
    /** Each day's total. */
    val days: List<BudgetTotal>,
    val rowColumns: List<PMDataTableColumn<BudgetRow>>,
    /** Every expense, already sorted. */
    val rows: List<BudgetRow>,
    val sort: PMDataTableSort,
    val emptyState: PMEmptyStateProps,
) {
    /**
     * The app extends it with values of its own: `BudgetModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `BudgetScreen`, one function per action. */
interface BudgetActions {
    /** Returns to the itinerary. */
    fun onBack()
    /** Loads the budget again after a failure. */
    fun onRetry()
    fun getTotalId(total: BudgetTotal): String
    fun getRowId(row: BudgetRow): String
    fun onSortChange(sort: PMDataTableSort)
}

/** A trip's budget: three numbers, the spending by category and by day, and every expense. */
@Composable
fun BudgetScreen(model: BudgetModel, actions: BudgetActions) {
    PMDashboard(
        loadStatus = model.loadStatus,
        onRetry = actions::onRetry,
        actions = {
            PMButton(
                icon = PMIconRole.Back,
                label = model.backLabel,
                onClick = actions::onBack,
                appearance = PMButtonAppearance.GhostNeutral,
            )
        },
        description = model.tripTitle,
        primary = {
            PMCard(title = model.words.byCategory) {
                PMDataTable(
                    columns = model.categoryColumns,
                    data = model.categories,
                    emptyState = model.emptyState,
                    getRowId = actions::getTotalId,
                    label = model.words.byCategory,
                )
            }
            PMCard(title = model.words.byDay) {
                PMDataTable(
                    columns = model.dayColumns,
                    data = model.days,
                    emptyState = model.emptyState,
                    getRowId = actions::getTotalId,
                    label = model.words.byDay,
                )
            }
        },
        secondary = {
            PMCard(title = model.words.rows) {
                PMDataTable(
                    columns = model.rowColumns,
                    data = model.rows,
                    emptyState = model.emptyState,
                    getRowId = actions::getRowId,
                    label = model.words.rows,
                    onSortChange = actions::onSortChange,
                    sort = model.sort,
                )
            }
        },
        stats = model.stats,
        title = model.title,
    )
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object BudgetInert : BudgetActions {
    override fun onBack() {}
    override fun onRetry() {}
    override fun getTotalId(total: BudgetTotal): String = ""
    override fun getRowId(row: BudgetRow): String = ""
    override fun onSortChange(sort: PMDataTableSort) {}
}
