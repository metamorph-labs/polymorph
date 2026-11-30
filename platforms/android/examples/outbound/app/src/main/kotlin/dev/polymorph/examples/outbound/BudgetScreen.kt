// Emitted from a screen spec (`polymorph-screen/1`): `BudgetScreen`, for Android. The screen is the
// spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The app
// renders it from a store that owns the model, its coroutines and its router, and implements the
// actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.outbound

import androidx.compose.runtime.Composable
import dev.polymorph.ui.PMBarChart
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMChartSeries
import dev.polymorph.ui.PMChartValue
import dev.polymorph.ui.PMChartXAxis
import dev.polymorph.ui.PMChartYAxis
import dev.polymorph.ui.PMDashboard
import dev.polymorph.ui.PMDashboardPanel
import dev.polymorph.ui.PMDataTable
import dev.polymorph.ui.PMDataTableColumn
import dev.polymorph.ui.PMDataTableSort
import dev.polymorph.ui.PMDonutCenter
import dev.polymorph.ui.PMDonutChart
import dev.polymorph.ui.PMDonutSegment
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMStatProps
import dev.polymorph.ui.PMValueFormat

/** What `BudgetScreen` shows. `loadStatus` says which of the four load states it is in. */
data class BudgetModel(
    val loadStatus: PMLoadStatus,
    val title: String,
    val tripTitle: String,
    val words: BudgetWords,
    val backLabel: String,
    /** Spent, remaining and per day, in the person's currency. */
    val stats: List<PMStatProps>,
    /** Each category's spending, in the person's currency. */
    val categories: List<PMDonutSegment>,
    /** Everything spent, in the donut's centre. */
    val spent: PMDonutCenter,
    /** The person's currency in whole units, as the app writes money. */
    val money: PMValueFormat,
    /** Each day's spending: the day's words and the amount. */
    val days: List<Map<String, PMChartValue?>>,
    val daySeries: List<PMChartSeries>,
    val dayAxis: PMChartXAxis,
    val moneyAxis: PMChartYAxis,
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
    fun getRowId(row: BudgetRow): String
    fun onSortChange(sort: PMDataTableSort)
}

/** A trip's budget: three numbers, the spending by category and by day, and every expense. */
@Composable
fun BudgetScreen(model: BudgetModel, actions: BudgetActions) {
    PMDashboard(
        loadStatus = model.loadStatus,
        onRetry = actions::onRetry,
        title = model.title,
        primary = {
            PMDashboardPanel(title = model.words.byCategory) {
                PMDonutChart(
                    segments = model.categories,
                    label = model.words.byCategory,
                    center = model.spent,
                    format = model.money,
                )
            }
            PMDashboardPanel(title = model.words.byDay) {
                PMBarChart(
                    data = model.days,
                    series = model.daySeries,
                    x = model.dayAxis,
                    label = model.words.byDay,
                    y = model.moneyAxis,
                )
            }
            PMDashboardPanel(title = model.words.rows) {
                PMDataTable(
                    columns = model.rowColumns,
                    data = model.rows,
                    getRowId = actions::getRowId,
                    emptyState = model.emptyState,
                    label = model.words.rows,
                    sort = model.sort,
                    onSortChange = actions::onSortChange,
                )
            }
        },
        description = model.tripTitle,
        actions = {
            PMButton(
                label = model.backLabel,
                appearance = PMButtonAppearance.GhostNeutral,
                icon = PMIconRole.Back,
                onClick = actions::onBack,
            )
        },
        stats = model.stats,
    )
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object BudgetInert : BudgetActions {
    override fun onBack() {}
    override fun onRetry() {}
    override fun getRowId(row: BudgetRow): String = ""
    override fun onSortChange(sort: PMDataTableSort) {}
}
