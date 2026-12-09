// The seed and the state file. Both are JSON read and written as trees, so no compiler plugin is
// needed. The seed's days are distances from the day the app is seeded; the state file's days are
// whole days, as the state holds them.

package dev.polymorph.examples.plumbline

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put

private fun JsonObject.text(name: String): String = this[name]?.jsonPrimitive?.contentOrNull ?: ""
private fun JsonObject.textOrNull(name: String): String? = (this[name] as? JsonPrimitive)?.contentOrNull
private fun JsonObject.int(name: String): Int = this[name]?.jsonPrimitive?.intOrNull ?: 0
private fun JsonObject.intOrNull(name: String): Int? = (this[name] as? JsonPrimitive)?.intOrNull
private fun JsonObject.number(name: String): Double = this[name]?.jsonPrimitive?.doubleOrNull ?: 0.0
private fun JsonObject.list(name: String): List<JsonObject> = (this[name] as? JsonArray)?.map { it.jsonObject }.orEmpty()

private inline fun <reified T> JsonObject.keyed(name: String, default: T): T where T : Enum<T>, T : Keyed =
    keyOf<T>(textOrNull(name)) ?: default

/** Reads records; `shift` is added to every day, which turns the seed's distances into days. */
private class Reader(private val shift: Int) {
    private fun day(value: Int) = value + shift
    private fun dayOrNull(value: Int?) = value?.let(::day)

    fun person(o: JsonObject) = Person(
        id = o.text("id"),
        name = o.text("name"),
        title = o.text("title"),
        role = o.keyed("role", Role.Rep),
        region = o.keyed("region", Region.NA),
        quota = o.number("quota"),
    )

    fun account(o: JsonObject) = Account(
        id = o.text("id"),
        name = o.text("name"),
        industry = o.text("industry"),
        region = o.keyed("region", Region.NA),
        city = o.text("city"),
        employees = o.int("employees"),
        ownerId = o.text("ownerId"),
        since = day(o.int("since")),
    )

    fun contact(o: JsonObject) = Contact(o.text("id"), o.text("accountId"), o.text("name"), o.text("title"), o.text("email"))

    fun deal(o: JsonObject) = Deal(
        id = o.text("id"),
        name = o.text("name"),
        accountId = o.text("accountId"),
        ownerId = o.text("ownerId"),
        value = o.number("value"),
        stage = o.keyed("stage", Stage.Lead),
        forecast = o.keyed("forecast", Forecast.Pipeline),
        created = day(o.int("created")),
        close = day(o.int("close")),
        source = o.keyed("source", Source.Inbound),
        nextStep = o.text("nextStep"),
        nextStepDay = dayOrNull(o.intOrNull("nextStepDay")),
        contactIds = (o["contactIds"] as? JsonArray)?.map { it.jsonPrimitive.content }.orEmpty(),
        lostReason = keyOf<LostReason>(o.textOrNull("lostReason")),
        history = o.list("history").map { StageChange(it.keyed("stage", Stage.Lead), day(it.int("day"))) },
    )

    fun activity(o: JsonObject) = Activity(
        id = o.text("id"),
        dealId = o.text("dealId"),
        day = day(o.int("day")),
        kind = o.keyed("kind", ActivityKind.Note),
        text = o.text("text"),
        byId = o.text("byId"),
    )
}

object Seed {
    private val text: String by lazy {
        val stream = Seed::class.java.getResourceAsStream("/plumbline/seed.json.txt") ?: error("plumbline: the seed is missing")
        stream.bufferedReader().use { it.readText() }
    }

    private val tree: JsonObject by lazy { Json.parseToJsonElement(text).jsonObject }

    /** The demo's data with every day set from `today`, and nobody signed in. */
    fun state(today: Int): AppState {
        val read = Reader(today)
        return AppState(
            seedDay = today,
            people = tree.list("people").map(read::person),
            accounts = tree.list("accounts").map(read::account),
            contacts = tree.list("contacts").map(read::contact),
            deals = tree.list("deals").map(read::deal),
            activities = tree.list("activities").map(read::activity),
        )
    }
}

/** The state file: everything the app keeps across a relaunch. */
object StateFile {
    private const val VERSION = 1
    private val json = Json { prettyPrint = false }

    fun write(state: AppState): String {
        val tree = buildJsonObject {
            put("version", VERSION)
            put("seedDay", state.seedDay)
            put("accountId", state.accountId)
            put("serial", state.serial)
            put("people", JsonArray(state.people.map(::person)))
            put("accounts", JsonArray(state.accounts.map(::account)))
            put("contacts", JsonArray(state.contacts.map(::contact)))
            put("deals", JsonArray(state.deals.map(::deal)))
            put("activities", JsonArray(state.activities.map(::activity)))
            put("settings", settings(state.settings))
            put("period", period(state.period))
            put("pipeline", pipeline(state.pipeline))
            put("forecast", state.forecast.key)
        }
        return json.encodeToString(JsonObject.serializer(), tree)
    }

    /** The state a file holds, or `null` when it is from another version or cannot be read. */
    fun read(text: String): AppState? = runCatching {
        val o = Json.parseToJsonElement(text).jsonObject
        if (o.int("version") != VERSION) return null
        val read = Reader(0)
        val settings = o["settings"]?.jsonObject
        val period = o["period"]?.jsonObject
        val pipeline = o["pipeline"]?.jsonObject
        AppState(
            seedDay = o.int("seedDay"),
            accountId = o.textOrNull("accountId"),
            serial = o.int("serial"),
            people = o.list("people").map(read::person),
            accounts = o.list("accounts").map(read::account),
            contacts = o.list("contacts").map(read::contact),
            deals = o.list("deals").map(read::deal),
            activities = o.list("activities").map(read::activity),
            settings = settings?.let(::settings) ?: Settings(),
            period = period?.let(::period) ?: Period(),
            pipeline = pipeline?.let(::pipeline) ?: PipelineView(),
            forecast = o.keyed("forecast", ForecastQuarter.This),
        )
    }.getOrNull()

    private fun person(p: Person) = buildJsonObject {
        put("id", p.id); put("name", p.name); put("title", p.title); put("role", p.role.key); put("region", p.region.key); put("quota", p.quota)
    }

    private fun account(a: Account) = buildJsonObject {
        put("id", a.id); put("name", a.name); put("industry", a.industry); put("region", a.region.key)
        put("city", a.city); put("employees", a.employees); put("ownerId", a.ownerId); put("since", a.since)
    }

    private fun contact(c: Contact) = buildJsonObject {
        put("id", c.id); put("accountId", c.accountId); put("name", c.name); put("title", c.title); put("email", c.email)
    }

    private fun deal(d: Deal) = buildJsonObject {
        put("id", d.id); put("name", d.name); put("accountId", d.accountId); put("ownerId", d.ownerId)
        put("value", d.value); put("stage", d.stage.key); put("forecast", d.forecast.key)
        put("created", d.created); put("close", d.close); put("source", d.source.key)
        put("nextStep", d.nextStep); put("nextStepDay", d.nextStepDay)
        put("contactIds", JsonArray(d.contactIds.map(::JsonPrimitive)))
        put("lostReason", d.lostReason?.key)
        put("history", JsonArray(d.history.map { buildJsonObject { put("stage", it.stage.key); put("day", it.day) } }))
    }

    private fun activity(v: Activity) = buildJsonObject {
        put("id", v.id); put("dealId", v.dealId); put("day", v.day); put("kind", v.kind.key); put("text", v.text); put("byId", v.byId)
    }

    private fun settings(s: Settings) = buildJsonObject {
        put("mode", s.mode.key); put("pairing", s.pairing); put("density", s.density.key)
        put("load", s.load.key); put("fiscalStart", s.fiscalStart); put("stalledDays", s.stalledDays)
    }

    private fun settings(o: JsonObject) = Settings(
        mode = o.keyed("mode", ModeChoice.System),
        pairing = o.textOrNull("pairing") ?: Settings.DEFAULT_PAIRING,
        density = o.keyed("density", Density.System),
        load = o.keyed("load", LoadSpeed.Normal),
        fiscalStart = o.int("fiscalStart"),
        stalledDays = o.intOrNull("stalledDays") ?: 14,
    )

    private fun period(p: Period) = buildJsonObject {
        put("preset", p.preset.key)
        put("start", p.custom?.start)
        put("end", p.custom?.end)
        put("compare", p.compare)
    }

    private fun period(o: JsonObject): Period {
        val start = o.intOrNull("start")
        val end = o.intOrNull("end")
        return Period(
            preset = o.keyed("preset", Preset.Quarter),
            custom = if (start != null && end != null) DayRange(start, end) else null,
            compare = (o["compare"] as? JsonPrimitive)?.contentOrNull != "false",
        )
    }

    private fun pipeline(p: PipelineView) = buildJsonObject {
        put("layout", p.layout.key); put("query", p.query); put("ownerId", p.ownerId); put("region", p.region?.key)
        put("closing", p.closing.key); put("health", p.health.key); put("stage", p.stage.key)
    }

    private fun pipeline(o: JsonObject) = PipelineView(
        layout = o.keyed("layout", PipelineLayout.Board),
        query = o.text("query"),
        ownerId = o.textOrNull("ownerId"),
        region = keyOf<Region>(o.textOrNull("region")),
        closing = o.keyed("closing", Closing.Any),
        health = o.keyed("health", Health.Any),
        stage = o.keyed("stage", Stage.Lead),
    )
}
