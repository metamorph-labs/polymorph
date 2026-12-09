// Where the app is. Signed out, it is one of the account steps, stacked on the
// welcome. Signed in, it is one of the four tabs and the screens opened over
// each; each tab keeps its own stack, so a tab left with an invoice open shows it
// again.

package dev.polymorph.examples.fennel

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

/** The steps before the product. */
enum class Entry { Welcome, SignUp, Verify, SignIn, Reset }

enum class Tab { Home, Invoices, Clients, Account }

sealed interface Destination {
    data class InvoiceView(val invoiceId: String) : Destination

    /** The editor: a new invoice when `invoiceId` is null, for `clientId` when one is named. */
    data class InvoiceEdit(val invoiceId: String? = null, val clientId: String? = null) : Destination

    /** A client's details: a new client when `clientId` is null. */
    data class ClientEdit(val clientId: String? = null) : Destination

    data object Plans : Destination

    data class Checkout(val plan: PlanId, val period: Period) : Destination

    data object Password : Destination
}

data class Place(val tab: Tab = Tab.Home, val stacks: Map<Tab, List<Destination>> = emptyMap()) {
    val stack: List<Destination> get() = stacks[tab] ?: emptyList()
    val top: Destination? get() = stack.lastOrNull()
}

class Router {
    private val mutable = MutableStateFlow(Place())
    val place: StateFlow<Place> = mutable.asStateFlow()

    private val mutableEntry = MutableStateFlow(listOf(Entry.Welcome))

    /** The account steps open, the welcome first. */
    val entry: StateFlow<List<Entry>> = mutableEntry.asStateFlow()

    /** Opens an account step over the ones open. Opening one already open goes back to it. */
    fun enter(step: Entry) = mutableEntry.update { steps ->
        val at = steps.indexOf(step)
        if (at >= 0) steps.take(at + 1) else steps + step
    }

    /** Replaces the step on top, as the code step does with sign-up. */
    fun replaceEntry(step: Entry) = mutableEntry.update { it.dropLast(1) + step }

    /** Back one account step. Returns false at the welcome, where Back leaves the app. */
    fun backEntry(): Boolean {
        val steps = mutableEntry.value
        if (steps.size <= 1) return false
        mutableEntry.value = steps.dropLast(1)
        return true
    }

    /** Starts the account steps again from the welcome, with `step` open over it. */
    fun resetEntry(step: Entry = Entry.Welcome) {
        mutableEntry.value = if (step == Entry.Welcome) listOf(Entry.Welcome) else listOf(Entry.Welcome, step)
    }

    /** Shows a tab. Choosing the tab already shown closes what was opened over it. */
    fun select(tab: Tab) = mutable.update {
        if (it.tab == tab) it.copy(stacks = it.stacks - tab) else it.copy(tab = tab)
    }

    fun open(destination: Destination) = mutable.update {
        if (it.top == destination) it else it.copy(stacks = it.stacks + (it.tab to it.stack + destination))
    }

    /** Replaces the screen on top, as saving a new invoice does with the editor, so Back does not return to it. */
    fun replace(destination: Destination) = mutable.update {
        it.copy(stacks = it.stacks + (it.tab to it.stack.dropLast(1) + destination))
    }

    /** Shows a tab with screens over it, as a link from another tab does. */
    fun show(tab: Tab, vararg destinations: Destination) = mutable.update {
        Place(tab, it.stacks + (tab to destinations.toList()))
    }

    /**
     * Goes back one screen, then from another tab to Home. Returns false at Home with nothing open,
     * where Back is the system's and leaves the app.
     */
    fun back(): Boolean {
        val place = mutable.value
        return when {
            place.stack.isNotEmpty() -> {
                mutable.value = place.copy(stacks = place.stacks + (place.tab to place.stack.dropLast(1)))
                true
            }
            place.tab != Tab.Home -> {
                mutable.value = place.copy(tab = Tab.Home)
                true
            }
            else -> false
        }
    }

    /** Closes the screens on top of the current tab while `gone` holds, as after a delete. */
    fun forget(gone: (Destination) -> Boolean) = mutable.update { place ->
        place.copy(stacks = place.stacks.mapValues { (_, stack) -> stack.filterNot(gone) })
    }

    /** Home with nothing open, as signing in does. */
    fun reset(tab: Tab = Tab.Home) {
        mutable.value = Place(tab)
    }
}
