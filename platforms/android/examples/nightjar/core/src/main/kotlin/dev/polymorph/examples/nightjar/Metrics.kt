// The metrics. Nothing is stored: a service's traffic, errors and latency at a
// moment are a function of the service, the environment, the moment and the
// effects in force, so a chart of any window is computed when it is drawn and
// two screens always agree.

package dev.polymorph.examples.nightjar

import dev.polymorph.examples.nightjar.Random.drift
import dev.polymorph.examples.nightjar.Random.stream
import dev.polymorph.examples.nightjar.Random.token
import dev.polymorph.examples.nightjar.Random.unit
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.exp
import kotlin.math.floor
import kotlin.math.ln
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.roundToLong
import kotlin.math.sqrt

data class Sample(
    /** Requests a second. */
    val rps: Double,
    /** The share of requests that fail, 0 to 1. */
    val errorRate: Double,
    val p50: Double,
    val p95: Double,
    val p99: Double,
    /** Percent of the instances' CPU in use. */
    val cpu: Double,
    /** Percent of the instances' memory in use. */
    val memory: Double,
)

enum class Health { Healthy, Degraded, Down }

data class Window(val id: WindowId, val ms: Long, val stepMs: Long)

/** One step of a service's metrics over a window. */
data class SeriesRow(
    val at: Long,
    val rps: Double,
    val ok: Double,
    val client: Double,
    val server: Double,
    /** The share of requests that fail, 0 to 1. */
    val errorRate: Double,
    val p50: Double,
    val p95: Double,
    val p99: Double,
)

data class Fleet(
    val rps: Double,
    val errorRate: Double,
    /** The worst p95 among the critical services. */
    val p95: Double,
    /** The critical service that sets it. */
    val p95ServiceId: String?,
    val healthy: Int,
    val total: Int,
)

enum class InstanceStatus { Healthy, Restarting }

data class Instance(
    /** Its place in the service, which a restart is keyed by. */
    val slot: String,
    val id: String,
    val zone: String,
    val status: InstanceStatus,
    val cpu: Int,
    val memory: Int,
    val startedAt: Long,
)

/** The mean error rate of one service in one hour, 0 to 1. */
data class ErrorCell(val serviceId: String, val hourStart: Long, val errors: Double)

object Metrics {
    const val MINUTE = 60_000L
    const val HOUR = 60 * MINUTE
    const val DAY = 24 * HOUR
    const val RESTART_MS = 20_000L

    private fun envScale(env: Env): Double = when (env) {
        Env.Production -> 1.0
        Env.Staging -> 0.06
        Env.Development -> 0.015
    }

    private fun clamp(value: Double, low: Double, high: Double) = min(high, max(low, value))

    fun round(value: Double, digits: Int = 0): Double {
        val scale = 10.0.pow(digits)
        return (value * scale).roundToLong() / scale
    }

    /** How busy the day is at a moment, about 0.25 at night and 1 in mid-afternoon UTC. */
    fun busyness(t: Long): Double {
        val hour = (t / 3_600_000.0) % 24
        return 0.62 + 0.38 * cos(((hour - 14) / 24) * 2 * PI)
    }

    /** What the effects in force at `t` add up to for one service in one environment. */
    private fun effectAt(effects: List<Effect>, serviceId: String, env: Env, t: Long): Pair<Double, Double> {
        var errors = 0.0
        var latency = 1.0
        for (effect in effects) {
            if (effect.serviceId != serviceId || effect.env != env) continue
            if (t < effect.from || t >= effect.to) continue
            errors += effect.errors
            latency *= effect.latency
        }
        return errors to latency
    }

    fun sampleAt(service: Service, env: Env, t: Long, effects: List<Effect>): Sample {
        val key = "${service.id}:${env.key}"
        val busy = busyness(t)
        val (effectErrors, effectLatency) = effectAt(effects, service.id, env, t)
        val rps = service.rps * envScale(env) * busy *
            (1 + 0.08 * drift("$key:rps", t, 90_000) + 0.04 * drift("$key:rps:fast", t, 12_000))
        val errorRate = clamp(
            service.errorRate * (1 + 0.5 * drift("$key:err", t, 300_000) + 0.3 * drift("$key:err:fast", t, 20_000)) +
                effectErrors * (1 + 0.22 * drift("$key:fault", t, 40_000)),
            0.0,
            1.0,
        )
        val p50 = service.latency * (0.9 + 0.2 * busy) *
            (1 + 0.06 * drift("$key:lat", t, 120_000) + 0.03 * drift("$key:lat:fast", t, 10_000)) * effectLatency
        return Sample(
            rps = rps,
            errorRate = errorRate,
            p50 = p50,
            p95 = p50 * (2.4 + 0.3 * drift("$key:p95", t, 60_000)),
            p99 = p50 * (4.2 + 0.8 * drift("$key:p99", t, 45_000)),
            cpu = clamp(20 + 36 * busy * (1 + 0.1 * drift("$key:cpu", t, 75_000)) + (effectLatency - 1) * 24, 2.0, 99.0),
            memory = clamp(46 + 16 * unit("$key:mem") + 5 * drift("$key:mem", t, 1_800_000), 5.0, 98.0),
        )
    }

    /** What a sample says about a service: failing, worse than it should be, or fine. */
    fun healthOf(service: Service, sample: Sample): Health = when {
        sample.errorRate >= 0.1 -> Health.Down
        sample.errorRate >= 0.02 || sample.p95 > service.latency * 2.7 * 1.5 -> Health.Degraded
        else -> Health.Healthy
    }

    val WINDOWS = listOf(
        Window(WindowId.M15, 15 * MINUTE, 15_000),
        Window(WindowId.H1, HOUR, MINUTE),
        Window(WindowId.H6, 6 * HOUR, 5 * MINUTE),
        Window(WindowId.H24, DAY, 20 * MINUTE),
    )

    fun windowOf(id: WindowId): Window = WINDOWS.first { it.id == id }

    /** The last step boundary at or before `now`: a chart changes when a step ends, not each tick. */
    fun windowEnd(window: Window, now: Long): Long = floor(now.toDouble() / window.stepMs).toLong() * window.stepMs

    private fun steps(window: Window, now: Long): LongProgression {
        val end = windowEnd(window, now)
        return (end - window.ms + window.stepMs)..end step window.stepMs
    }

    /** One service's metrics over a window, a row for each step, oldest first. */
    fun series(service: Service, env: Env, window: Window, now: Long, effects: List<Effect>): List<SeriesRow> =
        steps(window, now).map { t ->
            val sample = sampleAt(service, env, t, effects)
            val client = sample.rps * 0.014 * (1 + 0.4 * drift("${service.id}:${env.key}:4xx", t, 180_000))
            val server = sample.rps * sample.errorRate
            SeriesRow(
                at = t,
                rps = round(sample.rps, 1),
                ok = round(max(0.0, sample.rps - client - server), 1),
                client = round(client, 1),
                server = round(server, 1),
                errorRate = round(sample.errorRate, 4),
                p50 = round(sample.p50),
                p95 = round(sample.p95),
                p99 = round(sample.p99),
            )
        }

    /** Requests a second by team over a window, a row for each step: what the fleet's traffic is made of. */
    fun fleetTraffic(services: List<Service>, env: Env, window: Window, now: Long, effects: List<Effect>): List<Pair<Long, Map<String, Double>>> {
        val teams = services.map { it.team }.distinct()
        return steps(window, now).map { t ->
            val sums = teams.associateWith { 0.0 }.toMutableMap()
            for (service in services) sums[service.team] = sums.getValue(service.team) + sampleAt(service, env, t, effects).rps
            t to sums.mapValues { round(it.value) }
        }
    }

    fun teams(services: List<Service>): List<String> = services.map { it.team }.distinct()

    fun fleetAt(services: List<Service>, env: Env, t: Long, effects: List<Effect>): Fleet {
        var rps = 0.0
        var failed = 0.0
        var p95 = 0.0
        var p95Service: String? = null
        var healthy = 0
        for (service in services) {
            val sample = sampleAt(service, env, t, effects)
            rps += sample.rps
            failed += sample.rps * sample.errorRate
            if (service.tier == Tier.Critical && sample.p95 > p95) {
                p95 = sample.p95
                p95Service = service.id
            }
            if (healthOf(service, sample) == Health.Healthy) healthy += 1
        }
        return Fleet(rps, if (rps == 0.0) 0.0 else failed / rps, p95, p95Service, healthy, services.size)
    }

    /** A few recent values of one measure, oldest first, for a sparkline. */
    fun recent(now: Long, points: Int = 12, stepMs: Long = MINUTE, read: (Long) -> Double): List<Double> {
        val end = floor(now.toDouble() / stepMs).toLong() * stepMs
        return (0 until points).map { index -> read(end - (points - 1 - index) * stepMs) }
    }

    /** The mean error rate of each service in each of the last `hours` hours. */
    fun errorGrid(services: List<Service>, env: Env, now: Long, effects: List<Effect>, hours: Int = 12): List<ErrorCell> {
        val thisHour = now / HOUR * HOUR
        return services.flatMap { service ->
            (hours - 1 downTo 0).map { back ->
                val start = thisHour - back * HOUR
                var sum = 0.0
                var count = 0
                var t = start
                while (t < start + HOUR && t <= now) {
                    sum += sampleAt(service, env, t, effects).errorRate
                    count += 1
                    t += 5 * MINUTE
                }
                ErrorCell(service.id, start, if (count == 0) 0.0 else round(sum / count, 4))
            }
        }
    }

    /**
     * A sample of request latencies in milliseconds, as a trace store would return: most near
     * the median and a long tail of slow ones. It changes every ten seconds.
     */
    fun latencySample(service: Service, env: Env, now: Long, effects: List<Effect>, count: Int = 400): List<Double> {
        val bucket = now / 10_000
        val next = stream("${service.id}:${env.key}:latency:$bucket")
        val median = sampleAt(service, env, now, effects).p50
        return (0 until count).map {
            // Box–Muller: two uniform draws make one normal one.
            val normal = sqrt(-2 * ln(1 - next())) * cos(2 * PI * next())
            round(median * exp(0.52 * normal), 1)
        }
    }

    fun instanceCount(service: Service, env: Env): Int = when (env) {
        Env.Production -> service.instances
        Env.Staging -> 2
        Env.Development -> 1
    }

    /**
     * A service's instances in an environment. Each started when the running version was
     * deployed, or when a person last restarted it, and it takes twenty seconds to come back.
     */
    fun instances(
        service: Service,
        env: Env,
        now: Long,
        effects: List<Effect>,
        deployedAt: Long,
        restarts: Map<String, Long>,
        zones: List<String>,
    ): List<Instance> {
        val sample = sampleAt(service, env, now, effects)
        return (0 until instanceCount(service, env)).map { index ->
            val slot = "${service.id}:${env.key}:$index"
            val restartedAt = restarts[slot] ?: 0L
            val startedAt = max(deployedAt, restartedAt)
            val restarting = restartedAt > 0 && now - restartedAt < RESTART_MS
            val lean = drift("$slot:lean", now, 50_000)
            Instance(
                slot = slot,
                id = "${service.name}-${token("${service.id}:${env.key}:$deployedAt", 5)}-${token("$slot:$startedAt", 5)}",
                zone = zones.getOrElse(index % max(1, zones.size)) { "" },
                status = if (restarting) InstanceStatus.Restarting else InstanceStatus.Healthy,
                cpu = if (restarting) 0 else clamp(sample.cpu * (1 + 0.18 * lean), 1.0, 99.0).roundToLong().toInt(),
                memory = if (restarting) 0 else clamp(sample.memory * (1 + 0.1 * lean), 1.0, 99.0).roundToLong().toInt(),
                startedAt = startedAt,
            )
        }
    }

    /** The stretches a seeded incident made its services worse for. */
    fun incidentEffects(incidents: List<Incident>): List<Effect> = incidents.flatMap { incident ->
        val impact = incident.impact ?: return@flatMap emptyList()
        incident.serviceIds.map {
            Effect(it, incident.env, incident.startedAt, incident.resolvedAt ?: Long.MAX_VALUE, impact.errors, impact.latency)
        }
    }
}
