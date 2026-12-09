// The team (`screens/TeamPage.tsx`): each rep's revenue against quota over the period, ranked,
// with the rep's open work a row away, and how deal size and sales cycle go together. Written by
// hand: its figures follow the period, and its quota dialog edits every rep at once.

package dev.polymorph.examples.plumbline

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMAvatar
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
import dev.polymorph.ui.PMDataTable
import dev.polymorph.ui.PMDataTableColumn
import dev.polymorph.ui.PMDataTableColumnWidth
import dev.polymorph.ui.PMDataTableMessages
import dev.polymorph.ui.PMDataTableSort
import dev.polymorph.ui.PMDescriptionList
import dev.polymorph.ui.PMDescriptionListItem
import dev.polymorph.ui.PMDescriptionListOrientation
import dev.polymorph.ui.PMDialog
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMMeter
import dev.polymorph.ui.PMNumberInput
import dev.polymorph.ui.PMScatterChart
import dev.polymorph.ui.PMSeriesTone
import dev.polymorph.ui.PMSortDirection
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMSparkline
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMStatProps
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone

private const val KEY = "team"
private const val QUOTA_STEP = 5000.0

private class TeamRow(val rep: Metrics.RepRow, val quota: Double, val attainment: Double, val months: List<Double>, val rank: Int) {
    val person: Person get() = rep.person
}

private class TeamView(state: AppState, today: Int) {
    val range = Periods.resolve(state.period, today, state.settings.fiscalStart)
    val done = Periods.elapsed(range, today)
    val rows = Metrics.repRows(state.deals, state.reps, done)
        .map { row ->
            val quota = Periods.quotaFor(row.person.quota, range, state.period.preset)
            row to quota
        }
        .sortedByDescending { it.first.revenue }
        .mapIndexed { index, (row, quota) ->
            TeamRow(row, quota, if (quota == 0.0) 0.0 else row.revenue / quota, Metrics.monthlyRevenue(state.deals, row.person.id, today, 6), index + 1)
        }
    val totals = Metrics.headline(state.deals, done)
    val quota = rows.sumOf { it.quota }
    val cycle: Double? = rows.sumOf { it.rep.won }.let { won -> if (won == 0) null else rows.sumOf { (it.rep.cycle ?: 0.0) * it.rep.won } / won }
    val points = Metrics.cyclePoints(state.deals, done)
}

private enum class TeamSort(override val key: String) : Keyed {
    Rep("rep"), Revenue("revenue"), Quota("quota"), Attainment("attainment"), WinRate("winRate"), Average("average"),
}

@Composable
fun TeamRoute(store: PlumblineStore, state: AppState) {
    val words = Words.Team
    val today = store.today()
    val view = remember(state.deals, state.people, state.period, state.settings.fiscalStart, today) { TeamView(state, today) }
    val status = loadStatus(store, state, KEY)
    val refresh = rememberRefresh(state)
    val busy = status == PMLoadStatus.Loading || refresh.refreshing
    val held = heldEmpty(store)
    var sortKey by rememberSaveable { mutableStateOf(TeamSort.Revenue) }
    var ascending by rememberSaveable { mutableStateOf(false) }
    var editing by rememberSaveable { mutableStateOf(false) }
    val rows = remember(view, sortKey, ascending) {
        val by: Comparator<TeamRow> = when (sortKey) {
            TeamSort.Rep -> compareBy { it.person.name }
            TeamSort.Revenue -> compareBy { it.rep.revenue }
            TeamSort.Quota -> compareBy { it.quota }
            TeamSort.Attainment -> compareBy { it.attainment }
            TeamSort.WinRate -> compareBy { it.rep.winRate ?: -1.0 }
            TeamSort.Average -> compareBy { it.rep.averageDeal ?: -1.0 }
        }
        view.rows.sortedWith((if (ascending) by else by.reversed()).thenBy { it.rank })
    }
    val totals = view.totals

    fun stat(label: String, value: String, description: String) = PMStatProps(
        label = label,
        value = value,
        numeric = true,
        description = description,
        loading = busy,
        loadingLabel = Words.Overview.Stats.LOADING,
    )
    val stats = listOf(
        stat(words.ATTAINMENT, Format.percent(if (view.quota == 0.0) null else totals.revenue / view.quota), words.attainmentOf(Format.short(totals.revenue), Format.short(view.quota))),
        stat(words.WON, Format.count(totals.won), words.wonOf(totals.lost)),
        stat(words.WIN_RATE, Format.percent(totals.winRate), words.winRateOf(totals.won + totals.lost)),
        stat(words.CYCLE, view.cycle?.let { words.cycleDays(Math.round(it).toInt()) } ?: "–", words.CYCLE_HELP),
    )

    PMDashboard(
        loadStatus = if (status is PMLoadStatus.Failed) status else PMLoadStatus.Ready,
        onRetry = { store.loads.retry(KEY) },
        title = words.TITLE,
        description = words.description(Format.range(view.range)),
        actions = {
            PMStack(gap = PMSpaceStep.S3) {
                PeriodControl(store, state, today)
                PMInline {
                    PMButton(
                        label = words.EDIT_QUOTAS,
                        icon = PMIconRole.Edit,
                        appearance = PMButtonAppearance.OutlineNeutral,
                        size = PMControlSize.Sm,
                        onClick = { editing = true },
                    )
                }
            }
        },
        onRefresh = refresh.refresh,
        refreshing = refresh.refreshing,
        refreshLabel = Words.Common.REFRESH,
        stats = stats,
        primary = {
            PMStack(gap = PMSpaceStep.S6) {
                PMDashboardPanel(title = words.TABLE) {
                    PMDataTable(
                        label = words.TABLE,
                        columns = columns(),
                        data = if (held) emptyList() else rows,
                        getRowId = { it.person.id },
                        getRowName = { it.person.name },
                        loading = status == PMLoadStatus.Loading,
                        sort = PMDataTableSort(key = sortKey.key, direction = if (ascending) PMSortDirection.Asc else PMSortDirection.Desc),
                        onSortChange = { next ->
                            keyOf<TeamSort>(next.key)?.let { sortKey = it }
                            ascending = next.direction == PMSortDirection.Asc
                        },
                        rowDetail = { detail -> Detail(store, state, detail.row) },
                        messages = PMDataTableMessages(selected = { it.toInt().toString() }, selectAll = "", selectRow = "", detailsLabel = words::detailsFor),
                        emptyState = null,
                    )
                }
                PMDashboardPanel(title = words.CYCLE_TITLE) {
                    PMStack(gap = PMSpaceStep.S3) {
                        PMScatterChart(
                            locale = Format.LOCALE,
                            label = words.CYCLE_LABEL,
                            loading = busy,
                            data = if (held) {
                                emptyList()
                            } else {
                                view.points.map { point ->
                                    mapOf(
                                        "days" to PMChartValue.Number(point.days.toDouble()),
                                        "won" to if (point.won) PMChartValue.Number(point.value) else null,
                                        "lost" to if (point.won) null else PMChartValue.Number(point.value),
                                    )
                                }
                            },
                            x = PMChartXAxis(key = "days", scale = PMChartScaleKind.Linear, label = words.CYCLE_X),
                            y = PMChartYAxis(label = words.CYCLE_Y, format = MONEY, domain = PMChartYAxisDomain.Zero),
                            series = listOf(
                                PMChartSeries(key = "won", label = words.CYCLE_WON, tone = PMSeriesTone.Success),
                                PMChartSeries(key = "lost", label = words.CYCLE_LOST, tone = PMSeriesTone.Danger),
                            ),
                        )
                        PMText(text = if (view.points.isEmpty() || held) words.CYCLE_EMPTY else words.CYCLE_NOTE, size = PMTextSize.Sm, tone = PMTextTone.Secondary)
                    }
                }
            }
        },
    )
    if (editing) QuotasDialog(store, state, onClose = { editing = false })
}

private fun columns(): List<PMDataTableColumn<TeamRow>> {
    val words = Words.Team
    return listOf(
        PMDataTableColumn(key = "rank", header = words.RANK, value = { it.rank.toString() }, numeric = true, hideOrder = 6.0),
        PMDataTableColumn(
            key = TeamSort.Rep.key,
            header = words.REP,
            value = { it.person.name },
            cell = { row ->
                PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center) {
                    PMAvatar(name = row.person.name, size = PMControlSize.Sm)
                    PMStack(gap = PMSpaceStep.S0) {
                        PMText(text = row.person.name)
                        PMText(text = Words.region(row.person.region), size = PMTextSize.Sm, tone = PMTextTone.Secondary)
                    }
                }
            },
            sortable = true,
        ),
        PMDataTableColumn(key = TeamSort.Revenue.key, header = words.REVENUE, value = { Format.short(it.rep.revenue) }, sortable = true, numeric = true),
        PMDataTableColumn(key = TeamSort.Quota.key, header = words.QUOTA, value = { Format.money(Math.round(it.quota).toDouble()) }, sortable = true, numeric = true, hideOrder = 5.0),
        PMDataTableColumn(
            key = TeamSort.Attainment.key,
            header = words.ATTAINMENT_COL,
            value = { Format.percent(it.attainment) },
            cell = { row ->
                PMMeter(label = words.attainmentLabel(row.person.name), value = Math.round(row.attainment * 100).toDouble(), valueText = Format.percent(row.attainment))
            },
            sortable = true,
            width = PMDataTableColumnWidth.Md,
            hideOrder = 7.0,
        ),
        PMDataTableColumn(key = TeamSort.WinRate.key, header = words.WIN_RATE_COL, value = { Format.percent(it.rep.winRate) }, sortable = true, numeric = true, hideOrder = 3.0),
        PMDataTableColumn(key = TeamSort.Average.key, header = words.AVERAGE, value = { Format.short(it.rep.averageDeal) }, sortable = true, numeric = true, hideOrder = 2.0),
        PMDataTableColumn(
            key = "trend",
            header = words.TREND,
            value = { "" },
            cell = { row -> PMSparkline(data = row.months, label = words.trendLabel(row.person.name)) },
            hideOrder = 1.0,
        ),
    )
}

/** A rep's open work, a row away from the rep's line on the leaderboard. */
@Composable
private fun Detail(store: PlumblineStore, state: AppState, row: TeamRow) {
    val words = Words.Team
    val rep = row.rep
    val open = state.deals.filter { it.ownerId == row.person.id && it.isOpen }.sortedByDescending { it.value }
    PMStack(gap = PMSpaceStep.S5) {
        PMDescriptionList(
            orientation = PMDescriptionListOrientation.Horizontal,
            items = listOf(
                words.ATTAINMENT_COL to words.attainment(Format.percent(row.attainment), Format.money(Math.round(row.quota).toDouble())),
                words.OPEN_PIPELINE to Format.money(rep.pipeline),
                words.OPEN_DEALS to Format.count(rep.open),
                words.CYCLE to (rep.cycle?.let { words.cycleDays(Math.round(it).toInt()) } ?: "–"),
                words.WON to Format.count(rep.won),
                words.LOST to Format.count(rep.lost),
            ).map { (term, detail) -> PMDescriptionListItem(term) { PMText(text = detail) } },
        )
        PMStack(gap = PMSpaceStep.S2) {
            PMText(text = words.BIGGEST, size = PMTextSize.Sm, tone = PMTextTone.Secondary)
            if (open.isEmpty()) {
                PMText(text = words.NO_OPEN)
            } else {
                PMList(label = words.biggestLabel(row.person.name)) {
                    open.take(3).forEach { deal ->
                        PMListItem(title = deal.name, meta = Format.short(deal.value), onSelect = { store.router.open(Destination.Deal(deal.id)) })
                    }
                }
            }
            PMInline {
                PMButton(
                    label = words.SEE,
                    trailingIcon = PMIconRole.Forward,
                    appearance = PMButtonAppearance.GhostNeutral,
                    size = PMControlSize.Sm,
                    onClick = {
                        store.dispatch(
                            Action.SetPipeline {
                                it.copy(ownerId = row.person.id, region = null, closing = Closing.Any, health = Health.Any, query = "")
                            },
                        )
                        store.router.select(Tab.Pipeline)
                    },
                )
            }
        }
    }
}

/** Every rep's quarterly quota at once; a quota of nothing or less is refused. */
@Composable
private fun QuotasDialog(store: PlumblineStore, state: AppState, onClose: () -> Unit) {
    val words = Words.Team
    val reps = state.reps
    val quotas = remember { mutableStateMapOf<String, Double?>().apply { reps.forEach { put(it.id, it.quota) } } }
    var refused by remember { mutableStateOf<Set<String>>(emptySet()) }
    val total = reps.sumOf { quotas[it.id] ?: 0.0 }
    PMDialog(
        open = true,
        onOpenChange = { open -> if (!open) onClose() },
        title = words.QUOTAS_TITLE,
        description = words.QUOTAS_DESCRIPTION,
        closeLabel = Words.Common.CLOSE,
        footer = {
            PMInline(gap = PMSpaceStep.S2) {
                PMButton(label = Words.Common.CANCEL, appearance = PMButtonAppearance.GhostNeutral, onClick = onClose)
                PMButton(
                    label = words.SAVE_QUOTAS,
                    appearance = PMButtonAppearance.SolidAccent,
                    onClick = {
                        val faulty = reps.filter { (quotas[it.id] ?: 0.0) <= 0.0 }.map { it.id }.toSet()
                        refused = faulty
                        if (faulty.isEmpty()) {
                            store.dispatch(Action.Quotas(reps.associate { it.id to (quotas[it.id] ?: 0.0) }))
                            store.notify(words.QUOTAS_SAVED)
                            onClose()
                        }
                    },
                )
            }
        },
    ) {
        PMStack(gap = PMSpaceStep.S4) {
            reps.forEach { rep ->
                PMFormField(label = rep.name, error = if (rep.id in refused) words.QUOTA_ERROR else null) {
                    PMNumberInput(
                        value = quotas[rep.id],
                        onChange = { quotas[rep.id] = it },
                        min = 0.0,
                        step = QUOTA_STEP,
                        prefix = "$",
                    )
                }
            }
            PMText(text = words.total(Format.short(total)), size = PMTextSize.Sm, tone = PMTextTone.Secondary)
        }
    }
}
