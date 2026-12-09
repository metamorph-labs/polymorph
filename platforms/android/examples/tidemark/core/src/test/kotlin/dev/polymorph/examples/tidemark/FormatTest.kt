package dev.polymorph.examples.tidemark

import kotlin.test.Test
import kotlin.test.assertEquals

class FormatTest {
    private val us = makeFormat(Preferences())

    @Test
    fun valuesAreWrittenInTheirUnit() {
        assertEquals("1,204", us.value(1204.0, ValueUnit.Count))
        assertEquals("12.5%", us.value(0.125, ValueUnit.Percent))
        assertEquals("$148,600", us.value(148_600.0, ValueUnit.Money))
        assertEquals("0.00", us.value(-0.001, ValueUnit.Decimal))
        assertEquals("–", us.value(null, ValueUnit.Count))
        assertEquals("148.6K", us.short(148_600.0, ValueUnit.Count))
        assertEquals("$148.6K", us.short(148_600.0, ValueUnit.Money))
        assertEquals("+12.4%", us.change(0.124))
        assertEquals("0%", us.change(0.00001))
    }

    @Test
    fun datesFollowTheLocale() {
        val day = Time.dayOfIso("2026-08-04")!!
        assertEquals("Aug 4, 2026", us.day(day))
        assertEquals("4 Aug 2026", makeFormat(Preferences(locale = NumberLocale.EnGB)).day(day))
        assertEquals("Week of Aug 4", us.bucket(day, Grain.Week))
        assertEquals("Aug 2026", us.bucket(day, Grain.Month))
    }

    @Test
    fun otherLocalesGroupTheirOwnWay() {
        val german = makeFormat(Preferences(locale = NumberLocale.DeDE, currency = Currency.EUR))
        assertEquals("1.250.000", german.value(1_250_000.0, ValueUnit.Count))
        assertEquals("1,3 Mio.", german.short(1_250_000.0, ValueUnit.Count))
    }
}
