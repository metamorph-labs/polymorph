// Prices are held in pounds and shown in the person's currency at the fixed
// rates `data.json` gives.

package dev.polymorph.examples.outbound

import java.text.DecimalFormat
import java.text.DecimalFormatSymbols
import java.util.Locale
import kotlin.math.roundToLong

object Money {
    /** The currencies' symbols. `data.json` names each currency and gives it none. */
    private val symbols = mapOf("GBP" to "£", "EUR" to "€", "USD" to "$", "JPY" to "¥")

    fun convert(amountGBP: Double, currency: Currency): Double = amountGBP * currency.perGBP

    /**
     * An amount in pounds written in `currency`, rounded to a whole unit and grouped in
     * thousands: `£118`, `€138`, `¥22,420`. An amount below zero leads with a minus sign.
     */
    fun format(amountGBP: Double, currency: Currency): String {
        val whole = convert(amountGBP, currency).roundToLong()
        val digits = DecimalFormat("#,##0", DecimalFormatSymbols(Locale.UK)).format(kotlin.math.abs(whole))
        val symbol = symbols[currency.code] ?: "${currency.code} "
        return (if (whole < 0) "−" else "") + symbol + digits
    }
}
