// The app's state in one place (`apps/analytics/src/state/store.tsx`): the reducer, the file that
// keeps a session across a relaunch, the event stream built from the seed day, the toast with its
// undo, the router and the loads, and what every query runs against.

package dev.polymorph.examples.tidemark

import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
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
data class Notice(val id: Int, val title: String, val success: Boolean = true, val undo: Action.Restore? = null)

/** How a launch starts the app: the options `MainActivity` reads from its intent. */
data class Start(
    val reset: Boolean = false,
    val accountId: String? = null,
    val pairing: String? = null,
    val mode: ModeChoice? = null,
)

/** The state with the stream it reads: what a screen draws from. */
class Session(val state: AppState, val data: Dataset) {
    val format: Format = makeFormat(state.settings.preferences)

    /** What every query and report runs against: the data, the segments and the preferences. */
    val context: RunContext = RunContext(
        data = data,
        segments = state.segments,
        workspace = state.workspace,
        rate = format.rate,
        annotations = state.annotations,
        bucketLabel = format::bucket,
    )

    /** The person signed in. Outside a session it is the first account, which no screen draws. */
    val me: Person get() = Catalog.person(state.accountId ?: "") ?: Catalog.PEOPLE.first()

    /** How long a screen waits on its first visit. */
    val loadMillis: Long get() = state.settings.load.millis
}

class TidemarkStore(
    private val storage: Storage,
    private val scope: CoroutineScope,
    private val clock: () -> Long = System::currentTimeMillis,
    private val saveMillis: Long = 400,
    private val work: CoroutineDispatcher = Dispatchers.Default,
) {
    private val mutable = MutableStateFlow<Session?>(null)

    /** `null` until the stream is built at launch. */
    val session: StateFlow<Session?> = mutable.asStateFlow()

    val router = Router()
    val loads = LoadsStore()

    private val mutableNotice = MutableStateFlow<Notice?>(null)
    val notice: StateFlow<Notice?> = mutableNotice.asStateFlow()
    private var notices = 0

    private var saving: Job? = null

    /** Streams by seed day: the stream is the same every time for one day, and building it takes a moment. */
    private val streams = HashMap<Int, Dataset>()

    private fun streamFor(seedDay: Int): Dataset = synchronized(streams) { streams.getOrPut(seedDay) { generate(seedDay) } }

    /** Reads the file, or seeds a new workspace, builds its stream and applies the launch's options. */
    suspend fun start(options: Start = Start()) {
        val built = withContext(work) {
            val stored = if (options.reset) null else storage.read()?.let(StateFile::read)
            var state = stored ?: Seed.seedState(clock())
            if (options.accountId != null && Catalog.person(options.accountId) != null) {
                state = reduce(state, Action.SignIn(options.accountId))
            }
            options.pairing?.let { pairing -> state = reduce(state, Action.SetSettings { it.copy(pairing = pairing) }) }
            options.mode?.let { mode -> state = reduce(state, Action.SetSettings { it.copy(mode = mode) }) }
            Session(state, streamFor(state.seedDay))
        }
        mutable.value = built
        save()
    }

    fun dispatch(action: Action) {
        val now = mutable.value ?: return
        val next = reduce(now.state, action)
        if (next === now.state) return
        // A reset can change the seed day; the stream follows it.
        val data = if (next.seedDay == now.state.seedDay) now.data else streamFor(next.seedDay)
        mutable.value = Session(next, data)
        save()
    }

    /** Makes a change, says so, and offers to put back the slices `before` names. */
    fun change(action: Action, said: String, before: Action.Restore) {
        dispatch(action)
        notify(said, undo = before)
    }

    fun undo(notice: Notice) {
        val before = notice.undo ?: return
        dispatch(before)
        mutableNotice.value = null
    }

    fun notify(title: String, success: Boolean = true, undo: Action.Restore? = null) {
        notices += 1
        mutableNotice.value = Notice(notices, title, success, undo)
    }

    fun clearNotice() {
        mutableNotice.value = null
    }

    /** Seeds the workspace again as of now, keeping who is signed in and the settings. */
    suspend fun reset() {
        val at = clock()
        withContext(work) { streamFor(Time.dayOfMs(at)) }
        dispatch(Action.Reset(at))
    }

    fun signOut() {
        router.reset()
        clearNotice()
        dispatch(Action.SignOut)
    }

    /** An id nothing else has, `r-101`. */
    fun nextId(prefix: String): String = "$prefix-${(mutable.value?.state?.serial ?: 0) + 1}"

    fun now(): Long = clock()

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
        val state = mutable.value?.state ?: return
        withContext(work) { storage.write(StateFile.write(state)) }
    }
}
