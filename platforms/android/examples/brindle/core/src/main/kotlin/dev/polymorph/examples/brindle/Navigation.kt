// Where the app is: one of the five tabs, and the screens opened over each. Each
// tab keeps its own stack, so a tab left with a page open shows it again.

package dev.polymorph.examples.brindle

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

enum class Tab { Home, Spaces, Search, Changes, More }

sealed interface Destination {
    data class SpaceDetail(val spaceId: String) : Destination

    /** A page, or one of its old versions when `version` names one. */
    data class PageView(val pageId: String, val version: Int? = null) : Destination

    /** Writing a page: an existing one, or the new page `NewPage` set up when `pageId` is null. */
    data class Edit(val pageId: String?) : Destination
    data class NewPage(val spaceId: String? = null, val parentId: String? = null, val templateId: String? = null) : Destination
    data class History(val pageId: String) : Destination
    data class Profile(val personId: String) : Destination
    data object People : Destination
    data object Templates : Destination
    data object Archive : Destination
    data object Help : Destination
    data object Settings : Destination
}

data class Place(val tab: Tab = Tab.Home, val stacks: Map<Tab, List<Destination>> = emptyMap()) {
    val stack: List<Destination> get() = stacks[tab] ?: emptyList()
    val top: Destination? get() = stack.lastOrNull()
}

class Router(private var home: Tab = Tab.Home) {
    private val mutable = MutableStateFlow(Place(home))
    val place: StateFlow<Place> = mutable.asStateFlow()

    /** Shows a tab. Choosing the tab already shown closes what was opened over it. */
    fun select(tab: Tab) = mutable.update {
        if (it.tab == tab) it.copy(stacks = it.stacks - tab) else it.copy(tab = tab)
    }

    fun open(destination: Destination) = mutable.update {
        if (it.top == destination) it else it.copy(stacks = it.stacks + (it.tab to it.stack + destination))
    }

    /** Replaces the screen on top, as publishing does with the editor, so Back does not return to it. */
    fun replace(destination: Destination) = mutable.update {
        it.copy(stacks = it.stacks + (it.tab to it.stack.dropLast(1) + destination))
    }

    /** Shows a tab with screens over it, as a link from another tab does. */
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

    /** Back to `tab` with nothing open, as signing in does; `tab` becomes where Back ends. */
    fun reset(tab: Tab = home) {
        home = tab
        mutable.value = Place(tab)
    }

    /** Closes every screen that shows a page that no longer exists. */
    fun forget(pageIds: Set<String>) = mutable.update { place ->
        place.copy(
            stacks = place.stacks.mapValues { (_, stack) ->
                stack.filterNot {
                    it is Destination.PageView && it.pageId in pageIds ||
                        it is Destination.Edit && it.pageId in pageIds ||
                        it is Destination.History && it.pageId in pageIds
                }
            },
        )
    }
}
