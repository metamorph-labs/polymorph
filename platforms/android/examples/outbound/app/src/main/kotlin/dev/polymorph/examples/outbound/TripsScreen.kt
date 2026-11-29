// Emitted from a screen spec (`polymorph-screen/1`): `TripsScreen`, for Android. The screen is the
// spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The app
// renders it from a store that owns the model, its coroutines and its router, and implements the
// actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.outbound

import androidx.compose.runtime.Composable
import dev.polymorph.ui.PMDataTable
import dev.polymorph.ui.PMDataTableColumn
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMListPage
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMSegmentedControl
import dev.polymorph.ui.PMSegmentedControlOption

/** What `TripsScreen` shows. `loadStatus` says which of the four load states it is in. */
data class TripsModel(
    val loadStatus: PMLoadStatus,
    val title: String,
    val filterLabel: String,
    /** `upcoming` or `past`. */
    val filter: String,
    val filterOptions: List<PMSegmentedControlOption>,
    /** The status and the relative time are cells the app draws. */
    val columns: List<PMDataTableColumn<TripRow>>,
    /** The trips the filter keeps. */
    val trips: List<TripRow>,
    /** The filter's own empty state: upcoming offers a way to find a stay. */
    val emptyState: PMEmptyStateProps,
) {
    /**
     * The app extends it with values of its own: `TripsModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `TripsScreen`, one function per action. */
interface TripsActions {
    fun onFilterChange(value: String)
    fun getRowId(trip: TripRow): String
    /** Opens the trip's itinerary. */
    fun onRowClick(trip: TripRow)
}

/** The person's trips, upcoming or past, each with its status and how far away it is. */
@Composable
fun TripsScreen(model: TripsModel, actions: TripsActions) {
    PMListPage(
        loadStatus = model.loadStatus,
        emptyState = model.emptyState,
        filters = {
            PMSegmentedControl(
                label = model.filterLabel,
                onChange = actions::onFilterChange,
                options = model.filterOptions,
                value = model.filter,
            )
        },
        title = model.title,
    ) {
        PMDataTable(
            columns = model.columns,
            data = model.trips,
            emptyState = model.emptyState,
            getRowId = actions::getRowId,
            label = model.title,
            onRowClick = actions::onRowClick,
        )
    }
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object TripsInert : TripsActions {
    override fun onFilterChange(value: String) {}
    override fun getRowId(trip: TripRow): String = ""
    override fun onRowClick(trip: TripRow) {}
}
