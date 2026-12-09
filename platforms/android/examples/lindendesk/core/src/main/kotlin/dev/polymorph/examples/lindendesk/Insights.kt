// What the manager's page counts (`apps/scheduler/src/logic/insights.ts`): how full the diary
// was, and who did not come.

package dev.polymorph.examples.lindendesk

import kotlin.math.roundToInt

/** The days counted, both included. */
data class DayRange(val from: String, val to: String) {
    fun has(day: String) = day >= from && day <= to
}

data class Summary(
    val visits: Int,
    /** Booked minutes over rota minutes, from 0 to 1. */
    val utilisation: Double,
    /** Missed visits over the visits that were due, from 0 to 1. */
    val noShowRate: Double,
    val cancelRate: Double,
    val missed: Int,
    val cancelled: Int,
)

data class HeatCell(
    /** Sunday is 0. */
    val weekday: Int,
    val hour: Int,
    /** Booked minutes over rota minutes in that hour, as a whole percentage, or `null` with no rota. */
    val percent: Int?,
)

data class StaffLine(val staff: Staff, val visits: Int, val missed: Int, val utilisation: Double)

data class WeekLine(
    /** The week's first day. */
    val week: String,
    val visits: Int,
    val missed: Int,
    /** A percentage to one decimal place. */
    val rate: Double,
)

data class MissLine(val patient: Patient, val missed: Int, val visits: Int)

object Insights {
    /** The `days` days that end the day before `today`. */
    fun rangeBefore(today: String, days: Int) = DayRange(Time.addDays(today, -days), Time.addDays(today, -1))

    private fun share(part: Int, whole: Int): Double = if (whole == 0) 0.0 else part.toDouble() / whole

    private fun practitioners(diary: Diary) = diary.staff.filter { it.role == Role.Practitioner }.map { it.id }.toSet()

    fun summarise(diary: Diary, range: DayRange, clinicId: String?): Summary {
        val people = practitioners(diary)
        val visits = diary.appointments.filter { range.has(it.day) && (clinicId == null || it.clinicId == clinicId) }
        val rota = Schedule.publishedShifts(diary.shifts)
            .filter { it.kind == ShiftKind.Shift && it.staffId in people && range.has(it.day) && (clinicId == null || it.clinicId == clinicId) }
            .sumOf { it.end - it.start }
        val booked = visits.filter(Schedule::holdsTime).sumOf { it.minutes }
        val missed = visits.count { it.status == AppointmentStatus.NoShow }
        val cancelled = visits.count { it.status == AppointmentStatus.Cancelled }
        val due = visits.size - cancelled
        return Summary(
            visits = due,
            utilisation = if (rota == 0) 0.0 else booked.toDouble() / rota,
            noShowRate = share(missed, due),
            cancelRate = share(cancelled, visits.size),
            missed = missed,
            cancelled = cancelled,
        )
    }

    /** How full each hour of each weekday was, over the hours any practitioner was on the rota. */
    fun utilisationGrid(diary: Diary, range: DayRange, clinicId: String?): List<HeatCell> {
        val rota = mutableMapOf<Pair<Int, Int>, Int>()
        val booked = mutableMapOf<Pair<Int, Int>, Int>()
        fun spread(into: MutableMap<Pair<Int, Int>, Int>, day: String, start: Int, end: Int) {
            val weekday = Time.weekdayOf(day)
            var hour = start / 60
            while (hour * 60 < end) {
                val minutes = minOf(end, (hour + 1) * 60) - maxOf(start, hour * 60)
                val key = weekday to hour
                into[key] = (into[key] ?: 0) + minutes
                hour += 1
            }
        }
        val people = practitioners(diary)
        for (shift in Schedule.publishedShifts(diary.shifts)) {
            if (shift.kind != ShiftKind.Shift || shift.staffId !in people) continue
            if (!range.has(shift.day) || (clinicId != null && shift.clinicId != clinicId)) continue
            spread(rota, shift.day, shift.start, shift.end)
        }
        for (entry in diary.appointments) {
            if (!Schedule.holdsTime(entry) || !range.has(entry.day)) continue
            if (clinicId != null && entry.clinicId != clinicId) continue
            spread(booked, entry.day, entry.start, entry.end)
        }
        if (rota.isEmpty()) return emptyList()
        val first = rota.keys.minOf { it.second }
        val last = rota.keys.maxOf { it.second }
        return (0 until 7).flatMap { weekday ->
            (first..last).map { hour ->
                val on = rota[weekday to hour] ?: 0
                HeatCell(
                    weekday,
                    hour,
                    if (on == 0) null else minOf(100, ((booked[weekday to hour] ?: 0).toDouble() / on * 100).roundToInt()),
                )
            }
        }
    }

    fun byPractitioner(diary: Diary, range: DayRange, clinicId: String?): List<StaffLine> =
        diary.staff.filter { it.role == Role.Practitioner }.map { staff ->
            val own = diary.copy(
                staff = listOf(staff),
                appointments = diary.appointments.filter { it.staffId == staff.id },
                shifts = diary.shifts.filter { it.staffId == staff.id },
            )
            val summary = summarise(own, range, clinicId)
            StaffLine(staff, summary.visits, summary.missed, summary.utilisation)
        }.filter { it.visits > 0 }

    /** The no-show rate of each week the range touches, by the week's first day. */
    fun byWeek(diary: Diary, range: DayRange, clinicId: String?, firstDay: Int): List<WeekLine> {
        val weeks = sortedMapOf<String, IntArray>()
        for (entry in diary.appointments) {
            if (!range.has(entry.day) || entry.status == AppointmentStatus.Cancelled) continue
            if (clinicId != null && entry.clinicId != clinicId) continue
            val line = weeks.getOrPut(Time.startOfWeek(entry.day, firstDay)) { IntArray(2) }
            line[0] += 1
            if (entry.status == AppointmentStatus.NoShow) line[1] += 1
        }
        return weeks.map { (week, line) ->
            WeekLine(week, line[0], line[1], (share(line[1], line[0]) * 1000).roundToInt() / 10.0)
        }
    }

    /** The patients who missed the most visits in the range, most first. */
    fun mostMissed(diary: Diary, patients: List<Patient>, range: DayRange, clinicId: String?, limit: Int): List<MissLine> {
        val lines = linkedMapOf<String, IntArray>()
        for (entry in diary.appointments) {
            if (!range.has(entry.day) || entry.status == AppointmentStatus.Cancelled) continue
            if (clinicId != null && entry.clinicId != clinicId) continue
            val line = lines.getOrPut(entry.patientId) { IntArray(2) }
            line[1] += 1
            if (entry.status == AppointmentStatus.NoShow) line[0] += 1
        }
        val byId = patients.associateBy { it.id }
        return lines.entries
            .filter { it.value[0] > 0 }
            .sortedWith(compareBy<Map.Entry<String, IntArray>>({ -it.value[0] }, { it.value[1] }))
            .take(limit)
            .mapNotNull { (id, line) -> byId[id]?.let { MissLine(it, line[0], line[1]) } }
    }
}
