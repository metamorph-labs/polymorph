// The person's trips: the ones `data.json` gives, the ones the booking flow
// adds, and what the itinerary and the assistant change on them.

package dev.polymorph.examples.outbound

import java.time.LocalDate
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

enum class TripFilter { Upcoming, Past }

data class TripsState(
    /** True until the first load ends: the list draws its skeletons. */
    val loading: Boolean = true,
    val refreshing: Boolean = false,
    val filter: TripFilter = TripFilter.Upcoming,
    val trips: List<Trip> = emptyList(),
)

class TripsStore(private val data: OutboundData, private val loadMillis: Long = 900) {
    private val mutable = MutableStateFlow(TripsState(trips = data.trips))
    val state: StateFlow<TripsState> = mutable.asStateFlow()

    /** The first load. Nothing is fetched: the wait stands in for a request. */
    suspend fun load() {
        if (!mutable.value.loading) return
        delay(loadMillis)
        mutable.update { it.copy(loading = false) }
    }

    /** Pull to refresh. The trips are the session's, so the same trips come back. */
    suspend fun refresh() {
        mutable.update { it.copy(refreshing = true) }
        try {
            delay(loadMillis)
        } finally {
            mutable.update { it.copy(refreshing = false) }
        }
    }

    fun setFilter(filter: TripFilter) = mutable.update { it.copy(filter = filter) }

    fun trip(id: String): Trip? = mutable.value.trips.firstOrNull { it.id == id }

    fun add(trip: Trip) = mutable.update { it.copy(trips = it.trips + trip) }

    /** Takes a booking off a trip's itinerary. */
    fun cancelItem(tripId: String, itemId: String) = change(tripId) { trip ->
        trip.copy(items = trip.items.filterNot { it.id == itemId })
    }

    /** Adds a booking and what it cost. An item already on the itinerary is not added twice. */
    fun addItem(tripId: String, item: TripItem, spend: Spend) = change(tripId) { trip ->
        if (trip.items.any { it.id == item.id }) {
            trip
        } else {
            trip.copy(
                items = (trip.items + item).sortedWith(compareBy({ it.day }, { it.time })),
                spending = trip.spending + spend,
            )
        }
    }

    private fun change(tripId: String, change: (Trip) -> Trip) = mutable.update { state ->
        state.copy(trips = state.trips.map { if (it.id == tripId) change(it) else it })
    }

    companion object {
        /** A trip is past once it has ended, or was completed or cancelled. */
        fun isPast(trip: Trip, today: LocalDate): Boolean =
            trip.status == TripStatus.Completed || trip.status == TripStatus.Cancelled || trip.end.isBefore(today)

        /** The trips a filter keeps: upcoming soonest first, past latest first. */
        fun visible(trips: List<Trip>, filter: TripFilter, today: LocalDate): List<Trip> = when (filter) {
            TripFilter.Upcoming -> trips.filterNot { isPast(it, today) }.sortedBy { it.start }
            TripFilter.Past -> trips.filter { isPast(it, today) }.sortedByDescending { it.start }
        }

        /** The days of a trip that hold a booking, in order, each with its bookings by time. */
        fun days(trip: Trip): List<Pair<Int, List<TripItem>>> =
            trip.items.groupBy { it.day }.toSortedMap().map { (day, items) -> day to items.sortedBy { it.time } }
    }
}
