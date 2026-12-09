// Where the app is: one of the role's tabs, and the screens opened over it.

package dev.polymorph.examples.lindendesk

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

/** The tabs a role can have. A phone's bar holds five, so the desk's last tab is More. */
enum class Tab { Today, Calendar, Patients, Waiting, Rota, Settings, More }

/** What a role may do. A screen draws a control only when its role may use it. */
data class Rights(
    /** Book, move and cancel visits, and keep the waiting list. */
    val desk: Boolean,
    /** Change the rota, the clinics and their services. */
    val manage: Boolean,
    /** Register, edit and delete patients. */
    val records: Boolean,
) {
    companion object {
        fun of(role: Role) = when (role) {
            Role.Receptionist -> Rights(desk = true, manage = false, records = true)
            Role.Practitioner -> Rights(desk = false, manage = false, records = false)
            Role.Manager -> Rights(desk = true, manage = true, records = true)
        }

        /** The tabs a role's bar holds, in order. */
        fun tabs(role: Role): List<Tab> = when (role) {
            Role.Practitioner -> listOf(Tab.Today, Tab.Calendar, Tab.Patients, Tab.Rota, Tab.Settings)
            else -> listOf(Tab.Today, Tab.Calendar, Tab.Patients, Tab.Waiting, Tab.More)
        }
    }
}

sealed interface Destination {
    data class PatientRecord(val patientId: String) : Destination
    data object Book : Destination
    /** The intake form, for a new patient or the one the draft names. */
    data object Intake : Destination
    data object Rota : Destination
    data object Clinics : Destination
    data object Insights : Destination
    data object Settings : Destination
}

data class Place(val tab: Tab = Tab.Today, val stack: List<Destination> = emptyList()) {
    val top: Destination? get() = stack.lastOrNull()
}

class Router {
    private val mutable = MutableStateFlow(Place())
    val place: StateFlow<Place> = mutable.asStateFlow()

    /** Shows a tab's own screen and closes whatever was opened over the tabs. */
    fun select(tab: Tab) = mutable.update { Place(tab) }

    fun open(destination: Destination) = mutable.update {
        if (it.top == destination) it else it.copy(stack = it.stack + destination)
    }

    /** Replaces the screen on top, as a saved form gives way to the record it saved. */
    fun replace(destination: Destination) = mutable.update { it.copy(stack = it.stack.dropLast(1) + destination) }

    /** Closes every screen of a kind, as a deleted record's screens close. */
    fun close(destination: Destination) = mutable.update { it.copy(stack = it.stack.filter { entry -> entry != destination }) }

    /**
     * Goes back one screen, then from another tab to the first. Returns false at the first tab with
     * nothing open, where Back is the system's and leaves the app.
     */
    fun back(): Boolean {
        val place = mutable.value
        return when {
            place.stack.isNotEmpty() -> {
                mutable.value = place.copy(stack = place.stack.dropLast(1))
                true
            }
            place.tab != Tab.Today -> {
                mutable.value = Place(Tab.Today)
                true
            }
            else -> false
        }
    }

    fun reset(place: Place = Place()) {
        mutable.value = place
    }
}
