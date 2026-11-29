// Where the app is: one of the four tabs, and the screens opened over it.

package dev.polymorph.examples.outbound

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

/** The tabs, in the order `data.json` names them. */
enum class Tab { Explore, Trips, Assistant, Settings }

sealed interface Destination {
    data class StayDetail(val stayId: String) : Destination
    data class Book(val stayId: String) : Destination
    data class Itinerary(val tripId: String) : Destination
    data class TripBudget(val tripId: String) : Destination
}

data class Place(val tab: Tab = Tab.Explore, val stack: List<Destination> = emptyList()) {
    val top: Destination? get() = stack.lastOrNull()
}

class Router {
    private val mutable = MutableStateFlow(Place())
    val place: StateFlow<Place> = mutable.asStateFlow()

    /** Shows a tab's own screen and closes whatever was opened over the tabs. */
    fun select(tab: Tab) = mutable.update { Place(tab) }

    fun open(destination: Destination) = mutable.update { it.copy(stack = it.stack + destination) }

    /** Opens a trip's itinerary under the Trips tab, as the booking flow does once it has booked. */
    fun showTrip(tripId: String) {
        mutable.value = Place(Tab.Trips, listOf(Destination.Itinerary(tripId)))
    }

    /**
     * Goes back one screen, then from another tab to the first. Returns false at the first tab
     * with nothing open, where Back is the system's and leaves the app.
     */
    fun back(): Boolean {
        val place = mutable.value
        return when {
            place.stack.isNotEmpty() -> {
                mutable.value = place.copy(stack = place.stack.dropLast(1))
                true
            }
            place.tab != Tab.Explore -> {
                mutable.value = Place(Tab.Explore)
                true
            }
            else -> false
        }
    }

    fun reset() {
        mutable.value = Place()
    }
}
