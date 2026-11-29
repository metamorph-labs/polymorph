package dev.polymorph.ui

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.time.Duration.Companion.days
import kotlin.time.Duration.Companion.hours
import kotlin.time.Duration.Companion.minutes
import kotlin.time.Duration.Companion.seconds
import kotlin.time.Instant

/**
 * What RelativeTime counts for the same value and props on every platform: the
 * table is the one `packages/engine/src/conventions/relative-time.test.ts` holds
 * the web to. A timestamp counts the time from now, rounded to the nearest
 * unit, and a date alone counts calendar days from today, so a moment five days
 * and four hours away is in 5 days while the date six days away is in 6 days.
 */
class RelativeTimeTest {
    private val now = Instant.parse("2026-08-07T12:00:00Z")
    private val today = PMDates.epochDay(2026, 8, 7)

    private fun at(offset: kotlin.time.Duration): String = (now + offset).toString()

    private fun day(days: Int): String {
        val date = PMDates.fromEpochDay(today + days)
        val two = { part: Double -> part.toInt().toString().padStart(2, '0') }
        return "${date.year.toInt()}-${two(date.month)}-${two(date.day)}"
    }

    @Test
    fun theSameValueCountsTheSameOnEveryPlatform() {
        val table = listOf(
            at(5.days + 4.hours) to PMRelativeMoment.Span(5, PMRelativeTimeUnit.Day),
            day(6) to PMRelativeMoment.Span(6, PMRelativeTimeUnit.Day),
            at(90.minutes) to PMRelativeMoment.Span(2, PMRelativeTimeUnit.Hour),
            at(-(59.minutes + 40.seconds)) to PMRelativeMoment.Span(-1, PMRelativeTimeUnit.Hour),
            at(45.seconds) to PMRelativeMoment.Now,
            day(0) to PMRelativeMoment.Today,
            at(10.days) to PMRelativeMoment.Span(1, PMRelativeTimeUnit.Week),
            at(25.days) to PMRelativeMoment.Span(4, PMRelativeTimeUnit.Week),
            at(-(45.days)) to PMRelativeMoment.Span(-1, PMRelativeTimeUnit.Month),
            day(-400) to PMRelativeMoment.Span(-1, PMRelativeTimeUnit.Year),
        )
        for ((value, moment) in table) {
            assertEquals(moment, PMRelativeTime.moment(value, now, today), value)
        }
    }
}
