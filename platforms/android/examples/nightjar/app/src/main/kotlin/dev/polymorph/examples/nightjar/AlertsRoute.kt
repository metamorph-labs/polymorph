// The alert rules of the environment shown, and the form for one, new or held,
// with the last hour drawn against its threshold. Written by hand: each row
// carries a menu whose entries depend on the rule, and the form draws a chart
// that follows what is typed, which the spec format has no form for.

package dev.polymorph.examples.nightjar

import androidx.activity.compose.BackHandler
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMButtonType
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMChartBaseline
import dev.polymorph.ui.PMChartSeries
import dev.polymorph.ui.PMChartValue
import dev.polymorph.ui.PMChartXAxis
import dev.polymorph.ui.PMChartYAxis
import dev.polymorph.ui.PMChartYAxisDomain
import dev.polymorph.ui.PMCheckboxGroup
import dev.polymorph.ui.PMCheckboxGroupOption
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMDurationInput
import dev.polymorph.ui.PMDurationUnit
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMErrorSummary
import dev.polymorph.ui.PMErrorSummaryError
import dev.polymorph.ui.PMFilterBar
import dev.polymorph.ui.PMFilterResultCount
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMFormPage
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMInput
import dev.polymorph.ui.PMLineChart
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMListPage
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMMenu
import dev.polymorph.ui.PMMenuAlign
import dev.polymorph.ui.PMMenuCheckboxEntry
import dev.polymorph.ui.PMMenuEntry
import dev.polymorph.ui.PMMenuItemEntry
import dev.polymorph.ui.PMMenuItemEntryTone
import dev.polymorph.ui.PMNumberInput
import dev.polymorph.ui.PMRadioGroup
import dev.polymorph.ui.PMRadioOption
import dev.polymorph.ui.PMSearchInput
import dev.polymorph.ui.PMSegmentedControl
import dev.polymorph.ui.PMSegmentedControlOption
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone
import dev.polymorph.ui.PMTextarea
import dev.polymorph.ui.PMToastTone

/** Deletes a rule and offers to put it back where it was. */
private fun deleteRule(app: Nightjar, rule: AlertRule) {
    val (removed, index) = app.console.deleteRule(rule.id) ?: return
    app.tick()
    app.notify(Words.Alerts.deleted(removed.name), PMToastTone.Success, Words.Common.UNDO) {
        app.now { restoreRule(removed, index) }
        app.notify(Words.Alerts.restored(removed.name))
    }
}

@Composable
fun AlertsRoute(app: Nightjar) {
    val state by app.console.state.collectAsState()
    val live by app.live.collectAsState()
    val refreshing by app.refreshing.collectAsState()
    val filter by app.ruleFilter.collectAsState()
    var deletingId by rememberSaveable { mutableStateOf<String?>(null) }
    BackHandler { app.router.back() }
    val env = state.env
    val beat = live.now / 5_000 * 5_000
    val readings = state.rules.filter { it.env == env }.mapNotNull { rule ->
        app.catalog.service(rule.serviceId)?.let { rule.id to Alerts.read(rule, it, beat, live.effects) }
    }.toMap()
    val stateOf = { rule: AlertRule -> readings[rule.id]?.state ?: RuleState.Off }
    val rules = state.rules.unlessHeldEmpty(app)
    val all = Lists.rules(rules, env, app.console::serviceName, stateOf, RuleFilter())
    val rows = Lists.rules(rules, env, app.console::serviceName, stateOf, filter)
    val firing = all.count { stateOf(it) == RuleState.Firing }
    val deleting = deletingId?.let(state::rule)
    fun set(change: (RuleFilter) -> RuleFilter) {
        app.ruleFilter.value = change(app.ruleFilter.value)
    }
    val emptyState = if (all.isEmpty()) {
        PMEmptyStateProps(
            icon = PMIconRole.Notification,
            title = Words.Alerts.NONE_TITLE,
            description = Words.Alerts.NONE_BODY,
            action = { PMButton(label = Words.Alerts.CREATE, appearance = PMButtonAppearance.SolidAccent, icon = PMIconRole.Add, onClick = { app.startRule() }) },
        )
    } else {
        PMEmptyStateProps(
            icon = PMIconRole.Search,
            title = Words.Alerts.EMPTY_TITLE,
            description = Words.Alerts.EMPTY_BODY,
            action = { PMButton(label = Words.Logs.CLEAR, appearance = PMButtonAppearance.SoftAccent, onClick = { set { RuleFilter() } }) },
        )
    }
    PMListPage(
        loadStatus = loadStatus(app, "alerts", empty = rows.isEmpty()),
        onRetry = { app.loads.retry("alerts") },
        title = Words.Alerts.TITLE,
        description = Words.Alerts.description(all.size, firing, Words.env(env)),
        backLabel = Words.Nav.MORE,
        onBack = { app.router.back() },
        onRefresh = app::refresh,
        refreshing = refreshing,
        refreshLabel = Words.Common.REFRESH,
        actions = { PMButton(label = Words.Alerts.CREATE, appearance = PMButtonAppearance.SolidAccent, icon = PMIconRole.Add, onClick = { app.startRule() }) },
        filters = {
            PMFilterBar(
                isFiltered = filter.filtered,
                onClear = { set { RuleFilter() } },
                resultCount = PMFilterResultCount(shown = rows.size.toDouble(), total = all.size.toDouble()),
                search = {
                    PMSearchInput(ariaLabel = Words.Alerts.SEARCH, placeholder = Words.Alerts.SEARCH_PLACEHOLDER, value = filter.query, onChange = { q -> set { it.copy(query = q) } })
                },
            ) {
                PMSelect(
                    ariaLabel = Words.Alerts.STATE,
                    options = listOf(option("", Words.Alerts.ANY_STATE)) + RuleState.entries.map { option(it.name, Words.ruleState(it)) },
                    value = filter.state?.name ?: "",
                    onChange = { value -> set { it.copy(state = RuleState.entries.firstOrNull { s -> s.name == value }) } },
                )
            }
        },
        emptyState = emptyState,
    ) {
        PMList(label = Words.Alerts.LIST) {
            rows.forEach { rule ->
                val reading = readings[rule.id] ?: return@forEach
                val muted = (rule.mutedUntil ?: 0L) > live.now
                PMListItem(
                    title = rule.name,
                    description = Words.Alerts.row(
                        app.console.serviceName(rule.serviceId),
                        Words.condition(rule),
                        Words.metricValue(rule.metric, reading.value),
                        Words.ruleSeverity(rule.severity),
                    ),
                    onSelect = { app.startRule(ruleId = rule.id) },
                    trailing = {
                        PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center) {
                            Badge(Words.ruleState(reading.state), ruleLook(reading.state))
                            PMMenu(
                                align = PMMenuAlign.End,
                                trigger = {
                                    PMButton(label = Words.Alerts.menu(rule.name), appearance = PMButtonAppearance.GhostNeutral, size = PMControlSize.Sm, icon = PMIconRole.Overflow, iconOnly = true)
                                },
                                items = listOf(
                                    PMMenuEntry.Item(PMMenuItemEntry(label = Words.Alerts.EDIT, icon = PMIconRole.Edit) { app.startRule(ruleId = rule.id) }),
                                    PMMenuEntry.Item(PMMenuItemEntry(label = Words.Alerts.DUPLICATE, icon = PMIconRole.Duplicate) { app.startRule(copyOf = rule.id) }),
                                    PMMenuEntry.Checkbox(
                                        PMMenuCheckboxEntry(label = Words.Alerts.onLabel(rule.name), checked = rule.enabled, onCheckedChange = { on -> app.now { setEnabled(rule.id, on) } }),
                                    ),
                                    PMMenuEntry.Item(
                                        PMMenuItemEntry(label = if (muted) Words.Alerts.UNMUTE else Words.Alerts.MUTE, icon = PMIconRole.Muted, disabled = !rule.enabled) {
                                            app.now { mute(rule.id, if (muted) null else Console.MUTE_MS) }
                                            app.notify(if (muted) Words.Alerts.unmuted(rule.name) else Words.Alerts.muted(rule.name))
                                        },
                                    ),
                                    PMMenuEntry.Separator,
                                    PMMenuEntry.Item(PMMenuItemEntry(label = Words.Alerts.DELETE, icon = PMIconRole.Delete, tone = PMMenuItemEntryTone.Danger) { deletingId = rule.id }),
                                ),
                            )
                        }
                    },
                )
            }
        }
    }
    PMConfirmDialog(
        open = deleting != null,
        onOpenChange = { if (!it) deletingId = null },
        tone = PMConfirmDialogTone.Danger,
        title = Words.Alerts.deleteTitle(deleting?.name ?: ""),
        description = Words.Alerts.DELETE_BODY,
        confirmLabel = Words.Alerts.DELETE_CONFIRM,
        cancelLabel = Words.Common.CANCEL,
        onConfirm = {
            deleting?.let { deleteRule(app, it) }
            deletingId = null
        },
    )
}

private val RULE_FIELDS = listOf("name", "service", "threshold", "duration", "channels")

@Composable
fun RuleRoute(app: Nightjar, destination: Destination.RuleForm) {
    val state by app.console.state.collectAsState()
    val live by app.live.collectAsState()
    var deleting by rememberSaveable { mutableStateOf(false) }
    BackHandler { app.router.back() }
    // Read on every composition, so a change to the draft recomposes the form whichever draft it shows.
    val stored = app.ruleDraft.collectAsState().value
    // A form opened by its address alone, as a launch option or an audit entry does, starts from
    // the rule; the draft is kept for it from the first change. The handlers read the draft when
    // they run rather than the one this composition drew, because a member may hold a handler from
    // an earlier composition.
    fun current(): Held<RuleDraft> = if (app.ruleFor == destination) app.ruleDraft.value else Held(app.ruleDraftFor(destination))
    val held = if (app.ruleFor == destination) stored else current()
    fun keep(next: Held<RuleDraft>) {
        app.ruleFor = destination
        app.ruleDraft.value = next
    }
    val rule = destination.ruleId?.let(state::rule)
    if (destination.ruleId != null && rule == null) {
        Missing(Words.Rule.MISSING_TITLE, Words.Rule.MISSING_BODY, Words.Rule.MISSING_ACTION) { app.router.back() }
        return
    }
    val draft = held.draft
    val env = rule?.env ?: state.env
    val faults = Forms.ruleFaults(draft)
    val shown = if (held.tried) faults else emptyMap()
    fun set(change: (RuleDraft) -> RuleDraft) {
        val now = current()
        keep(now.copy(draft = change(now.draft)))
    }
    val watched = draft.serviceId?.let(app.catalog::service)
    val window = Metrics.windowOf(WindowId.H1)
    val end = Metrics.windowEnd(window, live.now)
    val time = axisTime(app.format(), window.stepMs)
    val rows = if (watched == null) {
        emptyList()
    } else {
        (end - window.ms + window.stepMs..end step window.stepMs).map { t ->
            val value = Alerts.value(draft.metric, Metrics.sampleAt(watched, env, t, live.effects))
            mapOf<String, PMChartValue?>("t" to PMChartValue.Text(time(t)), "value" to PMChartValue.Number(Metrics.round(value, 2)))
        }
    }
    val threshold = draft.threshold
    val forSeconds = draft.forSeconds
    val reading = if (watched == null || threshold == null || forSeconds == null) {
        null
    } else {
        Alerts.read(
            AlertRule("draft", draft.name, watched.id, env, draft.metric, draft.comparison, threshold, forSeconds, draft.severity, draft.channels, draft.description, true, null),
            watched,
            live.now / 5_000 * 5_000,
            live.effects,
        )
    }
    fun submit() {
        val now = current()
        keep(now.copy(tried = true))
        if (Forms.ruleFaults(now.draft).isNotEmpty()) return
        val saved = now.draft
        val editing = destination.ruleId?.let(app.console.state.value::rule)
        app.now { saveRule(editing?.id, saved) }
        app.notify(if (editing == null) Words.Rule.created(saved.name.trim()) else Words.Rule.saved(saved.name.trim()), PMToastTone.Success)
        app.ruleFor = null
        app.router.back()
    }
    PMFormPage(
        loadStatus = PMLoadStatus.Ready,
        title = if (rule == null) Words.Rule.NEW_TITLE else Words.Rule.editTitle(rule.name),
        description = Words.Rule.description(Words.env(env)),
        backLabel = Words.Rule.BACK,
        onBack = { app.router.back() },
        onSubmit = { submit() },
        leadingAction = rule?.let {
            { PMButton(label = Words.Alerts.DELETE, appearance = PMButtonAppearance.GhostDanger, icon = PMIconRole.Delete, onClick = { deleting = true }) }
        },
        actions = {
            PMButton(label = Words.Common.CANCEL, appearance = PMButtonAppearance.OutlineNeutral, onClick = { app.router.back() })
            PMButton(label = if (rule == null) Words.Rule.CREATE else Words.Rule.SAVE, appearance = PMButtonAppearance.SolidAccent, type = PMButtonType.Submit)
        },
    ) {
        PMStack(gap = PMSpaceStep.S5) {
            PMErrorSummary(
                title = Words.Rule.ERRORS_TITLE,
                errors = if (held.tried) RULE_FIELDS.mapNotNull { field -> faults[field]?.let { PMErrorSummaryError(label = it, fieldId = field) } } else emptyList(),
            )
            PMCard {
                PMStack(gap = PMSpaceStep.S5) {
                    PMFormField(label = Words.Rule.NAME, required = true, error = shown["name"], id = "name") {
                        PMInput(value = draft.name, onChange = { v -> set { it.copy(name = v) } }, placeholder = Words.Rule.NAME_PLACEHOLDER, maxLength = 120.0)
                    }
                    PMFormField(label = Words.Rule.SERVICE, required = true, error = shown["service"], id = "service") {
                        PMSelect(
                            placeholder = Words.Rule.SERVICE_PLACEHOLDER,
                            options = app.catalog.services.sortedBy { it.name }.map { option(it.id, it.name) },
                            value = draft.serviceId,
                            onChange = { v -> set { it.copy(serviceId = v) } },
                        )
                    }
                    PMFormField(label = Words.Rule.METRIC) {
                        PMSelect(
                            options = Metric.entries.map { option(it.key, Words.metric(it)) },
                            value = draft.metric.key,
                            onChange = { v -> v?.let { key -> set { it.copy(metric = Metric.of(key)) } } },
                        )
                    }
                    PMStack(gap = PMSpaceStep.S2) {
                        PMText(text = Words.Rule.COMPARISON, size = PMTextSize.Sm)
                        PMSegmentedControl(
                            label = Words.Rule.COMPARISON,
                            options = Comparison.entries.map { PMSegmentedControlOption(value = it.key, label = Words.comparison(it)) },
                            value = draft.comparison.key,
                            onChange = { v -> set { it.copy(comparison = Comparison.of(v)) } },
                        )
                    }
                    PMFormField(label = Words.Rule.THRESHOLD, required = true, error = shown["threshold"], id = "threshold") {
                        PMNumberInput(
                            value = draft.threshold,
                            onChange = { v -> set { it.copy(threshold = v) } },
                            min = 0.0,
                            step = if (draft.metric == Metric.ErrorRate) 0.5 else 10.0,
                            suffix = Words.unit(draft.metric),
                        )
                    }
                    PMFormField(label = Words.Rule.DURATION, description = Words.Rule.DURATION_HELP, required = true, error = shown["duration"], id = "duration") {
                        PMDurationInput(
                            value = draft.forSeconds?.toDouble(),
                            onChange = { v -> set { it.copy(forSeconds = v?.toInt()) } },
                            units = listOf(PMDurationUnit.Hours, PMDurationUnit.Minutes, PMDurationUnit.Seconds),
                        )
                    }
                }
            }
            PMCard(title = Words.Rule.PREVIEW) {
                if (watched == null) {
                    PMText(text = Words.Rule.PREVIEW_EMPTY, tone = PMTextTone.Secondary)
                } else {
                    PMStack(gap = PMSpaceStep.S3) {
                        PMLineChart(
                            data = rows,
                            series = listOf(PMChartSeries(key = "value", label = Words.metric(draft.metric))),
                            x = PMChartXAxis(key = "t", label = Words.Rule.TIME),
                            y = PMChartYAxis(label = "${Words.metric(draft.metric)} (${Words.unit(draft.metric)})", domain = PMChartYAxisDomain.Zero),
                            baseline = threshold?.let { PMChartBaseline(value = it, label = Words.Rule.THRESHOLD_LINE) },
                            size = PMControlSize.Sm,
                            label = Words.Rule.previewLabel(Words.metric(draft.metric), watched.name),
                        )
                        if (reading != null) {
                            PMText(
                                text = Words.Rule.previewNow(Words.ruleState(reading.state).lowercase(), Words.metricValue(draft.metric, reading.value)),
                                size = PMTextSize.Sm,
                                tone = PMTextTone.Secondary,
                            )
                        }
                    }
                }
            }
            PMCard {
                PMStack(gap = PMSpaceStep.S5) {
                    PMFormField(label = Words.Rule.SEVERITY) {
                        PMRadioGroup(
                            options = listOf(
                                PMRadioOption(value = RuleSeverity.Page.key, label = Words.Rule.PAGE),
                                PMRadioOption(value = RuleSeverity.Ticket.key, label = Words.Rule.TICKET),
                            ),
                            value = draft.severity.key,
                            onChange = { v -> set { it.copy(severity = RuleSeverity.of(v)) } },
                        )
                    }
                    PMFormField(label = Words.Rule.CHANNELS, required = true, error = shown["channels"], id = "channels") {
                        PMCheckboxGroup(
                            options = app.catalog.channels.map { PMCheckboxGroupOption(value = it.value, label = it.label) },
                            value = draft.channels,
                            onChange = { v -> set { it.copy(channels = v) } },
                        )
                    }
                    PMFormField(label = Words.Rule.NOTES, description = Words.Rule.NOTES_HELP) {
                        PMTextarea(value = draft.description, onChange = { v -> set { it.copy(description = v) } }, placeholder = Words.Rule.NOTES_PLACEHOLDER, rows = 3.0)
                    }
                }
            }
        }
    }
    PMConfirmDialog(
        open = deleting,
        onOpenChange = { deleting = it },
        tone = PMConfirmDialogTone.Danger,
        title = Words.Alerts.deleteTitle(rule?.name ?: ""),
        description = Words.Alerts.DELETE_BODY,
        confirmLabel = Words.Alerts.DELETE_CONFIRM,
        cancelLabel = Words.Common.CANCEL,
        onConfirm = {
            deleting = false
            rule?.let {
                app.ruleFor = null
                app.router.back()
                deleteRule(app, it)
            }
        },
    )
}
