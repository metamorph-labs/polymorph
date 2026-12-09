// The rota's rules (`apps/scheduler/src/logic/rota.ts`): what state a month is in, why a shift
// is refused, and what a change touches.

package dev.polymorph.examples.lindendesk

import kotlin.math.roundToInt

enum class MonthState { Empty, Draft, Published, Changed }

data class MonthStatus(
    val state: MonthState,
    /** The drafts and the published shifts a draft takes away. */
    val changes: Int,
)

sealed interface ShiftProblem {
    data object Order : ShiftProblem
    data object Closed : ShiftProblem
    data class OutsideHours(val open: Int, val close: Int) : ShiftProblem
    data class Overlap(val with: Shift) : ShiftProblem
}

object Rota {
    /** Where a clinic's month stands. `clinicId` of `null` is every clinic. */
    fun monthStatus(shifts: List<Shift>, month: String, clinicId: String?): MonthStatus {
        val inMonth = shifts.filter { Time.monthOf(it.day) == month && (clinicId == null || it.clinicId == clinicId) }
        val published = inMonth.count { it.state == ShiftState.Published }
        val changes = inMonth.count { it.state == ShiftState.Draft || it.removed }
        return when {
            inMonth.isEmpty() -> MonthStatus(MonthState.Empty, 0)
            changes == 0 -> MonthStatus(MonthState.Published, 0)
            else -> MonthStatus(if (published == 0) MonthState.Draft else MonthState.Changed, changes)
        }
    }

    /** The months that hold unpublished changes, earliest first. */
    fun monthsWithChanges(shifts: List<Shift>): List<String> =
        shifts.filter { it.state == ShiftState.Draft || it.removed }.map { Time.monthOf(it.day) }.distinct().sorted()

    /** Why a shift cannot be saved, or `null`. Leave is a whole day, so only its overlap is checked. */
    fun shiftProblem(diary: Diary, shift: Shift): ShiftProblem? {
        if (shift.kind == ShiftKind.Shift) {
            if (shift.end <= shift.start) return ShiftProblem.Order
            val clinic = diary.clinics.firstOrNull { it.id == shift.clinicId }
            val hours = clinic?.let { Schedule.hoursOn(it, shift.day) } ?: return ShiftProblem.Closed
            if (shift.start < hours.open || shift.end > hours.close) return ShiftProblem.OutsideHours(hours.open, hours.close)
        }
        // A draft that replaces a published shift carries its id with a mark, and does not overlap it.
        val replaced = shift.id.removeSuffix("~")
        val other = Schedule.draftedShifts(diary.shifts).firstOrNull {
            it.id != shift.id && it.id != replaced && it.staffId == shift.staffId && it.day == shift.day &&
                (shift.kind == ShiftKind.Leave || it.kind == ShiftKind.Leave || Time.overlaps(shift.start, shift.end, it.start, it.end))
        }
        return other?.let { ShiftProblem.Overlap(it) }
    }

    /**
     * The booked visits a change to a day would leave without cover: every one on a day of leave or
     * a removed shift, and the ones outside a shift's new hours.
     */
    fun visitsUncovered(appointments: List<Appointment>, staffId: String, day: String, cover: Shift?): List<Appointment> =
        appointments.filter {
            it.staffId == staffId && it.day == day && it.status == AppointmentStatus.Booked &&
                (cover == null || cover.kind == ShiftKind.Leave || it.clinicId != cover.clinicId || it.start < cover.start || it.end > cover.end)
        }

    /**
     * Drafts for a month that has none, copied from the month before: each weekday takes the shifts
     * of that weekday's first occurrence in the earlier month. Leave is not copied.
     */
    fun copyMonth(shifts: List<Shift>, from: String, to: String, clinicId: String?): List<Shift> {
        val source = Schedule.publishedShifts(shifts).filter {
            Time.monthOf(it.day) == from && (clinicId == null || it.clinicId == clinicId) && !it.removed
        }
        val pattern = mutableMapOf<Int, List<Shift>>()
        for (day in Time.monthDays(from)) {
            val weekday = Time.weekdayOf(day)
            if (weekday in pattern) continue
            val worked = source.filter { it.day == day }
            if (worked.isNotEmpty()) pattern[weekday] = worked
        }
        return Time.monthDays(to).flatMap { day ->
            pattern[Time.weekdayOf(day)].orEmpty().map {
                Shift(
                    id = "s-${it.staffId}-${it.clinicId}-$day",
                    staffId = it.staffId,
                    clinicId = it.clinicId,
                    day = day,
                    start = it.start,
                    end = it.end,
                    kind = ShiftKind.Shift,
                    state = ShiftState.Draft,
                )
            }
        }
    }

    /** A shift of six hours or more holds an hour's break, which is not working time. */
    private fun paid(shift: Shift): Int {
        val length = shift.end - shift.start
        return if (length >= 360) length - 60 else length
    }

    /** The hours a person works over some days, on the rota as it is being edited. */
    fun hoursOver(shifts: List<Shift>, staffId: String, days: Collection<String>): Double {
        val set = days.toSet()
        val minutes = Schedule.draftedShifts(shifts)
            .filter { it.staffId == staffId && it.kind == ShiftKind.Shift && it.day in set }
            .sumOf(::paid)
        return (minutes / 60.0 * 10).roundToInt() / 10.0
    }
}
