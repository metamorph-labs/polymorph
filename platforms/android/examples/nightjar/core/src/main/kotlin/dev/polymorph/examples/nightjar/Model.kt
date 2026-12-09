// The records Nightjar holds. A moment is milliseconds since the epoch. The
// enums carry the key the seed and the stored file write them with.

package dev.polymorph.examples.nightjar

enum class Env(val key: String) {
    Production("production"),
    Staging("staging"),
    Development("development"),
    ;

    companion object {
        fun of(key: String?): Env = entries.firstOrNull { it.key == key } ?: Production
    }
}

enum class Tier(val key: String) {
    Critical("critical"),
    Standard("standard"),
    Internal("internal"),
    ;

    companion object {
        fun of(key: String?): Tier = entries.firstOrNull { it.key == key } ?: Standard
    }
}

data class Person(val id: String, val name: String, val title: String, val account: Boolean)

data class Service(
    val id: String,
    /** What the team calls it, which is also its deployment name. */
    val name: String,
    val summary: String,
    val team: String,
    val tier: Tier,
    val language: String,
    val repository: String,
    /** Requests a second in production at the middle of the day. */
    val rps: Double,
    /** The median latency in milliseconds when nothing is wrong. */
    val latency: Double,
    /** The share of requests that fail when nothing is wrong, 0 to 1. */
    val errorRate: Double,
    /** How many instances production runs. */
    val instances: Int,
)

/** A value a configuration holds: text, a number or a flag. */
sealed interface ConfigValue {
    data class Text(val value: String) : ConfigValue
    data class Number(val value: Double) : ConfigValue
    data class Flag(val value: Boolean) : ConfigValue
}

/** One change to a service's configuration: the value at a path of keys. */
data class ConfigChange(val path: List<String>, val value: ConfigValue)

data class CodeChange(val file: String, val before: String, val after: String)

data class Release(
    val serviceId: String,
    val version: String,
    val commit: String,
    val authorId: String,
    val message: String,
    val builtAt: Long,
    val config: List<ConfigChange>,
    val code: CodeChange,
)

enum class Strategy(val key: String) {
    Rolling("rolling"),
    Canary("canary"),
    Rollback("rollback"),
    ;

    companion object {
        fun of(key: String?): Strategy = entries.firstOrNull { it.key == key } ?: Rolling
    }
}

/** What a release does to a service while it is the one running: the seeded fault. */
data class Regression(
    /** Added to the error rate, 0 to 1. */
    val errors: Double,
    /** Multiplies the latency. */
    val latency: Double,
)

data class Deploy(
    val id: String,
    val serviceId: String,
    val env: Env,
    val version: String,
    /** The version that ran before, which a rollback returns to. */
    val previousVersion: String?,
    val strategy: Strategy,
    /** How long a canary bakes, in seconds. */
    val bakeSeconds: Int,
    val byId: String,
    val note: String,
    val startedAt: Long,
    /** The moment it was paused, while it is. */
    val pausedAt: Long? = null,
    /** The time it has spent paused before now, in milliseconds. */
    val pausedMs: Long = 0,
    /** The step a seeded deploy fails at. */
    val failsAt: Int? = null,
    /** The moment a person stopped it by rolling back before it ended. */
    val cancelledAt: Long? = null,
    /** The deploy this one rolls back. */
    val rollbackOf: String? = null,
    /** The rollback that replaced this one. */
    val rolledBackBy: String? = null,
    val regression: Regression? = null,
    /** Whether its end has been written to the audit trail. */
    val settled: Boolean = true,
    /** Its detail fails to load the first time, which shows the screen's failed state. */
    val archived: Boolean = false,
)

enum class Severity(val key: String) {
    Sev1("sev1"),
    Sev2("sev2"),
    Sev3("sev3"),
    ;

    companion object {
        fun of(key: String?): Severity = entries.firstOrNull { it.key == key } ?: Sev3
    }
}

enum class IncidentStatus(val key: String) {
    Investigating("investigating"),
    Identified("identified"),
    Monitoring("monitoring"),
    Resolved("resolved"),
    ;

    companion object {
        fun of(key: String?): IncidentStatus = entries.firstOrNull { it.key == key } ?: Investigating
    }
}

data class IncidentUpdate(val id: String, val at: Long, val byId: String, val status: IncidentStatus, val text: String)

data class IncidentReview(val summary: String, val impact: String, val cause: String, val followUps: List<String>)

data class Incident(
    val id: String,
    val title: String,
    val severity: Severity,
    val env: Env,
    val serviceIds: List<String>,
    val commanderId: String,
    val startedAt: Long,
    val resolvedAt: Long?,
    val status: IncidentStatus,
    val updates: List<IncidentUpdate>,
    val review: IncidentReview?,
    /** What a seeded incident did to its services while it was open. */
    val impact: Regression?,
) {
    val open: Boolean get() = status != IncidentStatus.Resolved
}

enum class Metric(val key: String) {
    ErrorRate("errorRate"),
    P95("p95"),
    Rps("rps"),
    Cpu("cpu"),
    ;

    companion object {
        fun of(key: String?): Metric = entries.firstOrNull { it.key == key } ?: ErrorRate
    }
}

enum class Comparison(val key: String) {
    Above("above"),
    Below("below"),
    ;

    companion object {
        fun of(key: String?): Comparison = entries.firstOrNull { it.key == key } ?: Above
    }
}

enum class RuleSeverity(val key: String) {
    Page("page"),
    Ticket("ticket"),
    ;

    companion object {
        fun of(key: String?): RuleSeverity = entries.firstOrNull { it.key == key } ?: Ticket
    }
}

data class AlertRule(
    val id: String,
    val name: String,
    val serviceId: String,
    val env: Env,
    val metric: Metric,
    val comparison: Comparison,
    /** In the metric's unit: percent, milliseconds, requests a second, percent. */
    val threshold: Double,
    /** How long the condition holds before the rule fires, in seconds. */
    val forSeconds: Int,
    val severity: RuleSeverity,
    val channels: List<String>,
    val description: String,
    val enabled: Boolean,
    val mutedUntil: Long?,
)

data class Token(
    val id: String,
    val name: String,
    /** The start of the secret, which is safe to show. */
    val prefix: String,
    val secret: String,
    val scopes: List<String>,
    val createdById: String,
    val createdAt: Long,
    val lastUsedAt: Long?,
    val expiresAt: Long?,
)

enum class AuditSource(val key: String) {
    Console("console"),
    Cli("cli"),
    Api("api"),
    ;

    companion object {
        fun of(key: String?): AuditSource = entries.firstOrNull { it.key == key } ?: Console
    }
}

/** A value an audit entry's detail holds. */
sealed interface Detail {
    data class Text(val value: String) : Detail
    data class Number(val value: Double) : Detail
    data class Flag(val value: Boolean) : Detail
    data object Nothing : Detail
}

data class AuditEvent(
    val id: String,
    val at: Long,
    val actorId: String,
    /** A dotted name: `deploy.started`, `token.rotated`. */
    val action: String,
    /** What it was done to, in words. */
    val target: String,
    /** The place of the target, when it has one: `/deploys/d-1201`. */
    val href: String?,
    val source: AuditSource,
    val ip: String,
    val detail: List<Pair<String, Detail>>,
)

enum class WindowId(val key: String) {
    M15("15m"),
    H1("1h"),
    H6("6h"),
    H24("24h"),
    ;

    companion object {
        fun of(key: String?): WindowId = entries.firstOrNull { it.key == key } ?: H1
    }
}

enum class ClockZone(val key: String) {
    Local("local"),
    Utc("utc"),
    ;

    companion object {
        fun of(key: String?): ClockZone = entries.firstOrNull { it.key == key } ?: Local
    }
}

/** The density a person chose; `System` is the pairing's own. */
enum class Density(val key: String) {
    System("system"),
    Compact("compact"),
    Standard("standard"),
    Comfortable("comfortable"),
    ;

    companion object {
        fun of(key: String?): Density = entries.firstOrNull { it.key == key } ?: System
    }
}

/** The mode a person chose; `System` is the pairing's own. */
enum class ModeChoice(val key: String) {
    System("system"),
    Light("light"),
    Dark("dark"),
    ;

    companion object {
        fun of(key: String?): ModeChoice = entries.firstOrNull { it.key == key } ?: System
    }
}

data class Settings(
    /** The names people gave their accounts, by person. */
    val names: Map<String, String> = emptyMap(),
    val clock: ClockZone = ClockZone.Local,
    val window: WindowId = WindowId.H1,
    val density: Density = Density.System,
    val notifyDeploys: Boolean = true,
    val notifyIncidents: Boolean = true,
    val wrapLogs: Boolean = true,
    /** The pairing worn, `system/palette`. */
    val pairing: String = DEFAULT_PAIRING,
    val mode: ModeChoice = ModeChoice.System,
) {
    companion object {
        const val DEFAULT_PAIRING = "terminal/petrol"
    }
}

/** A labelled choice from the catalogue: an alert channel or a token scope. */
data class Choice(val value: String, val label: String)
