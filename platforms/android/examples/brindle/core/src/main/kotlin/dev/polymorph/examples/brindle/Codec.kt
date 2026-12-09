// The wiki's JSON, read and written. The bundled seed (`brindle/data.json.txt`,
// written by `seed.mjs`) gives each instant as whole minutes before the moment
// the app opens (`atAgo`) and a day of joining as days before it
// (`joinedDaysAgo`); the stored state gives instants as ISO text (`at`), so a
// relaunch keeps every instant where the person left it. One reader takes both.

package dev.polymorph.examples.brindle

import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.longOrNull
import kotlinx.serialization.json.put

object Codec {
    val json = Json { ignoreUnknownKeys = true }

    /** Instants: `keyAgo` in minutes before `now`, or `key` as ISO text. */
    class Clock(val now: Instant, val zone: ZoneId) {
        val today: LocalDate get() = now.atZone(zone).toLocalDate()

        fun instant(o: JsonObject, key: String): Instant? {
            (o["${key}Ago"] as? JsonPrimitive)?.longOrNull?.let { return now.minusSeconds(it * 60) }
            return o.text(key)?.let { runCatching { Instant.parse(it) }.getOrNull() }
        }

        fun need(o: JsonObject, key: String): Instant = instant(o, key) ?: now
    }

    fun JsonObject.text(key: String): String? = (this[key] as? JsonPrimitive)?.takeIf { it !is JsonNull }?.contentOrNull

    private fun JsonObject.need(key: String): String = text(key) ?: ""

    private fun JsonObject.objects(key: String): List<JsonObject> = (this[key] as? JsonArray)?.mapNotNull { it as? JsonObject } ?: emptyList()

    private fun JsonObject.strings(key: String): List<String> = (this[key] as? JsonArray)?.mapNotNull { it.jsonPrimitive.contentOrNull } ?: emptyList()

    private fun JsonObject.doc(key: String): JsonObject = this[key] as? JsonObject ?: Doc.EMPTY

    private fun JsonObject.flag(key: String, fallback: Boolean): Boolean = (this[key] as? JsonPrimitive)?.booleanOrNull ?: fallback

    /* Reading ------------------------------------------------------------------- */

    fun person(o: JsonObject, clock: Clock): Person = Person(
        id = o.need("id"),
        name = o.need("name"),
        role = o.need("role"),
        team = o.need("team"),
        place = o.need("place"),
        bio = o.need("bio"),
        joined = (o["joinedDaysAgo"] as? JsonPrimitive)?.longOrNull?.let { clock.today.minusDays(it) }
            ?: o.text("joined")?.let(LocalDate::parse) ?: clock.today,
    )

    fun space(o: JsonObject) = Space(o.need("id"), o.need("name"), o.need("summary"), o.need("icon"))

    fun source(o: JsonObject) = Source(o.need("id"), o.need("title"), o.need("origin"), o.need("snippet"), o.text("href"))

    fun version(o: JsonObject, clock: Clock) = Version(
        number = (o["number"] as? JsonPrimitive)?.intOrNull ?: 1,
        by = o.need("by"),
        at = clock.need(o, "at"),
        note = o.need("note"),
        title = o.need("title"),
        body = o.doc("body"),
    )

    fun page(o: JsonObject, clock: Clock) = Page(
        id = o.need("id"),
        spaceId = o.need("spaceId"),
        parentId = o.text("parentId"),
        order = (o["order"] as? JsonPrimitive)?.intOrNull ?: 0,
        title = o.need("title"),
        body = o.doc("body"),
        sources = o.objects("sources").map(::source),
        versions = o.objects("versions").map { version(it, clock) },
        createdBy = o.need("createdBy"),
        createdAt = clock.need(o, "createdAt"),
        updatedBy = o.need("updatedBy"),
        updatedAt = clock.need(o, "updatedAt"),
        reviewedAt = clock.need(o, "reviewedAt"),
        archivedAt = clock.instant(o, "archivedAt"),
        flaky = o.flag("flaky", false),
    )

    fun comment(o: JsonObject, clock: Clock) = Comment(o.need("id"), o.need("by"), clock.need(o, "at"), o.doc("body"), o.flag("edited", false))

    fun thread(o: JsonObject, clock: Clock) = Thread(
        id = o.need("id"),
        pageId = o.need("pageId"),
        quote = o.need("quote"),
        resolvedBy = o.text("resolvedBy"),
        resolvedAt = clock.instant(o, "resolvedAt"),
        comments = o.objects("comments").map { comment(it, clock) },
    )

    fun template(o: JsonObject) = Template(o.need("id"), o.need("name"), o.need("summary"), o.need("icon"), o.strings("outline"), o.need("title"), o.doc("body"))

    /** A draft: a stored one holds its text; a seeded one holds a document, turned into text here. */
    fun draft(o: JsonObject, clock: Clock): Draft {
        val sources = o.objects("sources").map(::source)
        return Draft(
            title = o.need("title"),
            text = o.text("text") ?: Markup.text(o.doc("body"), sources),
            sources = sources,
            savedAt = clock.need(o, "savedAt"),
            spaceId = o.text("spaceId"),
            parentId = o.text("parentId"),
        )
    }

    fun prefs(o: JsonObject?): Prefs {
        if (o == null) return Prefs()
        val defaults = Prefs()
        return Prefs(
            density = Density.entries.firstOrNull { it.name == o.text("density") },
            textSize = TextSize.entries.firstOrNull { it.name == o.text("textSize") } ?: defaults.textSize,
            showContents = o.flag("showContents", defaults.showContents),
            showResolved = o.flag("showResolved", defaults.showResolved),
            startPage = StartPage.entries.firstOrNull { it.name == o.text("startPage") } ?: defaults.startPage,
            homeSpace = o.text("homeSpace") ?: defaults.homeSpace,
            followOnEdit = o.flag("followOnEdit", defaults.followOnEdit),
            followOnComment = o.flag("followOnComment", defaults.followOnComment),
            reviewMonths = (o["reviewMonths"] as? JsonPrimitive)?.intOrNull?.takeIf { it in Prefs.REVIEW_MONTHS } ?: defaults.reviewMonths,
        )
    }

    /** An account. The web seed's preferences name only the home space this app reads. */
    fun account(o: JsonObject, clock: Clock): Account {
        val seeded = o["preferences"] as? JsonObject
        return Account(
            personId = o.need("personId"),
            starred = o.strings("starred"),
            following = o.strings("following"),
            drafts = (o["drafts"] as? JsonObject)?.mapValues { draft(it.value.jsonObject, clock) } ?: emptyMap(),
            recentSearches = o.strings("recentSearches"),
            prefs = if (seeded != null) Prefs(homeSpace = seeded.text("homeSpace") ?: Prefs().homeSpace) else prefs(o["prefs"] as? JsonObject),
        )
    }

    /** The bundled seed, resolved against `now` in `zone`. */
    fun seed(text: String, now: Instant, zone: ZoneId): Seed {
        val root = json.parseToJsonElement(text).jsonObject
        val clock = Clock(now, zone)
        val people = root.objects("people").map { person(it, clock) }
        return Seed(
            now = now,
            today = clock.today,
            people = people,
            spaces = root.objects("spaces").map(::space),
            pages = root.objects("pages").map { page(it, clock) },
            threads = root.objects("threads").map { thread(it, clock) },
            templates = root.objects("templates").map(::template),
            accounts = root.objects("accounts").map { account(it, clock) },
            accountIds = root.strings("accountIds"),
        )
    }

    /* Writing ------------------------------------------------------------------- */

    private fun strings(items: List<String>): JsonArray = JsonArray(items.map(::JsonPrimitive))

    fun write(p: Person): JsonObject = buildJsonObject {
        put("id", p.id)
        put("name", p.name)
        put("role", p.role)
        put("team", p.team)
        put("place", p.place)
        put("bio", p.bio)
        put("joined", p.joined.toString())
    }

    fun write(s: Source): JsonObject = buildJsonObject {
        put("id", s.id)
        put("title", s.title)
        put("origin", s.origin)
        put("snippet", s.snippet)
        put("href", s.href)
    }

    fun write(v: Version): JsonObject = buildJsonObject {
        put("number", v.number)
        put("by", v.by)
        put("at", v.at.toString())
        put("note", v.note)
        put("title", v.title)
        put("body", v.body)
    }

    fun write(p: Page): JsonObject = buildJsonObject {
        put("id", p.id)
        put("spaceId", p.spaceId)
        put("parentId", p.parentId)
        put("order", p.order)
        put("title", p.title)
        put("body", p.body)
        put("sources", JsonArray(p.sources.map(::write)))
        put("versions", JsonArray(p.versions.map(::write)))
        put("createdBy", p.createdBy)
        put("createdAt", p.createdAt.toString())
        put("updatedBy", p.updatedBy)
        put("updatedAt", p.updatedAt.toString())
        put("reviewedAt", p.reviewedAt.toString())
        put("archivedAt", p.archivedAt?.toString())
        put("flaky", p.flaky)
    }

    fun write(c: Comment): JsonObject = buildJsonObject {
        put("id", c.id)
        put("by", c.by)
        put("at", c.at.toString())
        put("body", c.body)
        put("edited", c.edited)
    }

    fun write(t: Thread): JsonObject = buildJsonObject {
        put("id", t.id)
        put("pageId", t.pageId)
        put("quote", t.quote)
        put("resolvedBy", t.resolvedBy)
        put("resolvedAt", t.resolvedAt?.toString())
        put("comments", JsonArray(t.comments.map(::write)))
    }

    fun write(t: Template): JsonObject = buildJsonObject {
        put("id", t.id)
        put("name", t.name)
        put("summary", t.summary)
        put("icon", t.icon)
        put("outline", strings(t.outline))
        put("title", t.title)
        put("body", t.body)
    }

    fun write(d: Draft): JsonObject = buildJsonObject {
        put("title", d.title)
        put("text", d.text)
        put("sources", JsonArray(d.sources.map(::write)))
        put("savedAt", d.savedAt.toString())
        put("spaceId", d.spaceId)
        put("parentId", d.parentId)
    }

    fun write(p: Prefs): JsonObject = buildJsonObject {
        put("density", p.density?.name)
        put("textSize", p.textSize.name)
        put("showContents", p.showContents)
        put("showResolved", p.showResolved)
        put("startPage", p.startPage.name)
        put("homeSpace", p.homeSpace)
        put("followOnEdit", p.followOnEdit)
        put("followOnComment", p.followOnComment)
        put("reviewMonths", p.reviewMonths)
    }

    fun write(a: Account): JsonObject = buildJsonObject {
        put("personId", a.personId)
        put("starred", strings(a.starred))
        put("following", strings(a.following))
        put("drafts", JsonObject(a.drafts.mapValues { write(it.value) }))
        put("recentSearches", strings(a.recentSearches))
        put("prefs", write(a.prefs))
    }
}
