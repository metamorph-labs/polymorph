// The app's state in one place (`apps/scheduler/src/state/store.tsx`): the reducer, the file that
// keeps a session across a relaunch, the clinics' clock, the toast with its undo, the router and
// the loads, and the lookups every screen makes.

package dev.polymorph.examples.lindendesk

import java.time.Instant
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
data class Notice(val id: Int, val title: String, val success: Boolean = true, val undo: Boolean = false)

/** How a launch starts the app: the options `MainActivity` reads from its intent. */
data class Start(
    val reset: Boolean = false,
    val accountId: String? = null,
    val toured: Boolean = false,
    val pairing: String? = null,
    val mode: ModeChoice? = null,
)

class Desk(
    private val storage: Storage,
    private val scope: CoroutineScope,
    private val clock: () -> Instant = Instant::now,
    loadMillis: Long = 600,
    private val saveMillis: Long = 400,
    private val work: CoroutineDispatcher = Dispatchers.Default,
) {
    private val mutable = MutableStateFlow<AppState?>(null)

    /** `null` until the world is built at launch. */
    val state: StateFlow<AppState?> = mutable.asStateFlow()

    private val mutableNow = MutableStateFlow(Time.clinicTime(clock()))
    val now: StateFlow<Now> = mutableNow.asStateFlow()

    val router = Router()
    val loads = LoadsStore(loadMillis)

    private val mutableNotice = MutableStateFlow<Notice?>(null)
    val notice: StateFlow<Notice?> = mutableNotice.asStateFlow()
    private var notices = 0

    /** The seeded visits the state's are compared with when the file is written. */
    private var seeded: List<Appointment> = emptyList()
    private var saving: Job? = null

    /** Builds the world from the file, or from the seed, and applies the launch's options. */
    suspend fun start(options: Start = Start()) {
        val built = withContext(work) {
            val text = if (options.reset) null else storage.read()
            val base = text?.let(StateFile::base)
            val now = Time.clinicTime(clock())
            val world = Seed.build(base?.first ?: now.day, base?.second ?: now.minute)
            seeded = world.appointments
            (text?.let { StateFile.read(it, world) } ?: AppState.initial(world, null)).let { state ->
                var next = state
                if (options.accountId != null && state.staff.any { it.id == options.accountId }) {
                    next = Reducer.reduce(next, Action.SignIn(options.accountId))
                }
                if (options.toured && next.accountId != null) next = Reducer.reduce(next, Action.Toured(next.accountId, true))
                options.pairing?.let { pairing -> next = next.copy(prefs = next.prefs.copy(pairing = pairing)) }
                options.mode?.let { mode -> next = next.copy(prefs = next.prefs.copy(mode = mode)) }
                next
            }
        }
        mutable.value = built
        save()
    }

    /** The minute moves on, so a visit turns late and today turns into tomorrow while the app is open. */
    fun tick() {
        val next = Time.clinicTime(clock())
        if (next != mutableNow.value) mutableNow.value = next
    }

    fun dispatch(action: Action) {
        mutable.update { it?.let { state -> Reducer.reduce(state, action) } }
        save()
    }

    /** Makes a change. A change that carries a label says so in a toast and offers undo. */
    fun run(action: Action) {
        dispatch(action)
        action.label?.let { notify(it, undo = true) }
    }

    fun undo() {
        val label = mutable.value?.undo?.label ?: return
        dispatch(Action.Undo)
        notify(Words.Undo.undone(label), success = false)
    }

    fun notify(title: String, success: Boolean = true, undo: Boolean = false) {
        notices += 1
        mutableNotice.value = Notice(notices, title, success, undo)
    }

    fun clearNotice() {
        mutableNotice.value = null
    }

    /** Builds the seeded world again, as it would be now, and keeps the settings and PINs. */
    suspend fun reset() {
        val now = Time.clinicTime(clock())
        val world = withContext(work) { Seed.build(now.day, now.minute) }
        seeded = world.appointments
        dispatch(Action.Reset(world))
    }

    fun signOut() {
        router.reset()
        clearNotice()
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
        val base = seeded
        withContext(work) { storage.write(StateFile.write(state, base)) }
    }

    /** A history line for something the signed-in person does now. */
    fun event(kind: EventKind, detail: String? = null) =
        AppointmentEvent(Time.isoString(clock()), mutable.value?.accountId ?: "", kind, detail)

    /** The moment now, as the history and the notes write it. */
    fun stamp(): String = Time.isoString(clock())

    /** A new record's id, from the moment it is made, as the web's are. */
    fun newId(prefix: String) = "$prefix${clock().toEpochMilli().toString(36)}"
}

/* The lookups every screen makes ------------------------------------------- */

/** The signed-in person. Outside a session it is the first account, which no screen draws. */
val AppState.me: Staff get() = staff.firstOrNull { it.id == accountId } ?: staff.first()

val AppState.can: Rights get() = Rights.of(me.role)

val AppState.format: Format get() = Format(prefs.region, prefs.clock, prefs.weekStart)

fun AppState.patient(id: String?): Patient? = patients.firstOrNull { it.id == id }

fun AppState.person(id: String?): Staff? = staff.firstOrNull { it.id == id }

fun AppState.clinic(id: String?): Clinic? = clinics.firstOrNull { it.id == id }

fun AppState.service(id: String?): Service? = services.firstOrNull { it.id == id }

fun AppState.visit(id: String?): Appointment? = appointments.firstOrNull { it.id == id }

fun AppState.roomName(clinicId: String, roomId: String?): String =
    clinic(clinicId)?.rooms?.firstOrNull { it.id == roomId }?.name ?: Words.Common.NO_ROOM

fun AppState.patientName(id: String?): String = patient(id)?.name ?: Words.Common.UNKNOWN_PATIENT

fun AppState.personName(id: String?): String = person(id)?.name ?: Words.Common.UNKNOWN_PERSON

fun AppState.serviceName(id: String?): String = service(id)?.name ?: Words.Common.UNKNOWN_SERVICE

/**
 * The clinic Today and the calendar show: the one Settings names, else the person's own, unless it
 * is closed today and another is open.
 */
fun AppState.clinicShown(today: String): String {
    val own = clinic(prefs.clinicId) ?: clinic(me.clinicIds.firstOrNull()) ?: clinics.first()
    val open = { entry: Clinic -> Schedule.hoursOn(entry, today) != null }
    val shown = if (prefs.clinicId != null || open(own)) own else clinics.firstOrNull(open) ?: own
    return shown.id
}

/** Why a time is refused, as a sentence that names the clinic, the person and the hours involved. */
fun AppState.refusalText(problem: Problem, ask: SlotAsk): String {
    val format = format
    val clinicName = clinic(ask.clinicId)?.name ?: Words.Common.CLINIC
    val who = personName(ask.staffId)
    return when (problem) {
        Problem.Past -> Words.Refusal.PAST
        Problem.Closed -> Words.Refusal.closed(clinicName, format.weekday(Time.weekdayOf(ask.day), long = true))
        is Problem.BeforeOpen -> Words.Refusal.beforeOpen(clinicName, format.time(problem.open))
        is Problem.AfterClose -> Words.Refusal.afterClose(clinicName, format.time(problem.close))
        Problem.Leave -> Words.Refusal.leave(who)
        is Problem.Elsewhere -> Words.Refusal.elsewhere(who, clinic(problem.clinicId)?.name ?: Words.Common.CLINIC)
        Problem.OffRota -> Words.Refusal.offRota(who)
        is Problem.OutsideShift -> Words.Refusal.outsideShift(who, format.span(problem.start, problem.end - problem.start))
        is Problem.Clash -> Words.Refusal.clash(who, format.span(problem.with.start, problem.with.minutes), patientName(problem.with.patientId))
        is Problem.PatientClash -> Words.Refusal.patientClash(
            patientName(ask.patientId),
            format.span(problem.with.start, problem.with.minutes),
            serviceName(problem.with.serviceId),
        )
        Problem.NoRoom -> Words.Refusal.NO_ROOM
    }
}
