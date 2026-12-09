// Everything a person changes, and the one function that changes it (`apps/scheduler/src/state/
// reduce.ts`). The state starts from the seeded world. `StateFile` keeps it in the app's files, so
// it is still there after a relaunch.

package dev.polymorph.examples.lindendesk

enum class Density(override val value: String) : Coded { Compact("compact"), Standard("standard"), Comfortable("comfortable") }

enum class ModeChoice(override val value: String) : Coded { System("system"), Light("light"), Dark("dark") }

data class Prefs(
    /** `null` leaves the density to the theme. */
    val density: Density? = null,
    val region: Region = Region.GB,
    val clock: ClockChoice = ClockChoice.Region,
    val weekStart: WeekStartChoice = WeekStartChoice.Region,
    /** The clinic Today and the calendar show. `null` is the person's own. */
    val clinicId: String? = null,
    /** The accounts that have taken or skipped the tour. */
    val toured: List<String> = emptyList(),
    /** The pairing worn, as `system/palette`. */
    val pairing: String = DEFAULT_PAIRING,
    val mode: ModeChoice = ModeChoice.System,
) {
    companion object {
        /** The web app's default system and its palette. */
        const val DEFAULT_PAIRING = "dew/verdigris"
    }
}

/** The booking flow as far as it has got. */
data class BookingDraft(
    val step: Int = 0,
    val patientId: String? = null,
    val clinicId: String? = null,
    val serviceId: String? = null,
    /** `ANY` is whoever is free first. */
    val staffId: String? = ANY,
    val day: String? = null,
    /** The found time chosen, as `day|minute|staffId`. */
    val slot: String? = null,
    /** Whether the time is typed by hand instead of chosen from the found ones. */
    val own: Boolean = false,
    val ownStart: Int? = null,
    val ownMinutes: Int? = null,
    val note: String = "",
    val reminder: Boolean = true,
    /** The waiting-list entry this booking answers, which is removed when it is made. */
    val waitlistId: String? = null,
) {
    companion object {
        const val ANY = "any"
    }
}

/** What undo puts back: the lists as they were before the last change, and what it was. */
data class UndoPoint(
    val label: String,
    val patients: List<Patient>,
    val appointments: List<Appointment>,
    val shifts: List<Shift>,
    val waitlist: List<WaitlistEntry>,
    val clinics: List<Clinic>,
    val services: List<Service>,
)

data class AppState(
    /** The moment the seeded world was built against, which builds the same world again. */
    val baseDay: String,
    val baseMinute: Int,
    val accountId: String?,
    val prefs: Prefs,
    /** Each account's desk PIN, which unlocks the desk. */
    val pins: Map<String, String>,
    /** Whether the desk is locked: the person is signed in, and nothing shows until their PIN. */
    val locked: Boolean,
    val clinics: List<Clinic>,
    val services: List<Service>,
    val staff: List<Staff>,
    val patients: List<Patient>,
    val appointments: List<Appointment>,
    val shifts: List<Shift>,
    val waitlist: List<WaitlistEntry>,
    val patientDraft: PatientDraft?,
    val bookingDraft: BookingDraft?,
    val undo: UndoPoint?,
) {
    val diary: Diary by lazy { Diary(clinics, services, staff, appointments, shifts) }

    companion object {
        const val SEEDED_PIN = "2468"

        fun initial(world: World, accountId: String?, prefs: Prefs = Prefs()) = AppState(
            baseDay = world.today,
            baseMinute = world.minute,
            accountId = accountId,
            prefs = prefs,
            pins = world.staff.associate { it.id to SEEDED_PIN },
            locked = false,
            clinics = world.clinics,
            services = world.services,
            staff = world.staff,
            patients = world.patients,
            appointments = world.appointments,
            shifts = world.shifts,
            waitlist = world.waitlist,
            patientDraft = null,
            bookingDraft = null,
            undo = null,
        )
    }
}

/** Where a visit is moved to. */
data class Move(val day: String, val start: Int, val minutes: Int, val staffId: String, val clinicId: String, val roomId: String)

sealed interface Action {
    /** A change a person can take back says what it did; the toast shows it with Undo. */
    val label: String? get() = null

    data class SignIn(val accountId: String) : Action
    data object SignOut : Action
    data class Lock(val locked: Boolean) : Action
    data class SetPrefs(val change: (Prefs) -> Prefs) : Action
    data class Toured(val accountId: String, val seen: Boolean) : Action
    data class Pin(val accountId: String, val pin: String) : Action
    data class Reset(val world: World) : Action
    data object Undo : Action
    data class Book(val appointment: Appointment, val waitlistId: String?, override val label: String) : Action
    data class Status(val id: String, val status: AppointmentStatus, val event: AppointmentEvent, override val label: String) : Action
    data class Cancel(
        val id: String,
        val reason: CancelReason,
        val note: String,
        val event: AppointmentEvent,
        override val label: String,
    ) : Action
    data class MoveVisit(val id: String, val to: Move, val event: AppointmentEvent, override val label: String) : Action
    data class VisitNote(val id: String, val note: String) : Action
    data class SavePatient(val patient: Patient, override val label: String?) : Action
    data class DeletePatient(val id: String, override val label: String) : Action
    data class AddNote(val patientId: String, val note: PatientNote) : Action
    data class DeleteNote(val patientId: String, val noteId: String, override val label: String) : Action
    data class SetPatientDraft(val draft: PatientDraft?) : Action
    data class SetBookingDraft(val draft: BookingDraft?) : Action
    data class AddWait(val entry: WaitlistEntry, override val label: String) : Action
    data class RemoveWait(val id: String, override val label: String) : Action
    data class SaveShift(val shift: Shift) : Action
    data class RemoveShift(val id: String) : Action
    data class PublishMonth(val month: String, override val label: String) : Action
    data class DiscardMonth(val month: String, override val label: String) : Action
    data class CopyMonth(val shifts: List<Shift>) : Action
    data class Hours(val clinicId: String, val weekday: Int, val hours: DayHours?) : Action
    data class AddRoom(val clinicId: String, val room: Room) : Action
    data class RenameRoom(val clinicId: String, val roomId: String, val name: String) : Action
    data class RemoveRoom(val clinicId: String, val roomId: String, override val label: String) : Action
    data class SaveService(val service: Service) : Action
    data class RemoveService(val id: String, override val label: String) : Action
}

object Reducer {
    private fun snapshot(state: AppState, label: String) = UndoPoint(
        label = label,
        patients = state.patients,
        appointments = state.appointments,
        shifts = state.shifts,
        waitlist = state.waitlist,
        clinics = state.clinics,
        services = state.services,
    )

    private fun AppState.visits(id: String, change: (Appointment) -> Appointment) =
        appointments.map { if (it.id == id) change(it) else it }

    private fun AppState.clinic(id: String, change: (Clinic) -> Clinic) = clinics.map { if (it.id == id) change(it) else it }

    fun reduce(state: AppState, action: Action): AppState = when (action) {
        is Action.SignIn -> state.copy(accountId = action.accountId, locked = false, undo = null)
        Action.SignOut -> state.copy(accountId = null, locked = false, undo = null)
        is Action.Lock -> state.copy(locked = action.locked, undo = if (action.locked) null else state.undo)
        is Action.SetPrefs -> state.copy(prefs = action.change(state.prefs))
        is Action.Toured -> {
            val others = state.prefs.toured.filter { it != action.accountId }
            state.copy(prefs = state.prefs.copy(toured = if (action.seen) others + action.accountId else others))
        }
        is Action.Pin -> state.copy(pins = state.pins + (action.accountId to action.pin))
        is Action.Reset -> AppState.initial(action.world, state.accountId, state.prefs).copy(pins = state.pins)
        Action.Undo -> state.undo?.let { undo ->
            state.copy(
                patients = undo.patients,
                appointments = undo.appointments,
                shifts = undo.shifts,
                waitlist = undo.waitlist,
                clinics = undo.clinics,
                services = undo.services,
                undo = null,
            )
        } ?: state
        is Action.Book -> state.copy(
            appointments = state.appointments + action.appointment,
            waitlist = if (action.waitlistId == null) state.waitlist else state.waitlist.filter { it.id != action.waitlistId },
            undo = snapshot(state, action.label),
        )
        is Action.Status -> state.copy(
            appointments = state.visits(action.id) { it.copy(status = action.status, history = it.history + action.event) },
            undo = snapshot(state, action.label),
        )
        is Action.Cancel -> state.copy(
            appointments = state.visits(action.id) {
                it.copy(
                    status = AppointmentStatus.Cancelled,
                    cancelReason = action.reason,
                    cancelNote = action.note,
                    history = it.history + action.event,
                )
            },
            undo = snapshot(state, action.label),
        )
        is Action.MoveVisit -> state.copy(
            appointments = state.visits(action.id) {
                it.copy(
                    day = action.to.day,
                    start = action.to.start,
                    minutes = action.to.minutes,
                    staffId = action.to.staffId,
                    clinicId = action.to.clinicId,
                    roomId = action.to.roomId,
                    status = AppointmentStatus.Booked,
                    history = it.history + action.event,
                )
            },
            undo = snapshot(state, action.label),
        )
        is Action.VisitNote -> state.copy(appointments = state.visits(action.id) { it.copy(note = action.note) })
        is Action.SavePatient -> {
            val known = state.patients.any { it.id == action.patient.id }
            state.copy(
                patients = if (known) state.patients.map { if (it.id == action.patient.id) action.patient else it } else state.patients + action.patient,
                undo = action.label?.let { snapshot(state, it) } ?: state.undo,
            )
        }
        is Action.DeletePatient -> state.copy(
            patients = state.patients.filter { it.id != action.id },
            appointments = state.appointments.filter { it.patientId != action.id },
            waitlist = state.waitlist.filter { it.patientId != action.id },
            undo = snapshot(state, action.label),
        )
        is Action.AddNote -> state.copy(
            patients = state.patients.map { if (it.id == action.patientId) it.copy(notes = listOf(action.note) + it.notes) else it },
        )
        is Action.DeleteNote -> state.copy(
            patients = state.patients.map {
                if (it.id == action.patientId) it.copy(notes = it.notes.filter { note -> note.id != action.noteId }) else it
            },
            undo = snapshot(state, action.label),
        )
        is Action.SetPatientDraft -> state.copy(patientDraft = action.draft)
        is Action.SetBookingDraft -> state.copy(bookingDraft = action.draft)
        is Action.AddWait -> state.copy(waitlist = state.waitlist + action.entry, undo = snapshot(state, action.label))
        is Action.RemoveWait -> state.copy(waitlist = state.waitlist.filter { it.id != action.id }, undo = snapshot(state, action.label))
        is Action.SaveShift -> {
            // A change to a published shift is a draft beside it, and the published one is marked as
            // going. Staff keep seeing the published shift until the month is published again.
            val old = state.shifts.firstOrNull { it.id == action.shift.id }
            when {
                old == null -> state.copy(shifts = state.shifts + action.shift)
                old.state == ShiftState.Draft -> state.copy(shifts = state.shifts.map { if (it.id == old.id) action.shift else it })
                else -> state.copy(
                    shifts = state.shifts.map { if (it.id == old.id) it.copy(removed = true) else it } +
                        action.shift.copy(id = "${old.id}~", state = ShiftState.Draft, removed = false),
                )
            }
        }
        is Action.RemoveShift -> {
            val old = state.shifts.firstOrNull { it.id == action.id }
            when {
                old == null -> state
                // Taking away the draft that replaced a published shift leaves the published one going.
                old.state == ShiftState.Draft -> state.copy(shifts = state.shifts.filter { it.id != old.id })
                else -> state.copy(shifts = state.shifts.map { if (it.id == old.id) it.copy(removed = true) else it })
            }
        }
        is Action.PublishMonth -> state.copy(
            shifts = state.shifts.mapNotNull {
                when {
                    Time.monthOf(it.day) != action.month -> it
                    it.removed -> null
                    it.state == ShiftState.Draft -> it.copy(state = ShiftState.Published)
                    else -> it
                }
            },
            undo = snapshot(state, action.label),
        )
        is Action.DiscardMonth -> state.copy(
            shifts = state.shifts.mapNotNull {
                when {
                    Time.monthOf(it.day) != action.month -> it
                    it.state == ShiftState.Draft -> null
                    it.removed -> it.copy(removed = false)
                    else -> it
                }
            },
            undo = snapshot(state, action.label),
        )
        is Action.CopyMonth -> state.copy(shifts = state.shifts + action.shifts)
        is Action.Hours -> state.copy(
            clinics = state.clinic(action.clinicId) { clinic ->
                clinic.copy(hours = clinic.hours.mapIndexed { index, hours -> if (index == action.weekday) action.hours else hours })
            },
        )
        is Action.AddRoom -> state.copy(clinics = state.clinic(action.clinicId) { it.copy(rooms = it.rooms + action.room) })
        is Action.RenameRoom -> state.copy(
            clinics = state.clinic(action.clinicId) { clinic ->
                clinic.copy(rooms = clinic.rooms.map { if (it.id == action.roomId) it.copy(name = action.name) else it })
            },
        )
        is Action.RemoveRoom -> state.copy(
            clinics = state.clinic(action.clinicId) { clinic -> clinic.copy(rooms = clinic.rooms.filter { it.id != action.roomId }) },
            undo = snapshot(state, action.label),
        )
        is Action.SaveService -> {
            val known = state.services.any { it.id == action.service.id }
            state.copy(
                services = if (known) state.services.map { if (it.id == action.service.id) action.service else it } else state.services + action.service,
            )
        }
        is Action.RemoveService -> state.copy(
            services = state.services.filter { it.id != action.id },
            undo = snapshot(state, action.label),
        )
    }
}
