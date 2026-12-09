// Everything a person changes, and the store that changes it. The state starts
// from the seeded history and is written to a file on each change, so what a
// person does is still there after a relaunch. Metrics and log lines are not in
// it: they are computed from it and the clock. Every change a person makes is
// written to the audit trail, as the web app's reducer does.

package dev.polymorph.examples.nightjar

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.longOrNull
import kotlinx.serialization.json.put

/** Where the state is kept between launches. */
interface Storage {
    fun read(): String?
    fun write(text: String)
}

data class ConsoleState(
    /** The moment the seeded history was laid down. */
    val seededAt: Long,
    /** The person signed in, or null. */
    val accountId: String? = null,
    val env: Env = Env.Production,
    /** The moment the clock stopped, while live data is paused. */
    val pausedAt: Long? = null,
    val deploys: List<Deploy>,
    val incidents: List<Incident>,
    val rules: List<AlertRule>,
    val tokens: List<Token>,
    val audit: List<AuditEvent>,
    /** When each instance was last restarted by a person, by its slot. */
    val restarts: Map<String, Long> = emptyMap(),
    val settings: Settings = Settings(),
    /** The last number an id was made from. */
    val serial: Int,
) {
    val live: Boolean get() = pausedAt == null

    /** The incidents that are not resolved, the most severe first, then the newest. */
    val openIncidents: List<Incident>
        get() = incidents.filter { it.open }.sortedWith(compareBy<Incident> { it.severity.ordinal }.thenByDescending { it.startedAt })

    fun deploy(id: String): Deploy? = deploys.firstOrNull { it.id == id }

    fun incident(id: String): Incident? = incidents.firstOrNull { it.id == id }

    fun rule(id: String): AlertRule? = rules.firstOrNull { it.id == id }

    fun token(id: String): Token? = tokens.firstOrNull { it.id == id }
}

data class DeployDraft(
    val serviceId: String? = null,
    val env: Env = Env.Production,
    val version: String? = null,
    val strategy: Strategy = Strategy.Rolling,
    val bakeSeconds: Int? = 60,
    val note: String = "",
)

data class IncidentDraft(
    val title: String = "",
    val severity: Severity = Severity.Sev2,
    val env: Env = Env.Production,
    val serviceIds: List<String> = emptyList(),
    val summary: String = "",
)

/** A deploy that ended since the last look, and how. */
data class Ended(val deploy: Deploy, val status: DeployStatus)

class Console(val seed: Seed, private val storage: Storage?, private val clock: () -> Long) {
    val catalog: Catalog = seed.catalog

    private val mutable = MutableStateFlow(storage?.read()?.let(::read) ?: fresh(clock()))
    val state: StateFlow<ConsoleState> = mutable.asStateFlow()

    private var releaseCache: Pair<Long, List<Release>>? = null

    /** The releases, a function of the seeded moment, computed once for it. */
    val releases: List<Release>
        get() {
            val seededAt = mutable.value.seededAt
            releaseCache?.let { (at, releases) -> if (at == seededAt) return releases }
            return seed.releases(seededAt).also { releaseCache = seededAt to it }
        }

    fun releasesOf(serviceId: String): List<Release> = releases.filter { it.serviceId == serviceId }

    /** The moment the screens show: the clock, or the moment live data was paused at. */
    fun now(): Long = mutable.value.pausedAt ?: clock()

    private fun fresh(now: Long): ConsoleState {
        val history = seed.history(now)
        return ConsoleState(
            seededAt = now,
            deploys = history.deploys,
            incidents = history.incidents,
            rules = history.rules,
            tokens = history.tokens,
            audit = history.audit,
            serial = history.serial,
        )
    }

    private fun change(transform: (ConsoleState) -> ConsoleState) {
        mutable.update(transform)
        storage?.write(write(mutable.value))
    }

    /** A person's name, as they set it in Settings or as the directory has it. */
    fun nameOf(personId: String): String =
        mutable.value.settings.names[personId] ?: catalog.person(personId)?.name ?: personId

    fun serviceName(id: String): String = catalog.service(id)?.name ?: id

    private fun deployTarget(deploy: Deploy) = "${serviceName(deploy.serviceId)} ${deploy.version} to ${deploy.env.key}"

    /** The state with one more event at the head of its trail, by the person signed in. */
    private fun ConsoleState.logged(
        at: Long,
        action: String,
        target: String,
        href: String?,
        detail: List<Pair<String, Detail>> = emptyList(),
        source: AuditSource = AuditSource.Console,
        actorId: String = accountId ?: "ci",
    ): ConsoleState {
        val event = AuditEvent("e-${5000 + audit.size + 1}", at, actorId, action, target, href, source, IP, detail)
        return copy(audit = listOf(event) + audit)
    }

    private fun text(value: String) = Detail.Text(value)

    /* Session ------------------------------------------------------------------ */

    fun signIn(accountId: String) = change { it.copy(accountId = accountId).logged(now(), "session.started", CONSOLE, null) }

    fun signOut() = change { it.logged(now(), "session.ended", CONSOLE, null).copy(accountId = null) }

    fun setEnv(env: Env) = change { it.copy(env = env) }

    /** Pauses or resumes the clock every screen reads. */
    fun setLive(on: Boolean) = change {
        when {
            on -> it.copy(pausedAt = null)
            it.pausedAt == null -> it.copy(pausedAt = clock())
            else -> it
        }
    }

    fun rename(name: String) = change { state ->
        val id = state.accountId ?: return@change state
        state.copy(settings = state.settings.copy(names = state.settings.names + (id to name.trim())))
    }

    fun setSettings(transform: (Settings) -> Settings) = change { it.copy(settings = transform(it.settings)) }

    /** The seeded history again, laid down now. The account, the look and the preferences stay. */
    fun reset() = change { fresh(clock()).copy(accountId = it.accountId, settings = it.settings, env = it.env) }

    /* Deploys ------------------------------------------------------------------ */

    /** Starts a deploy from a complete draft and returns its id. */
    fun startDeploy(draft: DeployDraft): String {
        val at = now()
        val serviceId = draft.serviceId ?: return ""
        val version = draft.version ?: return ""
        val state = mutable.value
        val id = "d-${state.serial + 1}"
        val running = Deploys.current(state.deploys, serviceId, draft.env, at)
        val deploy = Deploy(
            id = id,
            serviceId = serviceId,
            env = draft.env,
            version = version,
            previousVersion = running?.version,
            strategy = draft.strategy,
            bakeSeconds = if (draft.strategy == Strategy.Canary) draft.bakeSeconds ?: 60 else 0,
            byId = state.accountId ?: "ci",
            note = draft.note.trim(),
            startedAt = at,
            settled = false,
        )
        change {
            it.copy(deploys = it.deploys + deploy, serial = it.serial + 1).logged(
                at,
                "deploy.started",
                deployTarget(deploy),
                "/deploys/$id",
                listOf(
                    "deploy" to text(id),
                    "service" to text(serviceId),
                    "environment" to text(deploy.env.key),
                    "version" to text(version),
                    "strategy" to text(deploy.strategy.key),
                ),
            )
        }
        return id
    }

    fun setPaused(id: String, pausing: Boolean) = change { state ->
        val at = now()
        val deploy = state.deploy(id) ?: return@change state
        if (pausing == (deploy.pausedAt != null)) return@change state
        if (!Deploys.read(deploy, at).active) return@change state
        val next = if (pausing) deploy.copy(pausedAt = at) else deploy.copy(pausedAt = null, pausedMs = deploy.pausedMs + (at - (deploy.pausedAt ?: at)))
        state.copy(deploys = state.deploys.map { if (it.id == id) next else it })
            .logged(at, if (pausing) "deploy.paused" else "deploy.resumed", deployTarget(deploy), "/deploys/$id", listOf("deploy" to text(id)))
    }

    /** Rolls a deploy back to the version before it and returns the rollback's id, or null when it cannot be. */
    fun rollBack(id: String): String? {
        val at = now()
        val state = mutable.value
        val deploy = state.deploy(id) ?: return null
        val previous = deploy.previousVersion ?: return null
        if (deploy.rolledBackBy != null || deploy.strategy == Strategy.Rollback) return null
        val reading = Deploys.read(deploy, at)
        if (reading.status == DeployStatus.Failed) return null
        val rollbackId = "d-${state.serial + 1}"
        val rollback = Deploy(
            id = rollbackId,
            serviceId = deploy.serviceId,
            env = deploy.env,
            version = previous,
            previousVersion = deploy.version,
            strategy = Strategy.Rollback,
            bakeSeconds = 0,
            byId = state.accountId ?: "ci",
            note = "Rollback of ${deploy.version}",
            startedAt = at,
            rollbackOf = deploy.id,
            settled = false,
        )
        val stopped = deploy.copy(
            rolledBackBy = rollbackId,
            // A deploy that is still running stops where it is.
            cancelledAt = if (reading.endedAt == null) at else null,
            pausedAt = null,
            settled = true,
        )
        change {
            it.copy(deploys = it.deploys.map { held -> if (held.id == id) stopped else held } + rollback, serial = it.serial + 1).logged(
                at,
                "deploy.rolled_back",
                deployTarget(deploy),
                "/deploys/$rollbackId",
                listOf("deploy" to text(id), "rollback" to text(rollbackId), "from" to text(deploy.version), "to" to text(previous)),
            )
        }
        return rollbackId
    }

    /** Writes each deploy that has ended since the last look to the trail once, and returns them. */
    fun settle(): List<Ended> {
        val at = now()
        val state = mutable.value
        val ended = state.deploys.filter { !it.settled && Deploys.read(it, at).endedAt != null }
        if (ended.isEmpty()) return emptyList()
        val ids = ended.map { it.id }.toSet()
        change { current ->
            var next = current.copy(deploys = current.deploys.map { if (it.id in ids) it.copy(settled = true) else it })
            for (deploy in ended) {
                val reading = Deploys.read(deploy, at)
                next = next.logged(
                    reading.endedAt ?: at,
                    if (reading.status == DeployStatus.Failed) "deploy.failed" else "deploy.finished",
                    deployTarget(deploy),
                    "/deploys/${deploy.id}",
                    listOf("deploy" to text(deploy.id), "seconds" to Detail.Number((reading.elapsedMs / 1000.0).toLong().toDouble())),
                    AuditSource.Api,
                    actorId = "ci",
                )
            }
            next
        }
        return ended.map { Ended(it, Deploys.read(it, at).status) }
    }

    fun restart(slot: String, instanceId: String, serviceId: String) = change {
        val at = now()
        it.copy(restarts = it.restarts + (slot to at)).logged(
            at,
            "instance.restarted",
            instanceId,
            "/services/$serviceId",
            listOf("instance" to text(instanceId), "service" to text(serviceId)),
        )
    }

    /* Incidents ---------------------------------------------------------------- */

    /** Declares an incident and returns its id. */
    fun declare(draft: IncidentDraft): String {
        val at = now()
        val state = mutable.value
        val last = (state.incidents.mapNotNull { it.id.removePrefix("INC-").toIntOrNull() } + 141).max()
        val id = "INC-${last + 1}"
        val me = state.accountId ?: "imani"
        val incident = Incident(
            id = id,
            title = draft.title.trim(),
            severity = draft.severity,
            env = draft.env,
            serviceIds = draft.serviceIds,
            commanderId = me,
            startedAt = at,
            resolvedAt = null,
            status = IncidentStatus.Investigating,
            updates = listOf(IncidentUpdate("$id-u1", at, me, IncidentStatus.Investigating, draft.summary.trim())),
            review = null,
            impact = null,
        )
        change {
            it.copy(incidents = listOf(incident) + it.incidents).logged(
                at,
                "incident.declared",
                "$id ${incident.title}",
                "/incidents/$id",
                listOf("incident" to text(id), "severity" to text(draft.severity.key), "services" to text(draft.serviceIds.joinToString(", "))),
            )
        }
        return id
    }

    fun updateIncident(id: String, status: IncidentStatus, text: String) = change { state ->
        val at = now()
        val incident = state.incident(id) ?: return@change state
        if (!incident.open) return@change state
        val resolved = status == IncidentStatus.Resolved
        val update = IncidentUpdate("$id-u${incident.updates.size + 1}", at, state.accountId ?: "imani", status, text.trim())
        val next = incident.copy(status = status, resolvedAt = if (resolved) at else null, updates = incident.updates + update)
        state.copy(incidents = state.incidents.map { if (it.id == id) next else it }).logged(
            at,
            if (resolved) "incident.resolved" else "incident.updated",
            "$id ${incident.title}",
            "/incidents/$id",
            listOf("incident" to text(id), "status" to text(status.key)),
        )
    }

    /** Reopening takes back the update that resolved it, so the incident reads as it did before. */
    fun reopen(id: String) = change { state ->
        val incident = state.incident(id) ?: return@change state
        if (incident.open) return@change state
        val updates = incident.updates.dropLast(1)
        val next = incident.copy(status = updates.lastOrNull()?.status ?: IncidentStatus.Investigating, resolvedAt = null, updates = updates)
        state.copy(incidents = state.incidents.map { if (it.id == id) next else it }).logged(
            now(),
            "incident.reopened",
            "$id ${incident.title}",
            "/incidents/$id",
            listOf("incident" to text(id), "status" to text(next.status.key)),
        )
    }

    /* Alert rules -------------------------------------------------------------- */

    /** Saves a draft as a new rule, or over the rule `id`, and returns the rule's id. */
    fun saveRule(id: String?, draft: RuleDraft): String {
        val at = now()
        val state = mutable.value
        val existing = id?.let(state::rule)
        val ruleId = existing?.id ?: "r-${state.serial + 1}"
        val rule = AlertRule(
            id = ruleId,
            name = draft.name.trim(),
            serviceId = draft.serviceId ?: "",
            env = existing?.env ?: state.env,
            metric = draft.metric,
            comparison = draft.comparison,
            threshold = draft.threshold ?: 0.0,
            forSeconds = draft.forSeconds ?: 0,
            severity = draft.severity,
            channels = draft.channels,
            description = draft.description.trim(),
            enabled = existing?.enabled ?: true,
            mutedUntil = existing?.mutedUntil,
        )
        change {
            it.copy(
                rules = if (existing == null) it.rules + rule else it.rules.map { held -> if (held.id == ruleId) rule else held },
                serial = if (existing == null) it.serial + 1 else it.serial,
            ).logged(
                at,
                if (existing == null) "rule.created" else "rule.updated",
                rule.name,
                "/alerts/$ruleId",
                listOf(
                    "rule" to text(ruleId),
                    "metric" to text(rule.metric.key),
                    "comparison" to text(rule.comparison.key),
                    "threshold" to Detail.Number(rule.threshold),
                    "forSeconds" to Detail.Number(rule.forSeconds.toDouble()),
                ),
            )
        }
        return ruleId
    }

    fun setEnabled(id: String, on: Boolean) = change { state ->
        val rule = state.rule(id) ?: return@change state
        state.copy(rules = state.rules.map { if (it.id == id) rule.copy(enabled = on) else it })
            .logged(now(), if (on) "rule.enabled" else "rule.disabled", rule.name, "/alerts/$id", listOf("rule" to text(id)))
    }

    /** Mutes a rule for an hour, or unmutes it with null. */
    fun mute(id: String, forMs: Long?) = change { state ->
        val rule = state.rule(id) ?: return@change state
        val until = forMs?.let { now() + it }
        state.copy(rules = state.rules.map { if (it.id == id) rule.copy(mutedUntil = until) else it })
            .logged(now(), if (until == null) "rule.unmuted" else "rule.muted", rule.name, "/alerts/$id", listOf("rule" to text(id)))
    }

    /** Deletes a rule and returns it with its place, which an undo puts it back at. */
    fun deleteRule(id: String): Pair<AlertRule, Int>? {
        val state = mutable.value
        val index = state.rules.indexOfFirst { it.id == id }
        if (index < 0) return null
        val rule = state.rules[index]
        change { it.copy(rules = it.rules.filter { held -> held.id != id }).logged(now(), "rule.deleted", rule.name, null, listOf("rule" to text(id))) }
        return rule to index
    }

    fun restoreRule(rule: AlertRule, index: Int) = change { state ->
        if (state.rule(rule.id) != null) return@change state
        val rules = state.rules.toMutableList().apply { add(minOf(index, size), rule) }
        state.copy(rules = rules).logged(now(), "rule.restored", rule.name, "/alerts/${rule.id}", listOf("rule" to text(rule.id)))
    }

    /* Tokens ------------------------------------------------------------------- */

    /** Creates a token and returns its id. */
    fun createToken(name: String, scopes: List<String>, expiresInDays: Int?): String {
        val at = now()
        val state = mutable.value
        val id = "t-${state.serial + 1}"
        val (prefix, secret) = Random.secretFor("$id:$at")
        val token = Token(
            id = id,
            name = name.trim(),
            prefix = prefix,
            secret = secret,
            scopes = scopes,
            createdById = state.accountId ?: "imani",
            createdAt = at,
            lastUsedAt = null,
            expiresAt = expiresInDays?.let { at + it * Metrics.DAY },
        )
        change {
            it.copy(tokens = it.tokens + token, serial = it.serial + 1).logged(
                at,
                "token.created",
                token.name,
                "/access",
                listOf("token" to text(id), "prefix" to text(prefix), "scopes" to text(scopes.joinToString(", "))),
            )
        }
        return id
    }

    fun rotate(id: String) = change { state ->
        val at = now()
        val token = state.token(id) ?: return@change state
        val (prefix, secret) = Random.secretFor("$id:$at")
        val next = token.copy(prefix = prefix, secret = secret, lastUsedAt = null)
        state.copy(tokens = state.tokens.map { if (it.id == id) next else it }).logged(
            at,
            "token.rotated",
            token.name,
            "/access",
            listOf("token" to text(id), "oldPrefix" to text(token.prefix), "newPrefix" to text(prefix)),
        )
    }

    /** Revokes a token and returns it with its place, which an undo puts it back at. */
    fun revoke(id: String): Pair<Token, Int>? {
        val state = mutable.value
        val index = state.tokens.indexOfFirst { it.id == id }
        if (index < 0) return null
        val token = state.tokens[index]
        change {
            it.copy(tokens = it.tokens.filter { held -> held.id != id })
                .logged(now(), "token.revoked", token.name, "/access", listOf("token" to text(id), "prefix" to text(token.prefix)))
        }
        return token to index
    }

    fun restoreToken(token: Token, index: Int) = change { state ->
        if (state.token(token.id) != null) return@change state
        val tokens = state.tokens.toMutableList().apply { add(minOf(index, size), token) }
        state.copy(tokens = tokens).logged(now(), "token.restored", token.name, "/access", listOf("token" to text(token.id)))
    }

    /* The stored file ---------------------------------------------------------- */

    private fun read(text: String): ConsoleState? = runCatching {
        val root = Codec.parse(text)
        if ((root["version"] as? JsonPrimitive)?.intOrNull != VERSION) return null
        fun long(key: String) = (root[key] as? JsonPrimitive)?.longOrNull
        val seededAt = long("seededAt") ?: return null
        ConsoleState(
            seededAt = seededAt,
            accountId = (root["accountId"] as? JsonPrimitive)?.takeIf { it.isString }?.content,
            env = Env.of((root["env"] as? JsonPrimitive)?.takeIf { it.isString }?.content),
            pausedAt = long("pausedAt"),
            deploys = Codec.array(root["deploys"]).map { Codec.deploy(it as JsonObject, 0) },
            incidents = Codec.array(root["incidents"]).map { Codec.incident(it as JsonObject, 0) },
            rules = Codec.array(root["rules"]).map { Codec.rule(it as JsonObject, 0) },
            tokens = Codec.array(root["tokens"]).map { Codec.token(it as JsonObject, 0) },
            audit = Codec.array(root["audit"]).map { Codec.event(it as JsonObject, 0) },
            restarts = (root["restarts"] as? JsonObject)?.mapValues { (it.value as? JsonPrimitive)?.longOrNull ?: 0L } ?: emptyMap(),
            settings = Codec.settings(root["settings"] as? JsonObject),
            serial = (root["serial"] as? JsonPrimitive)?.intOrNull ?: 1000,
        )
    }.getOrNull()

    fun write(state: ConsoleState): String = buildJsonObject {
        put("version", VERSION)
        put("seededAt", state.seededAt)
        put("accountId", state.accountId)
        put("env", state.env.key)
        put("pausedAt", state.pausedAt)
        put("deploys", JsonArray(state.deploys.map(Codec::write)))
        put("incidents", JsonArray(state.incidents.map(Codec::write)))
        put("rules", JsonArray(state.rules.map(Codec::write)))
        put("tokens", JsonArray(state.tokens.map(Codec::write)))
        put("audit", JsonArray(state.audit.map(Codec::write)))
        put("restarts", JsonObject(state.restarts.mapValues { JsonPrimitive(it.value) }))
        put("settings", Codec.write(state.settings))
        put("serial", state.serial)
    }.toString()

    companion object {
        /** The stored format. A file of another version is ignored and the app starts from the seed. */
        const val VERSION = 1
        private const val CONSOLE = "Nightjar console"
        private const val IP = "10.24.8.117"
        const val MUTE_MS = Metrics.HOUR
    }
}
