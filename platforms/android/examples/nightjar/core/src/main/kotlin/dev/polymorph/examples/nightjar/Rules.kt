// Alert rules read against the live metrics, the audit trail's filter and
// cursor windows, and a service's configuration at a version. A rule's state, a
// window of the trail and a configuration are computed, never stored.

package dev.polymorph.examples.nightjar

import kotlin.math.max
import kotlin.math.min
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive

enum class RuleState { Firing, Pending, Ok, Muted, Off }

data class RuleReading(val state: RuleState, /** The metric now, in the threshold's unit. */ val value: Double)

data class RuleDraft(
    val name: String = "",
    val serviceId: String? = null,
    val metric: Metric = Metric.ErrorRate,
    val comparison: Comparison = Comparison.Above,
    val threshold: Double? = null,
    val forSeconds: Int? = 300,
    val severity: RuleSeverity = RuleSeverity.Page,
    val channels: List<String> = listOf("pager", "chat"),
    val description: String = "",
)

enum class RuleField { Name, Service, Threshold, ForSeconds, Channels }

enum class Fault { Missing, Range }

object Alerts {
    /** A sample's value of a rule's metric, in the unit a threshold is written in. */
    fun value(metric: Metric, sample: Sample): Double = when (metric) {
        Metric.ErrorRate -> sample.errorRate * 100
        Metric.P95 -> sample.p95
        Metric.Rps -> sample.rps
        Metric.Cpu -> sample.cpu
    }

    private fun holds(comparison: Comparison, threshold: Double, value: Double) =
        if (comparison == Comparison.Above) value > threshold else value < threshold

    /** How far apart the moments a rule's duration is checked at are, at most. */
    private const val CHECK_MS = 15_000L

    /**
     * A rule's state. It fires when its condition has held at every check across its duration.
     * It is pending while the condition holds now and has not held for that long.
     */
    fun read(rule: AlertRule, service: Service, now: Long, effects: List<Effect>): RuleReading {
        val value = value(rule.metric, Metrics.sampleAt(service, rule.env, now, effects))
        if (!rule.enabled) return RuleReading(RuleState.Off, value)
        if (rule.mutedUntil != null && rule.mutedUntil > now) return RuleReading(RuleState.Muted, value)
        if (!holds(rule.comparison, rule.threshold, value)) return RuleReading(RuleState.Ok, value)
        val span = rule.forSeconds * 1000L
        val step = max(CHECK_MS, span / 40)
        var back = step
        while (back <= span) {
            val then = value(rule.metric, Metrics.sampleAt(service, rule.env, now - back, effects))
            if (!holds(rule.comparison, rule.threshold, then)) return RuleReading(RuleState.Pending, value)
            back += step
        }
        return RuleReading(RuleState.Firing, value)
    }

    /** What stops a draft from being saved, by field. An empty result means it can be. */
    fun faults(draft: RuleDraft): Map<RuleField, Fault> = buildMap {
        if (draft.name.isBlank()) put(RuleField.Name, Fault.Missing)
        if (draft.serviceId == null) put(RuleField.Service, Fault.Missing)
        val threshold = draft.threshold
        if (threshold == null) {
            put(RuleField.Threshold, Fault.Missing)
        } else if (threshold < 0 || ((draft.metric == Metric.ErrorRate || draft.metric == Metric.Cpu) && threshold > 100)) {
            put(RuleField.Threshold, Fault.Range)
        }
        val seconds = draft.forSeconds
        if (seconds == null) put(RuleField.ForSeconds, Fault.Missing) else if (seconds < 30) put(RuleField.ForSeconds, Fault.Range)
        if (draft.channels.isEmpty()) put(RuleField.Channels, Fault.Missing)
    }

    fun draftOf(rule: AlertRule) = RuleDraft(
        name = rule.name,
        serviceId = rule.serviceId,
        metric = rule.metric,
        comparison = rule.comparison,
        threshold = rule.threshold,
        forSeconds = rule.forSeconds,
        severity = rule.severity,
        channels = rule.channels,
        description = rule.description,
    )
}

data class AuditFilter(
    val actorId: String? = null,
    /** The part of an action before its dot: `deploy`, `token`. */
    val kind: String? = null,
    val query: String = "",
)

/** A cursor into the trail: the window after an event, before one, or the head. */
sealed interface Cursor {
    data class After(val id: String) : Cursor
    data class Before(val id: String) : Cursor
}

data class AuditWindow(
    val events: List<AuditEvent>,
    /** The id to pass as `Before` for the newer window, or null at the head. */
    val previous: String?,
    /** The id to pass as `After` for the older window, or null at the end. */
    val next: String?,
    /** The place of the window's first event, from 1. */
    val first: Int,
)

/**
 * The audit trail as a cursor-paged list returns it. The trail has no page numbers and the
 * window holds no total, because a trail grows at its head while it is read and a numbered page
 * would shift under the reader.
 */
object Audit {
    const val SIZE = 20

    fun filter(events: List<AuditEvent>, filter: AuditFilter): List<AuditEvent> {
        val query = filter.query.trim().lowercase()
        return events.filter {
            (filter.actorId == null || it.actorId == filter.actorId) &&
                (filter.kind == null || it.action.startsWith("${filter.kind}.")) &&
                (query.isEmpty() || it.target.lowercase().contains(query) || it.action.lowercase().contains(query))
        }
    }

    fun window(events: List<AuditEvent>, cursor: Cursor?, size: Int = SIZE): AuditWindow {
        val start = when (cursor) {
            null -> 0
            is Cursor.After -> events.indexOfFirst { it.id == cursor.id }.let { if (it < 0) 0 else it + 1 }
            is Cursor.Before -> events.indexOfFirst { it.id == cursor.id }.let { if (it < 0) 0 else max(0, it - size) }
        }
        val window = events.subList(min(start, events.size), min(start + size, events.size))
        return AuditWindow(
            events = window,
            previous = if (start > 0) window.firstOrNull()?.id else null,
            next = if (window.isNotEmpty() && start + size < events.size) window.last().id else null,
            first = start + 1,
        )
    }
}

/**
 * A service's configuration at a version: what it started the quarter with, then every
 * release's change up to that version, in order. Two versions' configurations differ by exactly
 * the changes of the releases between them.
 */
object Config {
    private fun base(service: Service, env: Env): MutableMap<String, Any> {
        val replicas = Metrics.instanceCount(service, env)
        return linkedMapOf(
            "service" to service.name,
            "environment" to env.key,
            "version" to "",
            "image" to "",
            "baseImage" to "distroless/base:2026.01",
            "replicas" to replicas,
            "resources" to linkedMapOf<String, Any>("cpu" to if (service.tier == Tier.Critical) "1000m" else "500m", "memory" to "512Mi"),
            "autoscaling" to linkedMapOf<String, Any>(
                "minReplicas" to replicas,
                "maxReplicas" to if (env == Env.Production) replicas * 2 else replicas,
                "targetCpuPercent" to 70,
            ),
            "env" to linkedMapOf<String, Any>(
                "REGION" to "eu-west-1",
                "LOG_LEVEL" to if (env == Env.Development) "debug" else "info",
                "LOG_FORMAT" to "text",
                "DB_POOL_SIZE" to 20,
                "UPSTREAM_TIMEOUT_MS" to 5000,
                "UPSTREAM_RETRIES" to 0,
                "SHUTDOWN_GRACE_SECONDS" to 5,
            ),
            "featureFlags" to linkedMapOf<String, Any>("addressParserV2" to false),
            "limits" to linkedMapOf<String, Any>(
                "requestsPerMinute" to 600 + Random.between("${service.id}:rpm", 0, 6) * 50,
                "maxBodyBytes" to 4194304,
            ),
            "healthCheck" to linkedMapOf<String, Any>("path" to "/healthz", "intervalSeconds" to 10, "timeoutSeconds" to 2),
            "secrets" to listOf("DATABASE_URL", "SIGNING_KEY", "${service.name.uppercase().replace('-', '_')}_API_KEY"),
        )
    }

    @Suppress("UNCHECKED_CAST")
    private fun setAt(config: MutableMap<String, Any>, path: List<String>, value: Any) {
        var target = config
        for (key in path.dropLast(1)) {
            if (target[key] !is MutableMap<*, *>) target[key] = linkedMapOf<String, Any>()
            target = target[key] as MutableMap<String, Any>
        }
        path.lastOrNull()?.let { target[it] = value }
    }

    private fun plain(value: ConfigValue): Any = when (value) {
        is ConfigValue.Text -> value.value
        is ConfigValue.Flag -> value.value
        is ConfigValue.Number -> if (value.value % 1.0 == 0.0) value.value.toLong() else value.value
    }

    private fun element(value: Any?): JsonElement = when (value) {
        is Map<*, *> -> JsonObject(value.entries.associate { (key, item) -> key.toString() to element(item) })
        is List<*> -> JsonArray(value.map(::element))
        is String -> JsonPrimitive(value)
        is Boolean -> JsonPrimitive(value)
        is Number -> JsonPrimitive(value)
        else -> JsonPrimitive(value?.toString())
    }

    /** The configuration of `version`. `releases` are the service's own, oldest first. */
    fun at(service: Service, env: Env, releases: List<Release>, version: String): JsonObject {
        val config = base(service, env)
        val upTo = max(0, releases.indexOfFirst { it.version == version })
        for (release in releases.take(upTo + 1)) {
            for (change in release.config) {
                // Production's replica count is its own: a release's scale change applies there only.
                if (change.path.firstOrNull() == "replicas" && env != Env.Production) continue
                setAt(config, change.path, plain(change.value))
            }
        }
        val at = releases.getOrNull(upTo)?.version ?: version
        config["version"] = at
        config["image"] = "registry.parcelwise.example/${service.name}:$at"
        return element(config) as JsonObject
    }

    /** The configuration as JSON with two spaces to a level, as the web writes it. */
    fun text(config: JsonElement, indent: String = ""): String = when (config) {
        is JsonObject -> if (config.isEmpty()) {
            "{}"
        } else {
            config.entries.joinToString(",\n", "{\n", "\n$indent}") { (key, value) -> "$indent  ${JsonPrimitive(key)}: ${text(value, "$indent  ")}" }
        }
        is JsonArray -> if (config.isEmpty()) "[]" else config.joinToString(",\n", "[\n", "\n$indent]") { "$indent  ${text(it, "$indent  ")}" }
        else -> config.toString()
    }

    /** The releases after `from` up to and including `to`, oldest first, whichever is the newer. */
    fun releasesBetween(releases: List<Release>, from: String, to: String): List<Release> {
        val one = releases.indexOfFirst { it.version == from }
        val other = releases.indexOfFirst { it.version == to }
        if (one < 0 || other < 0) return emptyList()
        return releases.subList(min(one, other) + 1, max(one, other) + 1)
    }

    /**
     * The code two versions differ by, as one text for each side: every release between them,
     * each under its file's name. When `from` is the newer version the sides swap, so the diff
     * reads as what going back would undo.
     */
    fun codeBetween(releases: List<Release>, from: String, to: String): Pair<String, String> {
        val between = releasesBetween(releases, from, to)
        val forward = releases.indexOfFirst { it.version == from } <= releases.indexOfFirst { it.version == to }
        fun side(before: Boolean) = between.joinToString("\n\n") { "// ${it.code.file}\n${if (before) it.code.before else it.code.after}" }
        return if (forward) side(true) to side(false) else side(false) to side(true)
    }
}
