// How Plumbline writes money, shares and days (`apps/sales/src/format.ts`). Corvane sells in US
// dollars, so the formats are fixed to US English, as the web's are.

package dev.polymorph.examples.plumbline

import java.text.NumberFormat
import java.time.format.DateTimeFormatter
import java.util.Currency
import java.util.Locale
import kotlin.math.abs
import kotlin.math.roundToLong

object Format {
    const val LOCALE = "en-US"
    private const val DASH = "–"
    private val locale: Locale = Locale.US

    private val whole: NumberFormat = NumberFormat.getCurrencyInstance(locale).apply {
        currency = Currency.getInstance("USD")
        maximumFractionDigits = 0
    }
    private val count: NumberFormat = NumberFormat.getIntegerInstance(locale)
    private val long = DateTimeFormatter.ofPattern("MMM d, yyyy", locale)
    private val short = DateTimeFormatter.ofPattern("MMM d", locale)
    private val month = DateTimeFormatter.ofPattern("MMMM yyyy", locale)
    private val monthShort = DateTimeFormatter.ofPattern("MMM", locale)

    /** Money in full: `$48,500`. */
    fun money(value: Double?): String = if (value == null) DASH else whole.format(value)

    /** Money short enough for a stat: `$1.2M`. */
    fun short(value: Double?): String {
        if (value == null) return DASH
        val size = abs(value)
        val sign = if (value < 0) "-" else ""
        fun one(number: Double, unit: String): String {
            val rounded = (number * 10).roundToLong() / 10.0
            val text = if (rounded % 1.0 == 0.0) rounded.toLong().toString() else rounded.toString()
            return "$sign$$text$unit"
        }
        return when {
            size >= 1e9 -> one(size / 1e9, "B")
            size >= 1e6 -> one(size / 1e6, "M")
            size >= 1e3 -> one(size / 1e3, "K")
            else -> "$sign$${size.roundToLong()}"
        }
    }

    fun count(value: Int): String = count.format(value)

    /** A share from 0 to 1: `42%`. */
    fun percent(ratio: Double?, fine: Boolean = false): String {
        if (ratio == null) return DASH
        val scaled = ratio * 100
        return if (fine) "${(scaled * 10).roundToLong() / 10.0}%".replace(".0%", "%") else "${scaled.roundToLong()}%"
    }

    /** A day with its year: `Dec 4, 2026`. */
    fun day(day: Int?): String = if (day == null) DASH else long.format(Days.date(day))

    /** `Dec 4`. */
    fun dayShort(day: Int): String = short.format(Days.date(day))

    fun month(day: Int): String = month.format(Days.date(day))

    /** A month's short name: `Oct`. */
    fun monthShort(day: Int): String = monthShort.format(Days.date(day))

    /** A range of days: `Oct 1 – Dec 31, 2026`. */
    fun range(range: DayRange): String {
        val start = Days.date(range.start)
        val end = Days.date(range.end)
        return if (start.year == end.year) "${short.format(start)} – ${long.format(end)}" else "${long.format(start)} – ${long.format(end)}"
    }
}
