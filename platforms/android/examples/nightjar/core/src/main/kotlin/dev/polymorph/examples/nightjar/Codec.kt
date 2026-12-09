// The records as JSON, both ways. The bundled seed and the stored file share
// one shape: the seed writes each moment as its offset from the moment it was
// written, so it is read with `shift` set to the launch's moment, and the stored
// file writes moments whole, so it is read with `shift` 0.

package dev.polymorph.examples.nightjar

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.longOrNull
import kotlinx.serialization.json.put

object Codec {
    val json = Json { ignoreUnknownKeys = true }

    /* Reading ---------------------------------------------------------------- */

    private fun JsonObject.prim(key: String): JsonPrimitive? = (this[key] as? JsonPrimitive)?.takeIf { it !is JsonNull }

    fun JsonObject.text(key: String): String? = prim(key)?.contentOrNull

    fun JsonObject.string(key: String): String = text(key) ?: ""

    fun JsonObject.number(key: String): Double = prim(key)?.doubleOrNull ?: 0.0

    fun JsonObject.long(key: String): Long? = prim(key)?.let { it.longOrNull ?: it.doubleOrNull?.toLong() }

    fun JsonObject.flag(key: String, fallback: Boolean = false): Boolean = prim(key)?.booleanOrNull ?: fallback

    fun JsonObject.texts(key: String): List<String> =
        (this[key] as? JsonArray)?.mapNotNull { (it as? JsonPrimitive)?.contentOrNull } ?: emptyList()

    fun JsonObject.objects(key: String): List<JsonObject> = (this[key] as? JsonArray)?.map { it.jsonObject } ?: emptyList()

    private fun JsonObject.moment(key: String, shift: Long): Long? = long(key)?.plus(shift)

    fun person(o: JsonObject) = Person(o.string("id"), o.string("name"), o.string("title"), o.flag("account"))

    fun service(o: JsonObject) = Service(
        id = o.string("id"),
        name = o.string("name"),
        summary = o.string("summary"),
        team = o.string("team"),
        tier = Tier.of(o.text("tier")),
        language = o.string("language"),
        repository = o.string("repository"),
        rps = o.number("rps"),
        latency = o.number("latency"),
        errorRate = o.number("errorRate"),
        instances = o.number("instances").toInt(),
    )

    fun choice(o: JsonObject) = Choice(o.string("value"), o.string("label"))

    private fun configValue(element: JsonElement?): ConfigValue {
        val primitive = element as? JsonPrimitive ?: return ConfigValue.Text("")
        return when {
            primitive.isString -> ConfigValue.Text(primitive.content)
            primitive.booleanOrNull != null -> ConfigValue.Flag(primitive.booleanOrNull!!)
            else -> ConfigValue.Number(primitive.doubleOrNull ?: 0.0)
        }
    }

    fun release(o: JsonObject, shift: Long): Release {
        val code = o["code"]?.jsonObject
        return Release(
            serviceId = o.string("serviceId"),
            version = o.string("version"),
            commit = o.string("commit"),
            authorId = o.string("authorId"),
            message = o.string("message"),
            builtAt = o.moment("builtAt", shift) ?: shift,
            config = o.objects("config").map { ConfigChange(it.texts("path"), configValue(it["value"])) },
            code = CodeChange(code?.string("file") ?: "", code?.string("before") ?: "", code?.string("after") ?: ""),
        )
    }

    private fun regression(o: JsonObject?): Regression? = o?.let { Regression(it.number("errors"), it.number("latency")) }

    fun deploy(o: JsonObject, shift: Long) = Deploy(
        id = o.string("id"),
        serviceId = o.string("serviceId"),
        env = Env.of(o.text("env")),
        version = o.string("version"),
        previousVersion = o.text("previousVersion"),
        strategy = Strategy.of(o.text("strategy")),
        bakeSeconds = o.number("bakeSeconds").toInt(),
        byId = o.string("byId"),
        note = o.string("note"),
        startedAt = o.moment("startedAt", shift) ?: shift,
        pausedAt = o.moment("pausedAt", shift),
        pausedMs = o.long("pausedMs") ?: 0,
        failsAt = o.long("failsAt")?.toInt(),
        cancelledAt = o.moment("cancelledAt", shift),
        rollbackOf = o.text("rollbackOf"),
        rolledBackBy = o.text("rolledBackBy"),
        regression = regression(o["regression"] as? JsonObject),
        settled = o.flag("settled", true),
        archived = o.flag("archived"),
    )

    fun incident(o: JsonObject, shift: Long): Incident {
        val review = o["review"] as? JsonObject
        return Incident(
            id = o.string("id"),
            title = o.string("title"),
            severity = Severity.of(o.text("severity")),
            env = Env.of(o.text("env")),
            serviceIds = o.texts("serviceIds"),
            commanderId = o.string("commanderId"),
            startedAt = o.moment("startedAt", shift) ?: shift,
            resolvedAt = o.moment("resolvedAt", shift),
            status = IncidentStatus.of(o.text("status")),
            updates = o.objects("updates").map {
                IncidentUpdate(it.string("id"), it.moment("at", shift) ?: shift, it.string("byId"), IncidentStatus.of(it.text("status")), it.string("text"))
            },
            review = review?.let { IncidentReview(it.string("summary"), it.string("impact"), it.string("cause"), it.texts("followUps")) },
            impact = regression(o["impact"] as? JsonObject),
        )
    }

    fun rule(o: JsonObject, shift: Long) = AlertRule(
        id = o.string("id"),
        name = o.string("name"),
        serviceId = o.string("serviceId"),
        env = Env.of(o.text("env")),
        metric = Metric.of(o.text("metric")),
        comparison = Comparison.of(o.text("comparison")),
        threshold = o.number("threshold"),
        forSeconds = o.number("forSeconds").toInt(),
        severity = RuleSeverity.of(o.text("severity")),
        channels = o.texts("channels"),
        description = o.string("description"),
        enabled = o.flag("enabled", true),
        mutedUntil = o.moment("mutedUntil", shift),
    )

    fun token(o: JsonObject, shift: Long) = Token(
        id = o.string("id"),
        name = o.string("name"),
        prefix = o.string("prefix"),
        secret = o.string("secret"),
        scopes = o.texts("scopes"),
        createdById = o.string("createdById"),
        createdAt = o.moment("createdAt", shift) ?: shift,
        lastUsedAt = o.moment("lastUsedAt", shift),
        expiresAt = o.moment("expiresAt", shift),
    )

    private fun detail(element: JsonElement): Detail {
        val primitive = element as? JsonPrimitive ?: return Detail.Nothing
        return when {
            primitive is JsonNull -> Detail.Nothing
            primitive.isString -> Detail.Text(primitive.content)
            primitive.booleanOrNull != null -> Detail.Flag(primitive.booleanOrNull!!)
            else -> Detail.Number(primitive.doubleOrNull ?: 0.0)
        }
    }

    fun event(o: JsonObject, shift: Long) = AuditEvent(
        id = o.string("id"),
        at = o.moment("at", shift) ?: shift,
        actorId = o.string("actorId"),
        action = o.string("action"),
        target = o.string("target"),
        href = o.text("href"),
        source = AuditSource.of(o.text("source")),
        ip = o.string("ip"),
        detail = (o["detail"] as? JsonObject)?.map { (key, value) -> key to detail(value) } ?: emptyList(),
    )

    fun settings(o: JsonObject?): Settings {
        if (o == null) return Settings()
        val defaults = Settings()
        return Settings(
            names = (o["names"] as? JsonObject)?.mapValues { it.value.jsonPrimitive.contentOrNull ?: "" } ?: emptyMap(),
            clock = ClockZone.of(o.text("clock")),
            window = WindowId.of(o.text("window")),
            density = Density.of(o.text("density")),
            notifyDeploys = o.flag("notifyDeploys", defaults.notifyDeploys),
            notifyIncidents = o.flag("notifyIncidents", defaults.notifyIncidents),
            wrapLogs = o.flag("wrapLogs", defaults.wrapLogs),
            pairing = o.text("pairing") ?: defaults.pairing,
            mode = ModeChoice.of(o.text("mode")),
        )
    }

    /* Writing ---------------------------------------------------------------- */

    private fun strings(items: List<String>) = JsonArray(items.map(::JsonPrimitive))

    private fun write(value: ConfigValue): JsonPrimitive = when (value) {
        is ConfigValue.Text -> JsonPrimitive(value.value)
        is ConfigValue.Number -> JsonPrimitive(value.value)
        is ConfigValue.Flag -> JsonPrimitive(value.value)
    }

    private fun write(regression: Regression?): JsonElement =
        regression?.let { buildJsonObject { put("errors", it.errors); put("latency", it.latency) } } ?: JsonNull

    fun write(release: Release) = buildJsonObject {
        put("serviceId", release.serviceId)
        put("version", release.version)
        put("commit", release.commit)
        put("authorId", release.authorId)
        put("message", release.message)
        put("builtAt", release.builtAt)
        put("config", JsonArray(release.config.map { buildJsonObject { put("path", strings(it.path)); put("value", write(it.value)) } }))
        put("code", buildJsonObject { put("file", release.code.file); put("before", release.code.before); put("after", release.code.after) })
    }

    fun write(deploy: Deploy) = buildJsonObject {
        put("id", deploy.id)
        put("serviceId", deploy.serviceId)
        put("env", deploy.env.key)
        put("version", deploy.version)
        put("previousVersion", deploy.previousVersion)
        put("strategy", deploy.strategy.key)
        put("bakeSeconds", deploy.bakeSeconds)
        put("byId", deploy.byId)
        put("note", deploy.note)
        put("startedAt", deploy.startedAt)
        put("pausedAt", deploy.pausedAt)
        put("pausedMs", deploy.pausedMs)
        put("failsAt", deploy.failsAt)
        put("cancelledAt", deploy.cancelledAt)
        put("rollbackOf", deploy.rollbackOf)
        put("rolledBackBy", deploy.rolledBackBy)
        put("regression", write(deploy.regression))
        put("settled", deploy.settled)
        put("archived", deploy.archived)
    }

    fun write(incident: Incident) = buildJsonObject {
        put("id", incident.id)
        put("title", incident.title)
        put("severity", incident.severity.key)
        put("env", incident.env.key)
        put("serviceIds", strings(incident.serviceIds))
        put("commanderId", incident.commanderId)
        put("startedAt", incident.startedAt)
        put("resolvedAt", incident.resolvedAt)
        put("status", incident.status.key)
        put(
            "updates",
            JsonArray(
                incident.updates.map {
                    buildJsonObject {
                        put("id", it.id)
                        put("at", it.at)
                        put("byId", it.byId)
                        put("status", it.status.key)
                        put("text", it.text)
                    }
                },
            ),
        )
        put(
            "review",
            incident.review?.let {
                buildJsonObject {
                    put("summary", it.summary)
                    put("impact", it.impact)
                    put("cause", it.cause)
                    put("followUps", strings(it.followUps))
                }
            } ?: JsonNull,
        )
        put("impact", write(incident.impact))
    }

    fun write(rule: AlertRule) = buildJsonObject {
        put("id", rule.id)
        put("name", rule.name)
        put("serviceId", rule.serviceId)
        put("env", rule.env.key)
        put("metric", rule.metric.key)
        put("comparison", rule.comparison.key)
        put("threshold", rule.threshold)
        put("forSeconds", rule.forSeconds)
        put("severity", rule.severity.key)
        put("channels", strings(rule.channels))
        put("description", rule.description)
        put("enabled", rule.enabled)
        put("mutedUntil", rule.mutedUntil)
    }

    fun write(token: Token) = buildJsonObject {
        put("id", token.id)
        put("name", token.name)
        put("prefix", token.prefix)
        put("secret", token.secret)
        put("scopes", strings(token.scopes))
        put("createdById", token.createdById)
        put("createdAt", token.createdAt)
        put("lastUsedAt", token.lastUsedAt)
        put("expiresAt", token.expiresAt)
    }

    fun write(event: AuditEvent) = buildJsonObject {
        put("id", event.id)
        put("at", event.at)
        put("actorId", event.actorId)
        put("action", event.action)
        put("target", event.target)
        put("href", event.href)
        put("source", event.source.key)
        put("ip", event.ip)
        put(
            "detail",
            JsonObject(
                event.detail.associate { (key, value) ->
                    key to when (value) {
                        is Detail.Text -> JsonPrimitive(value.value)
                        is Detail.Number -> JsonPrimitive(value.value)
                        is Detail.Flag -> JsonPrimitive(value.value)
                        Detail.Nothing -> JsonNull
                    }
                },
            ),
        )
    }

    fun write(settings: Settings) = buildJsonObject {
        put("names", JsonObject(settings.names.mapValues { JsonPrimitive(it.value) }))
        put("clock", settings.clock.key)
        put("window", settings.window.key)
        put("density", settings.density.key)
        put("notifyDeploys", settings.notifyDeploys)
        put("notifyIncidents", settings.notifyIncidents)
        put("wrapLogs", settings.wrapLogs)
        put("pairing", settings.pairing)
        put("mode", settings.mode.key)
    }

    fun parse(text: String): JsonObject = json.parseToJsonElement(text).jsonObject

    fun array(element: JsonElement?): List<JsonElement> = element?.jsonArray ?: emptyList()
}
