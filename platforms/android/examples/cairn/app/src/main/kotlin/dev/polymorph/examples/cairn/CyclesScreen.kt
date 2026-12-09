// Cycles: every two-week cycle, the current one first, beside the chosen
// cycle's progress, its burn-up and its issues. Unfinished work in the current
// cycle can move to the next one, with Undo.

package dev.polymorph.examples.cairn

import androidx.activity.compose.BackHandler
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMBadgeTone
import dev.polymorph.ui.PMBadgeVariant
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMChartScaleKind
import dev.polymorph.ui.PMChartSeries
import dev.polymorph.ui.PMChartValue
import dev.polymorph.ui.PMChartXAxis
import dev.polymorph.ui.PMChartYAxis
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMDescriptionList
import dev.polymorph.ui.PMDescriptionListItem
import dev.polymorph.ui.PMEmptyState
import dev.polymorph.ui.PMEmptyStateHeadingLevel
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMHeading
import dev.polymorph.ui.PMHeadingLevel
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMLineChart
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMMasterDetailPage
import dev.polymorph.ui.PMProgress
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMText

@Composable
fun CyclesRoute(app: Cairn) {
    val state by app.tracker.state.collectAsState()
    val refreshing by app.refreshing.collectAsState()
    val shownId by app.cycleShown.collectAsState()
    val today = app.today
    val cycles = app.seed.cycles.sortedWith(compareBy({ Logic.phase(it, today).order }, { -it.number }))
    val shown = app.seed.cycle(shownId)

    BackHandler(enabled = shown != null) { app.cycleShown.value = null }

    PMMasterDetailPage(
        loadStatus = loadStatus(app, "cycles"),
        onRetry = { app.loads.retry("cycles") },
        title = Words.Cycles.TITLE,
        description = Words.Cycles.DESCRIPTION,
        listLabel = Words.Cycles.LIST,
        backLabel = Words.Cycles.BACK,
        onBack = { app.cycleShown.value = null },
        pageBackLabel = Words.More.TITLE,
        onPageBack = { app.router.back() },
        onRefresh = app::refresh,
        refreshing = refreshing,
        emptyState = PMEmptyStateProps(title = Words.Cycles.EMPTY_TITLE, description = Words.Cycles.EMPTY_BODY, icon = PMIconRole.Calendar),
        list = {
            PMList(label = Words.Cycles.LIST) {
                cycles.forEach { cycle ->
                    val progress = Logic.progress(Logic.cycleIssues(state.issues, cycle.id))
                    val phase = Logic.phase(cycle, today)
                    PMListItem(
                        title = cycle.name,
                        description = Words.span(cycle.start, cycle.end, today),
                        meta = Words.Cycles.summary(progress.done, progress.total),
                        current = cycle.id == shownId,
                        onSelect = { app.cycleShown.value = cycle.id },
                        trailing = { PhaseBadge(phase) },
                    )
                }
            }
        },
        detail = shown?.let { cycle -> { CycleDetail(app, state, cycle) } },
    )
}

private val Logic.Phase.order: Int get() = when (this) {
    Logic.Phase.Current -> 0
    Logic.Phase.Next -> 1
    Logic.Phase.Past -> 2
}

@Composable
private fun PhaseBadge(phase: Logic.Phase) = when (phase) {
    Logic.Phase.Current -> PMBadge(children = Words.Cycles.CURRENT, tone = PMBadgeTone.Info, variant = PMBadgeVariant.Soft)
    Logic.Phase.Next -> PMBadge(children = Words.Cycles.NEXT, tone = PMBadgeTone.Neutral, variant = PMBadgeVariant.Outline)
    Logic.Phase.Past -> PMBadge(children = Words.Cycles.PAST, tone = PMBadgeTone.Neutral, variant = PMBadgeVariant.Soft)
}

@Composable
private fun CycleDetail(app: Cairn, state: TrackerState, cycle: Cycle) {
    val today = app.today
    val scope = Logic.cycleIssues(state.issues, cycle.id).sortedWith(compareBy({ !it.open }, { it.priority.ordinal }, { it.id }))
    val progress = Logic.progress(scope)
    val phase = Logic.phase(cycle, today)
    val next = Logic.nextCycle(app.seed.cycles, today)
    val unfinished = scope.count { it.open }
    PMStack(gap = PMSpaceStep.S6) {
        PMStack(gap = PMSpaceStep.S3) {
            PMInline(gap = PMSpaceStep.S2) { PhaseBadge(phase) }
            PMHeading(children = cycle.name, level = PMHeadingLevel.Level2)
            PMProgress(value = progress.percent.toDouble(), label = Words.Cycles.progress(cycle.name))
            PMDescriptionList(
                items = listOf(
                    PMDescriptionListItem(term = Words.Cycles.DATES, detail = { PMText(Words.span(cycle.start, cycle.end, today)) }),
                    PMDescriptionListItem(term = Words.Cycles.SCOPE, detail = { PMText(Words.Cycles.scopeValue(progress.total, progress.points)) }),
                    PMDescriptionListItem(term = Words.Cycles.DONE, detail = { PMText(Words.Cycles.summary(progress.done, progress.total)) }),
                    PMDescriptionListItem(
                        term = Words.Cycles.LEFT,
                        detail = {
                            PMText(
                                when (phase) {
                                    Logic.Phase.Past -> Words.Cycles.ENDED
                                    Logic.Phase.Next -> Words.Cycles.STARTS
                                    Logic.Phase.Current -> Words.Cycles.leftValue(Logic.daysLeft(cycle, today))
                                },
                            )
                        },
                    ),
                ),
            )
        }
        if (scope.isEmpty()) {
            PMEmptyState(
                title = Words.Cycles.NO_ISSUES_TITLE,
                description = Words.Cycles.NO_ISSUES_BODY,
                icon = PMIconRole.Calendar,
                headingLevel = PMEmptyStateHeadingLevel.HeadingLevel3,
            )
        } else {
            if (phase != Logic.Phase.Next) {
                PMLineChart(
                    label = Words.Cycles.BURN,
                    size = PMControlSize.Sm,
                    data = Logic.burnUp(cycle, scope, today).map { point ->
                        mapOf(
                            "day" to PMChartValue.Text(point.day.toString()),
                            "done" to point.done?.let { PMChartValue.Number(it.toDouble()) },
                            "ideal" to PMChartValue.Number(point.ideal),
                        )
                    },
                    series = listOf(PMChartSeries(key = "done", label = Words.Cycles.BURN_DONE), PMChartSeries(key = "ideal", label = Words.Cycles.BURN_IDEAL)),
                    x = PMChartXAxis(key = "day", scale = PMChartScaleKind.Time, label = Words.Cycles.DAY),
                    y = PMChartYAxis(label = Words.Cycles.BURN_DONE),
                )
            }
            PMStack(gap = PMSpaceStep.S3) {
                PMHeading(children = Words.Cycles.ISSUES, level = PMHeadingLevel.Level3)
                PMInline(gap = PMSpaceStep.S2, wrap = true) {
                    PMButton(
                        label = Words.Cycles.OPEN_IN_ISSUES,
                        icon = PMIconRole.ListBulleted,
                        appearance = PMButtonAppearance.OutlineNeutral,
                        onClick = {
                            app.tracker.setFilters(Filters(cycleId = cycle.id))
                            app.router.show(Tab.Issues)
                        },
                    )
                    if (next != null && next.id != cycle.id && phase != Logic.Phase.Next && unfinished > 0) {
                        PMButton(
                            label = Words.Cycles.moveOpen(next.name),
                            icon = PMIconRole.Forward,
                            appearance = PMButtonAppearance.OutlineNeutral,
                            onClick = {
                                val count = app.tracker.moveUnfinished(cycle.id, next.id) { Words.Said.moved(it, next.name) }
                                if (count > 0) app.changed(Words.Said.moved(count, next.name))
                            },
                        )
                    }
                }
                PMList(label = Words.Cycles.ISSUES) {
                    scope.forEach { issue ->
                        PMListItem(
                            title = issue.title,
                            meta = issue.id,
                            description = state.person(issue.assigneeId)?.name ?: Words.Person.UNASSIGNED,
                            onSelect = { app.router.open(Destination.IssueDetail(issue.id)) },
                            trailing = { StatusBadge(issue.status) },
                        )
                    }
                }
            }
        }
    }
}
