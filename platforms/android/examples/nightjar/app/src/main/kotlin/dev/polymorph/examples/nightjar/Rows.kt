// The app's own types the screen specs name: a row of a service, a deploy and
// an incident, a place in More, and the words each list, form and Settings read.
// Each row is built from the store already written in words.

package dev.polymorph.examples.nightjar

import dev.polymorph.ui.PMBadgeTone
import dev.polymorph.ui.PMBadgeVariant
import dev.polymorph.ui.PMIconRole

/** One service as a list row: its name, a line of numbers, its team and its health. */
data class ServiceRow(
    val id: String,
    val name: String,
    val detail: String,
    val team: String,
    val health: String,
    val healthTone: PMBadgeTone,
    val healthVariant: PMBadgeVariant,
)

/** One deploy as a list row: what went where, a line of who and when, and its status. */
data class DeployRow(
    val id: String,
    val title: String,
    val detail: String,
    val status: String,
    val statusTone: PMBadgeTone,
    val statusVariant: PMBadgeVariant,
)

/** One incident as a list row: its title, a line of number, services and age, its status and severity. */
data class IncidentRow(
    val id: String,
    val title: String,
    val detail: String,
    val status: String,
    val severity: String,
    val severityTone: PMBadgeTone,
    val severityVariant: PMBadgeVariant,
)

data class MoreRow(val id: String, val title: String, val detail: String, val icon: PMIconRole)

data class ServicesWords(
    val list: String = Words.Services.LIST,
    val search: String = Words.Services.SEARCH,
    val searchPlaceholder: String = Words.Services.SEARCH_PLACEHOLDER,
    val team: String = Words.Services.TEAM,
    val health: String = Words.Services.HEALTH,
    val tier: String = Words.Services.TIER,
)

data class DeploysWords(
    val list: String = Words.Deploys.LIST,
    val start: String = Words.Deploys.START,
    val search: String = Words.Deploys.SEARCH,
    val searchPlaceholder: String = Words.Deploys.SEARCH_PLACEHOLDER,
    val service: String = Words.Deploys.SERVICE,
    val status: String = Words.Deploys.STATUS,
    val pages: String = Words.Deploys.PAGES,
)

data class IncidentsWords(
    val list: String = Words.Incidents.LIST,
    val declare: String = Words.Incidents.DECLARE,
    val search: String = Words.Incidents.SEARCH,
    val searchPlaceholder: String = Words.Incidents.SEARCH_PLACEHOLDER,
    val show: String = Words.Incidents.SHOW,
    val severity: String = Words.Incidents.SEVERITY,
)

data class NewDeployWords(
    val title: String = Words.NewDeploy.TITLE,
    val description: String = Words.NewDeploy.DESCRIPTION,
    val back: String = Words.NewDeploy.BACK,
    val cancel: String = Words.Common.CANCEL,
    val submit: String = Words.NewDeploy.SUBMIT,
    val errorsTitle: String = Words.NewDeploy.ERRORS_TITLE,
    val service: String = Words.NewDeploy.SERVICE,
    val servicePlaceholder: String = Words.NewDeploy.SERVICE_PLACEHOLDER,
    val environment: String = Words.NewDeploy.ENVIRONMENT,
    val version: String = Words.NewDeploy.VERSION,
    val versionPlaceholder: String = Words.NewDeploy.VERSION_PLACEHOLDER,
    val strategy: String = Words.NewDeploy.STRATEGY,
    val bake: String = Words.NewDeploy.BAKE,
    val bakeHelp: String = Words.NewDeploy.BAKE_HELP,
    val note: String = Words.NewDeploy.NOTE,
    val notePlaceholder: String = Words.NewDeploy.NOTE_PLACEHOLDER,
    val noteHelp: String = Words.NewDeploy.NOTE_HELP,
)

data class NewIncidentWords(
    val title: String = Words.NewIncident.TITLE,
    val description: String = Words.NewIncident.DESCRIPTION,
    val back: String = Words.NewIncident.BACK,
    val cancel: String = Words.Common.CANCEL,
    val submit: String = Words.NewIncident.SUBMIT,
    val errorsTitle: String = Words.NewIncident.ERRORS_TITLE,
    val name: String = Words.NewIncident.NAME,
    val namePlaceholder: String = Words.NewIncident.NAME_PLACEHOLDER,
    val nameHelp: String = Words.NewIncident.NAME_HELP,
    val severity: String = Words.NewIncident.SEVERITY,
    val environment: String = Words.NewIncident.ENVIRONMENT,
    val services: String = Words.NewIncident.SERVICES,
    val servicesPlaceholder: String = Words.NewIncident.SERVICES_PLACEHOLDER,
    val summary: String = Words.NewIncident.SUMMARY,
    val summaryPlaceholder: String = Words.NewIncident.SUMMARY_PLACEHOLDER,
    val summaryHelp: String = Words.NewIncident.SUMMARY_HELP,
)

data class NewTokenWords(
    val title: String = Words.Access.FORM_TITLE,
    val description: String = Words.Access.FORM_DESCRIPTION,
    val back: String = Words.Access.FORM_BACK,
    val cancel: String = Words.Common.CANCEL,
    val submit: String = Words.Access.SUBMIT,
    val errorsTitle: String = Words.Access.ERRORS_TITLE,
    val name: String = Words.Access.NAME,
    val namePlaceholder: String = Words.Access.NAME_PLACEHOLDER,
    val nameHelp: String = Words.Access.NAME_HELP,
    val scopes: String = Words.Access.SCOPES_FIELD,
    val expiry: String = Words.Access.EXPIRY,
)

data class SettingsWords(
    val title: String = Words.Settings.TITLE,
    val description: String = Words.Settings.DESCRIPTION,
    val back: String = Words.Settings.BACK,
    val cancel: String = Words.Common.CANCEL,
    val account: String = Words.Settings.ACCOUNT,
    val name: String = Words.Settings.NAME,
    val nameHelp: String = Words.Settings.NAME_HELP,
    val role: String = Words.Settings.ROLE,
    val look: String = Words.Settings.LOOK,
    val pairing: String = Words.Settings.PAIRING,
    val pairingHelp: String = Words.Settings.PAIRING_HELP,
    val mode: String = Words.Settings.MODE,
    val modeLabel: String = Words.Settings.MODE_LABEL,
    val modeHelp: String = Words.Settings.MODE_HELP,
    val density: String = Words.Settings.DENSITY,
    val densityHelp: String = Words.Settings.DENSITY_HELP,
    val console: String = Words.Settings.CONSOLE,
    val environment: String = Words.Settings.ENVIRONMENT,
    val environmentHelp: String = Words.Settings.ENVIRONMENT_HELP,
    val live: String = Words.Settings.LIVE,
    val liveHelp: String = Words.Settings.LIVE_HELP,
    val clock: String = Words.Settings.CLOCK,
    val clockHelp: String = Words.Settings.CLOCK_HELP,
    val window: String = Words.Settings.WINDOW,
    val windowHelp: String = Words.Settings.WINDOW_HELP,
    val wrap: String = Words.Settings.WRAP,
    val wrapHelp: String = Words.Settings.WRAP_HELP,
    val notify: String = Words.Settings.NOTIFY,
    val notifyDeploys: String = Words.Settings.NOTIFY_DEPLOYS,
    val notifyDeploysHelp: String = Words.Settings.NOTIFY_DEPLOYS_HELP,
    val notifyIncidents: String = Words.Settings.NOTIFY_INCIDENTS,
    val notifyIncidentsHelp: String = Words.Settings.NOTIFY_INCIDENTS_HELP,
    val data: String = Words.Settings.DATA,
    val reset: String = Words.Settings.RESET,
    val resetAction: String = Words.Settings.RESET_ACTION,
    val resetHelp: String = Words.Settings.RESET_HELP,
    val resetTitle: String = Words.Settings.RESET_TITLE,
    val resetBody: String = Words.Settings.RESET_BODY,
    val resetConfirm: String = Words.Settings.RESET_CONFIRM,
    val signOut: String = Words.Settings.SIGN_OUT,
    val signOutHelp: String = Words.Settings.SIGN_OUT_HELP,
    val signOutTitle: String = Words.Settings.SIGN_OUT_TITLE,
    val signOutBody: String = Words.Settings.SIGN_OUT_BODY,
)
