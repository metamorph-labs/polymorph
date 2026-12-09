// The workspace's records as JSON trees, in the shape the web app stores them, so the seed and the
// state file read the same way. A record that does not read is dropped, never guessed at.

package dev.polymorph.examples.tidemark

import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.longOrNull
import kotlinx.serialization.json.put

object Codec {
    /* Reading ------------------------------------------------------------- */

    fun JsonObject.text(key: String): String? = (get(key) as? JsonPrimitive)?.takeIf { it.isString }?.content

    fun JsonObject.int(key: String): Int? = (get(key) as? JsonPrimitive)?.intOrNull

    fun JsonObject.long(key: String): Long? = (get(key) as? JsonPrimitive)?.longOrNull

    fun JsonObject.double(key: String): Double? = (get(key) as? JsonPrimitive)?.doubleOrNull

    fun JsonObject.flag(key: String): Boolean? = (get(key) as? JsonPrimitive)?.booleanOrNull

    fun JsonObject.objects(key: String): List<JsonObject> = (get(key) as? JsonArray)?.mapNotNull { it as? JsonObject } ?: emptyList()

    fun JsonObject.texts(key: String): List<String> =
        (get(key) as? JsonArray)?.mapNotNull { (it as? JsonPrimitive)?.takeIf { p -> p.isString }?.content } ?: emptyList()

    private fun str(value: String?): JsonElement = if (value == null) JsonNull else JsonPrimitive(value)

    private fun strings(values: List<String>) = JsonArray(values.map(::JsonPrimitive))

    /* Pieces -------------------------------------------------------------- */

    fun range(value: RangeChoice): JsonObject = when (value) {
        is RangeChoice.Of -> buildJsonObject { put("preset", value.preset.value) }
        is RangeChoice.Dates -> buildJsonObject {
            put("start", value.start)
            put("end", value.end)
        }
    }

    fun range(o: JsonObject?): RangeChoice? {
        if (o == null) return null
        o.text("preset")?.let { key -> return keyOf<Preset>(key)?.let(RangeChoice::Of) }
        val start = o.text("start") ?: return null
        val end = o.text("end") ?: return null
        return RangeChoice.Dates(start, end)
    }

    fun filter(value: Filter) = buildJsonObject {
        put("dim", value.dim.value)
        put("values", strings(value.values))
    }

    fun filter(o: JsonObject): Filter? = keyOf<Dim>(o.text("dim"))?.let { Filter(it, o.texts("values")) }

    fun rule(value: Rule) = buildJsonObject {
        put("field", value.field.value)
        put("op", value.op.value)
        put("value", value.value)
    }

    fun rule(o: JsonObject): Rule? {
        val field = keyOf<RuleField>(o.text("field")) ?: return null
        val op = keyOf<RuleOp>(o.text("op")) ?: return null
        return Rule(field, op, o.text("value") ?: "")
    }

    fun segment(value: Segment) = buildJsonObject {
        put("id", value.id)
        put("name", value.name)
        put("description", value.description)
        put("match", value.match.value)
        put("rules", JsonArray(value.rules.map(::rule)))
    }

    fun segment(o: JsonObject): Segment? = Segment(
        id = o.text("id") ?: return null,
        name = o.text("name") ?: return null,
        description = o.text("description") ?: "",
        match = keyOf<Match>(o.text("match")) ?: Match.All,
        rules = o.objects("rules").mapNotNull(::rule),
    )

    fun folder(value: Folder) = buildJsonObject {
        put("id", value.id)
        put("name", value.name)
        put("parentId", str(value.parentId))
    }

    fun folder(o: JsonObject): Folder? = Folder(o.text("id") ?: return null, o.text("name") ?: return null, o.text("parentId"))

    fun annotation(value: Annotation) = buildJsonObject {
        put("id", value.id)
        put("date", value.date)
        put("label", value.label)
        put("kind", value.kind.value)
    }

    fun annotation(o: JsonObject): Annotation? = Annotation(
        id = o.text("id") ?: return null,
        date = o.text("date") ?: return null,
        label = o.text("label") ?: return null,
        kind = keyOf<AnnotationKind>(o.text("kind")) ?: AnnotationKind.Note,
    )

    fun drill(value: Drill) = buildJsonObject {
        put("label", value.label)
        put("accounts", JsonArray(value.accounts.map(::JsonPrimitive)))
    }

    fun drill(o: JsonObject?): Drill? {
        if (o == null) return null
        val accounts = (o["accounts"] as? JsonArray)?.mapNotNull { (it as? JsonPrimitive)?.intOrNull } ?: return null
        return Drill(o.text("label") ?: "", accounts)
    }

    /* Definitions --------------------------------------------------------- */

    fun def(value: ReportDef): JsonObject = buildJsonObject {
        put("kind", value.kind.value)
        put("range", range(value.range))
        put("filters", JsonArray(value.filters.map(::filter)))
        put("segmentId", str(value.segmentId))
        when (value) {
            is TrendDef -> {
                put("measure", value.measure)
                put("grain", value.grain?.value ?: "auto")
                put("dim", str(value.dim?.value))
                put("compare", value.compare)
                put("display", value.display.value)
                put("annotations", value.annotations)
            }
            is FunnelDef -> {
                put("steps", JsonArray(value.steps.map { buildJsonObject { put("type", it.type.value); put("feature", str(it.feature)) } }))
                put("windowDays", value.windowDays)
                put("dim", str(value.dim?.value))
            }
            is RetentionDef -> {
                put("every", value.every.value)
                put("from", value.from)
                put("cohorts", value.cohorts)
                put("feature", str(value.feature))
            }
            is BreakdownDef -> {
                put("measure", value.measure)
                put("dim", value.dim.value)
                put("then", str(value.then?.value))
                put("display", value.display.value)
            }
            is DistributionDef -> {
                put("metric", value.metric.value)
                put("bins", if (value.bins == null) JsonNull else JsonPrimitive(value.bins))
            }
            is ScatterDef -> {
                put("x", value.x.value)
                put("y", value.y.value)
                put("size", str(value.size?.value))
                put("group", value.group.value)
            }
            is ProfileDef -> {
                put("by", when (val by = value.by) { ProfileBy.Segment -> "segment"; is ProfileBy.Of -> by.dim.value })
                put("groups", strings(value.groups))
                put("axes", JsonArray(value.axes.map { JsonPrimitive(it.value) }))
            }
        }
    }

    /** A definition from its JSON, or null when it names no kind or misses what its kind needs. */
    fun def(o: JsonObject): ReportDef? {
        val kind = keyOf<ReportKind>(o.text("kind")) ?: return null
        val range = range(o["range"] as? JsonObject) ?: return null
        val filters = o.objects("filters").mapNotNull(::filter)
        val segmentId = o.text("segmentId")
        return when (kind) {
            ReportKind.Trend -> TrendDef(
                range, filters, segmentId,
                measure = o.text("measure") ?: return null,
                grain = keyOf<Grain>(o.text("grain")),
                dim = keyOf<Dim>(o.text("dim")),
                compare = o.flag("compare") ?: false,
                display = keyOf<TrendDisplay>(o.text("display")) ?: TrendDisplay.Line,
                annotations = o.flag("annotations") ?: true,
            )
            ReportKind.Funnel -> FunnelDef(
                range, filters, segmentId,
                steps = o.objects("steps").mapNotNull { step ->
                    keyOf<StepType>(step.text("type"))?.let { FunnelStep(it, step.text("feature")) }
                },
                windowDays = o.int("windowDays") ?: 30,
                dim = keyOf<Dim>(o.text("dim")),
            )
            ReportKind.Retention -> RetentionDef(
                range, filters, segmentId,
                every = keyOf<Every>(o.text("every")) ?: Every.Month,
                from = o.text("from") ?: return null,
                cohorts = o.int("cohorts") ?: 9,
                feature = o.text("feature"),
            )
            ReportKind.Breakdown -> BreakdownDef(
                range, filters, segmentId,
                measure = o.text("measure") ?: return null,
                dim = keyOf<Dim>(o.text("dim")) ?: return null,
                then = keyOf<Dim>(o.text("then")),
                display = keyOf<BreakdownDisplay>(o.text("display")) ?: BreakdownDisplay.Bars,
            )
            ReportKind.Distribution -> DistributionDef(
                range, filters, segmentId,
                metric = keyOf<MetricKey>(o.text("metric")) ?: return null,
                bins = o.int("bins"),
            )
            ReportKind.Scatter -> ScatterDef(
                range, filters, segmentId,
                x = keyOf<MetricKey>(o.text("x")) ?: return null,
                y = keyOf<MetricKey>(o.text("y")) ?: return null,
                size = keyOf<MetricKey>(o.text("size")),
                group = keyOf<ScatterGroup>(o.text("group")) ?: ScatterGroup.None,
            )
            ReportKind.Profile -> ProfileDef(
                range, filters, segmentId,
                by = o.text("by").let { if (it == "segment") ProfileBy.Segment else ProfileBy.Of(keyOf<Dim>(it) ?: return null) },
                groups = o.texts("groups"),
                axes = o.texts("axes").mapNotNull { keyOf<AxisKey>(it) },
            )
        }
    }

    /** A definition with some of its fields replaced, as the seed's specs override a blank one. */
    fun overlay(def: ReportDef, over: JsonObject): ReportDef? = def(JsonObject(def(def) + over))

    fun report(value: SavedReport) = buildJsonObject {
        put("id", value.id)
        put("name", value.name)
        put("description", value.description)
        put("folderId", str(value.folderId))
        put("tags", strings(value.tags))
        put("def", def(value.def))
        put("ownerId", value.ownerId)
        put("createdAt", value.createdAt)
        put("updatedAt", value.updatedAt)
    }

    fun report(o: JsonObject): SavedReport? = SavedReport(
        id = o.text("id") ?: return null,
        name = o.text("name") ?: return null,
        description = o.text("description") ?: "",
        folderId = o.text("folderId"),
        tags = o.texts("tags"),
        def = def(o["def"] as? JsonObject ?: return null) ?: return null,
        ownerId = o.text("ownerId") ?: "noor",
        createdAt = o.long("createdAt") ?: 0L,
        updatedAt = o.long("updatedAt") ?: 0L,
    )

    fun pin(value: Pin) = buildJsonObject {
        put("reportId", value.reportId)
        put("wide", value.wide)
    }

    fun pin(o: JsonObject): Pin? = o.text("reportId")?.let { Pin(it, o.flag("wide") ?: false) }

    fun settings(value: Settings) = buildJsonObject {
        put(
            "preferences",
            buildJsonObject {
                put("weekStart", value.preferences.weekStart.day)
                put("currency", value.preferences.currency.value)
                put("locale", value.preferences.locale.value)
                put("zone", value.preferences.zone)
            },
        )
        put("density", value.density.value)
        put("load", value.load.value)
        put("pairing", value.pairing)
        put("mode", value.mode.value)
    }

    fun settings(o: JsonObject?): Settings {
        val defaults = Settings()
        if (o == null) return defaults
        val p = o["preferences"] as? JsonObject
        val preferences = Preferences(
            weekStart = p?.int("weekStart")?.let(WeekStart::of) ?: defaults.preferences.weekStart,
            currency = keyOf<Currency>(p?.text("currency")) ?: defaults.preferences.currency,
            locale = keyOf<NumberLocale>(p?.text("locale")) ?: defaults.preferences.locale,
            zone = p?.text("zone")?.takeIf { zone -> Formats.ZONES.any { it.key == zone } } ?: defaults.preferences.zone,
        )
        return Settings(
            preferences = preferences,
            density = keyOf<Density>(o.text("density")) ?: defaults.density,
            load = keyOf<LoadSpeed>(o.text("load")) ?: defaults.load,
            pairing = o.text("pairing") ?: defaults.pairing,
            mode = keyOf<ModeChoice>(o.text("mode")) ?: defaults.mode,
        )
    }

    fun state(value: AppState): JsonObject = buildJsonObject {
        put("version", value.version)
        put("seededAt", value.seededAt)
        put("accountId", str(value.accountId))
        put("reports", JsonArray(value.reports.map(::report)))
        put("folders", JsonArray(value.folders.map(::folder)))
        put("pins", JsonArray(value.pins.map(::pin)))
        put("segments", JsonArray(value.segments.map(::segment)))
        put("annotations", JsonArray(value.annotations.map(::annotation)))
        put("drafts", JsonObject(value.drafts.mapValues { def(it.value) }))
        put("drill", value.drill?.let(::drill) ?: JsonNull)
        put(
            "home",
            buildJsonObject {
                put("range", value.home.range.value)
                put("segmentId", str(value.home.segmentId))
            },
        )
        put(
            "goals",
            buildJsonObject {
                put("signups", value.goals.signups)
                put("activationRate", value.goals.activationRate)
            },
        )
        put("settings", settings(value.settings))
        put("serial", value.serial)
    }

    /** A kept state, or null when it is of another version or does not read. */
    fun state(o: JsonObject): AppState? {
        if (o.int("version") != STATE_VERSION) return null
        val home = o["home"] as? JsonObject
        val goals = o["goals"] as? JsonObject
        return AppState(
            version = STATE_VERSION,
            seededAt = o.long("seededAt") ?: return null,
            accountId = o.text("accountId"),
            reports = o.objects("reports").mapNotNull(::report),
            folders = o.objects("folders").mapNotNull(::folder),
            pins = o.objects("pins").mapNotNull(::pin),
            segments = o.objects("segments").mapNotNull(::segment),
            annotations = o.objects("annotations").mapNotNull(::annotation),
            drafts = (o["drafts"] as? JsonObject)?.mapNotNull { (key, value) -> (value as? JsonObject)?.let(::def)?.let { key to it } }?.toMap()
                ?: emptyMap(),
            drill = drill(o["drill"] as? JsonObject),
            home = Home(
                range = keyOf<Preset>(home?.text("range")) ?: Preset.D30,
                segmentId = home?.text("segmentId"),
            ),
            goals = Goals(
                signups = goals?.int("signups") ?: Goals().signups,
                activationRate = goals?.double("activationRate") ?: Goals().activationRate,
            ),
            settings = settings(o["settings"] as? JsonObject),
            serial = o.int("serial") ?: 100,
        )
    }
}

/** Reads and writes the kept state as text. */
object StateFile {
    private val json = kotlinx.serialization.json.Json { prettyPrint = false }

    fun write(state: AppState): String = json.encodeToString(JsonObject.serializer(), Codec.state(state))

    /** The state a text holds, or null when it holds none this version can read. */
    fun read(text: String): AppState? = try {
        Codec.state(json.parseToJsonElement(text).jsonObject)
    } catch (_: Exception) {
        null
    }

    fun read(file: java.io.File): AppState? = if (file.exists()) read(file.readText()) else null

    /** Writes the state beside the file, then moves it over, so a write cut short leaves the old file whole. */
    fun write(file: java.io.File, state: AppState) {
        val next = java.io.File(file.parentFile, "${file.name}.next")
        next.writeText(write(state))
        if (!next.renameTo(file)) {
            file.delete()
            next.renameTo(file)
        }
    }
}
