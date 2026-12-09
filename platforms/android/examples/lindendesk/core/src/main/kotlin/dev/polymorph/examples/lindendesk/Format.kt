// How Linden Desk writes days, times, lengths and money (`apps/scheduler/src/format.ts`). The
// region, the clock and the week's first day are the person's choices in Settings, so every screen
// formats through one `Format`.

package dev.polymorph.examples.lindendesk

import java.text.NumberFormat
import java.time.Instant
import java.time.format.DateTimeFormatter
import java.util.Currency
import java.util.Locale
import kotlin.math.roundToInt

enum class Region(override val value: String) : Coded { GB("en-GB"), US("en-US") }

enum class ClockChoice(override val value: String) : Coded { Region("region"), H12("12"), H24("24") }

enum class WeekStartChoice(override val value: String) : Coded {
    Region("region"), Monday("1"), Sunday("0"), Saturday("6")
}

class Format(val region: Region, clock: ClockChoice, weekStart: WeekStartChoice) {
    val locale: Locale = Locale.forLanguageTag(region.value)

    val hourCycle: Int = when (clock) {
        ClockChoice.Region -> if (region == Region.US) 12 else 24
        ClockChoice.H12 -> 12
        ClockChoice.H24 -> 24
    }

    /** The weekday a week starts on: Sunday is 0. */
    val firstDay: Int = when (weekStart) {
        WeekStartChoice.Region -> if (region == Region.US) 0 else 1
        else -> weekStart.value.toInt()
    }

    private fun two(value: Int) = value.toString().padStart(2, '0')

    /** A minute of the day: `09:30`, `9:30 am` in Britain, `9:30 AM` in the United States. */
    fun time(minute: Int): String {
        val hour = minute / 60
        val past = minute % 60
        if (hourCycle == 24) return "${two(hour)}:${two(past)}"
        val twelve = if (hour % 12 == 0) 12 else hour % 12
        val mark = if (hour < 12) "am" else "pm"
        return "$twelve:${two(past)} ${if (region == Region.US) mark.uppercase() else mark}"
    }

    /** A start and a length as one span: `09:30 – 10:15`. */
    fun span(start: Int, minutes: Int): String = "${time(start)} – ${time(start + minutes)}"

    private fun pattern(gb: String, us: String) = DateTimeFormatter.ofPattern(if (region == Region.US) us else gb, locale)

    private val dayFormat = pattern("EEE d MMM", "EEE, MMM d")
    private val longFormat = pattern("EEEE d MMMM yyyy", "EEEE, MMMM d, yyyy")
    private val dateFormat = pattern("d MMM yyyy", "MMM d, yyyy")
    private val monthFormat = pattern("MMMM yyyy", "MMMM yyyy")
    private val momentDate = pattern("d MMM yyyy", "MMM d, yyyy")

    /** `Thu 3 Dec`, with the year when it is not `today`'s. */
    fun day(day: String, today: String? = null): String {
        val short = Time.date(day).format(dayFormat)
        if (today == null || day.take(4) == today.take(4)) return short
        return if (region == Region.US) "$short, ${day.take(4)}" else "$short ${day.take(4)}"
    }

    /** `Thursday 3 December 2026`. */
    fun longDay(day: String): String = Time.date(day).format(longFormat)

    /** `3 Dec 2026`. */
    fun date(day: String): String = Time.date(day).format(dateFormat)

    /** `December 2026`, from `2026-12`. */
    fun month(month: String): String = Time.date("$month-01").format(monthFormat)

    /** A weekday's name, Sunday being 0. */
    fun weekday(weekday: Int, long: Boolean = false): String =
        Time.date("2026-01-04").plusDays(weekday.toLong()).format(DateTimeFormatter.ofPattern(if (long) "EEEE" else "EEE", locale))

    private val money = NumberFormat.getCurrencyInstance(locale).apply { currency = Currency.getInstance("GBP") }

    /** `£45.00`. */
    fun money(pence: Int): String = money.format(pence / 100.0)

    /** A whole percentage from a share of 1: `62%`. */
    fun percent(share: Double): String = "${(share * 100).roundToInt()}%"

    /** An ISO moment as a day and a time on the clinics' clock. */
    fun moment(iso: String): String {
        val at = Time.clinicTime(Instant.parse(iso))
        return "${Time.date(at.day).format(momentDate)}, ${time(at.minute)}"
    }

    companion object {
        /** A length in minutes as a person says it: `45 min`, `1 h`, `1 h 30 min`. */
        fun duration(minutes: Int): String {
            val hours = minutes / 60
            val rest = minutes % 60
            return when {
                hours == 0 -> "$rest min"
                rest == 0 -> "$hours h"
                else -> "$hours h $rest min"
            }
        }

        /** A stored phone number spaced for reading: `+44 7700 900554`. Other shapes are left alone. */
        fun phone(phone: String): String {
            val uk = Regex("^\\+44(\\d{4})(\\d{6})$").find(phone) ?: return phone
            return "+44 ${uk.groupValues[1]} ${uk.groupValues[2]}"
        }

        /** A name without its title, for a greeting: "Dr Tomas Adeyemi" is "Tomas". */
        fun firstName(name: String): String = name.split(" ").firstOrNull { it != "Dr" } ?: name
    }
}
