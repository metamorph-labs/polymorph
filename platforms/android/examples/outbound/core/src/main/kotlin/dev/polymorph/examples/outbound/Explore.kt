// The search over the stays: a query, dates, a guest count and three filters.

package dev.polymorph.examples.outbound

import java.time.LocalDate
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

data class ExploreState(
    val query: String = "",
    val checkIn: LocalDate? = null,
    val checkOut: LocalDate? = null,
    val guests: Int = 2,
    /** The most a night may cost, in pounds; null for any price. */
    val maxPriceGBP: Double? = null,
    /** The lowest rating kept; null for any rating. */
    val minRating: Double? = null,
    val amenities: Set<String> = emptySet(),
) {
    /** Whether a filter beyond the query, the dates and the guests narrows the results. */
    val isFiltered: Boolean get() = maxPriceGBP != null || minRating != null || amenities.isNotEmpty()
}

class ExploreStore(private val data: OutboundData) {
    private val mutable = MutableStateFlow(ExploreState())
    val state: StateFlow<ExploreState> = mutable.asStateFlow()

    /** The dearest and the cheapest night among the stays, in pounds: the price filter's range. */
    val priceRangeGBP: ClosedFloatingPointRange<Double> =
        data.stays.minOf { it.pricePerNightGBP }..data.stays.maxOf { it.pricePerNightGBP }

    fun setQuery(query: String) = mutable.update { it.copy(query = query) }

    fun setDates(checkIn: LocalDate?, checkOut: LocalDate?) =
        mutable.update { it.copy(checkIn = checkIn, checkOut = checkOut) }

    fun setGuests(guests: Int) = mutable.update { it.copy(guests = guests.coerceIn(1, MAX_GUESTS)) }

    fun setMaxPrice(maxPriceGBP: Double?) = mutable.update { it.copy(maxPriceGBP = maxPriceGBP) }

    fun setMinRating(minRating: Double?) = mutable.update { it.copy(minRating = minRating) }

    fun setAmenities(amenities: Set<String>) = mutable.update { it.copy(amenities = amenities) }

    /** Clears the three filters and keeps the query, the dates and the guests. */
    fun clearFilters() = mutable.update { it.copy(maxPriceGBP = null, minRating = null, amenities = emptySet()) }

    fun results(state: ExploreState = mutable.value): List<Stay> = search(data.stays, state)

    companion object {
        const val MAX_GUESTS = 8

        /**
         * The stays a search keeps, in the data's order. The query matches a stay's name, city,
         * country or kind. The data holds no availability, so the dates narrow nothing.
         */
        fun search(stays: List<Stay>, state: ExploreState): List<Stay> {
            val query = state.query.trim().lowercase()
            return stays.filter { stay ->
                val words = listOf(stay.name, stay.city, stay.country, stay.kind).joinToString(" ").lowercase()
                (query.isEmpty() || query in words) &&
                    stay.sleeps >= state.guests &&
                    (state.maxPriceGBP == null || stay.pricePerNightGBP <= state.maxPriceGBP) &&
                    (state.minRating == null || stay.rating >= state.minRating) &&
                    stay.amenities.containsAll(state.amenities)
            }
        }
    }
}
