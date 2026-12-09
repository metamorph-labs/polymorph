// Where the app is: one of the four tabs, and the screens opened over each. Each
// tab keeps its own stack, so a tab left with a screen open shows it again.

package dev.polymorph.examples.understory

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

enum class Tab { Projects, Artifacts, History, Settings }

/** The tabs a project's page shows. */
enum class ProjectTab { Conversations, Sources, Artifacts }

sealed interface Destination {
    data class ProjectView(val projectId: String, val tab: ProjectTab = ProjectTab.Conversations) : Destination

    /** A conversation, or a new one when no conversation has the id yet: the first prompt creates it. */
    data class Chat(val conversationId: String, val projectId: String) : Destination

    /** An artifact, at a version when `version` names one. */
    data class ArtifactView(val artifactId: String, val version: Int? = null) : Destination

    /** A source, with a cited paragraph marked when `paragraph` names one (counted from 0). */
    data class SourceView(val sourceId: String, val paragraph: Int? = null) : Destination

    /** The project form: a new project when `projectId` is null. */
    data class ProjectForm(val projectId: String? = null) : Destination

    data class AddSources(val projectId: String) : Destination
}

data class Place(val tab: Tab = Tab.Projects, val stacks: Map<Tab, List<Destination>> = emptyMap()) {
    val stack: List<Destination> get() = stacks[tab] ?: emptyList()
    val top: Destination? get() = stack.lastOrNull()
}

class Router {
    private val mutable = MutableStateFlow(Place())
    val place: StateFlow<Place> = mutable.asStateFlow()

    /** Shows a tab. Choosing the tab already shown closes what was opened over it. */
    fun select(tab: Tab) = mutable.update {
        if (it.tab == tab) it.copy(stacks = it.stacks - tab) else it.copy(tab = tab)
    }

    fun open(destination: Destination) = mutable.update {
        if (it.top == destination) it else it.copy(stacks = it.stacks + (it.tab to it.stack + destination))
    }

    /** Replaces the screen on top, as a form does with what it made, so Back does not return to it. */
    fun replace(destination: Destination) = mutable.update {
        it.copy(stacks = it.stacks + (it.tab to it.stack.dropLast(1) + destination))
    }

    /** Shows a tab with screens over it, as a launch option does. */
    fun show(tab: Tab, vararg destinations: Destination) = mutable.update {
        Place(tab, it.stacks + (tab to destinations.toList()))
    }

    /** Goes back one screen, then from another tab to Projects. Returns false where Back leaves the app. */
    fun back(): Boolean {
        val place = mutable.value
        return when {
            place.stack.isNotEmpty() -> {
                mutable.value = place.copy(stacks = place.stacks + (place.tab to place.stack.dropLast(1)))
                true
            }
            place.tab != Tab.Projects -> {
                mutable.value = place.copy(tab = Tab.Projects)
                true
            }
            else -> false
        }
    }

    /** Back to Projects with nothing open, as signing in does. */
    fun reset() {
        mutable.value = Place()
    }

    /** Closes every screen whose record `gone` says no longer exists. */
    fun forget(gone: (Destination) -> Boolean) = mutable.update { place ->
        place.copy(stacks = place.stacks.mapValues { (_, stack) -> stack.filterNot(gone) })
    }
}
