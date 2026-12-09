// The app's state in one place: the console store with its stored file, the
// clock every screen reads, the effects in force, the log tail, the router, the
// loads and the notice. A ViewModel holds it, so a rotation keeps the session,
// and the stored file keeps it across launches.

package dev.polymorph.examples.nightjar

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import dev.polymorph.ui.PMToastTone
import java.io.File
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

/** A notice the app shows once, over whichever screen is drawn, with an action when it has one. */
data class Notice(
    val id: Int,
    val title: String,
    val tone: PMToastTone = PMToastTone.Neutral,
    val actionLabel: String? = null,
    val action: (() -> Unit)? = null,
)

/** The moment the screens show and the effects in force then. */
data class Live(val now: Long, val effects: List<Effect>)

/** The log lines held for an environment, up to the moment they were read to. */
data class Tail(val env: Env, val to: Long, val entries: List<LogEntry>)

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

class Nightjar(storage: Storage?, val scope: CoroutineScope, clock: () -> Long = System::currentTimeMillis) {
    val seed: Seed = Seed.bundled()
    val console = Console(seed, storage, clock)
    val catalog: Catalog get() = console.catalog
    val router = Router(Tab.Overview)
    val loads = LoadsStore()

    private val mutableLive = MutableStateFlow(read())
    /** The moment and the effects every screen reads. It moves each second while live data runs. */
    val live: StateFlow<Live> = mutableLive.asStateFlow()

    private val mutableTail = MutableStateFlow<Tail?>(null)
    /** The log lines held, read on Logs' first open and extended each second after. */
    val tail: StateFlow<Tail?> = mutableTail.asStateFlow()

    private val mutableRefreshing = MutableStateFlow(false)
    val refreshing: StateFlow<Boolean> = mutableRefreshing.asStateFlow()

    private val mutableNotice = MutableStateFlow<Notice?>(null)
    val notice: StateFlow<Notice?> = mutableNotice.asStateFlow()
    private var notices = 0

    /** The secret a Dialog shows once, after a token is created, rotated or revealed. */
    val secretShown = MutableStateFlow<SecretShown?>(null)

    /** The audit entry the sheet shows, by id. */
    val entryShown = MutableStateFlow<String?>(null)

    // The filters each list holds for the session, so a list left and come back to shows what it showed.
    val serviceFilter = MutableStateFlow(ServiceFilter())
    val deployFilter = MutableStateFlow(DeployFilter())
    val incidentFilter = MutableStateFlow(IncidentFilter())
    val ruleFilter = MutableStateFlow(RuleFilter())
    val auditFilter = MutableStateFlow(AuditFilter())
    val auditCursor = MutableStateFlow<Cursor?>(null)
    val logFilter = MutableStateFlow(LogFilter())

    /** The log stream Logs shows: every service (`all`), one service by id, or none chosen yet. */
    val logStream = MutableStateFlow<String?>(null)

    // The forms held while they are filled in, so a rotation or a look at another tab keeps them.
    val deployDraft = MutableStateFlow(Held(DeployDraft()))
    val incidentDraft = MutableStateFlow(Held(IncidentDraft()))
    val tokenDraft = MutableStateFlow(Held(TokenDraft()))
    val ruleDraft = MutableStateFlow(Held(RuleDraft()))

    init {
        scope.launch {
            while (isActive) {
                delay(TICK_MILLIS)
                tick()
            }
        }
    }

    private fun read(): Live {
        val now = console.now()
        val state = console.state.value
        return Live(now, Deploys.effects(state.deploys, now) + Metrics.incidentEffects(state.incidents))
    }

    /**
     * Moves the clock the screens read, writes the deploys that ended to the trail and announces
     * them. Paused, the moment stays where it stopped and nothing ends.
     */
    fun tick() {
        val next = read()
        val held = mutableLive.value
        // The same effects list is handed down while it is equal, so a chart keyed on it is not computed again.
        mutableLive.value = if (next.effects == held.effects) next.copy(effects = held.effects) else next
        extendTail(next)
        val state = console.state.value
        if (!state.live || state.accountId == null) return
        for (ended in console.settle()) {
            if (!state.settings.notifyDeploys) continue
            val deploy = ended.deploy
            val name = console.serviceName(deploy.serviceId)
            when {
                ended.status == DeployStatus.Failed -> notify(Words.Toasts.deployFailed(name, deploy.version), PMToastTone.Danger)
                deploy.strategy == Strategy.Rollback -> notify(Words.Toasts.rollbackDone(name, deploy.version, deploy.env), PMToastTone.Success)
                ended.status == DeployStatus.Succeeded -> notify(Words.Toasts.deployDone(name, deploy.version, deploy.env), PMToastTone.Success)
            }
        }
    }

    /** Reads the tail of the chosen environment again, as switching environment or a reset needs. */
    fun readTail() {
        val live = mutableLive.value
        val env = console.state.value.env
        mutableTail.value = Tail(env, live.now, Logs.between(catalog.services, env, live.now - TAIL_MILLIS, live.now, live.effects))
    }

    private fun extendTail(live: Live) {
        val tail = mutableTail.value ?: return
        if (tail.env != console.state.value.env) {
            readTail()
            return
        }
        if (live.now <= tail.to) return
        val added = Logs.between(catalog.services, tail.env, tail.to, live.now, live.effects)
        mutableTail.value = Tail(tail.env, live.now, (tail.entries + added).takeLast(MAX_LINES))
    }

    /** Pull to refresh. The console is simulated on the phone, so the same records come back. */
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

    fun notify(title: String, tone: PMToastTone = PMToastTone.Neutral, actionLabel: String? = null, action: (() -> Unit)? = null) {
        notices += 1
        mutableNotice.value = Notice(notices, title, tone, actionLabel, action)
    }

    fun clearNotice() {
        mutableNotice.value = null
    }

    fun signIn(accountId: String) {
        console.signIn(accountId)
        router.reset(Tab.Overview)
        tick()
    }

    fun signOut() {
        clearNotice()
        console.signOut()
        router.reset()
    }

    fun setEnv(env: Env) {
        console.setEnv(env)
        tick()
    }

    fun setLive(on: Boolean) {
        console.setLive(on)
        tick()
    }

    fun reset() {
        console.reset()
        router.reset(Tab.More)
        router.open(Destination.Settings)
        mutableTail.value = null
        tick()
        notify(Words.Settings.RESET_DONE, PMToastTone.Success)
    }

    /** Opens the deploy form, for `serviceId` when one is named, in the environment shown. */
    fun startDeploy(serviceId: String? = null) {
        deployDraft.value = Held(DeployDraft(serviceId = serviceId, env = console.state.value.env))
        router.open(Destination.NewDeploy)
    }

    /** Opens the incident form, about `serviceId` when one is named. */
    fun startIncident(serviceId: String? = null) {
        incidentDraft.value = Held(IncidentDraft(env = console.state.value.env, serviceIds = listOfNotNull(serviceId)))
        router.open(Destination.NewIncident)
    }

    /** The rule form the draft was made for, so opening the same form again keeps what was typed. */
    var ruleFor: Destination.RuleForm? = null

    /**
     * Opens the rule form: the rule `ruleId` to edit, a copy of `copyOf`, or a new rule about
     * `serviceId` when one is named.
     */
    fun startRule(ruleId: String? = null, copyOf: String? = null, serviceId: String? = null) {
        val destination = Destination.RuleForm(ruleId, copyOf)
        ruleDraft.value = Held(ruleDraftFor(destination).let { if (serviceId != null) it.copy(serviceId = serviceId) else it })
        ruleFor = destination
        if (router.place.value.tab != Tab.More) router.show(Tab.More, Destination.Alerts, destination) else router.open(destination)
    }

    /** The draft a rule form starts from: the rule itself, a copy of it under a new name, or a blank rule. */
    fun ruleDraftFor(destination: Destination.RuleForm): RuleDraft {
        val state = console.state.value
        val edited = destination.ruleId?.let(state::rule)
        if (edited != null) return Alerts.draftOf(edited)
        val copied = destination.copyOf?.let(state::rule)
        if (copied != null) return Alerts.draftOf(copied).copy(name = Words.Rule.copyOf(copied.name))
        return RuleDraft()
    }

    fun startToken() {
        tokenDraft.value = Held(TokenDraft())
        router.open(Destination.NewToken)
    }

    /** Runs a change and moves the clock at once, so what it changed shows without waiting a second. */
    fun now(change: Console.() -> Unit) {
        console.change()
        tick()
    }

    companion object {
        const val TICK_MILLIS = 1_000L
        const val REFRESH_MILLIS = 700L

        /** How far back Logs reads on its first open, and how many lines it keeps. */
        const val TAIL_MILLIS = 10 * Metrics.MINUTE
        const val MAX_LINES = 1_500
    }
}

/** A token's secret, shown once: after it is created, after a rotation, or when asked for. */
data class SecretShown(val tokenId: String, val kind: Kind) {
    enum class Kind { Created, Rotated, Revealed }
}

class NightjarViewModel(application: Application) : AndroidViewModel(application) {
    val app = Nightjar(
        storage = FileStorage(File(application.filesDir, "nightjar-state.json"), viewModelScope),
        scope = viewModelScope,
    )
}
