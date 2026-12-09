// The bundled seed (`fennel/data.json.txt`, written by `seed.mjs` from the web
// app's), resolved against the moment the app opens: Marta Osei's account with
// eighteen months of invoices, and the content the welcome and the plans show.

package dev.polymorph.examples.fennel

import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonObject

class Seed(val demo: Account, val demoPassword: String, val content: Content) {
    /** The document a first launch starts from: Marta's account, nobody signed in. */
    fun stored(look: Look = Look()): Stored = Stored(accounts = listOf(demo), session = null, pending = null, look = look)
}

object Seeds {
    const val DEMO_ID = "acct-marta"

    private val text: String by lazy {
        val stream = Seeds::class.java.getResourceAsStream("/fennel/data.json.txt") ?: error("fennel/data.json.txt is not bundled")
        stream.bufferedReader().use { it.readText() }
    }

    fun bundled(now: Instant, zone: ZoneId = ZoneId.systemDefault()): Seed {
        val root = Json.parseToJsonElement(text).jsonObject
        val demo = root["demo"].obj()
        val today = LocalDate.ofInstant(now, zone)
        val account = readAccount(demo["account"] as? JsonObject ?: JsonObject(emptyMap()), Offsets(now, today))
        return Seed(demo = renumbered(account), demoPassword = demo.text("password"), content = readContent(root))
    }

    /**
     * The invoices numbered again by the year each was issued in, in the order of issue, so a
     * number's year is its invoice's year whenever the seed is opened. Receipts take their day as
     * their reference, as the web's do.
     */
    private fun renumbered(account: Account): Account {
        val runs = mutableMapOf<Int, Int>()
        val invoices = account.invoices.sortedWith(compareBy({ it.issued }, { it.number })).map { invoice ->
            val year = invoice.issued.year
            val run = (runs[year] ?: 0) + 1
            runs[year] = run
            invoice.copy(number = Invoices.number(year, run))
        }
        val zone = ZoneId.of("UTC")
        return account.copy(
            invoices = invoices,
            receipts = account.receipts.map { it.copy(id = "rc-${LocalDate.ofInstant(it.at, zone)}") },
        )
    }
}
