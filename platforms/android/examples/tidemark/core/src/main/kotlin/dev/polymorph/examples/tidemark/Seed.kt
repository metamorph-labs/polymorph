// What a new workspace holds: the reports the growth team has saved over the last year, their
// folders, the dashboard's pins, the segments, and the dates the team has annotated. The records
// are the web's (`state/seed.ts`), written to `tidemark/seed.json.txt` by `tools/seed.mjs`, with
// every date counted back from the day the data is seeded.

package dev.polymorph.examples.tidemark

import dev.polymorph.examples.tidemark.Codec.int
import dev.polymorph.examples.tidemark.Codec.objects
import dev.polymorph.examples.tidemark.Codec.text
import dev.polymorph.examples.tidemark.Codec.texts
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonObject

object Seed {
    private val tables: JsonObject by lazy {
        val text = Seed::class.java.getResourceAsStream("/tidemark/seed.json.txt")!!.bufferedReader().use { it.readText() }
        Json.parseToJsonElement(text).jsonObject
    }

    val folders: List<Folder> by lazy { tables.objects("folders").mapNotNull(Codec::folder) }
    val segments: List<Segment> by lazy { tables.objects("segments").mapNotNull(Codec::segment) }

    fun seedState(now: Long): AppState {
        val seedDay = Time.dayOfMs(now)
        val reports = tables.objects("specs").mapNotNull { spec ->
            val kind = keyOf<ReportKind>(spec.text("kind")) ?: return@mapNotNull null
            var def = Codec.overlay(Reports.blank(kind, seedDay - 1), spec["over"] as? JsonObject ?: JsonObject(emptyMap()))
                ?: return@mapNotNull null
            if (def is RetentionDef && def.from.isEmpty()) {
                def = def.copy(from = Time.isoOfDay(Time.addMonths(seedDay - 1, -3)).substring(0, 7))
            }
            SavedReport(
                id = spec.text("id")!!,
                name = spec.text("name")!!,
                description = spec.text("description") ?: "",
                folderId = spec.text("folderId"),
                tags = spec.texts("tags"),
                def = def,
                ownerId = spec.text("owner") ?: "noor",
                createdAt = now - (spec.int("made") ?: 0) * DAY_MS,
                updatedAt = now - (spec.int("changed") ?: 0) * DAY_MS,
            )
        }
        val annotations = tables.objects("annotations").map {
            Annotation(
                id = it.text("id")!!,
                date = Time.isoOfDay(seedDay - it.int("ago")!!),
                label = it.text("label")!!,
                kind = keyOf<AnnotationKind>(it.text("kind")) ?: AnnotationKind.Note,
            )
        }
        val home = tables["home"] as? JsonObject
        val goals = tables["goals"] as? JsonObject
        return AppState(
            version = STATE_VERSION,
            seededAt = now,
            accountId = null,
            reports = reports,
            folders = folders,
            pins = tables.objects("pins").mapNotNull(Codec::pin),
            segments = segments,
            annotations = annotations,
            drafts = emptyMap(),
            drill = null,
            home = Home(keyOf<Preset>(home?.text("range")) ?: Preset.D30, home?.text("segmentId")),
            goals = Goals(goals?.int("signups") ?: 420, (goals?.get("activationRate") as? kotlinx.serialization.json.JsonPrimitive)?.content?.toDoubleOrNull() ?: 0.7),
            settings = Settings(),
            serial = tables.int("serial") ?: 100,
        )
    }
}
