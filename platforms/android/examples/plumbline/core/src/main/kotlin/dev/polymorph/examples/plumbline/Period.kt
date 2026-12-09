// Days and periods (`apps/sales/src/logic/days.ts`, `period.ts`). A day is a count of days since
// 1 January 1970, read as a calendar date with `java.time`.

package dev.polymorph.examples.plumbline

import java.time.LocalDate
import java.time.ZoneId

object Days {
    fun date(day: Int): LocalDate = LocalDate.ofEpochDay(day.toLong())

    fun of(date: LocalDate): Int = date.toEpochDay().toInt()

    /** The local calendar day a moment falls on. */
    fun ofMs(ms: Long, zone: ZoneId = ZoneId.systemDefault()): Int =
        of(java.time.Instant.ofEpochMilli(ms).atZone(zone).toLocalDate())

    /** A day as `2026-12-04`. */
    fun iso(day: Int): String = date(day).toString()

    fun ofIso(iso: String): Int? = runCatching { of(LocalDate.parse(iso.take(10))) }.getOrNull()

    fun startOfMonth(day: Int): Int = of(date(day).withDayOfMonth(1))

    /** The first day of the month `count` months from the month of `day`. */
    fun addMonths(day: Int, count: Int): Int = of(date(day).withDayOfMonth(1).plusMonths(count.toLong()))

    /** The Monday on or before a day. */
    fun startOfWeek(day: Int): Int = day - (date(day).dayOfWeek.value - 1)
}

data class DayRange(val start: Int, val end: Int) {
    val days: Int get() = end - start + 1

    operator fun contains(day: Int): Boolean = day in start..end
}

/** The periods the control offers. `Custom` reads the range a person picked. */
enum class Preset(override val key: String) : Keyed { Month("month"), Quarter("quarter"), Year("year"), Custom("custom") }

data class Period(
    val preset: Preset = Preset.Quarter,
    /** The range a person picked, kept while another preset is chosen. */
    val custom: DayRange? = null,
    /** Whether figures are set against the period before. */
    val compare: Boolean = true,
)

object Periods {
    /** The average length of a quarter in days, which a custom range's target is measured against. */
    private const val QUARTER_DAYS = 365.25 / 4

    /** The fiscal quarter a day falls in. `fiscalStart` is the month the fiscal year begins, from 0. */
    fun quarterOf(day: Int, fiscalStart: Int): DayRange {
        val date = Days.date(day)
        val month = date.monthValue - 1
        val into = (month - fiscalStart + 12) % 12
        val start = Days.of(date.withDayOfMonth(1).minusMonths((into % 3).toLong()))
        return DayRange(start, Days.addMonths(start, 3) - 1)
    }

    fun yearOf(day: Int, fiscalStart: Int): DayRange {
        val date = Days.date(day)
        val month = date.monthValue - 1
        val year = if (month >= fiscalStart) date.year else date.year - 1
        val start = Days.of(LocalDate.of(year, fiscalStart + 1, 1))
        return DayRange(start, Days.addMonths(start, 12) - 1)
    }

    /** A quarter's number in its fiscal year, from 1, and the year that fiscal year ends in. */
    fun quarterName(range: DayRange, fiscalStart: Int): Pair<Int, Int> {
        val fiscal = yearOf(range.start, fiscalStart)
        val start = Days.date(range.start)
        val first = Days.date(fiscal.start)
        val months = (start.year - first.year) * 12 + start.monthValue - first.monthValue
        return (months / 3 + 1) to Days.date(fiscal.end).year
    }

    /** The days a period covers. A custom period with no range yet is the last 30 days. */
    fun resolve(period: Period, today: Int, fiscalStart: Int): DayRange = when (period.preset) {
        Preset.Month -> DayRange(Days.startOfMonth(today), Days.addMonths(today, 1) - 1)
        Preset.Quarter -> quarterOf(today, fiscalStart)
        Preset.Year -> yearOf(today, fiscalStart)
        Preset.Custom -> period.custom ?: DayRange(today - 29, today)
    }

    /** The period before: the month, quarter or year before, or the same count of days before. */
    fun previous(range: DayRange, preset: Preset): DayRange {
        val months = when (preset) {
            Preset.Month -> 1
            Preset.Quarter -> 3
            Preset.Year -> 12
            Preset.Custom -> 0
        }
        if (months == 0) return DayRange(range.start - range.days, range.start - 1)
        return DayRange(Days.addMonths(range.start, -months), range.start - 1)
    }

    /** The part of a range that has happened: it ends today when the range runs past today. */
    fun elapsed(range: DayRange, today: Int): DayRange = DayRange(range.start, maxOf(range.start - 1, minOf(range.end, today)))

    /** The part of the period before that matches what has happened of this one. */
    fun matching(range: DayRange, before: DayRange, today: Int): DayRange {
        val days = elapsed(range, today).end - range.start
        return DayRange(before.start, minOf(before.end, before.start + days))
    }

    /** What a quota for a quarter comes to over a period. */
    fun quotaFor(quarterly: Double, range: DayRange, preset: Preset): Double = when (preset) {
        Preset.Month -> quarterly / 3
        Preset.Quarter -> quarterly
        Preset.Year -> quarterly * 4
        Preset.Custom -> quarterly * range.days / QUARTER_DAYS
    }
}
