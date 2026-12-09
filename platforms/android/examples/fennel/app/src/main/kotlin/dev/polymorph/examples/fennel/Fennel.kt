// The app's state in one place: the store with its stored file, the router, the
// loads, the invoices' filters, the notice, the tour and whether setup was put
// off. A ViewModel holds it, so a rotation keeps the session, and the stored file
// keeps it across launches.

package dev.polymorph.examples.fennel

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import java.io.File
import java.time.Instant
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

/** What the invoice list shows: the words searched for, the state and the client. */
data class InvoiceFilter(val query: String = "", val state: String = ALL, val client: String = ALL) {
    val active: Boolean get() = query.isNotBlank() || state != ALL || client != ALL

    companion object {
        const val ALL = "all"
    }
}

class Fennel(now: Instant, storage: Storage?, val scope: CoroutineScope) {
    val seed: Seed = Seeds.bundled(now)
    val store = Store(seed, storage)
    val router = Router()
    val loads = LoadsStore()

    val invoiceFilter = MutableStateFlow(InvoiceFilter())
    val clientQuery = MutableStateFlow("")

    /** Setup was put off with "Finish later" in this launch, so Home shows in its place. */
    val setupLater = MutableStateFlow(false)

    /** The tour over Home is open. */
    val tourOpen = MutableStateFlow(false)

    /** The plan a person pressed on the welcome before making an account. */
    val wanted = MutableStateFlow<PlanId?>(null)

    private val mutableRefreshing = MutableStateFlow(false)
    val refreshing: StateFlow<Boolean> = mutableRefreshing.asStateFlow()

    /** Pull to refresh, and Home's "Check for payments". The account is this phone's own, so nothing new arrives. */
    fun refresh(after: (() -> Unit)? = null) {
        if (mutableRefreshing.value) return
        scope.launch {
            mutableRefreshing.value = true
            try {
                delay(REFRESH_MILLIS)
            } finally {
                mutableRefreshing.value = false
            }
            after?.invoke()
        }
    }

    private val mutableNotice = MutableStateFlow<Notice?>(null)
    val notice: StateFlow<Notice?> = mutableNotice.asStateFlow()
    private var notices = 0

    fun notify(title: String, actionLabel: String? = null, action: (() -> Unit)? = null) {
        notices += 1
        mutableNotice.value = Notice(notices, title, actionLabel, action)
    }

    fun clearNotice() {
        mutableNotice.value = null
    }

    /** After an account is signed in: Home, or setup when it is not finished. */
    fun enter() {
        router.reset(Tab.Home)
        router.resetEntry()
        setupLater.value = false
        tourOpen.value = false
        invoiceFilter.value = InvoiceFilter()
        clientQuery.value = ""
        loads.forget()
        wanted.value = null
    }

    fun signInAs(accountId: String) {
        store.signInAs(accountId)
        enter()
    }

    fun signOut() {
        store.signOut()
        router.reset(Tab.Home)
        router.resetEntry(Entry.SignIn)
        tourOpen.value = false
        notify(Words.Shell.SIGNED_OUT)
    }

    /** Back to the seed. Every account made on this phone goes, and the sign-in shows. */
    fun resetDemo(done: String) {
        store.resetDemo()
        router.reset(Tab.Home)
        router.resetEntry(Entry.SignIn)
        tourOpen.value = false
        loads.forget()
        notify(done)
    }

    /** Closes the screens of records that are gone, as after a delete. */
    fun forgetGone() {
        val account = store.me ?: return
        router.forget {
            when (it) {
                is Destination.InvoiceView -> account.invoice(it.invoiceId) == null
                is Destination.InvoiceEdit -> it.invoiceId != null && account.invoice(it.invoiceId) == null
                is Destination.ClientEdit -> it.clientId != null && account.client(it.clientId) == null
                else -> false
            }
        }
    }

    companion object {
        const val REFRESH_MILLIS = 900L
    }
}

class FennelViewModel(application: Application) : AndroidViewModel(application) {
    val app = Fennel(
        now = Instant.now(),
        storage = FileStorage(File(application.filesDir, "fennel-state.json"), viewModelScope),
        scope = viewModelScope,
    )
}
