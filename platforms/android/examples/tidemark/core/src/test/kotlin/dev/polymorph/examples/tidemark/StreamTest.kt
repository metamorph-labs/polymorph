package dev.polymorph.examples.tidemark

import java.security.MessageDigest
import kotlin.math.abs
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.boolean
import kotlinx.serialization.json.double
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.int
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive

/**
 * Holds the Kotlin port to the web's engine. `web-stream.json.txt` is the web's stream on one day,
 * written by `tools/seed.mjs` as one line per record, hashed, with a few numbers and reports run by
 * the web's own modules; the same lines and numbers are made here.
 */
class StreamTest {
    private val web: JsonObject = Json.parseToJsonElement(
        javaClass.getResourceAsStream("/tidemark/web-stream.json.txt")!!.bufferedReader().readText(),
    ).jsonObject

    private fun hash(lines: List<String>): String =
        MessageDigest.getInstance("SHA-256").digest(lines.joinToString("\n").toByteArray())
            .joinToString("") { "%02x".format(it) }

    private fun accountLine(a: Account) = listOf(
        a.id, a.name, a.country, a.channel, a.device, a.seats, a.signupMinute, a.activatedMinute ?: "", a.plan, a.mrr, a.churned,
    ).joinToString("|")

    private fun eventLine(e: Event) = listOf(e.t, e.a, e.type, e.plan, e.device, e.feature, e.amount, e.fromPlan, e.prev).joinToString("|")

    private val context = testContext(segments = Seed.segments, annotations = Seed.seedState(NOW).annotations)

    @Test
    fun theSeedDayIsTheWebs() {
        assertEquals(web.getValue("seedDay").jsonPrimitive.int, SEED_DAY)
    }

    @Test
    fun theAccountsAreTheWebs() {
        val accounts = web.getValue("accounts").jsonObject
        assertEquals(web.getValue("firstAccount").jsonPrimitive.content, accountLine(testData.accounts[0]))
        assertEquals(accounts.getValue("count").jsonPrimitive.int, testData.accounts.size)
        assertEquals(accounts.getValue("sha256").jsonPrimitive.content, hash(testData.accounts.map(::accountLine)))
    }

    @Test
    fun theEventsAreTheWebs() {
        val events = web.getValue("events").jsonObject
        val lines = (0 until testData.events.size).map { eventLine(testData.events[it]) }
        assertEquals(events.getValue("first").jsonArray.map { it.jsonPrimitive.content }, lines.take(3))
        assertEquals(events.getValue("count").jsonPrimitive.int, lines.size)
        assertEquals(events.getValue("sha256").jsonPrimitive.content, hash(lines))
    }

    private fun close(expected: Double?, actual: Double?, what: String) {
        if (expected == null || actual == null) {
            assertEquals(expected, actual, what)
            return
        }
        assertTrue(abs(expected - actual) <= 1e-6 * maxOf(1.0, abs(expected)), "$what: expected $expected, got $actual")
    }

    @Test
    fun theTotalsAndASeriesAreTheWebs() {
        val month = Scope(DayRange(testData.lastDay - 29, testData.lastDay))
        close(web.getValue("signups30").jsonPrimitive.double, Query.total(context, MeasureKey.Signups, month), "signups")
        close(web.getValue("mrr30").jsonPrimitive.double, Query.total(context, MeasureKey.Mrr, month), "mrr")
        val quarter = Scope(DayRange(testData.lastDay - 89, testData.lastDay))
        val series = Query.series(context, quarter, MeasureKey.Signups, Grain.Week, Dim.Channel)
        val groups = web.getValue("channelWeeks").jsonArray.map { it.jsonObject }
        assertEquals(groups.map { it.getValue("key").jsonPrimitive.content }, series.groups.map { it.key })
        groups.zip(series.groups).forEach { (expected, actual) ->
            val values = expected.getValue("values").jsonArray.map { it.jsonPrimitive.doubleOrNull }
            assertEquals(values, actual.values, actual.key)
        }
    }

    @Test
    fun theSegmentsHoldTheWebsAccounts() {
        for (entry in web.getValue("segmentSizes").jsonArray.map { it.jsonObject }) {
            val segment = Seed.segments.first { it.id == entry.getValue("id").jsonPrimitive.content }
            assertEquals(
                entry.getValue("size").jsonPrimitive.int,
                Query.accountsMatching(testData, segment.match, segment.rules).cardinality(),
                segment.id,
            )
        }
    }

    @Test
    fun theReportsAreTheWebs() {
        val state = Seed.seedState(NOW)
        for ((id, expected) in web.getValue("reports").jsonObject) {
            val result = Reports.run(state.report(id)!!.def, context)
            assertEquals(expected.jsonObject.getValue("empty").jsonPrimitive.boolean, result.empty, id)
            val rows = expected.jsonObject.getValue("cells").jsonArray
            assertEquals(rows.size, result.table.rows.size, "$id rows")
            rows.zip(result.table.rows).forEachIndexed { index, (want, row) ->
                val cells = result.table.columns.map { row.cells[it.key] }
                (want as JsonArray).zip(cells).forEach { (cell, got) ->
                    when {
                        cell is JsonNull -> assertEquals(null, got, "$id row $index")
                        (cell as JsonPrimitive).isString -> assertEquals(cell.content, got, "$id row $index")
                        else -> close(cell.double, got as Double?, "$id row $index")
                    }
                }
            }
        }
    }
}
