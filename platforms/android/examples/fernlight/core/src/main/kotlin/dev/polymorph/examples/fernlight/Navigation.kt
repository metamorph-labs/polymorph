// Where the app is: one of the five tabs, and the screens opened over each. Each
// tab keeps its own stack, so a tab left with a picture open shows it again.

package dev.polymorph.examples.fernlight

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

enum class Tab { Home, Library, Albums, Episodes, Settings }

sealed interface Destination {
    data class Photo(val pictureId: String) : Destination
    data class Edit(val pictureId: String, val asCopy: Boolean = false, val ratio: String? = null) : Destination
    data class Add(val albumId: String? = null) : Destination
    data class AlbumView(val albumId: String) : Destination
    data class EpisodeView(val episodeId: String, val tab: String? = null) : Destination
    data object NewEpisode : Destination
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

    /** Replaces the screen on top, as saving an edit does with the editor, so Back does not return to it. */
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

    /** Back to `tab` with nothing open, as signing in does. */
    fun reset(tab: Tab = home) {
        home = Tab.Home
        mutable.value = Place(tab)
    }

    /** Closes every screen that shows a record that no longer exists. */
    fun forget(gone: (Destination) -> Boolean) = mutable.update { place ->
        place.copy(stacks = place.stacks.mapValues { (_, stack) -> stack.filterNot(gone) })
    }

    /** The place an address the studio writes leads to (`/photos/<id>`, `/albums/<id>`, `/episodes/<id>`, `/library`). */
    fun follow(href: String) {
        val parts = href.substringBefore('?').substringBefore('#').split('/').filter { it.isNotEmpty() }
        when (parts.getOrNull(0)) {
            "photos" -> parts.getOrNull(1)?.let { open(Destination.Photo(it)) }
            "albums" -> parts.getOrNull(1)?.let { open(Destination.AlbumView(it)) } ?: select(Tab.Albums)
            "episodes" -> parts.getOrNull(1)?.let { open(Destination.EpisodeView(it)) } ?: select(Tab.Episodes)
            "library" -> select(Tab.Library)
            "settings" -> select(Tab.Settings)
            else -> Unit
        }
    }
}
