// Overview: the fleet's health in the environment shown, written by hand
// because its charts take rows the spec format has no form for. The numbers
// move every five seconds and the charts when a step of their window ends, so a
// reader is not chasing them.

package dev.polymorph.examples.nightjar

import androidx.compose.runtime.Composable
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import dev.polymorph.ui.PMAreaChart
import dev.polymorph.ui.PMChartSeries
import dev.polymorph.ui.PMChartValue
import dev.polymorph.ui.PMChartXAxis
import dev.polymorph.ui.PMChartYAxis
import dev.polymorph.ui.PMDashboard
import dev.polymorph.ui.PMDashboardPanel
import dev.polymorph.ui.PMDeltaDirection
import dev.polymorph.ui.PMHeatmap
import dev.polymorph.ui.PMHeatmapValue
import dev.polymorph.ui.PMHeatmapYAxis
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMLink
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMProgress
import dev.polymorph.ui.PMSegmentedControl
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSegmentedControlOption
import dev.polymorph.ui.PMSegmentedControlSize
import dev.polymorph.ui.PMSparkline
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMStatDelta
import dev.polymorph.ui.PMStatProps
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone
import dev.polymorph.ui.PMTimeline
import dev.polymorph.ui.PMTimelineEvent
import dev.polymorph.ui.PMValueFormat
import dev.polymorph.ui.PMValueFormatStyle

/** The icon of an audit action's kind. */
fun actionIcon(action: String): PMIconRole = when (action.substringBefore('.')) {
    "deploy" -> PMIconRole.Delivery
    "incident" -> PMIconRole.Warning
    "rule" -> PMIconRole.Notification
    "token" -> PMIconRole.Key
    "instance" -> PMIconRole.Refresh
    "session" -> PMIconRole.Signin
    else -> PMIconRole.Document
}

/**
 * Opens what an audit entry or a link names, by the path the web app gives it: a deploy, an
 * incident, a service, a rule or Access. Each opens on its own tab.
 */
fun go(app: Nightjar, href: String) {
    val parts = href.trim('/').split('/')
    val id = parts.getOrNull(1)
    when (parts.first()) {
        "deploys" -> if (id == null) app.router.select(Tab.Deploys) else app.router.show(Tab.Deploys, Destination.DeployDetail(id))
        "incidents" -> if (id == null) app.router.select(Tab.Incidents) else app.router.show(Tab.Incidents, Destination.IncidentDetail(id))
        "services" -> if (id == null) app.router.select(Tab.Services) else app.router.show(Tab.Services, Destination.ServiceDetail(id))
        "alerts" -> if (id == null) {
            app.router.show(Tab.More, Destination.Alerts)
        } else {
            app.router.show(Tab.More, Destination.Alerts, Destination.RuleForm(ruleId = id))
        }
        "access" -> app.router.show(Tab.More, Destination.Access)
        "audit" -> app.router.show(Tab.More, Destination.Audit)
        "logs" -> app.router.show(Tab.More, Destination.Logs)
    }
}

/** Which way a short run of values is going, in a word. */
private fun direction(values: List<Double>): String {
    val first = values.firstOrNull() ?: 0.0
    val last = values.lastOrNull() ?: 0.0
    if (first == 0.0) return Words.Overview.STEADY
    val change = (last - first) / first
    return if (change > 0.04) Words.Overview.RISING else if (change < -0.04) Words.Overview.FALLING else Words.Overview.STEADY
}

/** A chart's label for a moment in a window. A window with steps under a minute needs the seconds. */
/**
 * The window segments' options. At the default text size a two-character label ("1h") makes a
 * segment narrower than the 48dp touch target, so the labels are words ("1 hour"). From 1.3 times
 * the text size the short labels are wide enough, and the words would be cut short.
 */
@Composable
fun windowOptions(): List<PMSegmentedControlOption> {
    val short = LocalDensity.current.fontScale >= 1.3f
    return WindowId.entries.map { PMSegmentedControlOption(value = it.key, label = if (short) Words.windowShort(it) else Words.window(it)) }
}

fun axisTime(format: Format, stepMs: Long): (Long) -> String =
    if (stepMs < Metrics.MINUTE) { at -> format.logTime(at).take(8) } else format::clockTime

@Composable
private fun Section(title: String, content: @Composable () -> Unit) {
    PMDashboardPanel(title = title) { PMStack(gap = PMSpaceStep.S3) { content() } }
}

@Composable
private fun More(label: String, href: String, app: Nightjar) {
    PMLink(children = label, href = href, onNavigate = { go(app, it) })
}

@Composable
fun OverviewRoute(app: Nightjar) {
    val state by app.console.state.collectAsState()
    val live by app.live.collectAsState()
    val refreshing by app.refreshing.collectAsState()
    val services = app.catalog.services
    val env = state.env
    val window = Metrics.windowOf(state.settings.window)
    val end = Metrics.windowEnd(window, live.now)
    val beat = live.now / 5_000 * 5_000
    val minute = live.now / Metrics.MINUTE * Metrics.MINUTE
    val effects = live.effects
    val format = app.format()
    val status = loadStatus(app, "overview")
    val ready = status == PMLoadStatus.Ready

    val traffic = remember(env, window, end, effects, state.settings.clock) {
        val time = axisTime(format, window.stepMs)
        Metrics.fleetTraffic(services, env, window, end, effects).map { (t, teams) ->
            mapOf<String, PMChartValue?>("t" to PMChartValue.Text(time(t))) + teams.mapValues { PMChartValue.Number(it.value) }
        }
    }
    val grid = remember(env, minute, effects, state.settings.clock) {
        Metrics.errorGrid(services, env, minute, effects).map { cell ->
            mapOf<String, PMChartValue?>(
                "hour" to PMChartValue.Text(format.clockTime(cell.hourStart)),
                "service" to PMChartValue.Text(app.console.serviceName(cell.serviceId)),
                "errors" to PMChartValue.Number(cell.errors),
            )
        }
    }
    val rows = remember(env, beat, effects) {
        services.map { service ->
            val sample = Metrics.sampleAt(service, env, beat, effects)
            val trend = Metrics.recent(beat) { Metrics.sampleAt(service, env, it, effects).rps }
            Triple(service, sample, trend)
        }.sortedWith(
            compareByDescending<Triple<Service, Sample, List<Double>>> { Metrics.healthOf(it.first, it.second).ordinal }
                .thenByDescending { it.second.rps },
        )
    }
    val stats = remember(env, beat, effects, rows) {
        val fleet = Metrics.fleetAt(services, env, beat, effects)
        val before = Metrics.fleetAt(services, env, beat - Metrics.HOUR, effects)
        val unwell = rows.filter { Metrics.healthOf(it.first, it.second) != Health.Healthy }.map { it.first.name }
        val change = fleet.errorRate - before.errorRate
        listOf(
            PMStatProps(
                label = Words.Overview.HEALTHY,
                value = Words.Overview.healthyValue(fleet.healthy, fleet.total),
                icon = if (unwell.isEmpty()) PMIconRole.Success else PMIconRole.Warning,
                description = if (unwell.isEmpty()) Words.Overview.ALL_HEALTHY else Words.Overview.degraded(unwell.joinToString(", ")),
            ),
            PMStatProps(
                label = Words.Overview.REQUESTS,
                value = Format.rate(fleet.rps),
                numeric = true,
                spark = Metrics.recent(beat) { Metrics.fleetAt(services, env, it, effects).rps },
                description = Words.Overview.REQUESTS_NOTE,
            ),
            PMStatProps(
                label = Words.Overview.ERRORS,
                value = Format.percent(fleet.errorRate),
                numeric = true,
                // A change that rounds to nothing is not drawn as a rise or a fall.
                delta = if (kotlin.math.abs(change * 100) < 0.005) {
                    null
                } else {
                    PMStatDelta(
                        value = Words.Overview.errorsDelta(String.format(java.util.Locale.UK, "%.2f", kotlin.math.abs(change * 100))),
                        direction = if (change >= 0) PMDeltaDirection.Up else PMDeltaDirection.Down,
                        positive = change < 0,
                    )
                },
            ),
            PMStatProps(
                label = Words.Overview.LATENCY,
                value = Format.millis(fleet.p95),
                numeric = true,
                icon = PMIconRole.Time,
                description = fleet.p95ServiceId?.let { Words.Overview.latencyNote(app.console.serviceName(it)) },
            ),
        )
    }
    val rollouts = state.deploys.filter { it.env == env }.map { it to Deploys.read(it, live.now) }.filter { it.second.active }
    val open = state.openIncidents
    val lastResolved = state.incidents.filter { it.resolvedAt != null }.maxByOrNull { it.resolvedAt ?: 0 }
    val firing = state.rules.filter { rule ->
        rule.env == env && app.catalog.service(rule.serviceId)?.let { Alerts.read(rule, it, beat, effects).state } == RuleState.Firing
    }
    val activity = state.audit.filter { !it.action.startsWith("session.") }.take(6)

    PMDashboard(
        loadStatus = status,
        onRetry = { app.loads.retry("overview") },
        title = Words.Overview.TITLE,
        description = Words.Overview.description(Words.env(env), Words.windowSentence(window.id)),
        onRefresh = app::refresh,
        refreshing = refreshing,
        refreshLabel = Words.Common.REFRESH,
        actions = {
            PMSelect(
                ariaLabel = Words.Shell.ENVIRONMENT,
                size = PMControlSize.Sm,
                options = Env.entries.map { option(it.key, Words.env(it)) },
                value = env.key,
                onChange = { value -> value?.let { app.setEnv(Env.of(it)) } },
            )
            PMSegmentedControl(
                label = Words.Overview.WINDOW,
                size = PMSegmentedControlSize.Sm,
                options = windowOptions(),
                value = window.id.key,
                onChange = { value -> app.console.setSettings { it.copy(window = WindowId.of(value)) } },
            )
        },
        stats = if (ready) stats else stats.map { it.copy(loading = true, loadingLabel = Words.Overview.LOADING) },
        primary = {
            Section(Words.Overview.TRAFFIC) {
                PMAreaChart(
                    data = if (ready) traffic else emptyList(),
                    loading = !ready || refreshing,
                    series = Metrics.teams(services).map { PMChartSeries(key = it, label = it) },
                    x = PMChartXAxis(key = "t", label = Words.Overview.TIME),
                    y = PMChartYAxis(label = Words.Overview.TRAFFIC_MEASURE, format = PMValueFormat(style = PMValueFormatStyle.Compact)),
                    label = Words.Overview.trafficLabel(Words.windowSentence(window.id)),
                )
            }
            Section(Words.Overview.SERVICES) {
                PMList(label = Words.Overview.SERVICES) {
                    rows.forEach { (service, sample, trend) ->
                        val health = Metrics.healthOf(service, sample)
                        PMListItem(
                            title = service.name,
                            description = "${Format.rate(sample.rps)} · ${Format.percent(sample.errorRate)} · p95 ${Format.millis(sample.p95)}",
                            onSelect = { app.router.show(Tab.Services, Destination.ServiceDetail(service.id)) },
                            leading = { PMSparkline(data = trend, label = Words.Overview.serviceTrend(service.name, direction(trend))) },
                            trailing = { Badge(Words.health(health), healthLook(health)) },
                        )
                    }
                }
                More(Words.Overview.SERVICES_ALL, "/services", app)
            }
            Section(Words.Overview.ERRORS_TITLE) {
                PMHeatmap(
                    data = if (ready) grid else emptyList(),
                    loading = !ready || refreshing,
                    x = PMChartXAxis(key = "hour", label = Words.Overview.HOUR),
                    y = PMHeatmapYAxis(key = "service", label = Words.Overview.SERVICE),
                    value = PMHeatmapValue(key = "errors", format = PMValueFormat(style = PMValueFormatStyle.Percent, maximumFractionDigits = 2.0)),
                    label = Words.Overview.ERRORS_LABEL,
                    onSelect = { picked ->
                        val name = (picked.y as? PMChartValue.Text)?.value
                        services.firstOrNull { it.name == name }?.let { app.router.show(Tab.Services, Destination.ServiceDetail(it.id)) }
                    },
                )
                PMText(text = Words.Overview.ERRORS_HINT, size = PMTextSize.Sm, tone = PMTextTone.Secondary)
            }
        },
        secondary = {
            Section(Words.Overview.ROLLOUTS) {
                if (rollouts.isEmpty()) PMText(text = Words.Overview.ROLLOUTS_NONE, tone = PMTextTone.Secondary)
                rollouts.forEach { (deploy, reading) ->
                    val name = app.console.serviceName(deploy.serviceId)
                    val step = reading.steps.getOrNull(reading.stepIndex)?.let(Words::step) ?: ""
                    PMStack(gap = PMSpaceStep.S2) {
                        PMLink(children = "$name ${deploy.version}", href = "/deploys/${deploy.id}", onNavigate = { go(app, it) })
                        PMProgress(value = reading.percent.toDouble(), label = Words.Overview.rollout(name, deploy.version))
                        PMText(
                            text = if (reading.status == DeployStatus.Paused) {
                                Words.Overview.rolloutPaused(step)
                            } else {
                                Words.Overview.rolloutStep(step, Format.span(reading.leftMs))
                            },
                            size = PMTextSize.Sm,
                            tone = PMTextTone.Secondary,
                        )
                    }
                }
                More(Words.Overview.ROLLOUTS_ALL, "/deploys", app)
            }
            Section(Words.Overview.INCIDENTS) {
                if (open.isEmpty()) {
                    PMText(
                        text = lastResolved?.resolvedAt?.let { Words.Overview.incidentsNone(Format.ago(it, live.now)) } ?: Words.Overview.INCIDENTS_NONE_EVER,
                        tone = PMTextTone.Secondary,
                    )
                } else {
                    PMList(label = Words.Overview.INCIDENTS) {
                        open.forEach { incident ->
                            PMListItem(
                                title = incident.title,
                                description = Words.Overview.incidentMeta(Words.incidentStatus(incident.status), Format.ago(incident.startedAt, live.now)),
                                onSelect = { app.router.show(Tab.Incidents, Destination.IncidentDetail(incident.id)) },
                                trailing = { Badge(Words.severity(incident.severity), severityLook(incident.severity)) },
                            )
                        }
                    }
                }
                More(Words.Overview.INCIDENTS_ALL, "/incidents", app)
            }
            Section(Words.Overview.ALERTS) {
                if (firing.isEmpty()) {
                    PMText(text = Words.Overview.ALERTS_NONE, tone = PMTextTone.Secondary)
                } else {
                    PMList(label = Words.Overview.ALERTS) {
                        firing.forEach { rule ->
                            PMListItem(
                                title = rule.name,
                                description = rule.description.ifBlank { Words.condition(rule) },
                                onSelect = { go(app, "/alerts/${rule.id}") },
                                trailing = { Badge(Words.ruleState(RuleState.Firing), ruleLook(RuleState.Firing)) },
                            )
                        }
                    }
                }
                More(Words.Overview.ALERTS_ALL, "/alerts", app)
            }
            Section(Words.Overview.ACTIVITY) {
                PMTimeline(
                    label = Words.Overview.ACTIVITY,
                    events = activity.map { event ->
                        PMTimelineEvent(
                            title = Words.auditSentence(app.console.nameOf(event.actorId), event.action),
                            detail = event.target,
                            time = Format.ago(event.at, live.now),
                            icon = actionIcon(event.action),
                            href = event.href,
                        )
                    },
                    onNavigate = { go(app, it) },
                )
                More(Words.Overview.ACTIVITY_ALL, "/audit", app)
            }
        },
    )
}
