// The app's state in one place: the workspace store with its stored file, the
// router, the loads and the notice. A ViewModel holds it, so a rotation keeps
// the session, and the stored file keeps it across launches.

package dev.polymorph.examples.cairn

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import java.io.File
import java.time.LocalDate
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

class Cairn(today: LocalDate, storage: Storage?, val scope: CoroutineScope) {
    val seed: Seed = Seeds.bundled(today)
    val tracker = Tracker(seed, storage)
    val router = Router(Tab.MyWork)
    val loads = LoadsStore()

    /** Whether the new-issue form opened on a draft left earlier, which it says once. */
    var draftRestored = false

    /** The cycle Cycles shows beside the list, and the notification Inbox shows beside its list. */
    val cycleShown = MutableStateFlow<String?>(null)
    val noticeShown = MutableStateFlow<String?>(null)

    private val mutableRefreshing = MutableStateFlow(false)
    val refreshing: StateFlow<Boolean> = mutableRefreshing.asStateFlow()

    /** Pull to refresh. The workspace is the session's own, so the same issues come back. */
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

    val today: LocalDate get() = seed.today

    init {
        tracker.state.value.prefs.startPage.let { router.reset(tabOf(it)) }
    }

    fun notify(title: String, actionLabel: String? = null, action: (() -> Unit)? = null) {
        notices += 1
        mutableNotice.value = Notice(notices, title, actionLabel, action)
    }

    fun clearNotice() {
        mutableNotice.value = null
    }

    /** Says what changed, with the way to undo it. */
    fun changed(label: String) = notify(label, Words.Undo.ACTION) { undo() }

    fun undo() {
        val label = tracker.undo() ?: return
        // An undone delete brings an issue back; an undone create takes one away.
        val ids = tracker.state.value.issues.map { it.id }.toSet()
        router.forget(router.openIssues() - ids)
        notify(Words.Undo.undone(label))
    }

    fun signIn(accountId: String) {
        tracker.signIn(accountId)
        router.reset(tabOf(tracker.state.value.prefs.startPage))
    }

    fun signOut() {
        clearNotice()
        tracker.signOut()
        router.reset()
    }

    companion object {
        const val REFRESH_MILLIS = 700L

        fun tabOf(page: StartPage): Tab = when (page) {
            StartPage.MyWork -> Tab.MyWork
            StartPage.Issues -> Tab.Issues
            StartPage.Inbox -> Tab.Inbox
        }
    }
}

/** The issues the router shows, so an undo that removes one closes it. */
private fun Router.openIssues(): Set<String> = place.value.stacks.values.flatten().mapNotNull {
    when (it) {
        is Destination.IssueDetail -> it.issueId
        is Destination.Write -> it.issueId
        else -> null
    }
}.toSet()

class CairnViewModel(application: Application) : AndroidViewModel(application) {
    val app = Cairn(
        today = LocalDate.now(),
        storage = FileStorage(File(application.filesDir, "cairn-state.json"), viewModelScope),
        scope = viewModelScope,
    )
}
