// The app's state in one place (`apps/sales/src/state/store.tsx` and `parts/DealActions.tsx`): the
// reducer, the file that keeps the state across a relaunch, the toast with its undo, the router,
// the loads and the overlay a deal action opens from any screen.

package dev.polymorph.examples.plumbline

import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/** Where the state file is kept: the app's files on a phone, memory in a test. */
interface Storage {
    fun read(): String?
    fun write(text: String)
}

class MemoryStorage(var text: String? = null) : Storage {
    override fun read() = text
    override fun write(text: String) {
        this.text = text
    }
}

/** A notice the app shows once, over whichever screen is drawn. With `undo`, it offers Undo. */
data class Notice(val id: Int, val title: String, val undo: Action.Restore? = null)

/** How a launch starts the app: the options `MainActivity` reads from its intent. */
data class Start(
    val reset: Boolean = false,
    val accountId: String? = null,
    val pairing: String? = null,
    val mode: ModeChoice? = null,
)

/** The bar's destinations, in order. */
enum class Tab { Overview, Pipeline, Forecast, Accounts, Team }

/** A screen pushed over a tab. */
sealed interface Destination {
    data class Deal(val dealId: String) : Destination
    data class Account(val accountId: String) : Destination
    data object Settings : Destination

    /** The command palette's place on a phone: one search over pages, deals and accounts. */
    data object Search : Destination
}

data class Place(val tab: Tab = Tab.Overview, val stack: List<Destination> = emptyList()) {
    val top: Destination? get() = stack.lastOrNull()
}

class Router {
    private val mutable = MutableStateFlow(Place())
    val place: StateFlow<Place> = mutable.asStateFlow()

    /** Shows a tab's own screen and closes whatever was pushed over the tabs. */
    fun select(tab: Tab) = mutable.update { Place(tab) }

    fun open(destination: Destination) = mutable.update {
        if (it.top == destination) it else it.copy(stack = it.stack + destination)
    }

    /** Opens a screen over a tab, as a search result opens on the tab it belongs to. */
    fun openOn(tab: Tab, destination: Destination) = mutable.update { Place(tab, listOf(destination)) }

    /** Replaces the screen on top, as a saved new deal gives way to its own page. */
    fun replace(destination: Destination) = mutable.update { it.copy(stack = it.stack.dropLast(1) + destination) }

    /** Closes every pushed screen a test holds for, as a deleted deal's page closes. */
    fun close(where: (Destination) -> Boolean) = mutable.update { it.copy(stack = it.stack.filterNot(where)) }

    /**
     * Goes back one screen, then from another tab to the first. Returns false on the first tab with
     * nothing open, where Back is the system's and leaves the app.
     */
    fun back(): Boolean {
        val place = mutable.value
        return when {
            place.stack.isNotEmpty() -> {
                mutable.value = place.copy(stack = place.stack.dropLast(1))
                true
            }
            place.tab != Tab.Overview -> {
                mutable.value = Place(Tab.Overview)
                true
            }
            else -> false
        }
    }

    fun reset(place: Place = Place()) {
        mutable.value = place
    }
}

/** A state every data screen is held in. */
enum class Hold { Loading, Empty, Failed }

enum class Load { Loading, Ready, Empty, Failed }

data class LoadsState(
    val hold: Hold? = null,
    val loaded: Set<String> = emptySet(),
    val failed: Set<String> = emptySet(),
    /** The loads that have failed once and are allowed to succeed now. */
    val retried: Set<String> = emptySet(),
)

/**
 * Which screens have loaded. Nothing is fetched: a wait as long as Settings asks for stands in for
 * a request, so each data screen draws its loading state on its first visit in a run.
 */
class LoadsStore {
    private val mutable = MutableStateFlow(LoadsState())
    val state: StateFlow<LoadsState> = mutable.asStateFlow()

    fun hold(hold: Hold?) = mutable.update { it.copy(hold = hold) }

    /** A screen's first load, which waits `millis`. Under a hold on failure, or with `failOnce` the first time, it fails. */
    suspend fun load(key: String, millis: Long, failOnce: Boolean = false) {
        val now = mutable.value
        if (key in now.loaded || key in now.failed) return
        if (millis > 0) delay(millis)
        mutable.update {
            val fails = it.hold == Hold.Failed || (failOnce && key !in it.retried)
            if (fails) it.copy(failed = it.failed + key) else it.copy(loaded = it.loaded + key)
        }
    }

    /** Lets a failed screen load again. It ends a hold on failure, so the retry succeeds. */
    fun retry(key: String) = mutable.update {
        it.copy(hold = if (it.hold == Hold.Failed) null else it.hold, failed = it.failed - key, retried = it.retried + key)
    }

    /** Forgets what has loaded, as a fresh session would, so each screen waits again. */
    fun forget() = mutable.update { LoadsState(hold = it.hold) }

    companion object {
        /** A screen's state: a hold first, then its own load, then whether it has anything to show. */
        fun status(state: LoadsState, key: String, empty: Boolean = false): Load = when {
            state.hold == Hold.Loading -> Load.Loading
            key in state.failed -> Load.Failed
            key !in state.loaded -> Load.Loading
            state.hold == Hold.Empty || empty -> Load.Empty
            else -> Load.Ready
        }

        fun holdOf(name: String?): Hold? = Hold.entries.firstOrNull { it.name.equals(name, ignoreCase = true) }
    }
}

/** What a deal action opens over any screen. */
sealed interface Overlay {
    /** The deal form: an existing deal, or a new one that starts with `preset`'s account and stage. */
    data class Form(val dealId: String?, val accountId: String? = null, val stage: Stage? = null) : Overlay
    data class Win(val dealId: String) : Overlay
    data class Lose(val dealId: String) : Overlay
    data class Remove(val dealIds: Set<String>) : Overlay
}

class PlumblineStore(
    private val storage: Storage,
    private val scope: CoroutineScope,
    private val clock: () -> Long = System::currentTimeMillis,
    private val saveMillis: Long = 400,
    private val work: CoroutineDispatcher = Dispatchers.Default,
) {
    private val mutable = MutableStateFlow<AppState?>(null)

    /** `null` until the state is read at launch. */
    val state: StateFlow<AppState?> = mutable.asStateFlow()

    val router = Router()
    val loads = LoadsStore()

    private val mutableNotice = MutableStateFlow<Notice?>(null)
    val notice: StateFlow<Notice?> = mutableNotice.asStateFlow()
    private var notices = 0

    private val mutableOverlay = MutableStateFlow<Overlay?>(null)
    val overlay: StateFlow<Overlay?> = mutableOverlay.asStateFlow()

    private var saving: Job? = null

    /** Today, as the device's clock and zone say. */
    fun today(): Int = Days.ofMs(clock())

    /** Reads the file, or seeds new data, and applies the launch's options. */
    suspend fun start(options: Start = Start()) {
        val built = withContext(work) {
            val stored = if (options.reset) null else storage.read()?.let(StateFile::read)
            var state = stored ?: Seed.state(today())
            if (options.accountId != null && state.person(options.accountId) != null) {
                state = reduce(state, Action.SignIn(options.accountId))
            }
            options.pairing?.let { pairing -> state = reduce(state, Action.SetSettings { it.copy(pairing = pairing) }) }
            options.mode?.let { mode -> state = reduce(state, Action.SetSettings { it.copy(mode = mode) }) }
            state
        }
        mutable.value = built
        save()
    }

    fun dispatch(action: Action) {
        val now = mutable.value ?: return
        val next = reduce(now, action)
        if (next === now) return
        mutable.value = next
        save()
    }

    /** Makes a change to deals, says so, and offers to put the deals and activity back as they were. */
    fun change(action: Action, said: String) {
        val now = mutable.value ?: return
        val before = Action.Restore(now.deals, now.activities)
        dispatch(action)
        notify(said, undo = before)
    }

    fun undo(notice: Notice) {
        val before = notice.undo ?: return
        dispatch(before)
        mutableNotice.value = null
    }

    fun notify(title: String, undo: Action.Restore? = null) {
        notices += 1
        mutableNotice.value = Notice(notices, title, undo)
    }

    fun clearNotice() {
        mutableNotice.value = null
    }

    fun openOverlay(overlay: Overlay) {
        mutableOverlay.value = overlay
    }

    fun closeOverlay() {
        mutableOverlay.value = null
    }

    /** Seeds the data again as of today, keeping who is signed in and the settings. */
    suspend fun reset() {
        val seeded = withContext(work) { Seed.state(today()) }
        dispatch(Action.Reset(seeded))
        clearNotice()
    }

    fun signOut() {
        router.reset()
        clearNotice()
        closeOverlay()
        dispatch(Action.SignOut)
    }

    /** Written a moment after the last change, so a run of edits is one write. */
    private fun save() {
        saving?.cancel()
        saving = scope.launch {
            if (saveMillis > 0) delay(saveMillis)
            flush()
        }
    }

    /** Writes the state now: on leaving the app, so a change in the wait is not lost. */
    suspend fun flush() {
        val state = mutable.value ?: return
        withContext(work) { storage.write(StateFile.write(state)) }
    }
}
