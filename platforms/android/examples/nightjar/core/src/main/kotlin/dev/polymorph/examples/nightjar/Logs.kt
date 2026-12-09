// The log lines. Each second, each service writes zero, one or two lines,
// decided by a draw keyed on the service, the environment and the second. A
// stretch of the log is therefore the same whenever it is read, and the tail is
// the stretch that ends now. The lines are the web app's, word for word.

package dev.polymorph.examples.nightjar

import dev.polymorph.examples.nightjar.Random.between
import dev.polymorph.examples.nightjar.Random.pick
import dev.polymorph.examples.nightjar.Random.token
import dev.polymorph.examples.nightjar.Random.unit
import kotlin.math.roundToLong

enum class LogLevel(val key: String) { Info("info"), Warning("warning"), Error("error") }

data class LogEntry(val id: String, val at: Long, val serviceId: String, val level: LogLevel?, val text: String)

data class LogFilter(
    /** A service's id, or null for every service. */
    val serviceId: String? = null,
    /** A level, or null for every line. */
    val level: LogLevel? = null,
    val query: String = "",
)

data class OutputLine(
    val id: String,
    /** Milliseconds after the deploy started, without its pauses. */
    val offsetMs: Long,
    val level: LogLevel?,
    val text: String,
)

private typealias Template = (String) -> String

object Logs {
    private fun envRate(env: Env) = when (env) {
        Env.Production -> 1.0
        Env.Staging -> 0.5
        Env.Development -> 0.3
    }

    private fun ref(key: String) = "PW-${token("$key:ref", 7).uppercase()}"
    private fun shipper(key: String) = "shp_${between("$key:shipper", 1001, 9870)}"
    private fun request(key: String) = "req_${token("$key:req", 10)}"
    private fun ms(key: String, min: Int, max: Int) = "${between("$key:ms", min, max)}ms"

    private val HOSTS = listOf(
        "hooks.northwind-outdoor.example",
        "api.fernleaf.example",
        "erp.castellan.example",
        "ship.quillandco.example",
    )
    private val CARRIERS = listOf("brightpost", "nordhaul", "tidal", "kestrel")

    private val ORDINARY: Map<String, List<Template>> = mapOf(
        "gateway" to listOf(
            { k -> "GET /v2/parcels/${ref(k)} 200 ${ms(k, 9, 38)} ${shipper(k)} ${request(k)}" },
            { k -> "POST /v1/quotes 200 ${ms(k, 60, 190)} ${shipper(k)} ${request(k)}" },
            { k -> "POST /v2/labels 201 ${ms(k, 180, 420)} ${shipper(k)} ${request(k)}" },
            { k -> "token verified kid=k${between("$k:kid", 11, 14)} ${shipper(k)}" },
            { k -> "route table reloaded routes=${between("$k:routes", 212, 218)}" },
        ),
        "auth" to listOf(
            { k -> "session issued ${shipper(k)} method=password ttl=3600s" },
            { k -> "session issued ${shipper(k)} method=sso idp=okapi ttl=3600s" },
            { k -> "refresh accepted ${shipper(k)} ${request(k)}" },
            { k -> "jwks served kid=k${between("$k:kid", 11, 14)} cache=hit" },
        ),
        "tracking" to listOf(
            { k -> "parcel ${ref(k)} status=out_for_delivery events=${between("$k:ev", 4, 19)}" },
            { k -> "parcel ${ref(k)} status=delivered signed_by=resident" },
            { k -> "timeline served ${ref(k)} ${ms(k, 22, 80)} cache=miss" },
            { k -> "timeline served ${ref(k)} ${ms(k, 3, 9)} cache=hit" },
        ),
        "labels" to listOf(
            { k -> "rendered label ${ref(k)} format=pdf pages=1 ${ms(k, 140, 320)}" },
            { k -> "rendered label ${ref(k)} format=zpl ${ms(k, 40, 95)}" },
            { k -> "rendered customs form CN23 ${ref(k)} ${ms(k, 260, 520)}" },
            { k -> "font cache warm glyphs=${between("$k:glyphs", 2210, 2260)}" },
        ),
        "rates" to listOf(
            { k -> "quote ${request(k)} carriers=${between("$k:c", 3, 7)} cheapest=${pick("$k:carrier", CARRIERS)} ${ms(k, 55, 160)}" },
            { k -> "rate card loaded carrier=${pick("$k:carrier", CARRIERS)} zones=${between("$k:zones", 38, 61)}" },
            { k -> "quote ${request(k)} served from cache ${ms(k, 4, 12)}" },
        ),
        "notifications" to listOf(
            { k -> "sent email template=out_for_delivery ${ref(k)} provider=postmill" },
            { k -> "sent sms template=delivered ${ref(k)} segments=1" },
            { k -> "push accepted ${ref(k)} devices=${between("$k:dev", 1, 3)}" },
            { k -> "batch flushed size=${between("$k:batch", 40, 250)} ${ms(k, 30, 110)}" },
        ),
        "webhooks" to listOf(
            { k -> "delivered event=parcel.scanned to ${pick("$k:host", HOSTS)} 200 ${ms(k, 60, 240)} attempt=1" },
            { k -> "delivered event=parcel.delivered to ${pick("$k:host", HOSTS)} 204 ${ms(k, 60, 240)} attempt=1" },
            { k -> "queue depth=${between("$k:depth", 0, 140)} oldest=${between("$k:old", 0, 2)}s" },
        ),
        "billing" to listOf(
            { k -> "metered shipment ${ref(k)} ${shipper(k)} band=${pick("$k:band", listOf("S", "M", "L"))}" },
            { k -> "usage snapshot written ${shipper(k)} items=${between("$k:items", 12, 4800)}" },
        ),
        "search" to listOf(
            { k -> "query terms=${between("$k:terms", 1, 4)} hits=${between("$k:hits", 0, 60)} ${ms(k, 8, 44)} ${shipper(k)}" },
            { k -> "segment merged docs=${between("$k:docs", 12_000, 90_000)} ${ms(k, 300, 900)}" },
        ),
        "geocoder" to listOf(
            { k -> "geocoded postcode=${pick("$k:pc", listOf("EH6", "M4", "BS1", "LS11", "CF10", "G41"))} zone=${between("$k:zone", 101, 148)} ${ms(k, 6, 30)}" },
            { k -> "address normalised confidence=0.${between("$k:conf", 82, 99)} ${request(k)}" },
        ),
        "ingest" to listOf(
            { k -> "batch committed scans=${between("$k:scans", 180, 640)} depot=${pick("$k:depot", listOf("LEI-2", "GLA-1", "BRS-4", "MAN-3"))} lag=${between("$k:lag", 0, 3)}s" },
            { k -> "partition ${between("$k:part", 0, 23)} offset advanced by ${between("$k:off", 200, 900)}" },
            { k -> "handheld sync courier=c_${between("$k:courier", 300, 999)} scans=${between("$k:hs", 3, 40)}" },
        ),
        "scheduler" to listOf(
            { k -> "job manifest-export tick shippers=${between("$k:sh", 20, 90)} ${ms(k, 400, 1800)}" },
            { k -> "job heartbeat ok workers=2 queued=${between("$k:q", 0, 6)}" },
        ),
    )

    private val WARNINGS: List<Template> = listOf(
        { k -> "slow query ${ms(k, 480, 1900)} table=${pick("$k:table", listOf("events", "parcels", "shippers", "invoices"))} ${request(k)}" },
        { k -> "retrying upstream call attempt=2 reason=connection_reset ${request(k)}" },
        { k -> "rate limit near ${shipper(k)} used=${between("$k:used", 82, 97)}%" },
        { k -> "connection pool wait ${ms(k, 120, 700)} in_use=${between("$k:use", 18, 20)}/20" },
    )

    private val ERRORS: List<Template> = listOf(
        { k -> "upstream 502 from ${pick("$k:up", listOf("carrier-api", "postmill", "geo-tiles"))} after ${ms(k, 900, 5000)} ${request(k)}" },
        { k -> "unhandled rejection: socket hang up ${request(k)}" },
        { k -> "request failed 500 ${ms(k, 8, 60)} ${shipper(k)} ${request(k)}" },
    )

    /** What a service writes while an effect is making it worse. `rates` has its own fault's words. */
    private val FAULT: Map<String, List<Pair<LogLevel, Template>>> = mapOf(
        "rates" to listOf(
            LogLevel.Error to { k -> "quote failed: currency table missing ${pick("$k:cur", listOf("SEK", "NOK", "DKK", "PLN", "CHF"))} ${shipper(k)} ${request(k)}" },
            LogLevel.Error to { k -> "POST /v1/quotes 500 ${ms(k, 6, 22)} ${shipper(k)} ${request(k)}" },
            LogLevel.Warning to { _ -> "pricing-cache: currency-table has 4 of 31 currencies, no fallback configured" },
        ),
        "webhooks" to listOf(
            LogLevel.Error to { k -> "delivery to ${pick("$k:host", HOSTS)} timed out after 30000ms attempt=${between("$k:attempt", 1, 5)}" },
            LogLevel.Warning to { k -> "queue depth=${between("$k:depth", 40_000, 180_000)} oldest=${between("$k:old", 120, 720)}s" },
        ),
    )

    private val GENERIC_FAULT: List<Pair<LogLevel, Template>> = listOf(
        LogLevel.Error to { k -> "request failed 503 ${ms(k, 2000, 9000)} ${request(k)}" },
        LogLevel.Warning to { k -> "health check slow ${ms(k, 900, 2400)}" },
    )

    /** A line a handler writes about a request carries no level. A line about the process is info. */
    private val REQUEST_LINE = Regex("^(GET|POST|quote|parcel|delivered|query|geocoded|rendered|sent|metered)")

    private fun faulty(effects: List<Effect>, serviceId: String, env: Env, at: Long) =
        effects.any { it.serviceId == serviceId && it.env == env && at >= it.from && at < it.to }

    private fun linesAt(service: Service, env: Env, second: Long, effects: List<Effect>): List<LogEntry> {
        val key = "${service.id}:${env.key}:$second"
        val at = second * 1000
        val chance = (0.04 + (service.rps / 1840) * 0.36) * envRate(env)
        val draw = unit(key)
        val entries = mutableListOf<LogEntry>()
        fun add(level: LogLevel?, text: String) {
            entries += LogEntry("$key:${entries.size}", at + between("$key:${entries.size}:offset", 0, 999), service.id, level, text)
        }
        if (draw < chance) {
            val kind = unit("$key:kind")
            val templates = ORDINARY[service.id] ?: emptyList()
            when {
                kind < 0.012 + service.errorRate * 4 -> add(LogLevel.Error, pick("$key:e", ERRORS)(key))
                kind < 0.07 -> add(LogLevel.Warning, pick("$key:w", WARNINGS)(key))
                templates.isNotEmpty() -> {
                    val text = pick("$key:o", templates)(key)
                    add(if (REQUEST_LINE.containsMatchIn(text)) null else LogLevel.Info, text)
                }
            }
            if (draw < chance * 0.2 && templates.isNotEmpty()) add(null, pick("$key:o2", templates)("$key:2"))
        }
        if (faulty(effects, service.id, env, at) && unit("$key:fault") < 0.5) {
            val (level, template) = pick("$key:f", FAULT[service.id] ?: GENERIC_FAULT)
            add(level, template("$key:f"))
        }
        return entries
    }

    /** Every line written in an environment from `from` up to `to`, oldest first. */
    fun between(services: List<Service>, env: Env, from: Long, to: Long, effects: List<Effect>): List<LogEntry> {
        val entries = mutableListOf<LogEntry>()
        var second = (from + 999) / 1000
        while (second * 1000 < to) {
            for (service in services) entries += linesAt(service, env, second, effects)
            second += 1
        }
        return entries.sortedBy { it.at }
    }

    fun filter(entries: List<LogEntry>, filter: LogFilter): List<LogEntry> {
        val query = filter.query.trim().lowercase()
        return entries.filter {
            (filter.serviceId == null || it.serviceId == filter.serviceId) &&
                (filter.level == null || it.level == filter.level) &&
                (query.isEmpty() || it.text.lowercase().contains(query))
        }
    }

    /** How many of the lines each service wrote, and how many of those are errors. */
    fun countByService(entries: List<LogEntry>): Map<String, Pair<Int, Int>> =
        entries.groupBy { it.serviceId }.mapValues { (_, lines) -> lines.size to lines.count { it.level == LogLevel.Error } }

    private data class Scripted(val share: Double, val level: LogLevel?, val text: String)

    /** What each kind of step writes, each line at a share of the way through the step. */
    private fun scriptOf(kind: StepKind, deploy: Deploy, name: String, traffic: Int): List<Scripted> {
        val image = "registry.parcelwise.example/$name:${deploy.version}"
        return when (kind) {
            StepKind.Build -> listOf(
                Scripted(0.0, LogLevel.Info, "Resolving $image"),
                Scripted(0.3, null, "digest sha256:${token("${deploy.id}:digest", 12)} verified, signed by release-robot"),
                Scripted(0.6, null, "Pulling on ${deploy.env.key} nodes"),
                Scripted(0.95, LogLevel.Info, "Image is on every node"),
            )
            StepKind.Migrate -> listOf(
                Scripted(0.0, LogLevel.Info, "Checking for schema migrations"),
                Scripted(0.5, null, "No pending migrations"),
            )
            StepKind.Canary -> listOf(
                Scripted(0.0, LogLevel.Info, "Starting one canary instance of ${deploy.version}"),
                Scripted(0.4, null, "Canary passed its readiness check"),
                Scripted(0.8, LogLevel.Info, "Sending 5% of traffic to the canary"),
            )
            StepKind.Bake -> listOf(
                Scripted(0.0, LogLevel.Info, "Baking for ${deploy.bakeSeconds}s: comparing the canary with ${deploy.previousVersion ?: "the fleet"}"),
                Scripted(0.25, null, "error rate within 0.2 points of baseline"),
                Scripted(0.5, null, "p95 latency within 8% of baseline"),
                Scripted(0.75, null, "no new error signatures in the canary’s logs"),
                Scripted(0.98, LogLevel.Info, "Canary analysis passed"),
            )
            StepKind.Shift -> listOf(
                Scripted(0.0, LogLevel.Warning, "Rolling back to ${deploy.version}"),
                Scripted(0.3, null, "Instances of ${deploy.version} are still warm: reusing them"),
                Scripted(0.8, LogLevel.Info, "Half of traffic is back on ${deploy.version}"),
            )
            StepKind.Rollout -> listOf(
                Scripted(0.0, LogLevel.Info, "Rolling out to $traffic% of instances"),
                Scripted(0.45, null, "new instances ready, draining the old ones for 20s"),
                Scripted(0.9, LogLevel.Info, "$traffic% of traffic is on ${deploy.version}"),
            )
            StepKind.Verify -> listOf(
                Scripted(0.0, LogLevel.Info, "Verifying health across all zones"),
                Scripted(0.4, null, "eu-west-1a ok · eu-west-1b ok · eu-west-1c ok"),
                Scripted(0.9, LogLevel.Info, "$name ${deploy.version} is live in ${deploy.env.key}"),
            )
        }
    }

    /** The output a deploy has written by `now`. A failed deploy ends with why. */
    fun deployOutput(deploy: Deploy, name: String, now: Long): List<OutputLine> {
        val reading = Deploys.read(deploy, now)
        val lines = mutableListOf<OutputLine>()
        var startMs = 0L
        reading.steps.forEachIndexed { index, step ->
            val length = step.seconds * 1000L
            for (line in scriptOf(step.kind, deploy, name, step.traffic)) {
                val offsetMs = (startMs + line.share * length).roundToLong()
                if (offsetMs <= reading.elapsedMs && !(reading.status == DeployStatus.Failed && index > reading.stepIndex)) {
                    lines += OutputLine("${deploy.id}:$index:${lines.size}", offsetMs, line.level, line.text)
                }
            }
            startMs += length
        }
        if (reading.status == DeployStatus.Failed) {
            lines += OutputLine(
                "${deploy.id}:failed",
                reading.elapsedMs,
                LogLevel.Error,
                "Readiness check failed on 2 of 3 new instances: /healthz answered 503 for 30s. Old instances kept all traffic.",
            )
        }
        if (deploy.cancelledAt != null) {
            lines += OutputLine("${deploy.id}:cancelled", reading.elapsedMs, LogLevel.Warning, "Stopped by a rollback before it finished.")
        }
        return lines
    }
}
