// How the workspace writes numbers, money and dates. Settings changes each. It is the web's
// `format.ts`, written with the platform's number and date formats in place of `Intl`.

package dev.polymorph.examples.tidemark

import java.math.RoundingMode
import java.text.DecimalFormatSymbols
import java.text.NumberFormat
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.math.abs
import kotlin.math.round

data class Zone(
    val key: String,
    val label: String,
    /** Minutes ahead of UTC. The demo's zones keep one offset all year. */
    val offset: Int,
)

data class Preferences(
    val weekStart: WeekStart = WeekStart.Monday,
    val currency: Currency = Currency.USD,
    val locale: NumberLocale = NumberLocale.EnUS,
    val zone: String = "utc",
)

/** How a chart writes the numbers on its axis and in its readout, as the chart members take it. */
data class ChartFormat(
    val style: Style,
    /** The ISO code, for `Currency`. */
    val currency: String? = null,
    val maximumFractionDigits: Int? = null,
) {
    enum class Style { Percent, Currency, Decimal, Compact }
}

object Formats {
    val ZONES = listOf(
        Zone("utc", "UTC", 0),
        Zone("bogota", "Bogotá (UTC−5)", -300),
        Zone("lagos", "Lagos (UTC+1)", 60),
        Zone("kolkata", "Kolkata (UTC+5:30)", 330),
        Zone("tokyo", "Tokyo (UTC+9)", 540),
        Zone("brisbane", "Brisbane (UTC+10)", 600),
    )

    /** What one US dollar is in each currency. Fixed: the demo calls no exchange. */
    fun rate(currency: Currency): Double = when (currency) {
        Currency.USD -> 1.0
        Currency.EUR -> 0.92
        Currency.GBP -> 0.79
        Currency.JPY -> 151.0
    }

    fun zoneOffset(zone: String): Int = ZONES.firstOrNull { it.key == zone }?.offset ?: 0

    fun javaLocale(locale: NumberLocale): Locale = Locale.forLanguageTag(locale.value)
}

private const val DASH = "–"

/** A workspace's way of writing values. */
class Format(val preferences: Preferences) {
    val locale: NumberLocale = preferences.locale
    val currency: Currency = preferences.currency

    /** Multiplies a US dollar amount into the workspace's currency. */
    val rate: Double = Formats.rate(currency)

    private val javaLocale = Formats.javaLocale(locale)
    private val symbols = DecimalFormatSymbols.getInstance(javaLocale)

    private fun number(min: Int, max: Int): NumberFormat = NumberFormat.getNumberInstance(javaLocale).apply {
        minimumFractionDigits = min
        maximumFractionDigits = max
        roundingMode = RoundingMode.HALF_UP
    }

    private val whole = number(0, 0)
    private val decimal = number(2, 2)
    private val oneDigit = number(0, 1)
    private val money = NumberFormat.getCurrencyInstance(javaLocale).apply {
        this.currency = java.util.Currency.getInstance(this@Format.currency.value)
        minimumFractionDigits = 0
        maximumFractionDigits = 0
        roundingMode = RoundingMode.HALF_UP
    }

    /** What the currency format writes around a number: `$` before, or ` €` after. */
    private val moneyAround: Pair<String, String> = money.format(7).let { sample ->
        val at = sample.indexOf('7')
        sample.substring(0, at) to sample.substring(at + 1)
    }

    private fun percentOf(digits: Int): NumberFormat = NumberFormat.getPercentInstance(javaLocale).apply {
        minimumFractionDigits = 0
        maximumFractionDigits = digits
        roundingMode = RoundingMode.HALF_UP
    }

    /** A number in the locale's short form: `148.6K`, `1,3 Mio.`, `1.5L`. */
    private fun compact(value: Double): String {
        val size = abs(value)
        val steps: List<Pair<Double, String>> = when (locale) {
            NumberLocale.EnUS, NumberLocale.EnGB -> listOf(1e12 to "T", 1e9 to "B", 1e6 to "M", 1e3 to "K")
            NumberLocale.EnIN -> listOf(1e7 to "Cr", 1e5 to "L", 1e3 to "K")
            NumberLocale.DeDE -> listOf(1e9 to " Mrd.", 1e6 to " Mio.")
            NumberLocale.FrFR -> listOf(1e9 to " Md", 1e6 to " M", 1e3 to " k")
        }
        for ((scale, suffix) in steps) {
            if (size >= scale) {
                // The figure rounds to one digit after the point, then to whole numbers from 100 up.
                val scaled = value / scale
                val text = if (abs(scaled) >= 100) whole.format(scaled) else oneDigit.format(scaled)
                return text + suffix
            }
        }
        return whole.format(value)
    }

    // A number that rounds to nothing is written without a sign: `-0.00` reads as a mistake.
    private fun fraction(value: Double): String {
        val rounded = round(value * 100) / 100
        return decimal.format(if (rounded == 0.0) 0.0 else rounded)
    }

    /** A share from 0 to 1 as a percentage. */
    fun percent(ratio: Double?, digits: Int = 1): String = if (ratio == null) DASH else percentOf(digits).format(ratio)

    /** A value in its unit, in full. Null reads as a dash. */
    fun value(value: Double?, unit: ValueUnit): String = when {
        value == null -> DASH
        unit == ValueUnit.Percent -> percent(value)
        unit == ValueUnit.Money -> money.format(value)
        unit == ValueUnit.Decimal -> fraction(value)
        else -> whole.format(value)
    }

    /** A value in its unit, short enough for a stat: `148.6K`. */
    fun short(value: Double?, unit: ValueUnit): String = when {
        value == null -> DASH
        unit == ValueUnit.Percent -> percent(value)
        unit == ValueUnit.Money ->
            if (abs(value) < 10_000) money.format(value)
            else (if (value < 0) symbols.minusSign.toString() else "") + moneyAround.first + compact(abs(value)) + moneyAround.second
        unit == ValueUnit.Decimal -> fraction(value)
        else -> if (abs(value) < 10_000) whole.format(value) else compact(value)
    }

    /** A change as a signed percentage, `+12.4%`. A change that rounds to nothing has no sign. */
    fun change(ratio: Double): String {
        val text = percentOf(1).format(abs(ratio))
        val zero = percentOf(1).format(0.0)
        return when {
            text == zero -> text
            ratio > 0 -> "+$text"
            else -> "${symbols.minusSign}$text"
        }
    }

    private fun pattern(full: Boolean, year: Boolean): String = when (locale) {
        NumberLocale.EnUS -> if (full) "MMM d, yyyy" else if (year) "MMM yyyy" else "MMM d"
        NumberLocale.DeDE -> if (full) "d. MMM yyyy" else if (year) "MMM yyyy" else "d. MMM"
        else -> if (full) "d MMM yyyy" else if (year) "MMM yyyy" else "d MMM"
    }

    private val fullDate = DateTimeFormatter.ofPattern(pattern(full = true, year = true), javaLocale)
    private val shortDate = DateTimeFormatter.ofPattern(pattern(full = false, year = false), javaLocale)
    private val monthDate = DateTimeFormatter.ofPattern(pattern(full = false, year = true), javaLocale)

    private fun at(day: Int): LocalDate = LocalDate.ofEpochDay(day.toLong())

    /** A day in words: `4 Aug 2026`. */
    fun day(day: Int): String = fullDate.format(at(day))

    /** A day and its month, without the year: `4 Aug`. */
    fun shortDay(day: Int): String = shortDate.format(at(day))

    /** A bucket by its first day: a day, `Week of 3 Aug`, or `Aug 2026`. */
    fun bucket(day: Int, grain: Grain): String = when (grain) {
        Grain.Month -> monthDate.format(at(day))
        Grain.Week -> Words.Report.weekOf(shortDate.format(at(day)))
        Grain.Day -> fullDate.format(at(day))
    }

    /** A range of days in words. */
    fun range(start: Int, end: Int): String = "${day(start)} to ${day(end)}"

    /** The chart format for a unit. */
    fun chart(unit: ValueUnit): ChartFormat = when (unit) {
        ValueUnit.Percent -> ChartFormat(ChartFormat.Style.Percent, maximumFractionDigits = 0)
        ValueUnit.Money -> ChartFormat(ChartFormat.Style.Currency, currency = currency.value, maximumFractionDigits = 0)
        ValueUnit.Decimal -> ChartFormat(ChartFormat.Style.Decimal, maximumFractionDigits = 2)
        else -> ChartFormat(ChartFormat.Style.Compact)
    }
}

fun makeFormat(preferences: Preferences): Format = Format(preferences)
