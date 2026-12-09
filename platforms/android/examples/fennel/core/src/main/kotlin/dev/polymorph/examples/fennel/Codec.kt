// Fennel's data as JSON, both ways: the bundled seed (`data.json.txt`), whose
// instants are minutes and whose days are days before the moment it was written,
// and the stored state, whose instants and days are ISO text.

package dev.polymorph.examples.fennel

import java.time.Duration
import java.time.Instant
import java.time.LocalDate
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.longOrNull
import kotlinx.serialization.json.put

/* Reading ----------------------------------------------------------------------- */

internal fun JsonElement?.obj(): JsonObject = this as? JsonObject ?: JsonObject(emptyMap())

internal fun JsonElement?.list(): List<JsonElement> = (this as? JsonArray) ?: emptyList()

internal fun JsonObject.text(key: String): String = (this[key] as? JsonPrimitive)?.contentOrNull ?: ""

internal fun JsonObject.textOrNull(key: String): String? = (this[key] as? JsonPrimitive)?.takeIf { it !is JsonNull }?.contentOrNull

internal fun JsonObject.number(key: String): Double = (this[key] as? JsonPrimitive)?.doubleOrNull ?: 0.0

internal fun JsonObject.int(key: String): Int = (this[key] as? JsonPrimitive)?.intOrNull ?: 0

internal fun JsonObject.long(key: String): Long? = (this[key] as? JsonPrimitive)?.longOrNull

internal fun JsonObject.flag(key: String, default: Boolean = false): Boolean = (this[key] as? JsonPrimitive)?.booleanOrNull ?: default

/**
 * How a record names its instants and days. The seed names an instant `<key>Ago` in minutes and a
 * day `<key>DaysAgo` in days, both before `now`; the stored state names them `<key>` in ISO text.
 */
internal interface Clock {
    fun instant(record: JsonObject, key: String): Instant?

    fun day(record: JsonObject, key: String): LocalDate
}

/** The seed's offsets, resolved against the moment and the day the app opens. */
internal class Offsets(private val now: Instant, private val today: LocalDate) : Clock {
    override fun instant(record: JsonObject, key: String): Instant? =
        record.long("${key}Ago")?.let { now.minus(Duration.ofMinutes(it)) }

    override fun day(record: JsonObject, key: String): LocalDate = today.minusDays(record.long("${key}DaysAgo") ?: 0)
}

/** The stored state's ISO text. */
internal object Iso : Clock {
    override fun instant(record: JsonObject, key: String): Instant? = record.textOrNull(key)?.let { runCatching { Instant.parse(it) }.getOrNull() }

    override fun day(record: JsonObject, key: String): LocalDate = runCatching { LocalDate.parse(record.text(key)) }.getOrDefault(LocalDate.EPOCH)
}

internal fun readAccount(json: JsonObject, clock: Clock): Account {
    val business = json["business"].obj()
    val setup = json["setup"].obj()
    val prefs = json["preferences"].obj()
    return Account(
        id = json.text("id"),
        name = json.text("name"),
        email = json.text("email"),
        role = json.text("role"),
        secret = json.textOrNull("secret"),
        provider = json.textOrNull("provider"),
        verified = json.flag("verified"),
        createdAt = clock.instant(json, "createdAt") ?: Instant.EPOCH,
        business = Business(
            name = business.text("name"),
            kind = BusinessKind.of(business.text("kind")) ?: BusinessKind.Freelancer,
            country = business.text("country"),
            currency = Currency.of(business.text("currency")) ?: Currency.EUR,
            terms = business.int("terms").takeIf { it > 0 } ?: 30,
        ),
        setup = Setup(step = setup.int("step"), finished = setup.flag("finished"), pendingPlan = PlanId.of(setup.textOrNull("pendingPlan"))),
        plan = PlanId.of(json.text("plan")) ?: PlanId.Free,
        period = Period.of(json.text("period")) ?: Period.Monthly,
        receipts = json["receipts"].list().map { item ->
            val receipt = item.obj()
            Receipt(
                id = receipt.text("id"),
                at = clock.instant(receipt, "at") ?: Instant.EPOCH,
                plan = PlanId.of(receipt.text("plan")) ?: PlanId.Solo,
                period = Period.of(receipt.text("period")) ?: Period.Monthly,
                amount = receipt.number("amount"),
            )
        },
        invites = json["invites"].list().mapNotNull { (it as? JsonPrimitive)?.contentOrNull },
        tour = TourState.of(json.text("tour")) ?: TourState.New,
        reminders = prefs.flag("reminders", json.flag("reminders", true)),
        weeklySummary = prefs.flag("weeklySummary", json.flag("weeklySummary", true)),
        tasksHidden = json.flag("tasksHidden"),
        clients = json["clients"].list().map { item ->
            val client = item.obj()
            Client(client.text("id"), client.text("name"), client.text("contact"), client.text("email"), client.text("city"))
        },
        invoices = json["invoices"].list().map { readInvoice(it.obj(), clock) },
    )
}

private fun readInvoice(json: JsonObject, clock: Clock): Invoice = Invoice(
    id = json.text("id"),
    number = json.text("number"),
    clientId = json.text("clientId"),
    issued = clock.day(json, "issued"),
    due = clock.day(json, "due"),
    lines = json["lines"].list().map { item ->
        val line = item.obj()
        Line(line.text("description"), line.number("quantity"), line.number("rate"))
    },
    note = json.text("note"),
    status = InvoiceStatus.of(json.text("status")) ?: InvoiceStatus.Draft,
    sentAt = clock.instant(json, "sentAt"),
    paidAt = clock.instant(json, "paidAt"),
    events = json["events"].list().mapNotNull { item ->
        val event = item.obj()
        val kind = EventKind.of(event.text("kind")) ?: return@mapNotNull null
        InvoiceEvent(clock.instant(event, "at") ?: return@mapNotNull null, kind)
    },
)

internal fun readContent(json: JsonObject): Content = Content(
    plans = json["plans"].list().map { item ->
        val plan = item.obj()
        Plan(
            id = PlanId.of(plan.text("id")) ?: PlanId.Free,
            name = plan.text("name"),
            monthly = plan.number("monthly"),
            yearly = plan.number("yearly"),
            invoiceLimit = (plan["invoiceLimit"] as? JsonPrimitive)?.intOrNull,
            seats = plan.int("seats"),
        )
    },
    comparison = json["comparison"].list().map { item ->
        val group = item.obj()
        CompareGroup(
            title = group.text("title"),
            rows = group["rows"].list().map { rowItem ->
                val row = rowItem.obj()
                val cells = row["cells"].obj()
                CompareRow(
                    feature = row.text("feature"),
                    about = row.textOrNull("about"),
                    cells = PlanId.entries.associateWith { plan ->
                        val cell = cells[plan.id] as? JsonPrimitive
                        when {
                            cell == null -> Cell(false)
                            cell.isString -> Cell(true, cell.content)
                            else -> Cell(cell.booleanOrNull == true)
                        }
                    },
                )
            },
        )
    },
    countries = json["countries"].list().map { item ->
        val country = item.obj()
        Country(country.text("code"), country.text("name"), Currency.of(country.text("currency")) ?: Currency.EUR)
    },
    features = json["features"].list().map { item ->
        val feature = item.obj()
        Feature(
            id = feature.text("id"),
            name = feature.text("name"),
            title = feature.text("title"),
            body = feature.text("body"),
            points = feature["points"].list().mapNotNull { (it as? JsonPrimitive)?.contentOrNull },
            picture = feature.text("picture"),
        )
    },
    quotes = json["quotes"].list().map { item ->
        val quote = item.obj()
        Quote(quote.text("id"), quote.text("text"), quote.text("person"), quote.text("role"))
    },
    faqs = json["faqs"].list().map { item ->
        val faq = item.obj()
        Faq(faq.text("id"), faq.text("question"), faq.text("answer"))
    },
    figures = json["numbers"].list().map { item ->
        val figure = item.obj()
        Figure(figure.text("label"), figure.text("value"), figure.text("description"))
    },
)

/* The stored state ---------------------------------------------------------------- */

object Codec {
    private val json = Json { prettyPrint = false }

    const val VERSION = 1

    fun encode(stored: Stored): String = json.encodeToString(JsonElement.serializer(), storedJson(stored))

    /** The stored state, or null when the text is not one this version wrote. */
    fun decode(text: String): Stored? = runCatching {
        val root = json.parseToJsonElement(text).jsonObject
        if (root.int("version") != VERSION) return null
        val look = root["look"].obj()
        val pending = root["pending"] as? JsonObject
        Stored(
            accounts = root["accounts"]!!.jsonArray.map { readAccount(it.obj(), Iso) },
            session = root.textOrNull("session"),
            pending = pending?.let {
                Pending(
                    purpose = if (it.text("purpose") == "reset") Purpose.Reset else Purpose.Verify,
                    accountId = it.text("accountId"),
                    code = it.text("code"),
                    sentAt = Iso.instant(it, "sentAt") ?: Instant.EPOCH,
                )
            },
            look = Look(
                pairing = look.textOrNull("pairing") ?: Look.DEFAULT_PAIRING,
                mode = ModeChoice.entries.firstOrNull { it.name == look.text("mode") } ?: ModeChoice.System,
                density = Density.entries.firstOrNull { it.name == look.text("density") } ?: Density.System,
            ),
            period = Period.of(root.text("period")) ?: Period.Yearly,
        )
    }.getOrNull()

    private fun storedJson(stored: Stored): JsonObject = buildJsonObject {
        put("version", VERSION)
        put("accounts", buildJsonArray { stored.accounts.forEach { add(accountJson(it)) } })
        put("session", stored.session)
        put(
            "pending",
            stored.pending?.let {
                buildJsonObject {
                    put("purpose", if (it.purpose == Purpose.Reset) "reset" else "verify")
                    put("accountId", it.accountId)
                    put("code", it.code)
                    put("sentAt", it.sentAt.toString())
                }
            } ?: JsonNull,
        )
        put(
            "look",
            buildJsonObject {
                put("pairing", stored.look.pairing)
                put("mode", stored.look.mode.name)
                put("density", stored.look.density.name)
            },
        )
        put("period", stored.period.id)
    }

    private fun accountJson(account: Account): JsonObject = buildJsonObject {
        put("id", account.id)
        put("name", account.name)
        put("email", account.email)
        put("role", account.role)
        put("secret", account.secret)
        put("provider", account.provider)
        put("verified", account.verified)
        put("createdAt", account.createdAt.toString())
        put(
            "business",
            buildJsonObject {
                put("name", account.business.name)
                put("kind", account.business.kind.id)
                put("country", account.business.country)
                put("currency", account.business.currency.code)
                put("terms", account.business.terms)
            },
        )
        put(
            "setup",
            buildJsonObject {
                put("step", account.setup.step)
                put("finished", account.setup.finished)
                put("pendingPlan", account.setup.pendingPlan?.id)
            },
        )
        put("plan", account.plan.id)
        put("period", account.period.id)
        put(
            "receipts",
            buildJsonArray {
                account.receipts.forEach {
                    add(
                        buildJsonObject {
                            put("id", it.id)
                            put("at", it.at.toString())
                            put("plan", it.plan.id)
                            put("period", it.period.id)
                            put("amount", it.amount)
                        },
                    )
                }
            },
        )
        put("invites", buildJsonArray { account.invites.forEach { add(JsonPrimitive(it)) } })
        put("tour", account.tour.id)
        put("reminders", account.reminders)
        put("weeklySummary", account.weeklySummary)
        put("tasksHidden", account.tasksHidden)
        put(
            "clients",
            buildJsonArray {
                account.clients.forEach {
                    add(
                        buildJsonObject {
                            put("id", it.id)
                            put("name", it.name)
                            put("contact", it.contact)
                            put("email", it.email)
                            put("city", it.city)
                        },
                    )
                }
            },
        )
        put("invoices", buildJsonArray { account.invoices.forEach { add(invoiceJson(it)) } })
    }

    private fun invoiceJson(invoice: Invoice): JsonObject = buildJsonObject {
        put("id", invoice.id)
        put("number", invoice.number)
        put("clientId", invoice.clientId)
        put("issued", invoice.issued.toString())
        put("due", invoice.due.toString())
        put(
            "lines",
            buildJsonArray {
                invoice.lines.forEach {
                    add(
                        buildJsonObject {
                            put("description", it.description)
                            put("quantity", it.quantity)
                            put("rate", it.rate)
                        },
                    )
                }
            },
        )
        put("note", invoice.note)
        put("status", invoice.status.id)
        put("sentAt", invoice.sentAt?.toString())
        put("paidAt", invoice.paidAt?.toString())
        put(
            "events",
            buildJsonArray {
                invoice.events.forEach {
                    add(
                        buildJsonObject {
                            put("at", it.at.toString())
                            put("kind", it.kind.id)
                        },
                    )
                }
            },
        )
    }
}
