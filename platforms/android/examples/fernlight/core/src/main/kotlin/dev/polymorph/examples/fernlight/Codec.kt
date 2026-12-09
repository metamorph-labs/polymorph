// The studio's JSON, read and written. The bundled seed (`fernlight/data.json.txt`,
// written by `seed.mjs`) gives each instant as whole minutes before the moment the
// app opens (`atAgo`, negative for one after it) and a day of joining as days
// before it (`joinedDaysAgo`); the stored state gives instants as ISO text (`at`),
// so a relaunch keeps every instant where the person left it. One reader takes both.

package dev.polymorph.examples.fernlight

import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonObjectBuilder
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.jsonObject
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

    private fun JsonObject.strings(key: String): List<String> =
        (this[key] as? JsonArray)?.mapNotNull { (it as? JsonPrimitive)?.contentOrNull } ?: emptyList()

    private fun JsonObject.number(key: String): Double = (this[key] as? JsonPrimitive)?.doubleOrNull ?: 0.0

    private fun JsonObject.int(key: String, fallback: Int = 0): Int = (this[key] as? JsonPrimitive)?.intOrNull ?: fallback

    private fun JsonObject.long(key: String): Long = (this[key] as? JsonPrimitive)?.longOrNull ?: 0L

    private fun JsonObject.flag(key: String, fallback: Boolean): Boolean = (this[key] as? JsonPrimitive)?.booleanOrNull ?: fallback

    /* Reading ------------------------------------------------------------------- */

    fun person(o: JsonObject, clock: Clock) = Person(
        id = o.need("id"),
        name = o.need("name"),
        role = o.need("role"),
        bio = o.need("bio"),
        joined = (o["joinedDaysAgo"] as? JsonPrimitive)?.longOrNull?.let { clock.today.minusDays(it) }
            ?: o.text("joined")?.let(LocalDate::parse) ?: clock.today,
    )

    fun source(o: JsonObject?): Source = when (o?.text("kind")) {
        "art" -> Source.Art(o.need("key"))
        "stored", "blob" -> Source.Stored(o.need("id"))
        else -> Source.Missing
    }

    fun version(o: JsonObject, clock: Clock) = Version(
        id = o.need("id"),
        source = source(o["source"] as? JsonObject),
        width = o.int("width"),
        height = o.int("height"),
        bytes = o.long("bytes"),
        type = o.need("type"),
        palette = o.strings("palette"),
        at = clock.need(o, "at"),
        by = o.need("by"),
        note = o.need("note"),
    )

    fun picture(o: JsonObject, clock: Clock) = Picture(
        id = o.need("id"),
        name = o.need("name"),
        alt = o.need("alt"),
        albumId = o.text("albumId"),
        tags = o.strings("tags"),
        starred = o.flag("starred", false),
        addedBy = o.need("addedBy"),
        addedAt = clock.need(o, "addedAt"),
        takenAt = clock.need(o, "takenAt"),
        deletedAt = clock.instant(o, "deletedAt"),
        versions = o.objects("versions").map { version(it, clock) },
    )

    fun album(o: JsonObject, clock: Clock) = Album(
        id = o.need("id"),
        name = o.need("name"),
        description = o.need("description"),
        accent = o.need("accent"),
        coverId = o.text("coverId"),
        createdBy = o.need("createdBy"),
        createdAt = clock.need(o, "createdAt"),
    )

    fun sound(o: JsonObject?): Sound = when (o?.text("kind")) {
        "stored", "blob" -> Sound.Stored(o.need("id"), o.number("seconds"), o.long("bytes"))
        else -> Sound.Synth(o?.long("seed") ?: 0L, o?.number("seconds") ?: 0.0)
    }

    fun take(o: JsonObject, clock: Clock) = Take(
        id = o.need("id"),
        name = o.need("name"),
        by = o.need("by"),
        at = clock.need(o, "at"),
        sound = sound(o["sound"] as? JsonObject),
        trim = (o["trim"] as? JsonObject)?.let { Trim(it.number("start"), it.number("end")) },
    )

    fun episode(o: JsonObject, clock: Clock) = Episode(
        id = o.need("id"),
        number = o.int("number"),
        title = o.need("title"),
        summary = o.need("summary"),
        state = EpisodeState.of(o.need("state")),
        publishAt = clock.instant(o, "publishAt"),
        publishedAt = clock.instant(o, "publishedAt"),
        hostId = o.need("hostId"),
        guests = o.strings("guests"),
        coverId = o.text("coverId"),
        audioTakeId = o.text("audioTakeId"),
        chapters = o.objects("chapters").map { Chapter(it.need("id"), it.need("title"), it.number("start"), it.number("duration")) },
        notes = o["notes"] as? JsonObject ?: Notes.EMPTY,
        transcript = o.objects("transcript").map { Line(it.need("id"), it.need("speaker"), it.number("start"), it.number("end"), it.need("text")) },
        takes = o.objects("takes").map { take(it, clock) },
        files = o.objects("files").map { Attachment(it.need("id"), it.need("name"), it.long("bytes")) },
        done = o.strings("done").mapNotNull(Step::of).toSet(),
        updatedAt = clock.need(o, "updatedAt"),
        plays = o.int("plays"),
    )

    fun preferences(o: JsonObject?): Preferences {
        val base = Preferences()
        if (o == null) return base
        return Preferences(
            density = Density.of(o.text("density") ?: base.density.id),
            ratio = Ratio.of(o.text("ratio") ?: base.ratio.id),
            exportSize = o.int("exportSize", base.exportSize),
            maxMegabytes = o.int("maxMegabytes", base.maxMegabytes),
            pageSize = o.int("pageSize", base.pageSize),
            follow = o.flag("follow", base.follow),
            confirmDelete = o.flag("confirmDelete", base.confirmDelete),
        )
    }

    fun activity(o: JsonObject, clock: Clock) = Activity(
        id = o.need("id"),
        at = clock.need(o, "at"),
        by = o.need("by"),
        verb = Verb.of(o.need("verb")),
        subject = o.need("subject"),
        href = o.text("href"),
    )

    private fun accounts(o: JsonObject): Map<String, Preferences> =
        o.objects("accounts").associate { it.need("personId") to preferences(it["preferences"] as? JsonObject) }

    fun seed(text: String, now: Instant, zone: ZoneId): Seed {
        val o = json.parseToJsonElement(text).jsonObject
        val clock = Clock(now, zone)
        val show = o["show"] as? JsonObject
        return Seed(
            show = Show(show?.need("name") ?: "", show?.need("tagline") ?: ""),
            defaultAccent = o.need("defaultAccent"),
            lostPicture = o.need("lostPicture"),
            flakyEpisode = o.need("flakyEpisode"),
            people = o.objects("people").map { person(it, clock) },
            pictures = o.objects("pictures").map { picture(it, clock) },
            albums = o.objects("albums").map { album(it, clock) },
            episodes = o.objects("episodes").map { episode(it, clock) },
            preferences = accounts(o),
            activity = o.objects("activity").map { activity(it, clock) },
        )
    }

    /** The stored state, or null when the text is not one. */
    fun state(text: String, now: Instant, zone: ZoneId): StudioState? = runCatching {
        val o = json.parseToJsonElement(text).jsonObject
        val clock = Clock(now, zone)
        val look = o["look"] as? JsonObject
        StudioState(
            me = o.text("me"),
            look = Look(
                pairing = look?.text("pairing") ?: Look.DEFAULT_PAIRING,
                mode = ModeChoice.entries.firstOrNull { it.name == look?.text("mode") } ?: ModeChoice.System,
            ),
            people = o.objects("people").map { person(it, clock) },
            pictures = o.objects("pictures").map { picture(it, clock) },
            albums = o.objects("albums").map { album(it, clock) },
            episodes = o.objects("episodes").map { episode(it, clock) },
            preferences = accounts(o),
            activity = o.objects("activity").map { activity(it, clock) },
        )
    }.getOrNull()

    /* Writing ------------------------------------------------------------------- */

    private fun JsonObjectBuilder.instant(key: String, value: Instant?) {
        if (value == null) put(key, JsonNull) else put(key, value.toString())
    }

    private fun strings(list: Iterable<String>): JsonArray = buildJsonArray { list.forEach { add(JsonPrimitive(it)) } }

    private fun sourceJson(source: Source): JsonObject = buildJsonObject {
        when (source) {
            is Source.Art -> {
                put("kind", "art")
                put("key", source.key)
            }
            is Source.Stored -> {
                put("kind", "stored")
                put("id", source.id)
            }
            Source.Missing -> put("kind", "missing")
        }
    }

    private fun soundJson(sound: Sound): JsonObject = buildJsonObject {
        when (sound) {
            is Sound.Synth -> {
                put("kind", "synth")
                put("seed", sound.seed)
                put("seconds", sound.seconds)
            }
            is Sound.Stored -> {
                put("kind", "stored")
                put("id", sound.id)
                put("seconds", sound.seconds)
                put("bytes", sound.bytes)
            }
        }
    }

    private fun versionJson(v: Version): JsonObject = buildJsonObject {
        put("id", v.id)
        put("source", sourceJson(v.source))
        put("width", v.width)
        put("height", v.height)
        put("bytes", v.bytes)
        put("type", v.type)
        put("palette", strings(v.palette))
        instant("at", v.at)
        put("by", v.by)
        put("note", v.note)
    }

    private fun pictureJson(p: Picture): JsonObject = buildJsonObject {
        put("id", p.id)
        put("name", p.name)
        put("alt", p.alt)
        put("albumId", p.albumId)
        put("tags", strings(p.tags))
        put("starred", p.starred)
        put("addedBy", p.addedBy)
        instant("addedAt", p.addedAt)
        instant("takenAt", p.takenAt)
        instant("deletedAt", p.deletedAt)
        put("versions", JsonArray(p.versions.map(::versionJson)))
    }

    private fun albumJson(a: Album): JsonObject = buildJsonObject {
        put("id", a.id)
        put("name", a.name)
        put("description", a.description)
        put("accent", a.accent)
        put("coverId", a.coverId)
        put("createdBy", a.createdBy)
        instant("createdAt", a.createdAt)
    }

    private fun episodeJson(e: Episode): JsonObject = buildJsonObject {
        put("id", e.id)
        put("number", e.number)
        put("title", e.title)
        put("summary", e.summary)
        put("state", e.state.id)
        instant("publishAt", e.publishAt)
        instant("publishedAt", e.publishedAt)
        put("hostId", e.hostId)
        put("guests", strings(e.guests))
        put("coverId", e.coverId)
        put("audioTakeId", e.audioTakeId)
        put(
            "chapters",
            JsonArray(
                e.chapters.map {
                    buildJsonObject {
                        put("id", it.id)
                        put("title", it.title)
                        put("start", it.start)
                        put("duration", it.duration)
                    }
                },
            ),
        )
        put("notes", e.notes)
        put(
            "transcript",
            JsonArray(
                e.transcript.map {
                    buildJsonObject {
                        put("id", it.id)
                        put("speaker", it.speaker)
                        put("start", it.start)
                        put("end", it.end)
                        put("text", it.text)
                    }
                },
            ),
        )
        put(
            "takes",
            JsonArray(
                e.takes.map { t ->
                    buildJsonObject {
                        put("id", t.id)
                        put("name", t.name)
                        put("by", t.by)
                        instant("at", t.at)
                        put("sound", soundJson(t.sound))
                        if (t.trim == null) {
                            put("trim", JsonNull)
                        } else {
                            put(
                                "trim",
                                buildJsonObject {
                                    put("start", t.trim.start)
                                    put("end", t.trim.end)
                                },
                            )
                        }
                    }
                },
            ),
        )
        put(
            "files",
            JsonArray(
                e.files.map {
                    buildJsonObject {
                        put("id", it.id)
                        put("name", it.name)
                        put("bytes", it.bytes)
                    }
                },
            ),
        )
        put("done", strings(Step.entries.filter { it in e.done }.map { it.id }))
        instant("updatedAt", e.updatedAt)
        put("plays", e.plays)
    }

    private fun preferencesJson(p: Preferences): JsonObject = buildJsonObject {
        put("density", p.density.id)
        put("ratio", p.ratio.id)
        put("exportSize", p.exportSize)
        put("maxMegabytes", p.maxMegabytes)
        put("pageSize", p.pageSize)
        put("follow", p.follow)
        put("confirmDelete", p.confirmDelete)
    }

    fun write(state: StudioState): String {
        val o: JsonElement = buildJsonObject {
            put("me", state.me)
            put(
                "look",
                buildJsonObject {
                    put("pairing", state.look.pairing)
                    put("mode", state.look.mode.name)
                },
            )
            put(
                "people",
                JsonArray(
                    state.people.map {
                        buildJsonObject {
                            put("id", it.id)
                            put("name", it.name)
                            put("role", it.role)
                            put("bio", it.bio)
                            put("joined", it.joined.toString())
                        }
                    },
                ),
            )
            put("pictures", JsonArray(state.pictures.map(::pictureJson)))
            put("albums", JsonArray(state.albums.map(::albumJson)))
            put("episodes", JsonArray(state.episodes.map(::episodeJson)))
            put(
                "accounts",
                JsonArray(
                    state.preferences.map { (id, prefs) ->
                        buildJsonObject {
                            put("personId", id)
                            put("preferences", preferencesJson(prefs))
                        }
                    },
                ),
            )
            put(
                "activity",
                JsonArray(
                    state.activity.map {
                        buildJsonObject {
                            put("id", it.id)
                            instant("at", it.at)
                            put("by", it.by)
                            put("verb", it.verb.id)
                            put("subject", it.subject)
                            put("href", it.href)
                        }
                    },
                ),
            )
        }
        return json.encodeToString(JsonElement.serializer(), o)
    }
}
