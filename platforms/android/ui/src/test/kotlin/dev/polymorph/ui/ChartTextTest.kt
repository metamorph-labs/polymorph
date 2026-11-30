package dev.polymorph.ui

import kotlin.test.Test
import kotlin.test.assertEquals

/**
 * A `PMValueFormat` writes what the web's `ValueFormat` writes for the same
 * value and locale. The table is the one `packages/engine/src/charts/charts.test.ts`
 * holds the engine to and `ChartTextTests.swift` holds SwiftUI's charts to: a
 * half rounds away from zero, as `Intl` rounds it, and `currencyDisplay` picks
 * the currency's mark. `PMValueFormat.string` is the formatter the charts print
 * with.
 */
class ChartTextTest {
    @Test
    fun aFormatWritesWhatTheWebWritesForTheSameLocale() {
        val table = listOf(
            Row(208.5, PMValueFormat(style = PMValueFormatStyle.Currency, currency = "GBP", maximumFractionDigits = 0.0), "en-GB", "£209"),
            Row(2.5, PMValueFormat(maximumFractionDigits = 0.0), "en-US", "3"),
            Row(0.125, PMValueFormat(style = PMValueFormatStyle.Percent), "en-US", "13%"),
            Row(1234.5, PMValueFormat(style = PMValueFormatStyle.Currency, currency = "USD"), "en-US", "$1,234.50"),
            Row(158_460.0, PMValueFormat(style = PMValueFormatStyle.Currency, currency = "JPY"), "en-GB", "JP¥158,460"),
            Row(
                158_460.0,
                PMValueFormat(style = PMValueFormatStyle.Currency, currency = "JPY", currencyDisplay = PMValueFormatCurrencyDisplay.NarrowSymbol),
                "en-GB",
                "¥158,460",
            ),
            Row(1_240_000.0, PMValueFormat(style = PMValueFormatStyle.Compact), "en-US", "1.2M"),
        )
        for ((value, format, locale, text) in table) {
            assertEquals(text, format.string(value, locale), "$value")
        }
    }

    /**
     * The table's one row Android does not write as the web does. The class
     * library on both of the module's targets has no plural currency names, so
     * `name` writes the ISO code, kept from the digits by a no-break space as
     * `code` is, where the web and SwiftUI write "12.00 US dollars".
     */
    @Test
    fun aCurrencyNameIsWrittenAsItsCode() {
        val format = PMValueFormat(style = PMValueFormatStyle.Currency, currency = "USD", currencyDisplay = PMValueFormatCurrencyDisplay.Name)
        assertEquals("USD 12.00", format.string(12.0, "en-US"))
    }

    /** A chart prints a number through the same formatter an app calls. */
    @Test
    fun aChartPrintsWhatTheFormatWrites() {
        val format = PMValueFormat(style = PMValueFormatStyle.Currency, currency = "GBP", maximumFractionDigits = 0.0)
        assertEquals(format.string(208.5, "en-GB"), PMChartText("en-GB", PMSpecDefault.chartMessages).number(208.5, format))
    }

    private data class Row(val value: Double, val format: PMValueFormat, val locale: String, val text: String)
}
