// The app's state: the destination shown, the pairing and mode the person
// chose, and the load state a debug launch holds every page in. A ViewModel
// keeps it across a rotation.

package dev.polymorph.starter

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.ViewModel
import dev.polymorph.tokens.PMTheme
import dev.polymorph.tokens.PMThemes
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMModePreference

enum class Destination { Home, Settings }

/** A pairing's name, `system/palette`, as Settings offers it. */
val PMTheme.id: String get() = "${pairing.system}/${pairing.palette}"

/** The catalogue's pairing with this name, or null. */
fun pairing(id: String): PMTheme? = PMThemes.catalogue.firstOrNull { it.id == id }

class Store : ViewModel() {
    var destination by mutableStateOf(Destination.Home)
    var pairing by mutableStateOf(PMThemes.default.id)
    var mode by mutableStateOf(PMModePreference.System)

    /** The load state every page is held in, or null while each page says its own. */
    var held by mutableStateOf<PMLoadStatus?>(null)
        private set

    /** Goes back to the first destination; false there, where Back leaves the app. */
    fun back(): Boolean {
        if (destination == Destination.Home) return false
        destination = Destination.Home
        return true
    }

    /** A page's load state: the held one, or empty or ready from its own data. */
    fun status(empty: Boolean): PMLoadStatus = held ?: if (empty) PMLoadStatus.Empty else PMLoadStatus.Ready

    /** A failed page's retry, which ends a hold. */
    fun retry() {
        held = null
    }

    /**
     * A debug launch's extras: `screen` (`home`, `settings`), `pairing` (`system/palette`) and
     * `state` (`loading`, `empty`, `failed`). A value that names nothing is left alone.
     */
    fun launch(extra: (String) -> String?) {
        Destination.entries.firstOrNull { it.name.equals(extra("screen"), ignoreCase = true) }?.let { destination = it }
        extra("pairing")?.let(::pairing)?.let { pairing = it.id }
        held = when (extra("state")) {
            "loading" -> PMLoadStatus.Loading
            "empty" -> PMLoadStatus.Empty
            "failed" -> PMLoadStatus.Failed(FAILED)
            else -> held
        }
    }

    companion object {
        const val FAILED = "This did not load."
    }
}
