// The booking flow's rules (`apps/scheduler/src/screens/BookPage.tsx`): what each step has chosen,
// the free times found, the time typed by hand and why it is refused, and what keeps a step from
// being finished.

package dev.polymorph.examples.lindendesk

enum class BookField { Patient, Service, Staff, Slot, OwnDay, OwnStart, OwnLength }

data class BookError(val field: BookField, val text: String)

/** A time typed by hand, with the practitioner who can take it, and why it is refused if it is. */
data class OwnTime(val ask: SlotAsk, val refusal: String?)

data class BookingView(
    val draft: BookingDraft,
    val patient: Patient?,
    val clinic: Clinic?,
    val clinicId: String,
    val service: Service?,
    /** The practitioners who offer the service at the clinic. */
    val people: List<Staff>,
    /** The practitioner chosen, or `null` for anyone. */
    val staffId: String?,
    /** The day the free times are found from. */
    val from: String,
    val minutes: Int,
    val found: List<Slot>,
    val chosen: Slot?,
    val own: OwnTime?,
    /** The time the visit would take, if one is chosen and free. */
    val picked: Slot?,
)

object Booking {
    const val STEPS = 5

    fun view(state: AppState, draft: BookingDraft, now: Now, fallbackClinic: String): BookingView {
        val diary = state.diary
        val patient = state.patient(draft.patientId)
        val clinic = state.clinic(draft.clinicId) ?: state.clinic(fallbackClinic)
        val clinicId = clinic?.id ?: fallbackClinic
        val service = state.service(draft.serviceId)
        val people = if (service == null) emptyList() else Schedule.offering(diary, service, clinicId)
        val staffId = draft.staffId.takeUnless { it == BookingDraft.ANY }
        val from = draft.day ?: now.day
        val minutes = draft.ownMinutes ?: service?.minutes ?: 15
        val found = if (service == null || draft.step < 2) {
            emptyList()
        } else {
            Schedule.freeSlots(diary, SlotSearch(clinicId, service, staffId, from, draft.patientId, limit = 8), now)
        }
        val chosen = found.firstOrNull { it.key == draft.slot }
        val own = if (!draft.own || draft.day == null || draft.ownStart == null) {
            null
        } else {
            val candidates = if (staffId == null) people.map { it.id } else listOf(staffId)
            var first: OwnTime? = null
            var free: OwnTime? = null
            for (candidate in candidates) {
                val ask = SlotAsk(clinicId, candidate, draft.day, draft.ownStart, minutes, draft.patientId)
                val problem = Schedule.checkSlot(diary, ask, now)
                if (problem == null) {
                    free = OwnTime(ask, null)
                    break
                }
                if (first == null) first = OwnTime(ask, state.refusalText(problem, ask))
            }
            free ?: first
        }
        val picked = if (draft.own) {
            own?.takeIf { it.refusal == null }?.ask?.let { Slot(it.day, it.start, minutes, it.staffId, it.clinicId) }
        } else {
            chosen
        }
        return BookingView(draft, patient, clinic, clinicId, service, people, staffId, from, minutes, found, chosen, own, picked)
    }

    /** What keeps a step from being finished, in the order of its fields. */
    fun errors(view: BookingView, step: Int): List<BookError> = when (step) {
        0 -> if (view.patient == null) listOf(BookError(BookField.Patient, Words.Book.PATIENT_REQUIRED)) else emptyList()
        1 -> when {
            view.service == null -> listOf(BookError(BookField.Service, Words.Book.SERVICE_REQUIRED))
            view.people.isEmpty() -> listOf(
                BookError(BookField.Service, Words.Book.nobody(view.clinic?.name ?: Words.Common.CLINIC, view.service.name)),
            )
            else -> emptyList()
        }
        2 -> if (view.draft.staffId == null) listOf(BookError(BookField.Staff, Words.Book.STAFF_REQUIRED)) else emptyList()
        3 -> if (!view.draft.own) {
            if (view.chosen == null) listOf(BookError(BookField.Slot, Words.Book.TIME_REQUIRED)) else emptyList()
        } else {
            buildList {
                if (view.draft.day == null) add(BookError(BookField.OwnDay, Words.Book.OWN_DAY_REQUIRED))
                if (view.draft.ownStart == null) add(BookError(BookField.OwnStart, Words.Book.OWN_START_REQUIRED))
                if (view.minutes <= 0) add(BookError(BookField.OwnLength, Words.Book.OWN_LENGTH_REQUIRED))
                view.own?.refusal?.let { add(BookError(BookField.OwnStart, it)) }
            }
        }
        else -> emptyList()
    }

    /**
     * The visit the confirmed draft books, or `null` when its time has been taken since it was
     * chosen: the diary is checked once more.
     */
    fun appointment(state: AppState, view: BookingView, now: Now, id: String, event: AppointmentEvent): Appointment? {
        val patient = view.patient ?: return null
        val service = view.service ?: return null
        val picked = view.picked ?: return null
        val ask = SlotAsk(view.clinicId, picked.staffId, picked.day, picked.start, picked.minutes, patient.id)
        if (Schedule.checkSlot(state.diary, ask, now) != null) return null
        val roomId = Schedule.roomFor(state.diary, ask) ?: return null
        val reminds = Consent.Reminders in patient.consents
        return Appointment(
            id = id,
            patientId = patient.id,
            staffId = picked.staffId,
            clinicId = view.clinicId,
            roomId = roomId,
            serviceId = service.id,
            day = picked.day,
            start = picked.start,
            minutes = picked.minutes,
            status = AppointmentStatus.Booked,
            note = view.draft.note.trim(),
            reminder = view.draft.reminder && reminds,
            history = listOf(event),
        )
    }
}
