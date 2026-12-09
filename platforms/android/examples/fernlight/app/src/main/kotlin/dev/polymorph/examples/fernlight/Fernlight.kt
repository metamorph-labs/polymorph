// The app's state in one place: the studio with its stored file, the router, the
// loads, the library's query and selection, the notice and what plays. A
// ViewModel holds it, so a rotation keeps the session, and the stored file keeps
// it across launches.

package dev.polymorph.examples.fernlight

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import java.io.File
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

/** A notice the app shows once, over whichever screen is drawn, with an action when it has one. */
data class Notice(val id: Int, val title: String, val actionLabel: String? = null, val action: (() -> Unit)? = null)

/**
 * The state file in the app's files directory. A write replaces the file whole, on a background
 * thread, and a write that comes while one runs waits for it, so the file always holds the last
 * state handed over.
 */
class FileStorage(private val file: File, private val scope: CoroutineScope) : Storage {
    private var running: Job? = null

    override fun read(): String? = file.takeIf { it.exists() }?.readText()

    override fun write(text: String) {
        val before = running
        running = scope.launch(Dispatchers.IO) {
            before?.join()
            val next = File(file.parentFile, "${file.name}.next")
            next.writeText(text)
            next.renameTo(file)
        }
    }
}

/** The files added on the phone, one file each in `filesDir/added/`. */
class DiskFiles(private val dir: File) : Files {
    init {
        dir.mkdirs()
    }

    fun file(id: String): File = File(dir, id.replace('/', '_'))

    override fun write(id: String, bytes: ByteArray) = file(id).writeBytes(bytes)

    override fun read(id: String): ByteArray? = file(id).takeIf { it.exists() }?.readBytes()

    override fun delete(id: String) {
        file(id).delete()
    }
}

/** What the library shows: the query, the page, and the pictures ticked in Select. */
data class LibraryView(
    val query: Query = Query(),
    val page: Int = 1,
    val selecting: Boolean = false,
    val selected: Set<String> = emptySet(),
)

class Fernlight(now: Instant, storage: Storage?, val files: DiskFiles?, val cache: File?, val scope: CoroutineScope) {
    val seed: Seed = Seeds.bundled(now)
    val studio = Studio(seed, storage, files ?: MemoryFiles())
    val router = Router(Tab.Home)
    val loads = LoadsStore()
    val library = MutableStateFlow(LibraryView())

    /** The episodes' state filter and order, kept while the person moves between tabs. */
    val episodesFilter = MutableStateFlow("all")
    val episodesSort = MutableStateFlow("newest")

    /** How far the home page's activity reaches. */
    val activityShown = MutableStateFlow(ACTIVITY_PAGE)

    /** The sounds a launch has failed once, so the player's retry loads them. */
    val failedOnce = mutableSetOf<String>()

    private val mutableRefreshing = MutableStateFlow(false)
    val refreshing: StateFlow<Boolean> = mutableRefreshing.asStateFlow()

    /** Pull to refresh. The studio is this phone's own, so the same records come back. */
    fun refresh() {
        if (mutableRefreshing.value) return
        scope.launch {
            mutableRefreshing.value = true
            try {
                delay(REFRESH_MILLIS)
            } finally {
                mutableRefreshing.value = false
            }
        }
    }

    private val mutableNotice = MutableStateFlow<Notice?>(null)
    val notice: StateFlow<Notice?> = mutableNotice.asStateFlow()
    private var notices = 0

    val today: LocalDate get() = LocalDate.now(ZoneId.systemDefault())
    val now: Instant get() = studio.now

    fun notify(title: String, actionLabel: String? = null, action: (() -> Unit)? = null) {
        notices += 1
        mutableNotice.value = Notice(notices, title, actionLabel, action)
    }

    fun clearNotice() {
        mutableNotice.value = null
    }

    /** Says what changed, with the way to undo it. */
    fun changed(title: String, undone: String = Words.Shell.UNDONE) = notify(title, Words.Shell.UNDO) {
        if (studio.undo()) {
            forgetGone()
            notify(undone)
        }
    }

    /** Closes the screens of records that are gone, as after a delete for good. */
    fun forgetGone() {
        val state = studio.state.value
        router.forget {
            when (it) {
                is Destination.Photo -> state.picture(it.pictureId) == null
                is Destination.Edit -> state.picture(it.pictureId) == null
                is Destination.AlbumView -> state.album(it.albumId) == null
                is Destination.EpisodeView -> state.episode(it.episodeId) == null
                else -> false
            }
        }
    }

    fun signIn(personId: String) {
        studio.signIn(personId)
        router.reset(Tab.Home)
    }

    fun signOut() {
        clearNotice()
        studio.signOut()
        router.reset(Tab.Home)
        library.value = LibraryView()
    }

    /** Back to the seed. The screens of records the seed does not have close. */
    fun reset() {
        studio.reset()
        library.value = LibraryView()
        forgetGone()
    }

    fun setQuery(change: (Query) -> Query) {
        library.value = library.value.let { it.copy(query = change(it.query), page = 1, selected = emptySet()) }
    }

    companion object {
        const val REFRESH_MILLIS = 700L
        const val ACTIVITY_PAGE = 8
    }
}

class FernlightViewModel(application: Application) : AndroidViewModel(application) {
    val app = Fernlight(
        now = Instant.now(),
        storage = FileStorage(File(application.filesDir, "fernlight-state.json"), viewModelScope),
        files = DiskFiles(File(application.filesDir, "added")),
        cache = application.cacheDir,
        scope = viewModelScope,
    )
}
