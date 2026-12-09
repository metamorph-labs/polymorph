// The app's state in one place: the store with its kept file, the router, the
// loads and the toast. A ViewModel holds it, so a rotation keeps the sitting.

package dev.polymorph.examples.sorrel

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import java.io.File
import java.time.ZoneId
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

/** A notice the app shows once, over whichever screen is drawn, with one action at most. */
data class Notice(
    val id: Int,
    val title: String,
    val success: Boolean = true,
    val action: String? = null,
    val onAction: (() -> Unit)? = null,
)

/** The state kept in a file of the app's own. */
class FileStorage(private val file: File) : Storage {
    override fun read(): String? = runCatching { file.takeIf(File::exists)?.readText() }.getOrNull()

    override fun write(text: String) {
        runCatching {
            val next = File(file.parentFile, "${file.name}.next")
            next.writeText(text)
            next.renameTo(file)
        }
    }
}

class Sorrel(scope: CoroutineScope, storage: Storage?, zone: ZoneId = ZoneId.systemDefault()) {
    val data: SorrelData = SorrelData.bundled()
    val store = MailStore(data, scope, zone, System::currentTimeMillis, storage)
    val router = Router()
    val loads = LoadsStore()
    val acts = Acts(this)

    private val mutableNotice = MutableStateFlow<Notice?>(null)
    val notice: StateFlow<Notice?> = mutableNotice.asStateFlow()
    private var notices = 0

    init {
        store.onHappening = { happening ->
            when (happening) {
                is Happening.Sent -> notify(Words.Shell.SENT, action = Words.Shell.VIEW) { openThread(happening.conversationId) }
                is Happening.Arrived ->
                    notify(Words.Shell.arrived(happening.from), action = Words.Shell.OPEN) { openThread(happening.conversationId) }
            }
        }
    }

    fun notify(title: String, success: Boolean = true, action: String? = null, onAction: (() -> Unit)? = null) {
        notices += 1
        mutableNotice.value = Notice(notices, title, success, action, onAction)
    }

    /** Says what an act did, with Undo, which puts it back and says so. */
    fun undoable(title: String) = notify(title, action = Words.Done.UNDO) {
        if (store.undo()) notify(Words.Done.UNDONE)
    }

    fun clearNotice() {
        mutableNotice.value = null
    }

    /** Opens a conversation over the current screen, and reads it when the person keeps that setting. */
    fun openThread(conversationId: String) {
        val top = router.spot.value.top
        if (top is Destination.Thread && top.conversationId == conversationId) return
        router.open(Destination.Thread(conversationId))
        store.opened(conversationId)
    }

    /** Goes back one screen. */
    fun back() {
        router.back()
    }

    /** Opens a draft to write in. */
    fun openDraft(draftId: String) = router.open(Destination.Compose(draftId))

    fun signOut() {
        router.reset()
        clearNotice()
        store.signOut()
    }
}

class SorrelViewModel(application: Application) : AndroidViewModel(application) {
    val app = Sorrel(viewModelScope, FileStorage(File(application.filesDir, "mailbox.json")))

    override fun onCleared() {
        app.store.flush()
    }
}
