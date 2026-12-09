// How Nightjar writes numbers, times and lengths of time. One locale, so a test
// can state them, and the zone the person chose in Settings.

package dev.polymorph.examples.nightjar

import java.time.Instant
import java.time.ZoneId
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.roundToLong

class Format(private val clock: ClockZone, private val local: ZoneId = ZoneId.systemDefault()) {
    private val zone: ZoneId = if (clock == ClockZone.Utc) ZoneOffset.UTC else local

    private fun pattern(text: String) = DateTimeFormatter.ofPattern(text, Locale.UK).withZone(zone)

    private val log = pattern("HH:mm:ss.SSS")
    private val minute = pattern("HH:mm")
    private val day = pattern("d MMM")

    /** A clock time with seconds and milliseconds, as a log line carries it. */
    fun logTime(at: Long): String = log.format(Instant.ofEpochMilli(at))

    /** A clock time to the minute: 14:05. */
    fun clockTime(at: Long): String = minute.format(Instant.ofEpochMilli(at))

    /** A day and a time: 3 Dec, 14:05. */
    fun dayTime(at: Long): String = "${day.format(Instant.ofEpochMilli(at))}, ${clockTime(at)}"

    /** The zone's short name beside a time, so a reader knows which clock it is. */
    val zoneName: String get() = if (clock == ClockZone.Utc) "UTC" else "local time"

    companion object {
        /** A length of time in its two largest units: 4m 12s, 3h 10m, 2d 4h. */
        fun span(ms: Long): String {
            val seconds = max(0L, (ms / 1000.0).roundToLong())
            if (seconds < 60) return "${seconds}s"
            val minutes = seconds / 60
            if (minutes < 60) return if (seconds % 60 == 0L) "${minutes}m" else "${minutes}m ${seconds % 60}s"
            val hours = minutes / 60
            if (hours < 24) return if (minutes % 60 == 0L) "${hours}h" else "${hours}h ${minutes % 60}m"
            val days = hours / 24
            return if (hours % 24 == 0L) "${days}d" else "${days}d ${hours % 24}h"
        }

        /** How long ago a moment was, in one unit: 32s ago, 4m ago, 3h ago, 12d ago. */
        fun ago(at: Long, now: Long): String {
            val seconds = max(0L, ((now - at) / 1000.0).roundToLong())
            return when {
                seconds < 5 -> "just now"
                seconds < 60 -> "${seconds}s ago"
                seconds < 3600 -> "${seconds / 60}m ago"
                seconds < 86_400 -> "${seconds / 3600}h ago"
                else -> "${seconds / 86_400}d ago"
            }
        }

        /** An offset from a deploy's start: +012s. */
        fun offset(ms: Long): String = "+${(ms / 1000).toString().padStart(3, '0')}s"

        private fun whole(value: Double): String = String.format(Locale.UK, "%,d", value.roundToLong())

        /** Requests a second: 1.8k/s, 540/s, 0.8/s. */
        fun rate(rps: Double): String = when {
            rps < 10 -> "${String.format(Locale.UK, "%.1f", rps)}/s"
            rps < 1000 -> "${whole(rps)}/s"
            else -> "${compact(rps)}/s"
        }

        /** A count in at most one decimal of thousands: 1.8k, 12k. */
        fun compact(value: Double): String {
            if (value < 1000) return whole(value)
            val thousands = floor(value / 100) / 10
            val text = if (thousands >= 100 || thousands % 1.0 == 0.0) thousands.toLong().toString() else String.format(Locale.UK, "%.1f", thousands)
            return "${text}K"
        }

        /** A share from 0 to 1 as a percentage with two decimals below ten: 0.26%, 4.70%, 12.4%. */
        fun percent(share: Double): String {
            val value = share * 100
            return if (value >= 10) String.format(Locale.UK, "%.1f%%", value) else String.format(Locale.UK, "%.2f%%", value)
        }

        /** Milliseconds: 88 ms, 1.42 s. */
        fun millis(ms: Double): String = if (ms >= 1000) String.format(Locale.UK, "%.2f s", ms / 1000) else "${whole(ms)} ms"

        fun count(value: Int): String = whole(value.toDouble())

        /** A number as a rule's threshold writes it: 2, 1.5, 120. */
        fun plain(value: Double): String = if (value % 1.0 == 0.0) value.toLong().toString() else String.format(Locale.UK, "%.2f", value).trimEnd('0').trimEnd('.')
    }
}
