// Trips: the person's trips, upcoming or past, each a card that opens its
// itinerary. It is written by hand, because a spec has no repetition and the
// one member that takes rows as data, DataTable, draws a trip as a record of
// labels and values.

package dev.polymorph.examples.outbound

import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.platform.LocalConfiguration
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMBespoke
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMGrid
import dev.polymorph.ui.PMGridColumns
import dev.polymorph.ui.PMHeading
import dev.polymorph.ui.PMHeadingLevel
import dev.polymorph.ui.PMIconRole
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
import kotlinx.coroutines.launch

/** A trip card's picture is a band, wider than a stay's. */
private const val BAND = 2.4

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TripsRoute(app: Outbound) {
    val state by app.trips.state.collectAsState()
    val scope = rememberCoroutineScope()
    val words = app.data.words.trips
    LaunchedEffect(app) { app.trips.load() }
    val visible = TripsStore.visible(state.trips, state.filter, app.data.today)
    val status = loadStatus(app, "trips", empty = visible.isEmpty())
    val upcoming = state.filter == TripFilter.Upcoming
    val wide = LocalConfiguration.current.screenWidthDp >= MEDIUM_WIDTH
    PMBespoke(
        reason = "Pull to refresh. No member refreshes a page, so Material's pull-to-refresh box wraps " +
            "the screen and reads the page's own scroll.",
    ) {
        PullToRefreshBox(isRefreshing = state.refreshing, onRefresh = { scope.launch { app.trips.refresh() } }) {
            PMListPage(
                loadStatus = if (state.loading) PMLoadStatus.Loading else status,
                onRetry = { app.loads.retry("trips") },
                title = app.data.words.tabs[Tab.Trips.ordinal],
                // Each trip is a Card, and cards do not nest, so the body draws no panel around them.
                body = PMListPageBody.Bare,
                filters = {
                    PMSegmentedControl(
                        label = AppWords.TRIP_FILTER,
                        options = TripFilter.entries.map {
                            PMSegmentedControlOption(value = it.name, label = words.filters[it.ordinal])
                        },
                        value = state.filter.name,
                        onChange = { app.trips.setFilter(TripFilter.valueOf(it)) },
                    )
                },
                emptyState = PMEmptyStateProps(
                    title = if (upcoming) words.emptyUpcomingTitle else words.emptyPastTitle,
                    description = if (upcoming) words.emptyUpcomingBody else words.emptyPastBody,
                    icon = PMIconRole.Calendar,
                    action = if (upcoming) {
                        { PMButton(label = words.findStay, onClick = { app.router.select(Tab.Explore) }) }
                    } else {
                        null
                    },
                ),
            ) {
                // A wide window holds two cards a row, so a card's picture is not a banner.
                if (wide) {
                    PMGrid(columns = PMGridColumns.Columns2, gap = PMSpaceStep.S5) {
                        visible.forEach { trip -> TripCard(app, trip, words, BAND) }
                    }
                } else {
                    PMStack(gap = PMSpaceStep.S4) {
                        visible.forEach { trip -> TripCard(app, trip, words, BAND) }
                    }
                }
            }
        }
    }
}

/** One trip. The whole card opens the itinerary, and holds nothing else a person can act on. */
@Composable
private fun TripCard(app: Outbound, trip: Trip, words: TripsWords, aspectRatio: Double) {
    val stay = app.data.stays.firstOrNull { it.id == trip.stayId }
    PMCard(
        href = "trip:${trip.id}",
        label = trip.title,
        onNavigate = { app.router.open(Destination.Itinerary(trip.id)) },
    ) {
        PMStack(gap = PMSpaceStep.S3) {
            stay?.scenes?.firstOrNull()?.let { scene ->
                PMImage(alt = scene.alt, src = Scenes.url(stay, 0), aspectRatio = aspectRatio, fit = PMImageFit.Cover)
            }
            PMInline(justify = PMInlineJustify.Between, align = PMInlineAlign.Start, gap = PMSpaceStep.S3) {
                PMStack(gap = PMSpaceStep.S1) {
                    PMHeading(children = trip.title, level = PMHeadingLevel.Level3)
                    if (stay != null) PMText("${stay.name}, ${stay.city}", tone = PMTextTone.Secondary)
                }
                PMBadge(children = words.status(trip.status), tone = statusTone(trip.status))
            }
            PMInline(justify = PMInlineJustify.Between, align = PMInlineAlign.Center, gap = PMSpaceStep.S3, wrap = true) {
                PMStack(gap = PMSpaceStep.S1) {
                    PMText("${trip.start.short()} to ${trip.end.short()}")
                    PMText("${AppWords.nights(trip.nights)}, ${AppWords.guests(trip.guests)}", tone = PMTextTone.Secondary)
                }
                PMRelativeTime(value = trip.start.toString(), format = PMRelativeTimeFormat.Long)
            }
        }
    }
}
