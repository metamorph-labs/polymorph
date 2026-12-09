// The app's state in one place: the wiki store with its stored file, the
// router, the loads and the notice. A ViewModel holds it, so a rotation keeps
// the session, and the stored file keeps it across launches.

package dev.polymorph.examples.brindle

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

class Brindle(now: Instant, storage: Storage?, val scope: CoroutineScope) {
    val seed: Seed = Seeds.bundled(now)
    val wiki = Wiki(seed, storage)
    val router = Router(Tab.Home)
    val loads = LoadsStore()

    /** The version History shows beside its list, and the page a space shows beside its tree. */
    val versionShown = MutableStateFlow<Int?>(null)
    val pageShown = MutableStateFlow<String?>(null)

    /** What Search looks for and which page of results it shows, kept while the reader moves between tabs. */
    val search = MutableStateFlow(Query())
    val searchPage = MutableStateFlow(1)

    /** Whether Ines hid the pages Home suggests to someone new. Kept for the launch. */
    val welcomeHidden = MutableStateFlow(false)

    private val mutableRefreshing = MutableStateFlow(false)
    val refreshing: StateFlow<Boolean> = mutableRefreshing.asStateFlow()

    /** Pull to refresh. The wiki is this phone's own, so the same pages come back. */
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
    val now: Instant get() = wiki.now

    init {
        if (wiki.state.value.me != null) router.reset(startTab())
    }

    fun notify(title: String, actionLabel: String? = null, action: (() -> Unit)? = null) {
        notices += 1
        mutableNotice.value = Notice(notices, title, actionLabel, action)
    }

    fun clearNotice() {
        mutableNotice.value = null
    }

    /** Says what changed, with the way to undo it. */
    fun changed(label: String) = notify(label, Words.Shell.UNDO) { undo() }

    fun undo() {
        val label = wiki.undo() ?: return
        // An undone create or delete adds or takes away pages; a screen of a page that is gone closes.
        val ids = wiki.state.value.pages.map { it.id }.toSet()
        router.forget(openPages() - ids)
        notify(Words.Shell.undone(label))
    }

    private fun openPages(): Set<String> = router.place.value.stacks.values.flatten().mapNotNull {
        when (it) {
            is Destination.PageView -> it.pageId
            is Destination.Edit -> it.pageId
            is Destination.History -> it.pageId
            else -> null
        }
    }.toSet()

    /** Closes the screens of pages that are gone, as after a delete. */
    fun forgetGone() {
        val ids = wiki.state.value.pages.map { it.id }.toSet()
        router.forget(openPages() - ids)
    }

    private fun startTab(): Tab = when (wiki.state.value.prefs.startPage) {
        StartPage.Home -> Tab.Home
        StartPage.Changes -> Tab.Changes
        StartPage.Space -> Tab.Spaces
    }

    fun signIn(personId: String) {
        wiki.signIn(personId)
        val tab = startTab()
        router.reset(tab)
        if (wiki.state.value.prefs.startPage == StartPage.Space) router.show(Tab.Spaces, Destination.SpaceDetail(wiki.state.value.prefs.homeSpace))
    }

    fun signOut() {
        clearNotice()
        wiki.signOut()
        router.reset(Tab.Home)
        welcomeHidden.value = false
    }

    /** Opens a page from wherever the reader is, on the tab they are on. */
    fun openPage(pageId: String) = router.open(Destination.PageView(pageId))

    /** Follows an address the wiki writes in its pages: `/pages/<id>`, `/spaces/<id>`, `/people/<id>`. */
    fun follow(href: String) {
        val path = href.substringBefore('#').trimEnd('/')
        val parts = path.split('/').filter { it.isNotEmpty() }
        when (parts.getOrNull(0)) {
            "pages" -> parts.getOrNull(1)?.let(::openPage)
            "spaces" -> parts.getOrNull(1)?.let { router.open(Destination.SpaceDetail(it)) }
            "people" -> parts.getOrNull(1)?.let { router.open(Destination.Profile(it)) }
            "search" -> router.select(Tab.Search)
            "activity" -> router.select(Tab.Changes)
            else -> Unit
        }
    }

    companion object {
        const val REFRESH_MILLIS = 700L
    }
}

class BrindleViewModel(application: Application) : AndroidViewModel(application) {
    val app = Brindle(
        now = Instant.now(),
        storage = FileStorage(File(application.filesDir, "brindle-state.json"), viewModelScope),
        scope = viewModelScope,
    )
}
