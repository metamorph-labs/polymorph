// Emitted from a screen spec (`polymorph-screen/1`): `TripsScreen`, for Android. The screen is the
// spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The app
// renders it from a store that owns the model, its coroutines and its router, and implements the
// actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.outbound

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMGrid
import dev.polymorph.ui.PMGridColumns
import dev.polymorph.ui.PMHeading
import dev.polymorph.ui.PMHeadingLevel
import dev.polymorph.ui.PMImage
import dev.polymorph.ui.PMImageFit
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMInlineJustify
import dev.polymorph.ui.PMListPage
import dev.polymorph.ui.PMListPageBody
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMRelativeTime
import dev.polymorph.ui.PMRelativeTimeFormat
import dev.polymorph.ui.PMSegmentedControl
import dev.polymorph.ui.PMSegmentedControlOption
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextTone

/** What `TripsScreen` shows. `loadStatus` says which of the four load states it is in. */
data class TripsModel(
    val loadStatus: PMLoadStatus,
    val title: String,
    /** True while a refresh runs: the page keeps the trips it shows. */
    val refreshing: Boolean,
    val filterLabel: String,
    val filters: List<PMSegmentedControlOption>,
    val filter: String,
    val emptyState: PMEmptyStateProps,
    /** The trips the filter keeps, each already written in words. */
    val trips: List<TripCard>,
) {
    /**
     * The app extends it with values of its own: `TripsModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `TripsScreen`, one function per action. */
interface TripsActions {
    /** Loads the trips again after a failure. */
    fun onRetry()
    /** Loads the trips again, from a pull or TalkBack's action. */
    fun onRefresh()
    fun onFilterChange(value: String)
    /** Opens a trip's itinerary. */
    fun onOpen(tripId: String, href: String)
}

/** The person's trips, upcoming or past, each a card that opens its itinerary. */
@Composable
fun TripsScreen(model: TripsModel, actions: TripsActions) {
    PMListPage(
        loadStatus = model.loadStatus,
        onRetry = actions::onRetry,
        title = model.title,
        emptyState = model.emptyState,
        onRefresh = actions::onRefresh,
        refreshing = model.refreshing,
        filters = {
            PMSegmentedControl(
                options = model.filters,
                label = model.filterLabel,
                value = model.filter,
                onChange = actions::onFilterChange,
            )
        },
        body = PMListPageBody.Bare,
    ) {
        PMGrid(columns = PMGridColumns.Columns2, gap = PMSpaceStep.S5) {
            model.trips.forEach { trip ->
                key(trip.id) {
                    PMCard(
                        href = trip.href,
                        label = trip.title,
                        onNavigate = { href -> actions.onOpen(trip.id, href) },
                        media = {
                            PMImage(
                                src = trip.picture,
                                alt = trip.pictureAlt,
                                aspectRatio = 2.4,
                                fit = PMImageFit.Cover,
                            )
                        },
                    ) {
                        PMStack(gap = PMSpaceStep.S3) {
                            PMInline(
                                gap = PMSpaceStep.S3,
                                align = PMInlineAlign.Start,
                                justify = PMInlineJustify.Between,
                            ) {
                                PMStack(gap = PMSpaceStep.S1) {
                                    PMHeading(level = PMHeadingLevel.Level3, children = trip.title)
                                    PMText(tone = PMTextTone.Secondary) { Text(trip.place) }
                                }
                                PMBadge(tone = trip.statusTone, children = trip.status)
                            }
                            PMInline(
                                gap = PMSpaceStep.S3,
                                align = PMInlineAlign.Center,
                                justify = PMInlineJustify.Between,
                                wrap = true,
                            ) {
                                PMStack(gap = PMSpaceStep.S1) {
                                    PMText { Text(trip.dates) }
                                    PMText(tone = PMTextTone.Secondary) { Text(trip.party) }
                                }
                                PMRelativeTime(
                                    value = trip.start,
                                    format = PMRelativeTimeFormat.Long,
                                )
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
object TripsInert : TripsActions {
    override fun onRetry() {}
    override fun onRefresh() {}
    override fun onFilterChange(value: String) {}
    override fun onOpen(tripId: String, href: String) {}
}
