// What stops each form: a deploy, an incident and a token. Each check returns
// the fields at fault with the words that say why, in the order the form shows
// them, so the screen's error summary and its fields read the same list.

package dev.polymorph.examples.nightjar

/** A form held while a person fills it in, and whether they have tried to submit it. */
data class Held<T>(val draft: T, val tried: Boolean = false)

data class TokenDraft(val name: String = "", val scopes: List<String> = listOf("deploys:read"), val expiresInDays: Int? = 90)

object Forms {
    const val BAKE_MIN = 10
    const val BAKE_MAX = 1800

    fun deployFaults(draft: DeployDraft, deploys: List<Deploy>, now: Long): Map<String, String> = buildMap {
        val serviceId = draft.serviceId
        val busy = serviceId != null &&
            deploys.any { it.serviceId == serviceId && it.env == draft.env && Deploys.read(it, now).active }
        if (serviceId == null) put("service", Words.NewDeploy.ERROR_SERVICE) else if (busy) put("service", Words.NewDeploy.ERROR_BUSY)
        val running = serviceId?.let { Deploys.current(deploys, it, draft.env, now) }
        val version = draft.version
        if (version == null) put("version", Words.NewDeploy.ERROR_VERSION) else if (running?.version == version) put("version", Words.NewDeploy.errorSame(version))
        val bake = draft.bakeSeconds
        if (draft.strategy == Strategy.Canary && (bake == null || bake < BAKE_MIN || bake > BAKE_MAX)) put("bake", Words.NewDeploy.ERROR_BAKE)
    }

    fun incidentFaults(draft: IncidentDraft): Map<String, String> = buildMap {
        if (draft.title.isBlank()) put("name", Words.NewIncident.ERROR_TITLE)
        if (draft.serviceIds.isEmpty()) put("services", Words.NewIncident.ERROR_SERVICES)
        if (draft.summary.isBlank()) put("summary", Words.NewIncident.ERROR_SUMMARY)
    }

    fun tokenFaults(draft: TokenDraft): Map<String, String> = buildMap {
        if (draft.name.isBlank()) put("name", Words.Access.ERROR_NAME)
        if (draft.scopes.isEmpty()) put("scopes", Words.Access.ERROR_SCOPES)
    }

    fun ruleFaults(draft: RuleDraft): Map<String, String> = Alerts.faults(draft).entries.associate { (field, fault) ->
        when (field) {
            RuleField.Name -> "name" to Words.Rule.ERROR_NAME
            RuleField.Service -> "service" to Words.Rule.ERROR_SERVICE
            RuleField.Threshold -> "threshold" to if (fault == Fault.Missing) Words.Rule.ERROR_THRESHOLD else Words.Rule.ERROR_THRESHOLD_RANGE
            RuleField.ForSeconds -> "duration" to if (fault == Fault.Missing) Words.Rule.ERROR_DURATION else Words.Rule.ERROR_DURATION_RANGE
            RuleField.Channels -> "channels" to Words.Rule.ERROR_CHANNELS
        }
    }
}
