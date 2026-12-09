// The app's state in one place: the store with its stored file, the router, the
// loads and the notice. A ViewModel holds it, so a rotation keeps the session and
// a reply that is arriving, and the stored file keeps the rest across launches.

package dev.polymorph.examples.understory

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

class Understory(now: Instant, storage: Storage?, val scope: CoroutineScope) {
    val seed: Seed = Seeds.bundled(now)
    val store = Store(seed, storage, scope)
    val router = Router()
    val loads = LoadsStore()

    /** What each conversation's composer holds, kept while the person moves between screens. */
    val drafts = MutableStateFlow<Map<String, String>>(emptyMap())

    private val mutableRefreshing = MutableStateFlow(false)
    val refreshing: StateFlow<Boolean> = mutableRefreshing.asStateFlow()

    /** Pull to refresh. The workspace is this phone's own, so the same records come back. */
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
    val now: Instant get() = Instant.now()

    fun notify(title: String, actionLabel: String? = null, action: (() -> Unit)? = null) {
        notices += 1
        mutableNotice.value = Notice(notices, title, actionLabel, action)
    }

    fun clearNotice() {
        mutableNotice.value = null
    }

    /** Says what was removed, with the way to put it back. */
    fun removed(label: String, removed: Workspace) = notify(label, Words.Shell.UNDO) {
        store.restore(removed)
        notify(Words.Shell.undone(label))
    }

    fun signIn(personId: String) {
        store.signIn(personId)
        router.reset()
    }

    fun signOut() {
        clearNotice()
        store.signOut()
        router.reset()
    }

    /** The conversations opened empty this launch, which the first prompt creates. Any other id not in the store is gone. */
    val fresh = MutableStateFlow<Set<String>>(emptySet())

    /** A new conversation in a project: its screen opens empty, and the first prompt creates it. */
    fun newConversation(projectId: String) {
        val id = store.newId("c")
        fresh.value = fresh.value + id
        router.open(Destination.Chat(id, projectId))
    }

    fun setDraft(conversationId: String, text: String) {
        drafts.value = drafts.value + (conversationId to text)
    }

    companion object {
        const val REFRESH_MILLIS = 700L
    }
}

class UnderstoryViewModel(application: Application) : AndroidViewModel(application) {
    val app = Understory(
        now = Instant.now(),
        storage = FileStorage(File(application.filesDir, "understory-state.json"), viewModelScope),
        scope = viewModelScope,
    )
}
