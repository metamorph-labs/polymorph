// Days, ranges and buckets. A day is a whole number of days since 1 January 1970, in the
// workspace's time zone, so two days are compared and subtracted as numbers. An event carries its
// minute in UTC, and the zone's offset decides which day it falls on.

package dev.polymorph.examples.tidemark

import java.time.LocalDate
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.min

const val DAY_MINUTES = 1440
const val DAY_MS = 86_400_000L

/** A range of days, both ends included. */
data class DayRange(val start: Int, val end: Int) {
    val length: Int get() = end - start + 1
}

/** A range as a report keeps it: a preset that follows the last day of data, or two dates. */
sealed interface RangeChoice {
    data class Of(val preset: Preset) : RangeChoice
    data class Dates(val start: String, val end: String) : RangeChoice
}

object Time {
    private fun date(day: Int): LocalDate = LocalDate.ofEpochDay(day.toLong())
    private fun dayOf(date: LocalDate): Int = date.toEpochDay().toInt()

    /** The day a UTC millisecond falls on, in UTC. */
    fun dayOfMs(ms: Long): Int = floor(ms.toDouble() / DAY_MS).toInt()

    /** The day a UTC minute falls on in a zone `offset` minutes ahead of UTC. */
    fun dayOfMinute(minute: Int, offset: Int): Int = Math.floorDiv(minute + offset, DAY_MINUTES)

    /** A day as a calendar date, `2026-08-04`. */
    fun isoOfDay(day: Int): String = date(day).toString()

    private val ISO = Regex("^\\d{4}-\\d{2}-\\d{2}")

    /** The day a calendar date names, or null when the text is not one. A month or day past its end rolls over, as `Date.UTC` does. */
    fun dayOfIso(iso: String): Int? {
        if (!ISO.containsMatchIn(iso)) return null
        val year = iso.substring(0, 4).toInt()
        val month = iso.substring(5, 7).toInt()
        val day = iso.substring(8, 10).toInt()
        return dayOf(LocalDate.of(year, 1, 1).plusMonths(month - 1L).plusDays(day - 1L))
    }

    /** The day of the week, 0 for Sunday. 1 January 1970 was a Thursday. */
    fun weekdayOf(day: Int): Int = ((day + 4) % 7 + 7) % 7

    /** The first day of the week a day is in. */
    fun weekOf(day: Int, weekStart: WeekStart): Int = day - (weekdayOf(day) - weekStart.day + 7) % 7

    /** The first day of the month a day is in. */
    fun monthOf(day: Int): Int = dayOf(date(day).withDayOfMonth(1))

    /** The first day of the month `count` months after the month a day is in. */
    fun addMonths(day: Int, count: Int): Int = dayOf(date(day).withDayOfMonth(1).plusMonths(count.toLong()))

    /** The day of the year, counted from 0. */
    fun dayOfYear(day: Int): Int = date(day).dayOfYear - 1

    fun yearOf(day: Int): Int = date(day).year

    /** The first day of the bucket a day is in. */
    fun bucketOf(day: Int, grain: Grain, weekStart: WeekStart): Int = when (grain) {
        Grain.Day -> day
        Grain.Week -> weekOf(day, weekStart)
        Grain.Month -> monthOf(day)
    }

    /** The first day of the bucket after the one that starts on `start`. */
    fun nextBucket(start: Int, grain: Grain): Int = when (grain) {
        Grain.Day -> start + 1
        Grain.Week -> start + 7
        Grain.Month -> addMonths(start, 1)
    }

    /** The buckets a range touches, each by its first day. The first and the last may reach past the range. */
    fun bucketsOf(range: DayRange, grain: Grain, weekStart: WeekStart): List<Int> {
        val buckets = ArrayList<Int>()
        var start = bucketOf(range.start, grain, weekStart)
        while (start <= range.end) {
            buckets.add(start)
            start = nextBucket(start, grain)
        }
        return buckets
    }

    /** The range of the same length that ends the day before a range starts. */
    fun previousRange(range: DayRange): DayRange = DayRange(range.start - range.length, range.start - 1)

    private fun presetDays(preset: Preset): Int = when (preset) {
        Preset.D7 -> 7
        Preset.D30 -> 30
        Preset.D90 -> 90
        Preset.D180 -> 180
        Preset.M12 -> 365
        Preset.Ytd -> 0
    }

    /** The days a choice names. `last` is the last day that has data. */
    fun resolveRange(choice: RangeChoice, last: Int): DayRange = when (choice) {
        is RangeChoice.Of ->
            if (choice.preset == Preset.Ytd) DayRange(dayOf(LocalDate.of(yearOf(last), 1, 1)), last)
            else DayRange(last - presetDays(choice.preset) + 1, last)
        is RangeChoice.Dates -> {
            val start = dayOfIso(choice.start) ?: last
            val end = dayOfIso(choice.end) ?: last
            if (start <= end) DayRange(start, end) else DayRange(end, start)
        }
    }

    /** The grain a range reads best at: a point a day up to two months, then weeks, then months. */
    fun grainFor(range: DayRange): Grain = when {
        range.length <= 62 -> Grain.Day
        range.length <= 270 -> Grain.Week
        else -> Grain.Month
    }

    /** A day moved by whole months, keeping its day of the month where the month has it. */
    fun shiftMonths(day: Int, count: Int): Int {
        val first = addMonths(day, count)
        val last = addMonths(day, count + 1) - 1
        return min(first + date(day).dayOfMonth - 1, last)
    }

    /**
     * The period a trend is compared with. By day it is the days just before. By week or month it is
     * moved back by whole weeks or months, so each bucket is compared with a bucket of the same shape.
     */
    fun comparisonRange(range: DayRange, grain: Grain): DayRange = when (grain) {
        Grain.Day -> previousRange(range)
        Grain.Week -> {
            val shift = ceil(range.length / 7.0).toInt() * 7
            DayRange(range.start - shift, range.end - shift)
        }
        Grain.Month -> {
            val start = date(range.start)
            val end = date(range.end)
            val months = (end.year - start.year) * 12 + end.monthValue - start.monthValue + 1
            DayRange(shiftMonths(range.start, -months), shiftMonths(range.end, -months))
        }
    }
}
