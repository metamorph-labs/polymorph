// The overview (`screens/OverviewPage.tsx`): the four figures a head of sales opens the day with,
// each against the period before, then where the revenue came from and what needs someone today.
// Every figure and chart follows the period control. Written by hand: its panels change with the
// period and the data in ways a spec does not choose.
//
// On a phone the web's heatmap of wins by rep and week becomes one bar a rep against the rep's
// quota for the period: thirteen weeks across a phone leave cells too narrow to read.

package dev.polymorph.examples.plumbline

import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMBadgeTone
import dev.polymorph.ui.PMBarChart
import dev.polymorph.ui.PMBarChartOrientation
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMChartScaleKind
import dev.polymorph.ui.PMChartSeries
import dev.polymorph.ui.PMChartValue
import dev.polymorph.ui.PMChartXAxis
import dev.polymorph.ui.PMChartYAxis
import dev.polymorph.ui.PMChartYAxisDomain
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMDashboard
import dev.polymorph.ui.PMDashboardPanel
import dev.polymorph.ui.PMDateRange
import dev.polymorph.ui.PMDateRangePicker
import dev.polymorph.ui.PMDeltaDirection
import dev.polymorph.ui.PMDonutCenter
import dev.polymorph.ui.PMDonutChart
import dev.polymorph.ui.PMDonutSegment
import dev.polymorph.ui.PMEmptyState
import dev.polymorph.ui.PMFunnelChart
import dev.polymorph.ui.PMFunnelStage
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMInlineJustify
import dev.polymorph.ui.PMLineChart
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMMeter
import dev.polymorph.ui.PMSegmentedControl
import dev.polymorph.ui.PMSegmentedControlOption
import dev.polymorph.ui.PMSegmentedControlSize
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMStatDelta
import dev.polymorph.ui.PMStatFooter
import dev.polymorph.ui.PMStatProps
import dev.polymorph.ui.PMSwitch
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone
import dev.polymorph.ui.PMTimeline
import dev.polymorph.ui.PMTimelineEvent
import dev.polymorph.ui.PMTimelineTone
import dev.polymorph.ui.PMTreemap
import dev.polymorph.ui.PMTreemapItem
import dev.polymorph.ui.PMValueFormat
import dev.polymorph.ui.PMValueFormatStyle

private const val KEY = "overview"
private const val ATTENTION_SHOWN = 6
private const val WINS_SHOWN = 5

/** What a chart reads to write money on its axis and in its readout. */
val MONEY = PMValueFormat(style = PMValueFormatStyle.Currency, currency = "USD", maximumFractionDigits = 0.0)

fun num(value: Double?): PMChartValue? = value?.let { PMChartValue.Number(it) }

/** Everything the overview draws, worked out together from the state and the period. */
private class View(state: AppState, today: Int) {
    val period = state.period
    val range = Periods.resolve(period, today, state.settings.fiscalStart)
    val done = Periods.elapsed(range, today)
    val before = Periods.previous(range, period.preset)
    val now = Metrics.headline(state.deals, done)
    val then = Metrics.headline(state.deals, Periods.matching(range, before, today))
    val reps = state.reps
    val target = Periods.quotaFor(reps.sumOf { it.quota }, range, period.preset)
    val open = state.deals.filter { it.isOpen }
    val trend = Metrics.revenueTrend(state.deals, range, if (period.compare) before else null, today)
    val stages = Metrics.byStage(open)
    val funnel = Metrics.conversion(state.deals, done)
    val repRows = Metrics.repRows(state.deals, reps, done)
    val regions = Metrics.byRegion(state.deals, state.accounts, done)
    val wins = Metrics.wonIn(state.deals, done).sortedWith(compareByDescending<Deal> { it.close }.thenByDescending { it.value }).take(WINS_SHOWN)
    val passed = minOf(1.0, done.days.toDouble() / range.days)
    val quiet = now.won + now.lost == 0 && state.deals.none { it.created in range }
    val needs = Metrics.attention(state.deals, state.activities, today, state.settings.stalledDays)
}

@Composable
fun OverviewRoute(store: PlumblineStore, state: AppState) {
    val today = store.today()
    val view = remember(state.deals, state.activities, state.period, state.people, state.settings, today) { View(state, today) }
    val status = loadStatus(store, state, KEY)
    val refresh = rememberRefresh(state)
    val busy = status == PMLoadStatus.Loading || refresh.refreshing
    val empty = heldEmpty(store) || view.quiet
    val words = Words.Overview
    val me = state.person(state.accountId) ?: state.people.first()
    val beforeName = Words.Period.before(state.period.preset)
    val now = view.now
    val then = view.then

    fun stat(label: String, value: String, change: Double?, primary: String) = PMStatProps(
        label = label,
        value = value,
        numeric = true,
        delta = if (state.period.compare && change != null) {
            PMStatDelta(value = Format.percent(kotlin.math.abs(change)), direction = if (change >= 0) PMDeltaDirection.Up else PMDeltaDirection.Down)
        } else {
            null
        },
        deltaLabel = if (state.period.compare && change != null) {
            { facts -> Words.Overview.Stats.against(facts.value, facts.direction == PMDeltaDirection.Up, beforeName) }
        } else {
            null
        },
        footer = PMStatFooter(
            primary = primary,
            secondary = when {
                !state.period.compare -> Format.range(view.range)
                change == null -> Words.Overview.Stats.NO_COMPARE
                else -> Words.Overview.Stats.compared(beforeName)
            },
        ),
        loading = busy,
        loadingLabel = Words.Overview.Stats.LOADING,
    )

    val stats = listOf(
        stat(
            Words.Overview.Stats.REVENUE,
            Format.short(now.revenue),
            Metrics.changeOf(now.revenue, then.revenue),
            Words.Overview.Stats.revenueOf(Format.percent(if (view.target == 0.0) null else now.revenue / view.target), Format.short(view.target)),
        ),
        stat(Words.Overview.Stats.PIPELINE, Format.short(now.pipeline), Metrics.changeOf(now.pipeline, then.pipeline), Words.Overview.Stats.pipelineOf(now.openDeals)),
        stat(Words.Overview.Stats.WIN_RATE, Format.percent(now.winRate), Metrics.changeOf(now.winRate, then.winRate), Words.Overview.Stats.winRateOf(now.won, now.lost)),
        stat(Words.Overview.Stats.AVERAGE, Format.short(now.averageDeal), Metrics.changeOf(now.averageDeal, then.averageDeal), Words.Overview.Stats.averageOf(now.won)),
    )

    PMDashboard(
        loadStatus = if (status is PMLoadStatus.Failed) status else PMLoadStatus.Ready,
        onRetry = { store.loads.retry(KEY) },
        title = words.title(me.first),
        description = words.description(Format.range(view.range)),
        actions = { PeriodControl(store, state, today) },
        onRefresh = refresh.refresh,
        refreshing = refresh.refreshing,
        refreshLabel = Words.Common.REFRESH,
        stats = stats,
        primary = {
            if (empty) {
                PMDashboardPanel {
                    PMEmptyState(
                        icon = PMIconRole.Calendar,
                        title = Words.Overview.EmptyPeriod.TITLE,
                        description = Words.Overview.EmptyPeriod.BODY,
                        action = {
                            PMButton(
                                label = Words.Overview.EmptyPeriod.ACTION,
                                appearance = PMButtonAppearance.SoftAccent,
                                onClick = { store.dispatch(Action.SetPeriod { it.copy(preset = Preset.Quarter) }) },
                            )
                        },
                    )
                }
            } else {
                PMStack(gap = PMSpaceStep.S6) {
                    Trend(state, view, busy)
                    Stages(store, view, busy)
                    Funnel(view, busy)
                    RepWins(store, view, busy)
                }
            }
        },
        secondary = {
            PMStack(gap = PMSpaceStep.S6) {
                Attention(store, view, empty)
                Quota(view)
                Regions(view, busy, empty)
                Wins(store, state, view, empty)
            }
        },
    )
}

/**
 * The period every figure follows (`parts/PeriodControl.tsx`): a month, a quarter, a year or
 * chosen dates, and whether figures are set against the period before. It is one state for the
 * whole app, so the period chosen here is the period Team opens in.
 */
@Composable
fun PeriodControl(store: PlumblineStore, state: AppState, today: Int) {
    val period = state.period
    val range = Periods.resolve(period, today, state.settings.fiscalStart)
    PMStack(gap = PMSpaceStep.S3) {
        PMSegmentedControl(
            size = PMSegmentedControlSize.Sm,
            label = Words.Period.LABEL,
            options = Preset.entries.map { PMSegmentedControlOption(value = it.key, label = Words.Period.preset(it)) },
            value = period.preset.key,
            onChange = { value ->
                val preset = keyOf<Preset>(value) ?: return@PMSegmentedControl
                store.dispatch(
                    Action.SetPeriod {
                        if (preset == Preset.Custom && it.custom == null) it.copy(preset = preset, custom = DayRange(today - 29, today)) else it.copy(preset = preset)
                    },
                )
            },
        )
        if (period.preset == Preset.Custom) {
            PMDateRangePicker(
                value = PMDateRange(calendarDate(range.start), calendarDate(range.end)),
                onChange = { value ->
                    if (value != null) store.dispatch(Action.SetPeriod { it.copy(custom = DayRange(value.start.day(), value.end.day())) })
                },
                maxValue = calendarDate(today + 366),
                locale = Format.LOCALE,
                size = PMControlSize.Sm,
                ariaLabel = Words.Period.RANGE,
            )
        }
        PMSwitch(
            label = Words.Period.COMPARE,
            checked = period.compare,
            onCheckedChange = { checked -> store.dispatch(Action.SetPeriod { it.copy(compare = checked) }) },
        )
    }
}

@Composable
private fun Trend(state: AppState, view: View, busy: Boolean) {
    val words = Words.Overview.Trend
    val target = Math.round(view.target).toDouble()
    val gap = kotlin.math.abs(view.target - view.now.revenue)
    PMDashboardPanel(title = words.TITLE) {
        PMStack(gap = PMSpaceStep.S3) {
            PMLineChart(
                locale = Format.LOCALE,
                label = words.LABEL,
                loading = busy,
                data = view.trend.map { point ->
                    mapOf(
                        "date" to PMChartValue.Text(Days.iso(point.day)),
                        "revenue" to num(point.revenue),
                        "before" to num(point.before),
                        "target" to PMChartValue.Number(target),
                    )
                },
                x = PMChartXAxis(key = "date", scale = PMChartScaleKind.Time, label = words.X, ticks = 4.0),
                y = PMChartYAxis(label = words.MEASURE, format = MONEY, domain = PMChartYAxisDomain.Zero),
                series = listOfNotNull(
                    PMChartSeries(key = "revenue", label = words.SERIES),
                    if (state.period.compare) PMChartSeries(key = "before", label = words.BEFORE) else null,
                    PMChartSeries(key = "target", label = words.TARGET),
                ),
            )
            PMText(
                text = words.note(Format.money(view.now.revenue), Format.short(view.target), Format.money(Math.round(gap).toDouble()), view.now.revenue >= view.target),
                size = PMTextSize.Sm,
                tone = PMTextTone.Secondary,
            )
        }
    }
}

@Composable
private fun Stages(store: PlumblineStore, view: View, busy: Boolean) {
    val words = Words.Overview.Stages
    PMDashboardPanel(title = words.TITLE) {
        PMStack(gap = PMSpaceStep.S3) {
            PMTreemap(
                locale = Format.LOCALE,
                label = words.LABEL,
                loading = busy,
                size = PMControlSize.Sm,
                format = MONEY,
                items = view.stages.map { entry ->
                    PMTreemapItem(
                        key = entry.stage.key,
                        label = Words.stage(entry.stage),
                        value = entry.value,
                        children = view.reps.map { rep ->
                            PMTreemapItem(
                                key = "${entry.stage.key}-${rep.id}",
                                label = rep.name,
                                value = view.open.filter { it.stage == entry.stage && it.ownerId == rep.id }.sumOf { it.value },
                            )
                        }.filter { it.value > 0 },
                    )
                },
                onSelect = { selection ->
                    keyOf<Stage>(selection.key.substringBefore('-'))?.let { stage -> store.dispatch(Action.SetPipeline { it.copy(stage = stage, layout = PipelineLayout.Board) }) }
                    store.router.select(Tab.Pipeline)
                },
            )
            PMInline {
                PMButton(
                    label = words.OPEN,
                    appearance = PMButtonAppearance.GhostAccent,
                    size = PMControlSize.Sm,
                    trailingIcon = PMIconRole.Forward,
                    onClick = { store.router.select(Tab.Pipeline) },
                )
            }
        }
    }
}

@Composable
private fun Funnel(view: View, busy: Boolean) {
    val words = Words.Overview.Funnel
    val steps = Stage.OPEN + Stage.Won
    PMDashboardPanel(title = words.TITLE) {
        PMStack(gap = PMSpaceStep.S3) {
            PMFunnelChart(
                locale = Format.LOCALE,
                label = words.LABEL,
                loading = busy,
                stages = steps.mapIndexed { index, stage ->
                    PMFunnelStage(key = stage.key, label = Words.stage(stage), value = (view.funnel.getOrNull(index) ?: 0).toDouble())
                },
            )
            PMText(text = words.note(Words.Period.named(view.period.preset)), size = PMTextSize.Sm, tone = PMTextTone.Secondary)
        }
    }
}

@Composable
private fun RepWins(store: PlumblineStore, view: View, busy: Boolean) {
    val words = Words.Overview.Reps
    PMDashboardPanel(title = words.TITLE) {
        PMStack(gap = PMSpaceStep.S3) {
            PMBarChart(
                locale = Format.LOCALE,
                label = words.LABEL,
                loading = busy,
                orientation = PMBarChartOrientation.Horizontal,
                data = view.repRows.sortedByDescending { it.revenue }.map { row ->
                    mapOf(
                        "rep" to PMChartValue.Text(row.person.name),
                        "won" to PMChartValue.Number(row.revenue),
                        "quota" to PMChartValue.Number(Math.round(Periods.quotaFor(row.person.quota, view.range, view.period.preset)).toDouble()),
                    )
                },
                x = PMChartXAxis(key = "rep"),
                y = PMChartYAxis(format = MONEY),
                series = listOf(PMChartSeries(key = "won", label = words.SERIES)),
                lines = listOf(PMChartSeries(key = "quota", label = Words.Team.QUOTA)),
            )
            PMInline {
                PMButton(
                    label = words.ALL,
                    appearance = PMButtonAppearance.GhostAccent,
                    size = PMControlSize.Sm,
                    trailingIcon = PMIconRole.Forward,
                    onClick = { store.router.select(Tab.Team) },
                )
            }
        }
    }
}

private fun reasonTone(reason: Metrics.Reason) = when (reason) {
    Metrics.Reason.Overdue -> PMBadgeTone.Danger
    Metrics.Reason.NextStep -> PMBadgeTone.Warning
    Metrics.Reason.Stalled -> PMBadgeTone.Neutral
}

@Composable
private fun Attention(store: PlumblineStore, view: View, empty: Boolean) {
    val words = Words.Overview.Attention
    val needs = if (empty) emptyList() else view.needs
    PMDashboardPanel(title = words.TITLE) {
        if (needs.isEmpty()) {
            PMText(text = words.NONE, tone = PMTextTone.Secondary)
        } else {
            PMStack(gap = PMSpaceStep.S3) {
                PMList(label = words.LABEL) {
                    needs.take(ATTENTION_SHOWN).forEach { (deal, reason, days) ->
                        PMListItem(
                            title = deal.name,
                            description = "${words.reason(reason, days)} · ${Format.short(deal.value)}",
                            trailing = { PMBadge(children = words.badge(reason), tone = reasonTone(reason)) },
                            onSelect = { store.router.open(Destination.Deal(deal.id)) },
                        )
                    }
                }
                if (needs.size > ATTENTION_SHOWN) {
                    PMInline {
                        PMButton(
                            label = words.all(needs.size),
                            appearance = PMButtonAppearance.GhostNeutral,
                            size = PMControlSize.Sm,
                            trailingIcon = PMIconRole.Forward,
                            onClick = {
                                store.dispatch(
                                    Action.SetPipeline {
                                        it.copy(health = Health.Attention, ownerId = null, region = null, closing = Closing.Any, query = "", layout = PipelineLayout.Table)
                                    },
                                )
                                store.router.select(Tab.Pipeline)
                            },
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun Quota(view: View) {
    val words = Words.Overview.Quota
    val share = if (view.target == 0.0) null else view.now.revenue / view.target
    PMDashboardPanel(title = words.TITLE) {
        PMStack(gap = PMSpaceStep.S2) {
            PMInline(justify = PMInlineJustify.Between, gap = PMSpaceStep.S2, align = PMInlineAlign.Baseline, wrap = true) {
                PMText(text = words.of(Format.short(view.now.revenue), Format.short(view.target)))
                PMText(text = Format.percent(share), tone = PMTextTone.Secondary, size = PMTextSize.Sm)
            }
            PMMeter(label = words.LABEL, value = ((share ?: 0.0) * 100).let { Math.round(it).toDouble() }.coerceAtMost(100.0))
            PMText(text = words.pace(Format.percent(view.passed)), size = PMTextSize.Sm, tone = PMTextTone.Secondary)
        }
    }
}

@Composable
private fun Regions(view: View, busy: Boolean, empty: Boolean) {
    val words = Words.Overview.Regions
    val total = view.regions.sumOf { it.second }
    PMDashboardPanel(title = words.TITLE) {
        PMDonutChart(
            locale = Format.LOCALE,
            label = words.LABEL,
            size = PMControlSize.Sm,
            loading = busy,
            format = MONEY,
            center = PMDonutCenter(value = Format.short(if (empty) 0.0 else total), label = words.CENTER),
            segments = if (total == 0.0 || empty) emptyList() else view.regions.map { (region, revenue) -> PMDonutSegment(key = region.key, label = Words.region(region), value = revenue) },
        )
    }
}

@Composable
private fun Wins(store: PlumblineStore, state: AppState, view: View, empty: Boolean) {
    val words = Words.Overview.Wins
    val wins = if (empty) emptyList() else view.wins
    PMDashboardPanel(title = words.TITLE) {
        if (wins.isEmpty()) {
            PMText(text = words.NONE, tone = PMTextTone.Secondary)
        } else {
            PMTimeline(
                label = words.LABEL,
                events = wins.map { deal ->
                    PMTimelineEvent(
                        title = deal.name,
                        time = Format.dayShort(deal.close),
                        detail = words.by(state.name(deal.ownerId), Format.money(deal.value)),
                        icon = PMIconRole.Confirm,
                        tone = PMTimelineTone.Success,
                        onSelect = { store.router.open(Destination.Deal(deal.id)) },
                    )
                },
            )
        }
    }
}
