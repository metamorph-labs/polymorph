// Which screens have loaded. Nothing is fetched: a wait as long as Settings asks for stands in for
// a request, so each data screen draws its loading state on its first visit in a run. A hold keeps
// every data screen in one state.

package dev.polymorph.examples.tidemark

import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

/** A state every data screen is held in. */
enum class Hold { Loading, Empty, Failed }

enum class Load { Loading, Ready, Empty, Failed }

data class LoadsState(
    val hold: Hold? = null,
    val loaded: Set<String> = emptySet(),
    val failed: Set<String> = emptySet(),
)

class LoadsStore {
    private val mutable = MutableStateFlow(LoadsState())
    val state: StateFlow<LoadsState> = mutable.asStateFlow()

    fun hold(hold: Hold?) = mutable.update { it.copy(hold = hold) }

    /** A screen's first load, which waits `millis`. Under a hold on failure it fails. */
    suspend fun load(key: String, millis: Long) {
        val now = mutable.value
        if (key in now.loaded || key in now.failed) return
        if (millis > 0) delay(millis)
        mutable.update {
            if (it.hold == Hold.Failed) it.copy(failed = it.failed + key) else it.copy(loaded = it.loaded + key)
        }
    }

    /** Lets a failed screen load again. It ends a hold on failure, so the retry succeeds. */
    fun retry(key: String) = mutable.update {
        it.copy(hold = if (it.hold == Hold.Failed) null else it.hold, failed = it.failed - key)
    }

    companion object {
        /** A screen's state: a hold first, then its own load, then whether it has anything to show. */
        fun status(state: LoadsState, key: String, empty: Boolean = false): Load = when {
            state.hold == Hold.Loading -> Load.Loading
            key in state.failed -> Load.Failed
            key !in state.loaded -> Load.Loading
            state.hold == Hold.Empty || empty -> Load.Empty
            else -> Load.Ready
        }

        /** The hold a launch option names, or none. */
        fun holdOf(name: String?): Hold? = Hold.entries.firstOrNull { it.name.equals(name, ignoreCase = true) }
    }
}
