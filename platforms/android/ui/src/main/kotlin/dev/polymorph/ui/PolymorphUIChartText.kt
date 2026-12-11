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
//   otherwise, rounding a half away from zero as `Intl` does: £208.50 to no
//   digits is £209;
// - `currency` writes its currency as `currencyDisplay` says. `symbol` is the
//   locale's symbol ("JP¥" in British English). `code` is the ISO code. The
//   class library has no narrow symbols, so `narrowSymbol` is the symbol
//   English writes in the currency's own country, with a region prefix of two
//   or more letters taken off a lone currency sign: "¥" for the yen, "$" for
//   the Taiwan dollar, "R$" for the real. The class library has no plural
//   currency names either, so `name` writes the ISO code, where the web writes
//   "12.00 US dollars". A code or a symbol that ends in a letter is kept from
//   the digits by a no-break space, as `Intl` keeps "CHF 12.00";
// - `compact` to one fraction digit, in the short scale's thousands,
//   millions, billions and trillions, the mantissa in the locale's figures.
//   The class library has no compact notation on Android, so the four letters
//   are `Intl`'s English ones in every locale;
// - a date by its granularity: a day or a week as the locale's month and
//   day, the locale's medium date without its year; a month as its short
//   standalone name; a year as its number; a quarter in the catalog's
//   notation (`ChartMessages.quarter`), which no formatter writes. A date is
//   printed in the civil calendar, as `PolymorphUIChartMath.kt` reads it.
//
// `ChartTextTest` holds this file to the table the engine's and SwiftUI's
// formatters are held to. NumberInput writes its text in a `locale` with the
// same formatter, and reads typed text by the locale's marks (`PMNumberMarks`).

package dev.polymorph.ui

import androidx.compose.ui.text.intl.Locale
import java.math.BigDecimal
import java.math.RoundingMode
import java.text.DateFormat
import java.text.DecimalFormat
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
                (this as? DecimalFormat)?.let { mark(it, code, format.currencyDisplay) }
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
     * Writes `code` in `formatter` as `display` says, in place of the locale's
     * symbol, and keeps a mark that ends or starts in a letter from the digits
     * by a no-break space, as `Intl` does.
     */
    private fun mark(formatter: DecimalFormat, code: Currency, display: PMValueFormatCurrencyDisplay?) {
        val symbol = code.getSymbol(platform)
        val mark = when (display) {
            PMValueFormatCurrencyDisplay.Code, PMValueFormatCurrencyDisplay.Name -> code.currencyCode
            PMValueFormatCurrencyDisplay.NarrowSymbol -> narrow(code)
            PMValueFormatCurrencyDisplay.Symbol, null -> symbol
        }
        formatter.positivePrefix = prefix(formatter.positivePrefix, symbol, mark)
        formatter.negativePrefix = prefix(formatter.negativePrefix, symbol, mark)
        formatter.positiveSuffix = suffix(formatter.positiveSuffix, symbol, mark)
        formatter.negativeSuffix = suffix(formatter.negativeSuffix, symbol, mark)
    }

    /** A prefix with the symbol in it replaced by `mark`, spaced from the digits when the mark ends in a letter. */
    private fun prefix(affix: String, symbol: String, mark: String): String {
        if (!affix.endsWith(symbol)) return affix
        val written = affix.dropLast(symbol.length) + mark
        return if (mark.lastOrNull()?.isLetter() == true) written + NO_BREAK_SPACE else written
    }

    /** A suffix with the symbol in it replaced by `mark`, spaced from the digits when the mark starts with a letter. */
    private fun suffix(affix: String, symbol: String, mark: String): String {
        if (!affix.startsWith(symbol)) {
            // The locale's own space before the symbol ("1.234,50 €") stays as it is.
            val at = affix.indexOf(symbol)
            return if (at < 0) affix else affix.take(at) + mark + affix.drop(at + symbol.length)
        }
        val written = mark + affix.drop(symbol.length)
        return if (mark.firstOrNull()?.isLetter() == true) NO_BREAK_SPACE + written else written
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
        private const val NO_BREAK_SPACE = " "

        /** The language tag's start a narrow symbol is read in, before the country's two letters. */
        private const val NARROW_LANGUAGE = "en-"

        /**
         * The narrow symbol of the currency `code` names, as a chart writes it for
         * `narrowSymbol`, so a NumberInput writes the mark its charts write. A code the class
         * library does not know is its own mark.
         */
        fun narrowSymbol(code: String): String =
            runCatching { Currency.getInstance(code.uppercase()) }.getOrNull()?.let { narrow(it) } ?: code.uppercase()

        /**
         * The currency's narrow symbol: the symbol English writes in the country
         * the code's first two letters name ("en-JP" for JPY), and, when that is a
         * region prefix of two or more letters before a lone currency sign ("CN¥",
         * "NT$"), the sign alone.
         */
        private fun narrow(code: Currency): String {
            val local = code.getSymbol(Locale(NARROW_LANGUAGE + code.currencyCode.take(2)).platformLocale)
            val region = local.takeWhile { it in 'A'..'Z' }
            val sign = local.drop(region.length)
            val lone = sign.length == 1 && sign[0].category == CharCategory.CURRENCY_SYMBOL
            return if (region.length >= 2 && lone) sign else local
        }
    }
}

/**
 * How the locale a BCP 47 `tag` names writes a figure: its decimal mark, its
 * grouping mark, its minus sign, and the symbol it writes for a currency.
 * NumberInput reads typed text in its `locale` by these, so the text the field
 * wrote with this file's formatter reads back as the number it showed.
 */
internal class PMNumberMarks(tag: String) {
    private val platform = Locale(tag).platformLocale
    private val symbols = (NumberFormat.getNumberInstance(platform) as? DecimalFormat)?.decimalFormatSymbols
    val decimal: Char = symbols?.decimalSeparator ?: POINT
    val grouping: Char = symbols?.groupingSeparator ?: COMMA
    val minus: Char = symbols?.minusSign ?: HYPHEN

    /** The symbol the locale writes for the currency `code` names, or null for a code the class library does not know. */
    fun symbol(code: String): String? = runCatching { Currency.getInstance(code.uppercase()).getSymbol(platform) }.getOrNull()

    private companion object {
        const val POINT = '.'
        const val COMMA = ','
        const val HYPHEN = '-'
    }
}

/**
 * `value` as a chart with this format writes it in `locale` (a BCP 47 tag, or
 * the app's locale when null): the text the web's `ValueFormat` writes for the
 * same locale, a half rounded away from zero as `Intl` rounds it. An app that
 * writes a figure beside a chart (a Stat's value, a total) formats it here, so
 * the two agree. The `date` style writes no number: a chart formats a date
 * from its ISO string.
 */
fun PMValueFormat.string(value: Double, locale: String? = null): String =
    PMChartText(locale, PMSpecDefault.chartMessages).number(value, this)
