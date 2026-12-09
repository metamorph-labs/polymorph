// The rules of the diary (`apps/scheduler/src/logic/schedule.ts`): when a clinic is open, who is
// on the rota, which times are free, and why a time is refused. Every function reads the lists it
// is given and changes nothing.

package dev.polymorph.examples.lindendesk

/** The lists the rules read. */
data class Diary(
    val clinics: List<Clinic>,
    val services: List<Service>,
    val staff: List<Staff>,
    val appointments: List<Appointment>,
    val shifts: List<Shift>,
) {
    /** The visits of each day, so a rule reads one day rather than the whole diary. */
    val visitsByDay: Map<String, List<Appointment>> by lazy { appointments.groupBy { it.day } }

    /** The published shifts of each person on each day, by `staffId|day`. */
    val publishedByStaffDay: Map<String, List<Shift>> by lazy {
        shifts.filter { it.state == ShiftState.Published }.groupBy { "${it.staffId}|${it.day}" }
    }

    fun visitsOn(day: String): List<Appointment> = visitsByDay[day].orEmpty()

    fun publishedFor(staffId: String, day: String): List<Shift> = publishedByStaffDay["$staffId|$day"].orEmpty()
}

/** Why a time cannot be booked. */
sealed interface Problem {
    data object Past : Problem
    data object Closed : Problem
    data class BeforeOpen(val open: Int) : Problem
    data class AfterClose(val close: Int) : Problem
    data object Leave : Problem
    data class Elsewhere(val clinicId: String) : Problem
    data object OffRota : Problem
    data class OutsideShift(val start: Int, val end: Int) : Problem
    data class Clash(val with: Appointment) : Problem
    data class PatientClash(val with: Appointment) : Problem
    data object NoRoom : Problem
}

data class SlotAsk(
    val clinicId: String,
    val staffId: String,
    val day: String,
    val start: Int,
    val minutes: Int,
    val patientId: String? = null,
    /** The visit being moved, which does not clash with itself. */
    val ignoreId: String? = null,
)

data class Slot(val day: String, val start: Int, val minutes: Int, val staffId: String, val clinicId: String) {
    val key: String get() = "$day|$start|$staffId"
}

data class SlotSearch(
    val clinicId: String,
    val service: Service,
    /** `null` is anyone who offers the service at the clinic. */
    val staffId: String?,
    val from: String,
    val patientId: String? = null,
    /** The parts of the day wanted. Empty is any. */
    val parts: List<DayPart> = emptyList(),
    val limit: Int = 6,
    /** How many days ahead to look. */
    val horizon: Int = 42,
    val ignoreId: String? = null,
)

sealed interface DayItem {
    data class Visit(val appointment: Appointment) : DayItem
    data class Gap(val start: Int, val end: Int) : DayItem
}

data class DayColumn(
    val key: String,
    val staff: Staff?,
    val roomId: String?,
    val shift: Shift?,
    val items: List<DayItem>,
    /** The visits that hold their time. */
    val held: Int,
    /** The visits that are over: completed or missed. */
    val done: Int,
)

object Schedule {
    private const val SHORTEST_GAP = 10

    fun hoursOn(clinic: Clinic, day: String): DayHours? = clinic.hours.getOrNull(Time.weekdayOf(day))

    /** The rota staff see and booking reads: what has been published. */
    fun publishedShifts(shifts: List<Shift>): List<Shift> = shifts.filter { it.state == ShiftState.Published }

    /** The rota as a manager is editing it: drafts in, and the published shifts they take away out. */
    fun draftedShifts(shifts: List<Shift>): List<Shift> = shifts.filter { !it.removed }

    /** Whether a visit holds its time. A cancelled one gave it back. */
    fun holdsTime(appointment: Appointment): Boolean = appointment.status != AppointmentStatus.Cancelled

    val byTime: Comparator<Appointment> = compareBy<Appointment>({ it.day }, { it.start })

    /** A day's visits at a clinic, earliest first. `clinicId` of `null` is every clinic. */
    fun visitsOn(appointments: List<Appointment>, day: String, clinicId: String?): List<Appointment> =
        appointments.filter { it.day == day && (clinicId == null || it.clinicId == clinicId) }.sortedWith(byTime)

    /** The practitioners who offer a service at a clinic. */
    fun offering(diary: Diary, service: Service, clinicId: String): List<Staff> = diary.staff.filter {
        it.role == Role.Practitioner && service.group in it.groups && clinicId in it.clinicIds
    }

    /**
     * Why a time cannot be booked, or `null` when it can. The first reason found is the one a person
     * can act on soonest: the clinic's hours before the rota, the rota before another visit.
     */
    fun checkSlot(diary: Diary, ask: SlotAsk, now: Now): Problem? {
        val end = ask.start + ask.minutes
        if (ask.day < now.day || (ask.day == now.day && ask.start < now.minute)) return Problem.Past
        val clinic = diary.clinics.firstOrNull { it.id == ask.clinicId }
        val hours = clinic?.let { hoursOn(it, ask.day) } ?: return Problem.Closed
        if (ask.start < hours.open) return Problem.BeforeOpen(hours.open)
        if (end > hours.close) return Problem.AfterClose(hours.close)

        val days = diary.publishedFor(ask.staffId, ask.day)
        if (days.any { it.kind == ShiftKind.Leave }) return Problem.Leave
        val here = days.filter { it.clinicId == ask.clinicId }
        val other = days.firstOrNull { it.clinicId != ask.clinicId }
        if (here.isEmpty()) return if (other == null) Problem.OffRota else Problem.Elsewhere(other.clinicId)
        if (here.none { ask.start >= it.start && end <= it.end }) {
            val first = here.first()
            return Problem.OutsideShift(first.start, first.end)
        }

        val sameDay = diary.visitsOn(ask.day).filter { holdsTime(it) && it.id != ask.ignoreId }
        sameDay.firstOrNull { it.staffId == ask.staffId && Time.overlaps(ask.start, end, it.start, it.end) }
            ?.let { return Problem.Clash(it) }
        if (ask.patientId != null) {
            sameDay.firstOrNull { it.patientId == ask.patientId && Time.overlaps(ask.start, end, it.start, it.end) }
                ?.let { return Problem.PatientClash(it) }
        }
        if (roomFor(diary, ask) == null) return Problem.NoRoom
        return null
    }

    /**
     * The room a visit takes: the one the practitioner already uses that day when it is free, and
     * otherwise the first free room. `null` when every room is taken.
     */
    fun roomFor(diary: Diary, ask: SlotAsk): String? {
        val clinic = diary.clinics.firstOrNull { it.id == ask.clinicId } ?: return null
        val end = ask.start + ask.minutes
        val sameDay = diary.visitsOn(ask.day).filter {
            it.clinicId == ask.clinicId && holdsTime(it) && it.id != ask.ignoreId
        }
        val taken = sameDay
            .filter { it.staffId != ask.staffId && Time.overlaps(ask.start, end, it.start, it.end) }
            .map { it.roomId }
            .toSet()
        val usual = sameDay.firstOrNull { it.staffId == ask.staffId }?.roomId
        if (usual != null && usual !in taken && clinic.rooms.any { it.id == usual }) return usual
        // A room another practitioner uses that day stays theirs while any other is free.
        val theirs = sameDay.filter { it.staffId != ask.staffId }.map { it.roomId }.toSet()
        val free = clinic.rooms.filter { it.id !in taken }
        return (free.firstOrNull { it.id !in theirs } ?: free.firstOrNull())?.id
    }

    fun partOf(minute: Int): DayPart = when {
        minute < 720 -> DayPart.Morning
        minute < 1020 -> DayPart.Afternoon
        else -> DayPart.Evening
    }

    /**
     * The first free times for a service: for each day and practitioner, the earliest time in each
     * part of the day, so the choices spread over mornings and afternoons.
     */
    fun freeSlots(diary: Diary, search: SlotSearch, now: Now): List<Slot> {
        val people = if (search.staffId == null) {
            offering(diary, search.service, search.clinicId)
        } else {
            diary.staff.filter { it.id == search.staffId }
        }
        val found = mutableListOf<Slot>()
        val first = if (search.from < now.day) now.day else search.from
        var offset = 0
        while (offset < search.horizon && found.size < search.limit) {
            val day = Time.addDays(first, offset)
            val today = mutableListOf<Slot>()
            for (person in people) {
                val seen = mutableSetOf<DayPart>()
                val shifts = diary.publishedFor(person.id, day).filter {
                    it.clinicId == search.clinicId && it.kind == ShiftKind.Shift
                }
                for (shift in shifts) {
                    var start = shift.start
                    while (start + search.service.minutes <= shift.end) {
                        val part = partOf(start)
                        if (part !in seen && (search.parts.isEmpty() || part in search.parts)) {
                            val ask = SlotAsk(
                                clinicId = search.clinicId,
                                staffId = person.id,
                                day = day,
                                start = start,
                                minutes = search.service.minutes,
                                patientId = search.patientId,
                                ignoreId = search.ignoreId,
                            )
                            if (checkSlot(diary, ask, now) == null) {
                                seen += part
                                today += Slot(day, start, search.service.minutes, person.id, search.clinicId)
                            }
                        }
                        start += 5
                    }
                }
            }
            found += today.sortedBy { it.start }
            offset += 1
        }
        return found.take(search.limit)
    }

    private fun withGaps(visits: List<Appointment>, start: Int, end: Int): List<DayItem> {
        val items = mutableListOf<DayItem>()
        var cursor = start
        for (appointment in visits) {
            if (appointment.start - cursor >= SHORTEST_GAP) items += DayItem.Gap(cursor, appointment.start)
            items += DayItem.Visit(appointment)
            cursor = maxOf(cursor, appointment.end)
        }
        if (end - cursor >= SHORTEST_GAP) items += DayItem.Gap(cursor, end)
        return items
    }

    private fun isDone(appointment: Appointment) =
        appointment.status == AppointmentStatus.Completed || appointment.status == AppointmentStatus.NoShow

    /** A clinic's day as one column for each practitioner on the rota, with the free time between visits. */
    fun dayByStaff(diary: Diary, clinicId: String, day: String): List<DayColumn> {
        val visits = visitsOn(diary.visitsOn(day), day, clinicId).filter(::holdsTime)
        val shifts = publishedShifts(diary.shifts)
            .filter { it.day == day && it.clinicId == clinicId && it.kind == ShiftKind.Shift }
            .sortedBy { it.start }
        return shifts.mapNotNull { shift ->
            val staff = diary.staff.firstOrNull { it.id == shift.staffId } ?: return@mapNotNull null
            if (staff.role != Role.Practitioner) return@mapNotNull null
            val own = visits.filter { it.staffId == staff.id }
            DayColumn(
                key = staff.id,
                staff = staff,
                roomId = own.firstOrNull()?.roomId,
                shift = shift,
                items = withGaps(own, shift.start, shift.end),
                held = own.size,
                done = own.count(::isDone),
            )
        }
    }

    /** A clinic's day as one column for each room, with the free time inside opening hours. */
    fun dayByRoom(diary: Diary, clinicId: String, day: String): List<DayColumn> {
        val clinic = diary.clinics.firstOrNull { it.id == clinicId } ?: return emptyList()
        val hours = hoursOn(clinic, day) ?: return emptyList()
        val visits = visitsOn(diary.visitsOn(day), day, clinicId).filter(::holdsTime)
        return clinic.rooms.map { room ->
            val own = visits.filter { it.roomId == room.id }
            DayColumn(
                key = room.id,
                staff = diary.staff.firstOrNull { it.id == own.firstOrNull()?.staffId },
                roomId = room.id,
                shift = null,
                items = withGaps(own, hours.open, hours.close),
                held = own.size,
                done = own.count(::isDone),
            )
        }
    }

    /** The waiting-list entries a freed time fits: the same clinic and kind of visit, and the practitioner asked for. */
    fun waitersFor(diary: Diary, waitlist: List<WaitlistEntry>, freed: Appointment): List<WaitlistEntry> {
        val freedService = diary.services.firstOrNull { it.id == freed.serviceId } ?: return emptyList()
        return waitlist.filter { entry ->
            val service = diary.services.firstOrNull { it.id == entry.serviceId } ?: return@filter false
            entry.clinicId == freed.clinicId &&
                entry.patientId != freed.patientId &&
                service.group == freedService.group &&
                service.minutes <= freed.minutes &&
                (entry.staffId == null || entry.staffId == freed.staffId) &&
                (entry.parts.isEmpty() || partOf(freed.start) in entry.parts)
        }
    }

    /** How late a booked visit is at a minute of its day, in minutes. Zero when it is not. */
    fun lateBy(appointment: Appointment, now: Now): Int {
        if (appointment.status != AppointmentStatus.Booked || appointment.day != now.day) return 0
        return maxOf(0, now.minute - appointment.start)
    }
}
