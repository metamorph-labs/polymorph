// Where the app is: one of the five tabs, and the screens opened over each. Each
// tab keeps its own stack, so a tab left with an issue open shows it again.

package dev.polymorph.examples.cairn

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

enum class Tab { MyWork, Issues, Inbox, Projects, More }

/** What a written text becomes: an issue's description, a new comment, a reply, or an edit of a comment. */
enum class Writing { Description, Reply, EditComment }

sealed interface Destination {
    data class IssueDetail(val issueId: String) : Destination
    data object NewIssue : Destination
    data class Write(val issueId: String, val writing: Writing, val commentId: String? = null) : Destination
    data class ProjectDetail(val projectId: String) : Destination
    data class Board(val projectId: String) : Destination
    data object Cycles : Destination
    data object Team : Destination
    data object Settings : Destination
}

data class Place(val tab: Tab = Tab.MyWork, val stacks: Map<Tab, List<Destination>> = emptyMap()) {
    val stack: List<Destination> get() = stacks[tab] ?: emptyList()
    val top: Destination? get() = stack.lastOrNull()
}

class Router(private val home: Tab = Tab.MyWork) {
    private val mutable = MutableStateFlow(Place(home))
    val place: StateFlow<Place> = mutable.asStateFlow()

    /** Shows a tab. Choosing the tab already shown closes what was opened over it. */
    fun select(tab: Tab) = mutable.update {
        if (it.tab == tab) it.copy(stacks = it.stacks - tab) else it.copy(tab = tab)
    }

    fun open(destination: Destination) = mutable.update {
        if (it.top == destination) it else it.copy(stacks = it.stacks + (it.tab to it.stack + destination))
    }

    /** Replaces the screen on top, as moving to the next issue does, so Back does not walk every issue passed. */
    fun replace(destination: Destination) = mutable.update {
        it.copy(stacks = it.stacks + (it.tab to it.stack.dropLast(1) + destination))
    }

    /** Shows a tab with one screen over it, as a link from another tab does. */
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

    /** Closes every screen that shows an issue that no longer exists. */
    fun forget(issueIds: Set<String>) = mutable.update { place ->
        place.copy(
            stacks = place.stacks.mapValues { (_, stack) ->
                stack.filterNot { it is Destination.IssueDetail && it.issueId in issueIds || it is Destination.Write && it.issueId in issueIds }
            },
        )
    }
}
