// Which screens have loaded. Nothing is fetched: a short wait stands in for a
// request, so each data screen draws its loading state on its first visit in a
// launch. A hold keeps every data screen in one state.

package dev.polymorph.examples.fennel

import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

/** A state every data screen is held in. */
enum class Hold { Loading, Empty, Failed }

enum class Load { Loading, Ready, Failed }

data class LoadsState(
    val hold: Hold? = null,
    val loaded: Set<String> = emptySet(),
    val failed: Set<String> = emptySet(),
    /** The keys that failed once and were retried, which load from then on. */
    val retried: Set<String> = emptySet(),
)

class LoadsStore(private val loadMillis: Long = 500) {
    private val mutable = MutableStateFlow(LoadsState())
    val state: StateFlow<LoadsState> = mutable.asStateFlow()

    fun hold(hold: Hold?) = mutable.update { it.copy(hold = hold) }

    /** Forgets what has loaded, so the next account's screens load again. A hold stays. */
    fun forget() = mutable.update { LoadsState(hold = it.hold) }

    /**
     * A screen's first load. It fails under a hold on failure, and the first time for a key that
     * `fails` names, until the retry.
     */
    suspend fun load(key: String, fails: Boolean = false) {
        val now = mutable.value
        if (key in now.loaded || key in now.failed) return
        delay(loadMillis)
        mutable.update {
            val failing = it.hold == Hold.Failed || (fails && key !in it.retried)
            if (failing) it.copy(failed = it.failed + key) else it.copy(loaded = it.loaded + key)
        }
    }

    /** Lets a failed screen load again. It ends a hold on failure, so the retry succeeds. */
    fun retry(key: String) = mutable.update {
        it.copy(hold = if (it.hold == Hold.Failed) null else it.hold, failed = it.failed - key, retried = it.retried + key)
    }

    companion object {
        fun status(state: LoadsState, key: String): Load = when {
            state.hold == Hold.Loading -> Load.Loading
            key in state.failed -> Load.Failed
            key in state.loaded -> Load.Ready
            else -> Load.Loading
        }

        /** The hold a launch option names, or none. */
        fun holdOf(name: String?): Hold? = Hold.entries.firstOrNull { it.name.equals(name, ignoreCase = true) }
    }
}
