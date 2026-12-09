// Where the app is: the drawer's destination at the root, and the screens
// opened over it. The system Back pops the screens, then returns to the inbox,
// then leaves the app.

package dev.polymorph.examples.sorrel

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

/** A first-level place the drawer opens. */
sealed interface Root {
    data class Mail(val view: View) : Root
    data object Contacts : Root
    data object Settings : Root
}

/** A screen opened over the root. */
sealed interface Destination {
    data class Thread(val conversationId: String) : Destination
    data class Compose(val draftId: String) : Destination
    data object Search : Destination
    data class Person(val contactId: String) : Destination
    /** The contact form: a new contact when `contactId` is null. */
    data class PersonForm(val contactId: String?) : Destination
    data object Labels : Destination
    data object Replies : Destination
    data object Filters : Destination
}

data class Spot(val root: Root = Root.Mail(View.Inbox), val stack: List<Destination> = emptyList()) {
    val top: Destination? get() = stack.lastOrNull()

    /** A key that changes whenever a different screen is drawn. */
    val key: String get() = "$root/${stack.joinToString("/")}"
}

class Router {
    private val mutable = MutableStateFlow(Spot())
    val spot: StateFlow<Spot> = mutable.asStateFlow()

    /** Shows a drawer destination and closes whatever was opened over it. */
    fun show(root: Root) = mutable.update { Spot(root) }

    fun open(destination: Destination) = mutable.update { it.copy(stack = it.stack + destination) }

    /** Replaces the top screen, as archiving a conversation opens the next one in its place. */
    fun replace(destination: Destination) = mutable.update { it.copy(stack = it.stack.dropLast(1) + destination) }

    /** Closes screens from the top while `drop` says so. */
    fun closeWhile(drop: (Destination) -> Boolean) = mutable.update {
        var stack = it.stack
        while (stack.isNotEmpty() && drop(stack.last())) stack = stack.dropLast(1)
        it.copy(stack = stack)
    }

    /**
     * Goes back one screen, then from another destination to the inbox. Returns false at the inbox
     * with nothing open, where Back is the system's and leaves the app.
     */
    fun back(): Boolean {
        val place = mutable.value
        return when {
            place.stack.isNotEmpty() -> {
                mutable.value = place.copy(stack = place.stack.dropLast(1))
                true
            }
            place.root != Root.Mail(View.Inbox) -> {
                mutable.value = Spot()
                true
            }
            else -> false
        }
    }

    fun reset(spot: Spot = Spot()) {
        mutable.value = spot
    }
}
