// The overview (`screens/HomePage.tsx`): the four numbers the team opens the day with, each
// against the period before, then the reports they pinned in the order they chose, the month's
// goals, the plan's usage, the annotated dates and the reports changed lately. Written by hand: a
// pin draws its report's chart, and which chart member that is depends on the report's kind.
//
// On a phone the pins are one column. The web's half and full widths have no meaning there, so
// the arrange drawer orders, removes and adds pins and has no width control.

package dev.polymorph.examples.tidemark

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCombobox
import dev.polymorph.ui.PMComboboxOption
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMDashboard
import dev.polymorph.ui.PMDashboardPanel
import dev.polymorph.ui.PMDeltaDirection
import dev.polymorph.ui.PMDialog
import dev.polymorph.ui.PMDrawer
import dev.polymorph.ui.PMEmptyState
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMInlineJustify
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMMenu
import dev.polymorph.ui.PMMenuEntry
import dev.polymorph.ui.PMMenuItemEntry
import dev.polymorph.ui.PMMenuItemEntryTone
import dev.polymorph.ui.PMMeter
import dev.polymorph.ui.PMMeterMessages
import dev.polymorph.ui.PMNumberInput
import dev.polymorph.ui.PMProgress
import dev.polymorph.ui.PMSegmentedControl
import dev.polymorph.ui.PMSegmentedControlOption
import dev.polymorph.ui.PMSegmentedControlSize
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMStatDelta
import dev.polymorph.ui.PMStatProps
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone
import dev.polymorph.ui.PMTimeline
import dev.polymorph.ui.PMTimelineEvent
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/** What Ferrule's plan on Tidemark allows a month. The meter warns as the month fills it. */
private const val EVENT_QUOTA = 6000
private const val SEAT_QUOTA = 5
private const val KEY = "overview"

/** The four headline numbers and the month's progress, worked out together. */
private class Numbers(val stats: List<Pair<MeasureKey, Pair<Double?, Double?>>>, val monthSignups: Double, val monthActivation: Double?, val monthEvents: Double)

private fun numbers(context: RunContext, preset: Preset, segmentId: String?): Numbers {
    val lastDay = context.data.lastDay
    val range = Time.resolveRange(RangeChoice.Of(preset), lastDay)
    val scope = Scope(range, emptyList(), segmentId)
    val before = scope.copy(range = Time.previousRange(range))
    val stats = listOf(MeasureKey.ActiveAccounts, MeasureKey.Signups, MeasureKey.ActivationRate, MeasureKey.Mrr).map { measure ->
        measure to (Query.total(context, measure, scope) to Query.total(context, measure, before))
    }
    val month = Scope(DayRange(Time.monthOf(lastDay), lastDay))
    return Numbers(
        stats = stats,
        monthSignups = Query.total(context, MeasureKey.Signups, month) ?: 0.0,
        monthActivation = Query.total(context, MeasureKey.ActivationRate, month),
        monthEvents = (Query.total(context, MeasureKey.FeatureUses, month) ?: 0.0) +
            (Query.total(context, MeasureKey.Signups, month) ?: 0.0) +
            (Query.total(context, MeasureKey.Activations, month) ?: 0.0),
    )
}

private fun statLabel(measure: MeasureKey) = when (measure) {
    MeasureKey.ActiveAccounts -> Words.Home.Stats.ACTIVE
    MeasureKey.Signups -> Words.Home.Stats.SIGNUPS
    MeasureKey.ActivationRate -> Words.Home.Stats.ACTIVATION
    else -> Words.Home.Stats.MRR
}

@Composable
fun OverviewRoute(store: TidemarkStore, session: Session) {
    val state = session.state
    val format = session.format
    val context = session.context
    val scope = rememberCoroutineScope()
    var arranging by rememberSaveable { mutableStateOf(false) }
    var goalsOpen by rememberSaveable { mutableStateOf(false) }
    var refreshing by rememberSaveable { mutableStateOf(false) }
    val preset = state.home.range
    val segmentId = state.home.segmentId
    val status = loadStatus(store, session, KEY)
    val busy = status == PMLoadStatus.Loading || refreshing
    val figures = computed(preset, segmentId, session.queryKey()) { numbers(context, preset, segmentId) }
    val range = Time.resolveRange(RangeChoice.Of(preset), session.data.lastDay)
    val pins = state.pins.filter { pin -> state.report(pin.reportId) != null }

    val stats = listOf(MeasureKey.ActiveAccounts, MeasureKey.Signups, MeasureKey.ActivationRate, MeasureKey.Mrr).map { measure ->
        val unit = when (measure) {
            MeasureKey.ActivationRate -> ValueUnit.Percent
            MeasureKey.Mrr -> ValueUnit.Money
            else -> ValueUnit.Count
        }
        val pair = figures?.stats?.firstOrNull { it.first == measure }?.second
        val now = pair?.first
        val then = pair?.second
        val change = if (now == null || then == null || then == 0.0) null else (now - then) / kotlin.math.abs(then)
        val rate = if (unit == ValueUnit.Money) format.rate else 1.0
        PMStatProps(
            label = statLabel(measure),
            value = format.short(now?.let { it * rate }, unit),
            numeric = true,
            delta = change?.let {
                PMStatDelta(
                    value = format.percent(kotlin.math.abs(it)),
                    direction = if (it >= 0) PMDeltaDirection.Up else PMDeltaDirection.Down,
                    positive = it >= 0,
                )
            },
            deltaLabel = change?.let { { facts -> Words.Home.Stats.against(facts.value, facts.direction == PMDeltaDirection.Up) } },
            loading = busy || figures == null,
            loadingLabel = Words.Home.Stats.LOADING,
        )
    }

    PMDashboard(
        loadStatus = if (status is PMLoadStatus.Failed) status else PMLoadStatus.Ready,
        onRetry = { store.loads.retry(KEY) },
        title = Words.Home.title(session.me.first),
        description = Words.Home.description(format.range(range.start, range.end)),
        actions = {
            PMStack(gap = PMSpaceStep.S3) {
                PMSegmentedControl(
                    size = PMSegmentedControlSize.Sm,
                    label = Words.Home.RANGE,
                    options = Words.Home.RANGES.map { PMSegmentedControlOption(value = it.value, label = Words.Home.range(it)) },
                    value = preset.value,
                    onChange = { value -> keyOf<Preset>(value)?.let { store.dispatch(Action.SetHome(range = it)) } },
                )
                PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center, wrap = true) {
                    PMSelect(
                        size = PMControlSize.Sm,
                        ariaLabel = Words.Home.SEGMENT,
                        options = options(state.segments.map { it.id to it.name }),
                        emptyOption = Words.Home.EVERYONE,
                        value = segmentId,
                        onChange = { value ->
                            store.dispatch(if (value == null) Action.SetHome(clearSegment = true) else Action.SetHome(segmentId = value))
                        },
                    )
                    PMButton(
                        label = Words.Home.ARRANGE,
                        icon = PMIconRole.Sort,
                        appearance = PMButtonAppearance.OutlineNeutral,
                        size = PMControlSize.Sm,
                        onClick = { arranging = true },
                    )
                }
            }
        },
        onRefresh = {
            scope.launch {
                refreshing = true
                delay(maxOf(session.loadMillis, 400))
                refreshing = false
            }
        },
        refreshing = refreshing,
        refreshLabel = Words.Home.REFRESH,
        stats = stats,
        primary = {
            if (pins.isEmpty()) {
                PMDashboardPanel {
                    PMEmptyState(
                        icon = PMIconRole.Pinned,
                        title = Words.Home.Pins.EMPTY_TITLE,
                        description = Words.Home.Pins.EMPTY_BODY,
                        action = {
                            PMButton(
                                label = Words.Home.Pins.EMPTY_ACTION,
                                appearance = PMButtonAppearance.SoftAccent,
                                onClick = { store.router.select(Tab.Reports) },
                            )
                        },
                    )
                }
            } else {
                PMStack(gap = PMSpaceStep.S6) {
                    pins.forEachIndexed { index, pin ->
                        val report = state.report(pin.reportId) ?: return@forEachIndexed
                        PinPanel(store, session, report, index, pins.size, segmentId, busy)
                    }
                }
            }
        },
        secondary = {
            PMStack(gap = PMSpaceStep.S6) {
                Goals(session, figures, onEdit = { goalsOpen = true })
                Usage(session, figures)
                Annotated(store, session)
                Recent(store, session)
            }
        },
    )
    Arrange(store, session, open = arranging, onOpenChange = { arranging = it })
    if (goalsOpen) GoalsDialog(store, session, onClose = { goalsOpen = false })
}

/** One pinned report: its headline, its chart, and what can be done with the pin. */
@Composable
private fun PinPanel(store: TidemarkStore, session: Session, report: SavedReport, index: Int, count: Int, segmentId: String?, loading: Boolean) {
    val state = session.state
    val format = session.format
    val words = Words.Home.Pins
    val def = if (segmentId == null) report.def else report.def.scoped(segmentId = segmentId)
    val run = rememberRun(session, def)
    val open = { store.router.open(Destination.Report(report.id)) }
    val entries = listOf(
        PMMenuEntry.Item(PMMenuItemEntry(label = words.OPEN, icon = PMIconRole.Forward, onSelect = open)),
        PMMenuEntry.Separator,
        PMMenuEntry.Item(PMMenuItemEntry(label = words.UP, icon = PMIconRole.Up, disabled = index == 0) { store.dispatch(Action.MovePin(report.id, -1)) }),
        PMMenuEntry.Item(PMMenuItemEntry(label = words.DOWN, icon = PMIconRole.Down, disabled = index == count - 1) { store.dispatch(Action.MovePin(report.id, 1)) }),
        PMMenuEntry.Separator,
        PMMenuEntry.Item(
            PMMenuItemEntry(label = words.UNPIN, icon = PMIconRole.Remove, tone = PMMenuItemEntryTone.Danger) {
                store.change(Action.Unpin(report.id), words.unpinned(report.name), Action.Restore(pins = state.pins))
            },
        ),
    )
    PMDashboardPanel(title = report.name) {
        PMStack(gap = PMSpaceStep.S3) {
            PMInline(justify = PMInlineJustify.Between, align = PMInlineAlign.Center, gap = PMSpaceStep.S2) {
                KindBadge(report.def.kind)
                PMInline(gap = PMSpaceStep.S1, align = PMInlineAlign.Center) {
                    PMButton(label = words.OPEN, appearance = PMButtonAppearance.GhostAccent, size = PMControlSize.Sm, onClick = open)
                    PMMenu(
                        trigger = {
                            PMButton(
                                label = words.more(report.name),
                                icon = PMIconRole.Overflow,
                                iconOnly = true,
                                appearance = PMButtonAppearance.GhostNeutral,
                                size = PMControlSize.Sm,
                            )
                        },
                        items = entries,
                    )
                }
            }
            when (run) {
                null -> PMText(text = Words.Common.LOADING, size = PMTextSize.Sm, tone = PMTextTone.Secondary)
                is Run.Broken -> PMEmptyState(
                    icon = PMIconRole.Warning,
                    title = words.BROKEN,
                    description = run.fault,
                    action = { PMButton(label = words.FIX, appearance = PMButtonAppearance.OutlineNeutral, onClick = open) },
                )
                is Run.Done -> {
                    run.result.headlines.firstOrNull()?.let { headline ->
                        val value = headline.text ?: format.value(headline.value, if (headline.unit == ValueUnit.Text) ValueUnit.Count else headline.unit)
                        val change = headline.change?.let { " (${format.change(it)})" } ?: ""
                        PMText(text = "${headline.label}: $value$change", size = PMTextSize.Sm, tone = PMTextTone.Secondary)
                    }
                    ReportChart(
                        result = run.result,
                        label = report.name,
                        format = format,
                        size = PMControlSize.Sm,
                        loading = loading,
                        onDrill = { drill -> openDrill(store, drill) },
                        onAccount = { id -> store.router.openOn(Tab.Accounts, Destination.Account(id)) },
                    )
                }
            }
        }
    }
}

/** Opens Accounts narrowed to the accounts behind a mark. */
fun openDrill(store: TidemarkStore, drill: Drill) {
    store.dispatch(Action.SetDrill(drill))
    store.router.select(Tab.Accounts)
}

@Composable
private fun Goals(session: Session, figures: Numbers?, onEdit: () -> Unit) {
    val format = session.format
    val goals = session.state.goals
    val words = Words.Home.Goals
    val signups = figures?.monthSignups ?: 0.0
    val activation = figures?.monthActivation
    PMDashboardPanel(title = words.TITLE) {
        PMStack(gap = PMSpaceStep.S4) {
            PMStack(gap = PMSpaceStep.S2) {
                PMInline(justify = PMInlineJustify.Between, gap = PMSpaceStep.S2, wrap = true) {
                    PMText(text = words.SIGNUPS, size = PMTextSize.Sm)
                    PMText(
                        text = words.signupsOf(format.value(signups, ValueUnit.Count), format.value(goals.signups.toDouble(), ValueUnit.Count)),
                        size = PMTextSize.Sm,
                        tone = PMTextTone.Secondary,
                    )
                }
                PMProgress(label = words.SIGNUPS, value = minOf(100.0, Math.round(signups / goals.signups * 100).toDouble()))
            }
            PMStack(gap = PMSpaceStep.S2) {
                PMInline(justify = PMInlineJustify.Between, gap = PMSpaceStep.S2, wrap = true) {
                    PMText(text = words.ACTIVATION, size = PMTextSize.Sm)
                    PMText(
                        text = words.activationOf(format.percent(activation, 0), format.percent(goals.activationRate, 0)),
                        size = PMTextSize.Sm,
                        tone = PMTextTone.Secondary,
                    )
                }
                PMProgress(label = words.ACTIVATION, value = minOf(100.0, Math.round((activation ?: 0.0) / goals.activationRate * 100).toDouble()))
            }
            PMInline {
                PMButton(label = words.EDIT, icon = PMIconRole.Edit, appearance = PMButtonAppearance.OutlineNeutral, size = PMControlSize.Sm, onClick = onEdit)
            }
        }
    }
}

@Composable
private fun Usage(session: Session, figures: Numbers?) {
    val format = session.format
    val words = Words.Home.Usage
    val events = figures?.monthEvents ?: 0.0
    PMDashboardPanel(title = words.TITLE) {
        PMStack(gap = PMSpaceStep.S4) {
            PMMeter(
                label = words.EVENTS,
                value = events,
                max = EVENT_QUOTA.toDouble(),
                warning = EVENT_QUOTA * 0.8,
                danger = EVENT_QUOTA.toDouble(),
                valueText = words.eventsOf(format.value(events, ValueUnit.Count), format.value(EVENT_QUOTA.toDouble(), ValueUnit.Count)),
                messages = PMMeterMessages(warning = words.HIGH, danger = words.OVER),
            )
            PMMeter(
                label = words.SEATS,
                value = Catalog.PEOPLE.size.toDouble(),
                max = SEAT_QUOTA.toDouble(),
                valueText = words.seatsOf(Catalog.PEOPLE.size, SEAT_QUOTA),
            )
        }
    }
}

@Composable
private fun Annotated(store: TidemarkStore, session: Session) {
    val words = Words.Home.Annotations
    val annotations = session.state.annotations.sortedByDescending { it.date }.take(5)
    PMDashboardPanel(title = words.TITLE) {
        PMStack(gap = PMSpaceStep.S3) {
            if (annotations.isEmpty()) {
                PMText(text = words.NONE, tone = PMTextTone.Secondary)
            } else {
                PMTimeline(
                    label = words.LABEL,
                    events = annotations.map {
                        PMTimelineEvent(
                            title = it.label,
                            time = session.format.day(Time.dayOfIso(it.date) ?: session.data.lastDay),
                            icon = annotationIcon(it.kind),
                            tone = annotationTone(it.kind),
                        )
                    },
                )
            }
            PMInline {
                PMButton(label = words.ALL, appearance = PMButtonAppearance.GhostAccent, size = PMControlSize.Sm, onClick = { store.router.select(Tab.Annotations) })
            }
        }
    }
}

@Composable
private fun Recent(store: TidemarkStore, session: Session) {
    val words = Words.Home.Recent
    val recent = session.state.reports.sortedByDescending { it.updatedAt }.take(5)
    PMDashboardPanel(title = words.TITLE) {
        PMList(label = words.LABEL) {
            recent.forEach { report ->
                PMListItem(
                    title = report.name,
                    description = "${Words.kindLabel(report.def.kind)} ${words.by(personName(report.ownerId))}",
                    onSelect = { store.router.open(Destination.Report(report.id)) },
                )
            }
        }
    }
}

/** The drawer that orders the pins, removes one and adds another. */
@Composable
private fun Arrange(store: TidemarkStore, session: Session, open: Boolean, onOpenChange: (Boolean) -> Unit) {
    val state = session.state
    val words = Words.Home.ArrangeDrawer
    val pinned = state.pins.map { it.reportId }.toSet()
    val rest = state.reports.filter { it.id !in pinned }
    PMDrawer(
        open = open,
        onOpenChange = onOpenChange,
        title = words.TITLE,
        footer = { PMButton(label = words.DONE, appearance = PMButtonAppearance.SolidAccent, onClick = { onOpenChange(false) }) },
    ) {
        PMStack(gap = PMSpaceStep.S5) {
            if (state.pins.isEmpty()) {
                PMText(text = words.EMPTY, tone = PMTextTone.Secondary)
            } else {
                PMList(label = words.LIST) {
                    state.pins.forEachIndexed { index, pin ->
                        val report = state.report(pin.reportId) ?: return@forEachIndexed
                        PMListItem(
                            title = report.name,
                            description = Words.kindLabel(report.def.kind),
                            trailing = {
                                PMInline(gap = PMSpaceStep.S1, align = PMInlineAlign.Center) {
                                    PMButton(
                                        label = words.upOf(report.name),
                                        icon = PMIconRole.Up,
                                        iconOnly = true,
                                        appearance = PMButtonAppearance.GhostNeutral,
                                        size = PMControlSize.Sm,
                                        disabled = index == 0,
                                        onClick = { store.dispatch(Action.MovePin(pin.reportId, -1)) },
                                    )
                                    PMButton(
                                        label = words.downOf(report.name),
                                        icon = PMIconRole.Down,
                                        iconOnly = true,
                                        appearance = PMButtonAppearance.GhostNeutral,
                                        size = PMControlSize.Sm,
                                        disabled = index == state.pins.size - 1,
                                        onClick = { store.dispatch(Action.MovePin(pin.reportId, 1)) },
                                    )
                                    PMButton(
                                        label = words.unpinOf(report.name),
                                        icon = PMIconRole.Remove,
                                        iconOnly = true,
                                        appearance = PMButtonAppearance.GhostNeutral,
                                        size = PMControlSize.Sm,
                                        onClick = { store.dispatch(Action.Unpin(pin.reportId)) },
                                    )
                                }
                            },
                        )
                    }
                }
            }
            PMFormField(label = words.ADD, description = if (rest.isEmpty()) words.NONE else null) {
                PMCombobox(
                    options = rest.map { PMComboboxOption(value = it.id, label = it.name, description = Words.kindLabel(it.def.kind)) },
                    value = null,
                    placeholder = words.ADD_PLACEHOLDER,
                    disabled = rest.isEmpty(),
                    onChange = { id -> if (id != null) store.dispatch(Action.PinReport(id)) },
                )
            }
        }
    }
}

@Composable
private fun GoalsDialog(store: TidemarkStore, session: Session, onClose: () -> Unit) {
    val words = Words.Home.Goals
    val goals = session.state.goals
    var signups by rememberSaveable { mutableStateOf<Double?>(goals.signups.toDouble()) }
    var rate by rememberSaveable { mutableStateOf<Double?>(Math.round(goals.activationRate * 100).toDouble()) }
    var tried by rememberSaveable { mutableStateOf(false) }
    val signupsError = if (signups == null || signups!! < 1) words.SIGNUPS_ERROR else null
    val rateError = if (rate == null || rate!! < 1 || rate!! > 100) words.ACTIVATION_ERROR else null
    val save = {
        tried = true
        if (signupsError == null && rateError == null) {
            store.dispatch(Action.SetGoals(signups = signups!!.toInt(), activationRate = rate!! / 100))
            store.notify(words.SAVED)
            onClose()
        }
    }
    PMDialog(
        open = true,
        onOpenChange = { if (!it) onClose() },
        title = words.EDIT_TITLE,
        footer = {
            PMInline(gap = PMSpaceStep.S2, justify = PMInlineJustify.End) {
                PMButton(label = words.CANCEL, appearance = PMButtonAppearance.GhostNeutral, onClick = onClose)
                PMButton(label = words.SAVE, appearance = PMButtonAppearance.SolidAccent, onClick = save)
            }
        },
    ) {
        PMStack(gap = PMSpaceStep.S4) {
            PMFormField(label = words.SIGNUPS_FIELD, error = if (tried) signupsError else null, required = true) {
                PMNumberInput(value = signups, onChange = { signups = it }, min = 1.0)
            }
            PMFormField(label = words.ACTIVATION_FIELD, error = if (tried) rateError else null, required = true) {
                PMNumberInput(value = rate, onChange = { rate = it }, min = 1.0, max = 100.0, suffix = "%")
            }
        }
    }
}
