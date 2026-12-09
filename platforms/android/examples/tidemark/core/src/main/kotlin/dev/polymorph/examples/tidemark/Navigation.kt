// Where the app is: one of the five tabs, and the screens opened over it.

package dev.polymorph.examples.tidemark

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

/** The destinations the bar holds, in order. */
enum class Tab { Overview, Reports, Accounts, Segments, Annotations }

/** A screen opened over a tab. */
sealed interface Destination {
    /** A saved report, by id. */
    data class Report(val reportId: String) : Destination

    /** A report being made, not yet saved. */
    data class NewReport(val kind: ReportKind) : Destination

    data class Account(val accountId: String) : Destination

    /** A segment's form: a saved one by id, or a new one with `null`. */
    data class SegmentForm(val segmentId: String?) : Destination

    data object Settings : Destination

    /** The command palette's place on a phone: one search over pages, reports and accounts. */
    data object Search : Destination
}

data class Place(val tab: Tab = Tab.Overview, val stack: List<Destination> = emptyList()) {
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

    /** Opens a screen under a tab, as a search result opens on the tab it belongs to. */
    fun openOn(tab: Tab, destination: Destination) = mutable.update { Place(tab, listOf(destination)) }

    /** Replaces the screen on top, as a saved report gives way to its own address. */
    fun replace(destination: Destination) = mutable.update { it.copy(stack = it.stack.dropLast(1) + destination) }

    /** Closes every screen a test holds for, as a deleted report's screens close. */
    fun close(where: (Destination) -> Boolean) = mutable.update { it.copy(stack = it.stack.filterNot(where)) }

    /**
     * Goes back one screen, then from another tab to the first. Returns false on the first tab with
     * nothing open, where Back is the system's and leaves the app.
     */
    fun back(): Boolean {
        val place = mutable.value
        return when {
            place.stack.isNotEmpty() -> {
                mutable.value = place.copy(stack = place.stack.dropLast(1))
                true
            }
            place.tab != Tab.Overview -> {
                mutable.value = Place(Tab.Overview)
                true
            }
            else -> false
        }
    }

    fun reset(place: Place = Place()) {
        mutable.value = place
    }
}
