// One service in the environment shown: its charts, its instances, the
// configuration it runs and its releases, in four tabs, with what the web shows
// beside them (about, the error budget and the rules that watch it) below them.
// Written by hand, because its charts, menus and sheets take what the spec
// format has no form for.

package dev.polymorph.examples.nightjar

import androidx.activity.compose.BackHandler
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMAreaChart
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMBadgeTone
import dev.polymorph.ui.PMBadgeVariant
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMChartAnnotation
import dev.polymorph.ui.PMChartBaseline
import dev.polymorph.ui.PMChartPointAnnotation
import dev.polymorph.ui.PMChartSeries
import dev.polymorph.ui.PMChartValue
import dev.polymorph.ui.PMChartXAxis
import dev.polymorph.ui.PMChartYAxis
import dev.polymorph.ui.PMChartYAxisDomain
import dev.polymorph.ui.PMCode
import dev.polymorph.ui.PMCodeBlock
import dev.polymorph.ui.PMCollapsible
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMCopyButton
import dev.polymorph.ui.PMCopyButtonSize
import dev.polymorph.ui.PMDescriptionList
import dev.polymorph.ui.PMDescriptionListItem
import dev.polymorph.ui.PMDetailPage
import dev.polymorph.ui.PMDiff
import dev.polymorph.ui.PMDiffDisplay
import dev.polymorph.ui.PMDrawer
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMHeading
import dev.polymorph.ui.PMHeadingLevel
import dev.polymorph.ui.PMHistogram
import dev.polymorph.ui.PMHistogramXAxis
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMJsonTree
import dev.polymorph.ui.PMLineChart
import dev.polymorph.ui.PMLineChartVariant
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMMenu
import dev.polymorph.ui.PMMenuAlign
import dev.polymorph.ui.PMMenuEntry
import dev.polymorph.ui.PMMenuItemEntry
import dev.polymorph.ui.PMMeter
import dev.polymorph.ui.PMMeterMessages
import dev.polymorph.ui.PMSegmentedControl
import dev.polymorph.ui.PMSegmentedControlOption
import dev.polymorph.ui.PMSegmentedControlSize
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSeriesTone
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMSpinner
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMTabDescriptor
import dev.polymorph.ui.PMTabs
import dev.polymorph.ui.PMTabsContent
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone
import dev.polymorph.ui.PMToastTone
import dev.polymorph.ui.PMValueFormat
import dev.polymorph.ui.PMValueFormatStyle

private val SERVICE_TABS = listOf("overview" to Words.Service.TAB_OVERVIEW, "instances" to Words.Service.TAB_INSTANCES, "config" to Words.Service.TAB_CONFIG, "releases" to Words.Service.TAB_RELEASES)

@Composable
fun ServiceRoute(app: Nightjar, serviceId: String) {
    val state by app.console.state.collectAsState()
    val live by app.live.collectAsState()
    val refreshing by app.refreshing.collectAsState()
    BackHandler { app.router.back() }
    val service = app.catalog.service(serviceId)
    if (service == null) {
        Missing(Words.Service.MISSING_TITLE, Words.Service.MISSING_BODY, Words.Service.MISSING_ACTION) { app.router.back() }
        return
    }
    var tab by rememberSaveable(serviceId) { mutableStateOf("overview") }
    val env = state.env
    val now = live.now
    val beat = now / 5_000 * 5_000
    val running = Deploys.current(state.deploys, service.id, env, now)
    val runningEnd = running?.let { Deploys.read(it, now).endedAt }
    val sample = Metrics.sampleAt(service, env, beat, live.effects)
    val health = Metrics.healthOf(service, sample)
    val rules = state.rules.filter { it.serviceId == service.id && it.env == env }
    val faulty = live.effects.any { it.serviceId == service.id && it.env == env && it.to > now }
    val budget = Math.round(12 + Random.unit("${service.id}:${env.key}:budget") * 46 + if (faulty) 31 else 0).toInt()
    val status = loadStatus(app, "service:${service.id}")
    PMDetailPage(
        loadStatus = status,
        onRetry = { app.loads.retry("service:${service.id}") },
        title = service.name,
        backLabel = Words.Service.BACK,
        onBack = { app.router.back() },
        onRefresh = app::refresh,
        refreshing = refreshing,
        refreshLabel = Words.Common.REFRESH,
        meta = {
            PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center, wrap = true) {
                Badge(Words.health(health), healthLook(health))
                PMBadge(children = Words.env(env), variant = PMBadgeVariant.Outline)
                PMText(
                    text = if (running == null || runningEnd == null) Words.Service.NEVER_DEPLOYED else Words.Service.running(running.version, Format.ago(runningEnd, now)),
                    size = PMTextSize.Sm,
                    tone = PMTextTone.Secondary,
                )
            }
        },
        actions = {
            PMButton(label = Words.Service.DEPLOY, appearance = PMButtonAppearance.SolidAccent, icon = PMIconRole.Upload, onClick = { app.startDeploy(service.id) })
            PMMenu(
                align = PMMenuAlign.End,
                trigger = { PMButton(label = Words.Service.MORE, appearance = PMButtonAppearance.GhostNeutral, icon = PMIconRole.Overflow, iconOnly = true) },
                items = listOf(
                    PMMenuEntry.Item(
                        PMMenuItemEntry(label = Words.Service.VIEW_LOGS, icon = PMIconRole.Terminal) {
                            app.logFilter.value = LogFilter(serviceId = service.id)
                            app.router.show(Tab.More, Destination.Logs)
                        },
                    ),
                    PMMenuEntry.Item(PMMenuItemEntry(label = Words.Service.NEW_RULE, icon = PMIconRole.Notification) { app.startRule(serviceId = service.id) }),
                    PMMenuEntry.Item(PMMenuItemEntry(label = Words.Service.DECLARE, icon = PMIconRole.Warning) { app.router.select(Tab.Incidents); app.startIncident(service.id) }),
                ),
            )
        },
        aside = {
            PMStack(gap = PMSpaceStep.S4) {
                PMCard(title = Words.Service.ABOUT) {
                    PMStack(gap = PMSpaceStep.S4) {
                        PMText(text = service.summary)
                        PMDescriptionList(
                            items = listOf(
                                PMDescriptionListItem(Words.Service.TEAM) { PMText(text = service.team) },
                                PMDescriptionListItem(Words.Service.TIER) { PMText(text = Words.tier(service.tier)) },
                                PMDescriptionListItem(Words.Service.LANGUAGE) { PMText(text = service.language) },
                                PMDescriptionListItem(Words.Service.REPOSITORY) { PMCode(children = service.repository) },
                            ),
                        )
                    }
                }
                PMCard(title = Words.Service.BUDGET_TITLE) {
                    PMMeter(
                        label = Words.Service.BUDGET,
                        value = budget.toDouble(),
                        warning = 70.0,
                        danger = 90.0,
                        valueText = Words.Service.budgetText(budget),
                        messages = PMMeterMessages(warning = Words.Service.BUDGET_HIGH, danger = Words.Service.BUDGET_CRITICAL),
                    )
                }
                PMCard(title = Words.Service.RULES) {
                    if (rules.isEmpty()) {
                        PMText(text = Words.Service.NO_RULES, tone = PMTextTone.Secondary)
                    } else {
                        PMList(label = Words.Service.rulesLabel(service.name)) {
                            rules.forEach { rule ->
                                val reading = Alerts.read(rule, service, beat, live.effects)
                                PMListItem(
                                    title = rule.name,
                                    description = Words.condition(rule),
                                    onSelect = { go(app, "/alerts/${rule.id}") },
                                    trailing = { Badge(Words.ruleState(reading.state), ruleLook(reading.state)) },
                                )
                            }
                        }
                    }
                }
            }
        },
    ) {
        PMTabs(
            tabs = SERVICE_TABS.map { (value, label) -> PMTabDescriptor(value = value, label = label) },
            value = tab,
            onChange = { tab = it },
        ) {
            PMTabsContent(value = "overview") { Charts(app, service, env, status == PMLoadStatus.Ready) }
            PMTabsContent(value = "instances") { Instances(app, service, env, running) }
            PMTabsContent(value = "config") { Configuration(app, service, env, running) }
            PMTabsContent(value = "releases") { Releases(app, service, env, running) }
        }
    }
}

/** The four charts of a service over the window the person chose. */
@Composable
private fun Charts(app: Nightjar, service: Service, env: Env, ready: Boolean) {
    val state by app.console.state.collectAsState()
    val live by app.live.collectAsState()
    val window = Metrics.windowOf(state.settings.window)
    val end = Metrics.windowEnd(window, live.now)
    val sentence = Words.windowSentence(window.id)
    val format = app.format()
    val rows = remember(service, env, window, end, live.effects, state.settings.clock) {
        Metrics.series(service, env, window, end, live.effects)
    }
    val time = axisTime(format, window.stepMs)
    val data = if (!ready) {
        emptyList()
    } else {
        rows.map { row ->
            mapOf<String, PMChartValue?>(
                "t" to PMChartValue.Text(time(row.at)),
                "errorRate" to PMChartValue.Number(row.errorRate),
                "p50" to PMChartValue.Number(row.p50),
                "p95" to PMChartValue.Number(row.p95),
                "p99" to PMChartValue.Number(row.p99),
                "ok" to PMChartValue.Number(row.ok),
                "client" to PMChartValue.Number(row.client),
                "server" to PMChartValue.Number(row.server),
            )
        }
    }
    val sample = remember(service, env, live.now / 10_000, live.effects) { Metrics.latencySample(service, env, live.now / 10_000 * 10_000, live.effects) }
    // Each deploy that took traffic inside the window is marked on the error chart at its moment.
    val marks = rows.firstOrNull()?.let { first ->
        state.deploys.filter { it.serviceId == service.id && it.env == env }.mapNotNull { deploy ->
            val liveAt = Deploys.read(deploy, end).liveAt ?: return@mapNotNull null
            if (liveAt < first.at || liveAt > end) return@mapNotNull null
            val row = rows.firstOrNull { it.at >= liveAt } ?: return@mapNotNull null
            PMChartAnnotation.Point(PMChartPointAnnotation(x = PMChartValue.Text(time(row.at)), y = row.errorRate, label = deploy.version))
        }
    } ?: emptyList()
    val rule = state.rules.firstOrNull { it.serviceId == service.id && it.env == env && it.metric == Metric.ErrorRate && it.comparison == Comparison.Above }
    PMStack(gap = PMSpaceStep.S5) {
        PMInline(gap = PMSpaceStep.S3, align = PMInlineAlign.Center, wrap = true) {
            PMText(text = "${Words.env(env)}, $sentence.", tone = PMTextTone.Secondary)
            PMSegmentedControl(
                label = Words.Service.WINDOW,
                size = PMSegmentedControlSize.Sm,
                options = WindowId.entries.map { PMSegmentedControlOption(value = it.key, label = Words.windowShort(it)) },
                value = window.id.key,
                onChange = { value -> app.console.setSettings { it.copy(window = WindowId.of(value)) } },
            )
        }
        PMCard(title = Words.Service.ERRORS) {
            PMLineChart(
                data = data,
                loading = !ready,
                variant = PMLineChartVariant.Area,
                series = listOf(PMChartSeries(key = "errorRate", label = Words.Service.ERRORS_SERIES, tone = PMSeriesTone.Danger)),
                x = PMChartXAxis(key = "t", label = Words.Service.TIME),
                y = PMChartYAxis(
                    label = Words.Service.ERRORS_MEASURE,
                    domain = PMChartYAxisDomain.Zero,
                    format = PMValueFormat(style = PMValueFormatStyle.Percent, maximumFractionDigits = 2.0),
                ),
                baseline = rule?.let { PMChartBaseline(value = it.threshold / 100, label = Words.Service.alertAt(it.name)) },
                annotations = marks,
                size = PMControlSize.Sm,
                label = Words.Service.errorsLabel(service.name, sentence),
            )
        }
        PMCard(title = Words.Service.LATENCY) {
            PMLineChart(
                data = data,
                loading = !ready,
                series = listOf(
                    PMChartSeries(key = "p50", label = Words.Service.P50),
                    PMChartSeries(key = "p95", label = Words.Service.P95),
                    PMChartSeries(key = "p99", label = Words.Service.P99),
                ),
                x = PMChartXAxis(key = "t", label = Words.Service.TIME),
                y = PMChartYAxis(label = Words.Service.LATENCY_MEASURE, domain = PMChartYAxisDomain.Zero),
                size = PMControlSize.Sm,
                label = Words.Service.latencyLabel(service.name, sentence),
            )
        }
        PMCard(title = Words.Service.TRAFFIC) {
            PMAreaChart(
                data = data,
                loading = !ready,
                series = listOf(
                    PMChartSeries(key = "ok", label = Words.Service.OK),
                    PMChartSeries(key = "client", label = Words.Service.CLIENT, tone = PMSeriesTone.Warning),
                    PMChartSeries(key = "server", label = Words.Service.SERVER, tone = PMSeriesTone.Danger),
                ),
                x = PMChartXAxis(key = "t", label = Words.Service.TIME),
                y = PMChartYAxis(label = Words.Service.TRAFFIC_MEASURE, format = PMValueFormat(style = PMValueFormatStyle.Compact)),
                size = PMControlSize.Sm,
                label = Words.Service.trafficLabel(service.name, sentence),
            )
        }
        PMCard(title = Words.Service.DISTRIBUTION) {
            PMStack(gap = PMSpaceStep.S3) {
                PMHistogram(
                    data = if (ready) sample else emptyList(),
                    loading = !ready,
                    bins = 16.0,
                    x = PMHistogramXAxis(label = Words.Service.DISTRIBUTION_X),
                    y = PMChartYAxis(label = Words.Service.REQUESTS),
                    size = PMControlSize.Sm,
                    label = Words.Service.distributionLabel(service.name),
                )
                PMText(text = Words.Service.DISTRIBUTION_NOTE, size = PMTextSize.Sm, tone = PMTextTone.Secondary)
            }
        }
    }
}

/** The instances, each with its load, and what a person can do to one. */
@Composable
private fun Instances(app: Nightjar, service: Service, env: Env, running: Deploy?) {
    val state by app.console.state.collectAsState()
    val live by app.live.collectAsState()
    var openSlot by rememberSaveable { mutableStateOf<String?>(null) }
    var restartSlot by rememberSaveable { mutableStateOf<String?>(null) }
    val now = live.now
    val beat = now / 2_000 * 2_000
    val deployedAt = running?.let { Deploys.read(it, now).endedAt } ?: state.seededAt
    val instances = Metrics.instances(service, env, beat, live.effects, deployedAt, state.restarts, app.catalog.zones)
    val open = instances.firstOrNull { it.slot == openSlot }
    val restarting = instances.firstOrNull { it.slot == restartSlot }
    val format = app.format()
    fun shell(instance: Instance) = "nightjar exec ${instance.id} --env ${env.key} -- sh"
    @Composable
    fun StatusBadge(instance: Instance) {
        if (instance.status == InstanceStatus.Restarting) {
            PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center) {
                PMSpinner(size = PMControlSize.Sm, label = Words.Service.RESTARTING)
                PMText(text = Words.Service.RESTARTING, size = PMTextSize.Sm)
            }
        } else {
            PMBadge(children = Words.Service.HEALTHY, tone = PMBadgeTone.Success, variant = PMBadgeVariant.Soft)
        }
    }
    PMList(label = Words.Service.instancesLabel(service.name)) {
        instances.forEach { instance ->
            PMListItem(
                title = instance.id,
                description = if (instance.status == InstanceStatus.Restarting) {
                    "${instance.zone} · ${Words.Service.RESTARTING}"
                } else {
                    Words.Service.instanceRow(instance.zone, instance.cpu, instance.memory, Format.span(now - instance.startedAt))
                },
                onSelect = { openSlot = instance.slot },
                trailing = {
                    PMMenu(
                        align = PMMenuAlign.End,
                        trigger = {
                            PMButton(
                                label = Words.Service.instanceMenu(instance.id),
                                appearance = PMButtonAppearance.GhostNeutral,
                                size = PMControlSize.Sm,
                                icon = PMIconRole.Overflow,
                                iconOnly = true,
                            )
                        },
                        items = listOf(
                            PMMenuEntry.Item(PMMenuItemEntry(label = Words.Service.DETAILS, icon = PMIconRole.Info) { openSlot = instance.slot }),
                            PMMenuEntry.Item(
                                PMMenuItemEntry(label = Words.Service.VIEW_LOGS, icon = PMIconRole.Terminal) {
                                    app.logFilter.value = LogFilter(serviceId = service.id)
                                    app.router.show(Tab.More, Destination.Logs)
                                },
                            ),
                            PMMenuEntry.Separator,
                            PMMenuEntry.Item(
                                PMMenuItemEntry(
                                    label = Words.Service.RESTART,
                                    icon = PMIconRole.Refresh,
                                    disabled = instance.status == InstanceStatus.Restarting,
                                ) { restartSlot = instance.slot },
                            ),
                        ),
                    )
                },
            )
        }
    }
    PMDrawer(
        open = open != null,
        onOpenChange = { if (!it) openSlot = null },
        title = open?.id ?: "",
        description = Words.Service.drawerDescription(service.name, Words.env(env)),
        closeLabel = Words.Common.CLOSE,
        footer = open?.let { instance ->
            {
                PMButton(
                    label = Words.Service.RESTART,
                    appearance = PMButtonAppearance.OutlineNeutral,
                    icon = PMIconRole.Refresh,
                    disabled = instance.status == InstanceStatus.Restarting,
                    onClick = {
                        restartSlot = instance.slot
                        openSlot = null
                    },
                )
            }
        },
    ) {
        if (open != null) {
            PMStack(gap = PMSpaceStep.S5) {
                PMDescriptionList(
                    items = listOf(
                        PMDescriptionListItem(Words.Service.STATUS) { StatusBadge(open) },
                        PMDescriptionListItem(Words.Service.ZONE) { PMText(text = open.zone) },
                        PMDescriptionListItem(Words.Service.VERSION) { PMCode(children = running?.version ?: Words.Common.NONE) },
                        PMDescriptionListItem(Words.Service.STARTED) { PMText(text = "${format.dayTime(open.startedAt)} · ${Format.ago(open.startedAt, now)}") },
                    ),
                )
                PMMeter(
                    label = Words.Service.cpuLabel(open.id),
                    value = open.cpu.toDouble(),
                    warning = 75.0,
                    danger = 90.0,
                    valueText = "${open.cpu}%",
                    messages = PMMeterMessages(warning = Words.Service.HIGH, danger = Words.Service.CRITICAL),
                )
                PMMeter(
                    label = Words.Service.memoryLabel(open.id),
                    value = open.memory.toDouble(),
                    warning = 80.0,
                    danger = 92.0,
                    valueText = "${open.memory}%",
                    messages = PMMeterMessages(warning = Words.Service.HIGH, danger = Words.Service.CRITICAL),
                )
                PMStack(gap = PMSpaceStep.S2) {
                    PMHeading(children = Words.Service.SHELL, level = PMHeadingLevel.Level3)
                    PMCodeBlock(children = shell(open), label = Words.Service.SHELL, copyable = true, copyLabel = Words.Service.COPY_SHELL, copiedLabel = Words.Common.COPIED)
                }
            }
        }
    }
    PMConfirmDialog(
        open = restarting != null,
        onOpenChange = { if (!it) restartSlot = null },
        tone = PMConfirmDialogTone.Accent,
        title = Words.Service.restartTitle(restarting?.id ?: ""),
        description = Words.Service.RESTART_BODY,
        confirmLabel = Words.Service.RESTART_CONFIRM,
        cancelLabel = Words.Common.CANCEL,
        onConfirm = {
            restarting?.let {
                app.now { restart(it.slot, it.id, service.id) }
                app.notify(Words.Service.restarted(it.id), PMToastTone.Success)
            }
            restartSlot = null
        },
    )
}

/** The running version's configuration, as a tree, as text and as a command. */
@Composable
private fun Configuration(app: Nightjar, service: Service, env: Env, running: Deploy?) {
    val own = app.console.releasesOf(service.id)
    val version = running?.version ?: own.firstOrNull()?.version ?: ""
    val config = remember(service, env, version) { Config.at(service, env, own, version) }
    val command = "nightjar config get ${service.name} --env ${env.key} --version $version"
    PMStack(gap = PMSpaceStep.S5) {
        PMStack(gap = PMSpaceStep.S1) {
            PMHeading(children = Words.Service.configHeading(version, Words.env(env)), level = PMHeadingLevel.Level2)
            PMText(text = Words.Service.CONFIG_NOTE, tone = PMTextTone.Secondary)
        }
        PMJsonTree(data = config.member(), label = Words.Service.configTree(service.name), defaultDepth = 2.0)
        PMCollapsible(label = Words.Service.CONFIG_RAW) {
            PMCodeBlock(children = Config.text(config), language = "json", label = Words.Service.CONFIG_RAW_LABEL, copyable = true, copyLabel = Words.Service.CONFIG_COPY, copiedLabel = Words.Common.COPIED)
        }
        PMStack(gap = PMSpaceStep.S2) {
            PMHeading(children = Words.Service.CONFIG_CLI, level = PMHeadingLevel.Level3)
            PMCodeBlock(children = command, label = Words.Service.CONFIG_CLI, copyable = true, copyLabel = Words.Service.CONFIG_COPY, copiedLabel = Words.Common.COPIED)
        }
    }
}

/** Two releases compared, the releases between them, and the recent deploys here. */
@Composable
private fun Releases(app: Nightjar, service: Service, env: Env, running: Deploy?) {
    val state by app.console.state.collectAsState()
    val live by app.live.collectAsState()
    val own = app.console.releasesOf(service.id)
    val last = own.lastOrNull()?.version ?: ""
    var to by rememberSaveable(service.id) { mutableStateOf(running?.version ?: last) }
    var from by rememberSaveable(service.id) { mutableStateOf(running?.previousVersion ?: own.getOrNull(own.size - 2)?.version ?: last) }
    var what by rememberSaveable { mutableStateOf("code") }
    val format = app.format()
    val options = own.reversed().map { release ->
        option(release.version, if (release.version == running?.version) "${release.version} (${Words.Service.RUNNING})" else release.version, release.message)
    }
    val between = Config.releasesBetween(own, from, to)
    val sides = if (what == "code") {
        Config.codeBetween(own, from, to)
    } else {
        Config.text(Config.at(service, env, own, from)) to Config.text(Config.at(service, env, own, to))
    }
    val deploys = state.deploys.filter { it.serviceId == service.id && it.env == env }.sortedByDescending { it.startedAt }.take(8)
    PMStack(gap = PMSpaceStep.S6) {
        PMStack(gap = PMSpaceStep.S4) {
            PMHeading(children = Words.Service.COMPARE, level = PMHeadingLevel.Level2)
            PMFormField(label = Words.Service.FROM) {
                PMSelect(options = options, value = from, onChange = { value -> value?.let { from = it } })
            }
            PMFormField(label = Words.Service.TO) {
                PMSelect(options = options, value = to, onChange = { value -> value?.let { to = it } })
            }
            PMSegmentedControl(
                label = Words.Service.WHAT,
                size = PMSegmentedControlSize.Sm,
                options = listOf(
                    PMSegmentedControlOption(value = "code", label = Words.Service.CODE),
                    PMSegmentedControlOption(value = "config", label = Words.Service.CONFIGURATION),
                ),
                value = what,
                onChange = { what = it },
            )
            if (from == to) {
                PMText(text = Words.Service.SAME, tone = PMTextTone.Secondary)
            } else {
                if (what == "config" && sides.first == sides.second) {
                    PMText(text = Words.Service.NO_CONFIG, tone = PMTextTone.Secondary)
                } else {
                    PMDiff(
                        display = PMDiffDisplay.Lines,
                        before = sides.first,
                        after = sides.second,
                        label = if (what == "code") Words.Service.diffCode(from, to) else Words.Service.diffConfig(from, to),
                    )
                }
                PMStack(gap = PMSpaceStep.S2) {
                    PMHeading(children = Words.Service.between(between.size), level = PMHeadingLevel.Level3)
                    PMList(label = Words.Service.BETWEEN_LABEL) {
                        between.reversed().forEach { release ->
                            PMListItem(
                                title = "${release.version} · ${release.message}",
                                description = Words.Service.by(app.console.nameOf(release.authorId), format.dayTime(release.builtAt)),
                                meta = release.commit,
                            )
                        }
                    }
                }
            }
        }
        PMStack(gap = PMSpaceStep.S3) {
            PMHeading(children = Words.Service.DEPLOYS, level = PMHeadingLevel.Level2)
            if (deploys.isEmpty()) {
                PMText(text = Words.Service.NO_DEPLOYS, tone = PMTextTone.Secondary)
            } else {
                PMList(label = Words.Service.deploysLabel(service.name, Words.env(env))) {
                    deploys.forEach { deploy ->
                        val reading = Deploys.read(deploy, live.now)
                        PMListItem(
                            title = deploy.version,
                            description = "${app.console.nameOf(deploy.byId)} · ${Format.ago(deploy.startedAt, live.now)}",
                            meta = deploy.id,
                            onSelect = { app.router.show(Tab.Deploys, Destination.DeployDetail(deploy.id)) },
                            trailing = { Badge(Words.deployStatus(reading.status), deployLook(reading.status)) },
                        )
                    }
                }
            }
        }
    }
}
