// Days, weeks and months as the clinics count them (`apps/scheduler/src/logic/time.ts`). A day is
// an ISO string and a time is a minute of that day on the clinics' clock. Calendar arithmetic
// never goes through milliseconds, so a day that is 23 or 25 hours long is still one day.

package dev.polymorph.examples.lindendesk

import java.time.Instant
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.YearMonth
import java.time.ZoneId
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import kotlin.math.abs

object Time {
    /** The zone every clinic keeps. */
    val ZONE: ZoneId = ZoneId.of("Europe/London")

    const val MINUTES_IN_DAY = 1440

    fun date(day: String): LocalDate = LocalDate.parse(day)

    fun addDays(day: String, days: Int): String = date(day).plusDays(days.toLong()).toString()

    /** Whole days from `from` to `to`, negative when `to` is earlier. */
    fun daysBetween(from: String, to: String): Int = ChronoUnit.DAYS.between(date(from), date(to)).toInt()

    /** A weekday as the web numbers it: Sunday is 0. */
    fun weekdayOf(day: String): Int = date(day).dayOfWeek.value % 7

    /** The month a day is in, as `YYYY-MM`. */
    fun monthOf(day: String): String = day.substring(0, 7)

    fun addMonths(month: String, months: Int): String = YearMonth.parse(month).plusMonths(months.toLong()).toString()

    fun daysInMonth(month: String): Int = YearMonth.parse(month).lengthOfMonth()

    /** Every day of a month, in order. */
    fun monthDays(month: String): List<String> = (0 until daysInMonth(month)).map { addDays("$month-01", it) }

    /** The first day of the week a day is in, for a week that starts on `firstDay`. */
    fun startOfWeek(day: String, firstDay: Int): String = addDays(day, -((weekdayOf(day) - firstDay + 7) % 7))

    /** The seven days of the week a day is in. */
    fun weekDays(day: String, firstDay: Int): List<String> {
        val start = startOfWeek(day, firstDay)
        return (0 until 7).map { addDays(start, it) }
    }

    /** A month as whole weeks: each is seven days, sharing the first and last with the months beside it. */
    fun monthWeeks(month: String, firstDay: Int): List<List<String>> {
        val last = addDays("$month-01", daysInMonth(month) - 1)
        val weeks = mutableListOf<List<String>>()
        var start = startOfWeek("$month-01", firstDay)
        while (start <= last) {
            weeks += weekDays(start, firstDay)
            start = addDays(start, 7)
        }
        return weeks
    }

    /** The instant of a minute of a day on the clinics' clock. A skipped minute moves forward. */
    fun instantOf(day: String, minute: Int, zone: ZoneId = ZONE): Instant =
        LocalDateTime.of(date(day), java.time.LocalTime.of(minute / 60, minute % 60)).atZone(zone).toInstant()

    private val iso = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'").withZone(ZoneOffset.UTC)

    /** An instant as JavaScript's `toISOString` writes it, the form the web stores. */
    fun isoString(instant: Instant): String = iso.format(instant)

    /** The clinics' day and minute at an instant. */
    fun clinicTime(instant: Instant, zone: ZoneId = ZONE): Now {
        val zoned = instant.atZone(zone)
        return Now(zoned.toLocalDate().toString(), zoned.hour * 60 + zoned.minute)
    }

    /** How many minutes a day lasts: 1440, or 1380 and 1500 when the clocks change. */
    fun dayLength(day: String, zone: ZoneId = ZONE): Int =
        ((instantOf(addDays(day, 1), 0, zone).epochSecond - instantOf(day, 0, zone).epochSecond) / 60).toInt()

    /** The clock change on a day, or `null` on a day of 24 hours. */
    fun clockChangeOn(day: String, zone: ZoneId = ZONE): ClockChange? {
        val length = dayLength(day, zone)
        if (length == MINUTES_IN_DAY) return null
        val date = date(day)
        // A wall time the clocks skip is moved past the gap, as the web's `toZoned` does.
        val offsetAt = { hour: Int -> LocalDateTime.of(date, java.time.LocalTime.of(hour, 0)).atZone(zone).offset }
        var at = 0
        for (hour in 0 until 23) {
            if (offsetAt(hour) != offsetAt(hour + 1)) {
                at = (hour + 1) * 60
                break
            }
        }
        return ClockChange(day, if (length > MINUTES_IN_DAY) ClockKind.Back else ClockKind.Forward, at, abs(length - MINUTES_IN_DAY))
    }

    /** The first clock change among some days, or `null`. */
    fun clockChangeIn(days: List<String>, zone: ZoneId = ZONE): ClockChange? = days.firstNotNullOfOrNull { clockChangeOn(it, zone) }

    /** A whole number of years between a date of birth and a day. */
    fun ageOn(dob: String, day: String): Int {
        val born = date(dob)
        val on = date(day)
        val had = on.monthValue > born.monthValue || (on.monthValue == born.monthValue && on.dayOfMonth >= born.dayOfMonth)
        return on.year - born.year - if (had) 0 else 1
    }

    /** Whether two spans of one day share a minute. */
    fun overlaps(aStart: Int, aEnd: Int, bStart: Int, bEnd: Int): Boolean = aStart < bEnd && bStart < aEnd

    /** The weekdays in the order a week that starts on `firstDay` shows them. */
    fun weekdayOrder(firstDay: Int): List<Int> = (0 until 7).map { (firstDay + it) % 7 }
}

/** The clinics' day and minute now. */
data class Now(val day: String, val minute: Int)

enum class ClockKind { Back, Forward }

data class ClockChange(
    val day: String,
    /** `Back` gives an hour twice, `Forward` skips one. */
    val kind: ClockKind,
    /** The minute of the day on the wall clock at which the clocks move. */
    val at: Int,
    /** How far they move, in minutes. */
    val by: Int,
)
