// The quarter's forecast (`screens/ForecastPage.tsx`): what is closed, what the team commits to,
// the best case and everything that could close, against quota. A deal's category is changed in
// its row, and every figure on the page follows. Written by hand: its figures are worked out
// together from the deals and the quarter chosen.

package dev.polymorph.examples.plumbline

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMAreaChart
import dev.polymorph.ui.PMBarChart
import dev.polymorph.ui.PMBarChartMode
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMChartBaseline
import dev.polymorph.ui.PMChartScaleKind
import dev.polymorph.ui.PMChartSeries
import dev.polymorph.ui.PMChartValue
import dev.polymorph.ui.PMChartXAxis
import dev.polymorph.ui.PMChartYAxis
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMDashboard
import dev.polymorph.ui.PMDashboardPanel
import dev.polymorph.ui.PMDataTable
import dev.polymorph.ui.PMDataTableColumn
import dev.polymorph.ui.PMDataTableColumnWidth
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMInlineJustify
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMMenu
import dev.polymorph.ui.PMMenuAlign
import dev.polymorph.ui.PMMenuEntry
import dev.polymorph.ui.PMMenuItemEntry
import dev.polymorph.ui.PMMenuLabelEntry
import dev.polymorph.ui.PMMeter
import dev.polymorph.ui.PMPagination
import dev.polymorph.ui.PMSegmentedControl
import dev.polymorph.ui.PMSegmentedControlOption
import dev.polymorph.ui.PMSegmentedControlSize
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMStatProps
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone
import dev.polymorph.ui.PMValueFormat
import dev.polymorph.ui.PMDateGranularity
import dev.polymorph.ui.PMValueFormatStyle

private const val KEY = "forecast"
private const val PAGE_SIZE = 8

private val ORDER = listOf(Forecast.Commit, Forecast.Best, Forecast.Pipeline)

private class RepForecast(val person: Person, val totals: Metrics.ForecastTotals)

private class ForecastView(state: AppState, today: Int) {
    val current = Periods.quarterOf(today, state.settings.fiscalStart)
    val quarter = if (state.forecast == ForecastQuarter.This) current else Periods.quarterOf(Days.addMonths(current.start, 3), state.settings.fiscalStart)
    val totals = Metrics.forecastTotals(state.deals, quarter)
    val months = Metrics.forecastByMonth(state.deals, quarter)
    val open = Metrics.forecastDeals(state.deals, quarter).sortedWith(compareBy<Deal> { ORDER.indexOf(it.forecast) }.thenByDescending { it.value })
    val reps = state.reps.map { rep -> RepForecast(rep, Metrics.forecastTotals(state.deals.filter { it.ownerId == rep.id }, quarter)) }
    val history = Metrics.pipelineHistory(state.deals, today, 12)
    val quota = state.reps.sumOf { it.quota }
    val commit = totals.closed + totals.commit
    val best = commit + totals.best
    val all = best + totals.pipeline
    val left = quota - totals.closed
    val openValue = totals.commit + totals.best + totals.pipeline
}

@Composable
fun ForecastRoute(store: PlumblineStore, state: AppState) {
    val words = Words.ForecastPage
    val today = store.today()
    val view = remember(state.deals, state.people, state.forecast, state.settings.fiscalStart, today) { ForecastView(state, today) }
    val status = loadStatus(store, state, KEY)
    val refresh = rememberRefresh(state)
    val busy = status == PMLoadStatus.Loading || refresh.refreshing
    val loading = status == PMLoadStatus.Loading
    val held = heldEmpty(store)
    var page by rememberSaveable { mutableIntStateOf(1) }
    val named = Periods.quarterName(view.quarter, state.settings.fiscalStart)
    val quarterLabel = Words.Common.quarter(named.first, named.second, state.settings.fiscalStart != 0)
    val totals = view.totals
    val quota = view.quota

    fun stat(label: String, value: Double, description: String) = PMStatProps(
        label = label,
        value = Format.short(value),
        numeric = true,
        description = description,
        loading = busy,
        loadingLabel = words.LOADING,
    )
    val stats = listOf(
        stat(words.CLOSED, totals.closed, words.closedOf(Format.percent(if (quota == 0.0) null else totals.closed / quota))),
        stat(words.COMMIT, view.commit, words.COMMIT_HELP),
        stat(words.BEST, view.best, words.BEST_HELP),
        stat(words.PIPELINE, view.all, words.PIPELINE_HELP),
    )
    val deals = if (held) emptyList() else view.open
    val pageCount = maxOf(1, (deals.size + PAGE_SIZE - 1) / PAGE_SIZE)
    val at = minOf(page, pageCount)

    PMDashboard(
        loadStatus = if (status is PMLoadStatus.Failed) status else PMLoadStatus.Ready,
        onRetry = { store.loads.retry(KEY) },
        title = words.TITLE,
        description = words.description(quarterLabel, Format.range(view.quarter)),
        actions = {
            PMSegmentedControl(
                size = PMSegmentedControlSize.Sm,
                label = words.QUARTER,
                options = ForecastQuarter.entries.map { PMSegmentedControlOption(value = it.key, label = words.quarter(it)) },
                value = state.forecast.key,
                onChange = { value ->
                    keyOf<ForecastQuarter>(value)?.let { store.dispatch(Action.SetForecastQuarter(it)) }
                    page = 1
                },
            )
        },
        onRefresh = refresh.refresh,
        refreshing = refresh.refreshing,
        refreshLabel = Words.Common.REFRESH,
        stats = stats,
        primary = {
            PMStack(gap = PMSpaceStep.S6) {
                PMDashboardPanel(title = words.MONTHS_TITLE) {
                    PMStack(gap = PMSpaceStep.S3) {
                        PMBarChart(
                            locale = Format.LOCALE,
                            label = words.MONTHS_LABEL,
                            loading = busy,
                            mode = PMBarChartMode.Stacked,
                            data = if (view.all == 0.0 || held) {
                                emptyList()
                            } else {
                                view.months.map { (month, row) ->
                                    mapOf(
                                        "month" to PMChartValue.Text(Days.iso(month)),
                                        "closed" to PMChartValue.Number(row.closed),
                                        "commit" to PMChartValue.Number(row.commit),
                                        "best" to PMChartValue.Number(row.best),
                                        "pipeline" to PMChartValue.Number(row.pipeline),
                                    )
                                }
                            },
                            x = PMChartXAxis(
                                key = "month",
                                label = words.MONTHS_X,
                                format = PMValueFormat(style = PMValueFormatStyle.Date, granularity = PMDateGranularity.Month),
                            ),
                            y = PMChartYAxis(label = words.MONTHS_MEASURE, format = MONEY),
                            series = listOf(
                                PMChartSeries(key = "closed", label = words.CLOSED),
                                PMChartSeries(key = "commit", label = Words.forecast(Forecast.Commit)),
                                PMChartSeries(key = "best", label = Words.forecast(Forecast.Best)),
                                PMChartSeries(key = "pipeline", label = Words.forecast(Forecast.Pipeline)),
                            ),
                            baseline = PMChartBaseline(value = Math.round(quota / 3).toDouble(), label = words.MONTHS_QUOTA),
                        )
                        PMText(text = words.monthsNote(Format.short(quota / 3)), size = PMTextSize.Sm, tone = PMTextTone.Secondary)
                    }
                }
                PMDashboardPanel(title = words.DEALS_TITLE) {
                    PMDataTable(
                        label = words.DEALS_LABEL,
                        columns = dealColumns(store, state),
                        data = deals.drop((at - 1) * PAGE_SIZE).take(PAGE_SIZE),
                        getRowId = { it.id },
                        getRowName = { it.name },
                        onRowClick = { store.router.open(Destination.Deal(it.id)) },
                        loading = loading,
                        emptyState = PMEmptyStateProps(icon = PMIconRole.Calendar, title = words.DEALS_EMPTY_TITLE, description = words.DEALS_EMPTY_BODY),
                        pagination = if (pageCount > 1) {
                            { PMPagination(label = words.PAGES, page = at.toDouble(), pageCount = pageCount.toDouble(), onPageChange = { page = it.toInt() }) }
                        } else {
                            null
                        },
                    )
                }
                PMDashboardPanel(title = words.REPS_TITLE) {
                    PMDataTable(
                        label = words.REPS_LABEL,
                        columns = repColumns(),
                        data = if (held) emptyList() else view.reps,
                        getRowId = { it.person.id },
                        getRowName = { it.person.name },
                        emptyState = null,
                    )
                }
            }
        },
        secondary = {
            PMStack(gap = PMSpaceStep.S6) {
                PMDashboardPanel(title = words.QUOTA_TITLE) {
                    PMStack(gap = PMSpaceStep.S4) {
                        listOf(words.CLOSED to totals.closed, words.COMMIT to view.commit, words.BEST to view.best).forEach { (label, value) ->
                            PMStack(gap = PMSpaceStep.S2) {
                                PMInline(justify = PMInlineJustify.Between, align = PMInlineAlign.Baseline, gap = PMSpaceStep.S2) {
                                    PMText(text = label, size = PMTextSize.Sm)
                                    PMText(text = words.quotaOf(Format.short(value), Format.short(quota)), size = PMTextSize.Sm, tone = PMTextTone.Secondary)
                                }
                                PMMeter(
                                    label = "$label: ${words.QUOTA_LABEL}",
                                    value = if (quota == 0.0) 0.0 else Math.round(value / quota * 100).toDouble(),
                                )
                            }
                        }
                        val gap = if (view.commit >= quota) words.over(Format.short(view.commit - quota)) else words.gap(Format.short(quota - view.commit))
                        val coverage = if (view.left <= 0) words.COVERED else words.coverage("${"%.1f".format(java.util.Locale.US, view.openValue / view.left)}×")
                        PMText(text = "$gap $coverage", size = PMTextSize.Sm, tone = PMTextTone.Secondary)
                    }
                }
                PMDashboardPanel(title = words.HISTORY_TITLE) {
                    PMAreaChart(
                        locale = Format.LOCALE,
                        label = words.HISTORY_LABEL,
                        size = PMControlSize.Sm,
                        loading = busy,
                        data = if (held) {
                            emptyList()
                        } else {
                            view.history.map { (day, row) ->
                                mapOf("date" to PMChartValue.Text(Days.iso(day))) + Stage.OPEN.associate { it.key to PMChartValue.Number(row[it] ?: 0.0) }
                            }
                        },
                        x = PMChartXAxis(key = "date", scale = PMChartScaleKind.Time, label = words.HISTORY_X, ticks = 4.0),
                        y = PMChartYAxis(label = words.HISTORY_MEASURE, format = MONEY),
                        series = Stage.OPEN.map { PMChartSeries(key = it.key, label = Words.stage(it)) },
                    )
                }
            }
        },
    )
}

private fun dealColumns(store: PlumblineStore, state: AppState): List<PMDataTableColumn<Deal>> {
    val words = Words.ForecastPage
    return listOf(
        PMDataTableColumn(key = "deal", header = words.DEAL, value = { it.name }, width = PMDataTableColumnWidth.Fill),
        PMDataTableColumn(key = "owner", header = words.OWNER, value = { state.name(it.ownerId) }, hideOrder = 1.0),
        PMDataTableColumn(key = "stage", header = words.STAGE, value = { Words.stage(it.stage) }, cell = { StageBadge(it.stage) }, hideOrder = 2.0),
        PMDataTableColumn(key = "close", header = words.CLOSE, value = { Format.dayShort(it.close) }, hideOrder = 3.0),
        PMDataTableColumn(key = "value", header = words.VALUE, value = { Format.money(it.value) }, numeric = true, hideOrder = 4.0),
        PMDataTableColumn(
            key = "category",
            header = words.CATEGORY,
            value = { Words.forecast(it.forecast) },
            cell = { deal ->
                PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center) {
                    ForecastBadge(deal.forecast)
                    PMMenu(
                        align = PMMenuAlign.End,
                        trigger = {
                            PMButton(
                                label = words.categoryFor(deal.name),
                                icon = PMIconRole.Edit,
                                iconOnly = true,
                                appearance = PMButtonAppearance.GhostNeutral,
                                size = PMControlSize.Sm,
                            )
                        },
                        items = listOf<PMMenuEntry>(PMMenuEntry.Label(PMMenuLabelEntry(label = words.CATEGORY))) +
                            Forecast.entries.map { value ->
                                PMMenuEntry.Item(
                                    PMMenuItemEntry(
                                        label = Words.forecast(value),
                                        icon = if (value == deal.forecast) PMIconRole.Confirm else null,
                                        disabled = value == deal.forecast,
                                    ) { setForecast(store, deal, value) },
                                )
                            },
                    )
                }
            },
        ),
    )
}

private fun repColumns(): List<PMDataTableColumn<RepForecast>> {
    val words = Words.ForecastPage
    return listOf(
        PMDataTableColumn(key = "rep", header = words.REP, value = { it.person.name }),
        PMDataTableColumn(key = "quota", header = words.QUOTA, value = { Format.money(it.person.quota) }, numeric = true, hideOrder = 2.0),
        PMDataTableColumn(key = "closed", header = words.CLOSED, value = { Format.money(it.totals.closed) }, numeric = true, hideOrder = 4.0),
        PMDataTableColumn(key = "commit", header = words.COMMIT, value = { Format.money(it.totals.commit) }, numeric = true, hideOrder = 3.0),
        PMDataTableColumn(key = "best", header = words.BEST, value = { Format.money(it.totals.best) }, numeric = true, hideOrder = 1.0),
        PMDataTableColumn(
            key = "attainment",
            header = words.ATTAINMENT,
            value = { Format.percent(share(it)) },
            width = PMDataTableColumnWidth.Sm,
            cell = { row ->
                PMMeter(
                    label = words.attainmentLabel(row.person.name),
                    value = Math.round(share(row) * 100).toDouble(),
                    valueText = Format.percent(share(row)),
                )
            },
        ),
    )
}

private fun share(row: RepForecast): Double = if (row.person.quota == 0.0) 0.0 else (row.totals.closed + row.totals.commit) / row.person.quota
