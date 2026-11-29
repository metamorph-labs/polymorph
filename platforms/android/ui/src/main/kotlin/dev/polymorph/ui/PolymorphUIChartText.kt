// Every string a chart prints goes through one formatter, so the axis, the
// readout, the spoken reading and the twin agree (the engine's `format.ts`).
// Numbers and dates are the locale's: a `locale` prop's, else the app's.
//
// Compose's common code has no number or date formatter, and both of the
// module's targets run on Java's class library, so this file formats with it
// (`java.text`, the classes `KOTLIN_MEMBER_IMPORTS` admits here), as
// `Intl.NumberFormat` and `Intl.DateTimeFormat` format the web's:
//
// - `decimal` to three fraction digits, `percent` (of a ratio) to none and
//   `currency` the currency's own, unless `maximumFractionDigits` says
//   otherwise, rounding a half away from zero as `Intl` does;
// - `compact` to one fraction digit, in the short scale's thousands,
//   millions, billions and trillions, the mantissa in the locale's figures.
//   The class library has no compact notation on Android, so the four letters
//   are `Intl`'s English ones in every locale;
// - a date by its granularity: a day or a week as the locale's month and
//   day, the locale's medium date without its year; a month as its short
//   standalone name; a year as its number; a quarter in the catalog's
//   notation (`ChartMessages.quarter`), which no formatter writes. A date is
//   printed in the civil calendar, as `PolymorphUIChartMath.kt` reads it.

package dev.polymorph.ui

import androidx.compose.ui.text.intl.Locale
import java.math.BigDecimal
import java.math.RoundingMode
import java.text.DateFormat
import java.text.NumberFormat
import java.text.SimpleDateFormat
import java.util.Currency
import java.util.Date
import java.util.TimeZone
import kotlin.math.abs
import kotlin.math.floor
import kotlin.math.log10
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow

/** A chart's formatter: the locale's numbers and dates, and the catalog's quarter. */
internal class PMChartText(locale: String?, val messages: PMChartMessages) : PMChartFormat {
    private val platform = (locale?.let { Locale(it) } ?: Locale.current).platformLocale
    private val numbers = mutableMapOf<PMValueFormat?, NumberFormat>()
    private val dates = mutableMapOf<PMDateGranularity, DateFormat>()

    override fun number(value: Double, format: PMValueFormat?): String {
        if (!value.isFinite()) return ""
        if (format?.style == PMValueFormatStyle.Compact) return compact(value, format.maximumFractionDigits)
        // The exact value the double holds, as `Intl` rounds it: the class library would round
        // its shortest decimal form, so -0.0005 would be "-0" where the web prints "-0.001".
        return numbers.getOrPut(format) { numberFormat(format) }.format(BigDecimal(value))
    }

    override fun date(time: Double, granularity: PMDateGranularity): String {
        if (granularity == PMDateGranularity.Quarter) return messages.quarter(PMChartTime.quarter(time).toDouble())
        return dates.getOrPut(granularity) { dateFormat(granularity) }.format(Date(time.toLong()))
    }

    private fun numberFormat(format: PMValueFormat?): NumberFormat {
        val digits = format?.maximumFractionDigits?.let { max(0, it.toInt()) }
        val formatter = when (format?.style) {
            PMValueFormatStyle.Percent -> NumberFormat.getPercentInstance(platform).apply {
                minimumFractionDigits = 0
                maximumFractionDigits = digits ?: 0
            }
            PMValueFormatStyle.Currency -> NumberFormat.getCurrencyInstance(platform).apply {
                val code = Currency.getInstance(format.currency?.uppercase() ?: DEFAULT_CURRENCY)
                currency = code
                val own = max(0, code.defaultFractionDigits)
                maximumFractionDigits = digits ?: own
                minimumFractionDigits = min(own, digits ?: own)
            }
            else -> NumberFormat.getNumberInstance(platform).apply {
                minimumFractionDigits = 0
                maximumFractionDigits = digits ?: DECIMAL_DIGITS
            }
        }
        formatter.roundingMode = RoundingMode.HALF_UP
        return formatter
    }

    /**
     * `Intl`'s compact notation: the value in the largest of thousands,
     * millions, billions and trillions it reaches, rounded to `digits`
     * fraction digits (one by default), moving up a step when the rounding
     * reaches a thousand of the step.
     */
    private fun compact(value: Double, maximumFractionDigits: Double?): String {
        val digits = max(0, maximumFractionDigits?.toInt() ?: COMPACT_DIGITS)
        val plain = PMValueFormat(maximumFractionDigits = digits.toDouble()).let { numbers.getOrPut(it) { numberFormat(it) } }
        var step = if (abs(value) < THOUSAND) 0 else min(COMPACT_SUFFIXES.size - 1, floor(log10(abs(value)) / 3).toInt())
        var scaled = round(value / THOUSAND.pow(step), digits)
        if (abs(scaled) >= THOUSAND && step < COMPACT_SUFFIXES.size - 1) {
            step += 1
            scaled = round(value / THOUSAND.pow(step), digits)
        }
        return plain.format(BigDecimal(scaled)) + COMPACT_SUFFIXES[step]
    }

    /** `value` to `digits` fraction digits, a half away from zero, from the exact value the double holds. */
    private fun round(value: Double, digits: Int): Double =
        BigDecimal(value).setScale(digits, RoundingMode.HALF_UP).toDouble()

    private fun dateFormat(granularity: PMDateGranularity): DateFormat {
        val pattern = when (granularity) {
            PMDateGranularity.Month -> MONTH_PATTERN
            PMDateGranularity.Year -> YEAR_PATTERN
            else -> monthDay()
        }
        return SimpleDateFormat(pattern, platform).apply { timeZone = TimeZone.getTimeZone(UTC) }
    }

    /**
     * The locale's month and day, from its medium date with the year and the
     * separators that join it taken out: "MMM d, y" is "MMM d", "d MMM y" is
     * "d MMM".
     */
    private fun monthDay(): String {
        val medium = (DateFormat.getDateInstance(DateFormat.MEDIUM, platform) as? SimpleDateFormat)?.toPattern()
            ?: return FALLBACK_MONTH_DAY
        val stripped = medium
            .replace(Regex("""[\s,./\-]*y+[\s,./\-年]*"""), " ")
            .trim()
            .trim(',', '/', '-', '.')
            .trim()
        return stripped.ifEmpty { FALLBACK_MONTH_DAY }
    }

    companion object {
        /** The currency a `currency` format names none of, as the web defaults it. */
        const val DEFAULT_CURRENCY = "USD"
        private const val DECIMAL_DIGITS = 3
        private const val COMPACT_DIGITS = 1
        private const val THOUSAND = 1000.0
        private val COMPACT_SUFFIXES = listOf("", "K", "M", "B", "T")
        private const val MONTH_PATTERN = "LLL"
        private const val YEAR_PATTERN = "y"
        private const val FALLBACK_MONTH_DAY = "MMM d"
        private const val UTC = "UTC"
    }
}
