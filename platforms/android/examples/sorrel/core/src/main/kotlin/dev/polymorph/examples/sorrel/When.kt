// Moments as the product writes them, in the device's zone and British
// English as the web app's `format.ts` does, and the moments it offers for a
// snooze or a later send (`logic/when.ts`).

package dev.polymorph.examples.sorrel

import java.time.DayOfWeek
import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import java.time.ZonedDateTime
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import java.util.Locale

enum class PresetId { LaterToday, Tomorrow, Weekend, NextWeek }

data class Preset(val id: PresetId, val at: Long)

class When(val zone: ZoneId) {
    private val time = DateTimeFormatter.ofPattern("HH:mm", Locale.UK)
    private val weekday = DateTimeFormatter.ofPattern("EEE", Locale.UK)
    private val dayMonth = DateTimeFormatter.ofPattern("d MMM", Locale.UK)
    private val dayMonthYear = DateTimeFormatter.ofPattern("d MMM yy", Locale.UK)
    private val full = DateTimeFormatter.ofPattern("EEE d MMM yyyy, HH:mm", Locale.UK)
    private val ahead = DateTimeFormatter.ofPattern("EEE d MMM, HH:mm", Locale.UK)
    private val day = DateTimeFormatter.ofPattern("EEE d MMM", Locale.UK)

    private fun zoned(at: Long): ZonedDateTime = Instant.ofEpochMilli(at).atZone(zone)

    fun date(at: Long): LocalDate = zoned(at).toLocalDate()

    /** An instant as a list row writes it: the time today, the weekday this week, else the date. */
    fun row(at: Long, now: Long): String {
        val date = zoned(at)
        val today = zoned(now)
        if (date.toLocalDate() == today.toLocalDate()) return date.format(time)
        val age = now - at
        if (age > 0 && age < 6 * DAY) return date.format(weekday)
        return if (date.year == today.year) date.format(dayMonth) else date.format(dayMonthYear)
    }

    /** `Thu 3 Dec 2026, 14:05`. */
    fun full(at: Long): String = zoned(at).format(full)

    /** A moment to come: `Fri 4 Dec, 08:00`. */
    fun ahead(at: Long): String = zoned(at).format(ahead)

    /** A day: `Fri 4 Dec`. */
    fun day(date: LocalDate): String = date.format(day)

    /** The time of day: `14:05`. */
    fun time(at: Long): String = zoned(at).format(time)

    /** An instant as ISO 8601, the form RelativeTime reads. */
    fun iso(at: Long): String = Instant.ofEpochMilli(at).truncatedTo(ChronoUnit.SECONDS).toString()

    private fun at(from: ZonedDateTime, addDays: Long, hour: Int): Long =
        from.toLocalDate().plusDays(addDays).atTime(hour, 0).atZone(zone).toInstant().toEpochMilli()

    /**
     * The presets still ahead of `now`: later today (in three hours, until the evening), tomorrow
     * morning, Saturday morning and Monday morning. A preset that names tomorrow twice is left out.
     */
    fun presets(now: Long): List<Preset> {
        val from = zoned(now)
        val list = mutableListOf<Preset>()
        val later = from.plusHours(3).truncatedTo(ChronoUnit.HOURS)
        if (later.toLocalDate() == from.toLocalDate() && later.hour <= EVENING) {
            list += Preset(PresetId.LaterToday, later.toInstant().toEpochMilli())
        }
        list += Preset(PresetId.Tomorrow, at(from, 1, MORNING))
        val weekday = from.dayOfWeek.value % 7
        val toSaturday = ((6 - weekday) + 7) % 7
        if (toSaturday > 1) list += Preset(PresetId.Weekend, at(from, toSaturday.toLong(), MORNING))
        val toMonday = ((DayOfWeek.MONDAY.value - from.dayOfWeek.value) + 7) % 7
        val monday = if (toMonday == 0) 7 else toMonday
        if (monday > 1) list += Preset(PresetId.NextWeek, at(from, monday.toLong(), MORNING))
        return list
    }

    /** A date and a time of day in the device's zone, or null when it is not ahead of `now`. */
    fun instantOf(date: LocalDate, time: LocalTime, now: Long): Long? {
        val instant = date.atTime(time).atZone(zone).toInstant().toEpochMilli()
        return if (instant <= now) null else instant
    }

    companion object {
        const val DAY = 86_400_000L
        private const val MORNING = 8
        private const val EVENING = 18
    }
}

/** A size in bytes as a file's row writes it. */
fun sizeText(bytes: Long): String = when {
    bytes < 1024 -> "$bytes B"
    bytes < 1024 * 1024 -> "${Math.round(bytes / 1024.0)} KB"
    else -> String.format(Locale.UK, "%.1f MB", bytes / (1024.0 * 1024.0))
}
