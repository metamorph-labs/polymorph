// What each list shows: the filters a person sets on Services, Deploys,
// Incidents and Alerts, and the records that pass them in the order each list
// keeps. The screens hold the filters for the session, so a list left and come
// back to shows what it showed.

package dev.polymorph.examples.nightjar

import kotlin.math.max

data class ServiceFilter(val query: String = "", val team: String? = null, val health: Health? = null, val tier: Tier? = null) {
    val filtered: Boolean get() = query.isNotBlank() || team != null || health != null || tier != null
}

data class DeployFilter(val query: String = "", val serviceId: String? = null, val status: DeployStatus? = null, val page: Int = 1) {
    val filtered: Boolean get() = query.isNotBlank() || serviceId != null || status != null
}

enum class IncidentShow { All, Open, Resolved }

data class IncidentFilter(val query: String = "", val show: IncidentShow = IncidentShow.All, val severity: Severity? = null) {
    val filtered: Boolean get() = query.isNotBlank() || show != IncidentShow.All || severity != null
}

data class RuleFilter(val query: String = "", val state: RuleState? = null) {
    val filtered: Boolean get() = query.isNotBlank() || state != null
}

object Lists {
    const val DEPLOYS_PAGE = 15

    private fun String.has(query: String) = lowercase().contains(query.trim().lowercase())

    /** The services that pass, the least healthy first, then by name. */
    fun services(services: List<Service>, health: (Service) -> Health, filter: ServiceFilter): List<Service> = services
        .filter { service ->
            (filter.query.isBlank() || service.name.has(filter.query) || service.team.has(filter.query) || service.language.has(filter.query)) &&
                (filter.team == null || service.team == filter.team) &&
                (filter.tier == null || service.tier == filter.tier) &&
                (filter.health == null || health(service) == filter.health)
        }
        .sortedWith(compareByDescending<Service> { health(it).ordinal }.thenBy { it.name })

    /** The deploys to `env` that pass, newest first. */
    fun deploys(deploys: List<Deploy>, env: Env, now: Long, nameOf: (String) -> String, filter: DeployFilter): List<Deploy> = deploys
        .filter { it.env == env && it.startedAt <= now }
        .filter { deploy ->
            (filter.serviceId == null || deploy.serviceId == filter.serviceId) &&
                (filter.status == null || Deploys.read(deploy, now).status == filter.status) &&
                (
                    filter.query.isBlank() || deploy.version.has(filter.query) || deploy.note.has(filter.query) ||
                        nameOf(deploy.byId).has(filter.query) || deploy.id.has(filter.query)
                    )
        }
        .sortedByDescending { it.startedAt }

    fun pageCount(count: Int, size: Int = DEPLOYS_PAGE): Int = max(1, (count + size - 1) / size)

    fun page(items: List<Deploy>, page: Int, size: Int = DEPLOYS_PAGE): List<Deploy> {
        val at = (page.coerceIn(1, pageCount(items.size, size)) - 1) * size
        return items.drop(at).take(size)
    }

    /** The incidents that pass, the open ones first, then the newest. */
    fun incidents(incidents: List<Incident>, serviceName: (String) -> String, filter: IncidentFilter): List<Incident> = incidents
        .filter { incident ->
            when (filter.show) {
                IncidentShow.All -> true
                IncidentShow.Open -> incident.open
                IncidentShow.Resolved -> !incident.open
            } &&
                (filter.severity == null || incident.severity == filter.severity) &&
                (
                    filter.query.isBlank() || incident.title.has(filter.query) || incident.id.has(filter.query) ||
                        incident.serviceIds.any { serviceName(it).has(filter.query) }
                    )
        }
        .sortedWith(compareBy<Incident> { if (it.open) 0 else 1 }.thenByDescending { it.startedAt })

    /** The rules of `env` that pass, in the order they were made. */
    fun rules(rules: List<AlertRule>, env: Env, serviceName: (String) -> String, state: (AlertRule) -> RuleState, filter: RuleFilter): List<AlertRule> = rules
        .filter { it.env == env }
        .filter { rule ->
            (filter.state == null || state(rule) == filter.state) &&
                (filter.query.isBlank() || rule.name.has(filter.query) || serviceName(rule.serviceId).has(filter.query))
        }
}
