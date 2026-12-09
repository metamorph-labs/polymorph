// Where the app is: one of the five tabs, and the screens opened over each. Each
// tab keeps its own stack, so a tab left with a deploy open shows it again.

package dev.polymorph.examples.nightjar

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

enum class Tab { Overview, Services, Deploys, Incidents, More }

sealed interface Destination {
    data class ServiceDetail(val serviceId: String) : Destination
    data class DeployDetail(val deployId: String) : Destination
    data object NewDeploy : Destination
    data class IncidentDetail(val incidentId: String) : Destination
    data object NewIncident : Destination
    data object Logs : Destination
    data object Alerts : Destination

    /** A new rule, or the rule `ruleId` to edit, or a copy of `copyOf`. */
    data class RuleForm(val ruleId: String? = null, val copyOf: String? = null) : Destination
    data object Access : Destination
    data object NewToken : Destination
    data object Audit : Destination
    data object Settings : Destination
}

data class Place(val tab: Tab = Tab.Overview, val stacks: Map<Tab, List<Destination>> = emptyMap()) {
    val stack: List<Destination> get() = stacks[tab] ?: emptyList()
    val top: Destination? get() = stack.lastOrNull()
}

class Router(private val home: Tab = Tab.Overview) {
    private val mutable = MutableStateFlow(Place(home))
    val place: StateFlow<Place> = mutable.asStateFlow()

    /** Shows a tab. Choosing the tab already shown closes what was opened over it. */
    fun select(tab: Tab) = mutable.update {
        if (it.tab == tab) it.copy(stacks = it.stacks - tab) else it.copy(tab = tab)
    }

    fun open(destination: Destination) = mutable.update {
        if (it.top == destination) it else it.copy(stacks = it.stacks + (it.tab to it.stack + destination))
    }

    /** Replaces the screen on top, as a form does with what it made, so Back does not return to the form. */
    fun replace(destination: Destination) = mutable.update {
        it.copy(stacks = it.stacks + (it.tab to it.stack.dropLast(1) + destination))
    }

    /** Shows a tab with these screens over it, as a link from another tab does. */
    fun show(tab: Tab, vararg destinations: Destination) = mutable.update {
        Place(tab, it.stacks + (tab to destinations.toList()))
    }

    /**
     * Goes back one screen, then from another tab to the home tab. Returns false at the home tab
     * with nothing open, where Back is the system's and leaves the app.
     */
    fun back(): Boolean {
        val place = mutable.value
        return when {
            place.stack.isNotEmpty() -> {
                mutable.value = place.copy(stacks = place.stacks + (place.tab to place.stack.dropLast(1)))
                true
            }
            place.tab != home -> {
                mutable.value = place.copy(tab = home)
                true
            }
            else -> false
        }
    }

    /** Back to `tab` with nothing open, as signing in does. */
    fun reset(tab: Tab = home) {
        mutable.value = Place(tab)
    }
}
