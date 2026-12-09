// The pipeline (`screens/PipelinePage.tsx`): every open deal, as a board or as a list. The
// filters, the layout and the search are kept in the app's state, so coming back finds them as
// they were left. Written by hand: the board and the list are two bodies of one page, and the
// board's stage follows the person's choice.
//
// On a phone the board's four columns do not fit side by side. The board shows one stage at a
// time, chosen by a tab above the cards, and each tab carries its count.

package dev.polymorph.examples.plumbline

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMAvatar
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMBadgeTone
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMCardSize
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMDataTable
import dev.polymorph.ui.PMDataTableColumn
import dev.polymorph.ui.PMDataTableColumnWidth
import dev.polymorph.ui.PMDataTableMessages
import dev.polymorph.ui.PMDataTableSort
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMFilterBar
import dev.polymorph.ui.PMFilterBarFold
import dev.polymorph.ui.PMFilterBarMessages
import dev.polymorph.ui.PMFilterResultCount
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMInlineJustify
import dev.polymorph.ui.PMListPage
import dev.polymorph.ui.PMListPageBody
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMMenu
import dev.polymorph.ui.PMMenuAlign
import dev.polymorph.ui.PMMenuEntry
import dev.polymorph.ui.PMMenuItemEntry
import dev.polymorph.ui.PMPagination
import dev.polymorph.ui.PMSearchInput
import dev.polymorph.ui.PMSegmentedControl
import dev.polymorph.ui.PMSegmentedControlOption
import dev.polymorph.ui.PMSegmentedControlSize
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSortDirection
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMTabDescriptor
import dev.polymorph.ui.PMTabs
import dev.polymorph.ui.PMTabsContent
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone

private const val KEY = "pipeline"

@Composable
fun PipelineRoute(store: PlumblineStore, state: AppState) {
    val words = Words.Pipeline
    val today = store.today()
    val view = state.pipeline
    var sortKey by rememberSaveable { mutableStateOf(DealSort.Value) }
    var ascending by rememberSaveable { mutableStateOf(false) }
    var page by rememberSaveable { mutableIntStateOf(1) }
    var selection by remember { mutableStateOf<Set<String>>(emptySet()) }
    val refresh = rememberRefresh(state)

    val open = remember(state.deals) { state.deals.filter { it.isOpen } }
    val filtered = remember(state.deals, state.activities, view, state.period, state.settings, today) { Queries.pipeline(state, today) }
    val empty = filtered.isEmpty() || heldEmpty(store)
    val status = loadStatus(store, state, KEY, empty = empty)
    val sorted = remember(filtered, sortKey, ascending) { Queries.sorted(filtered, state, sortKey, ascending) }

    val set = { change: (PipelineView) -> PipelineView ->
        store.dispatch(Action.SetPipeline(change))
        page = 1
        selection = emptySet()
    }
    val clear = { set { it.copy(query = "", ownerId = null, region = null, closing = Closing.Any, health = Health.Any) } }
    val isFiltered = Queries.isFiltered(view)
    val pageCount = maxOf(1, (sorted.size + Queries.PAGE_SIZE - 1) / Queries.PAGE_SIZE)
    val at = minOf(page, pageCount)
    val chosen = selection.filter { id -> sorted.any { it.id == id } }.toSet()

    PMListPage(
        loadStatus = status,
        onRetry = { store.loads.retry(KEY) },
        title = words.TITLE,
        description = words.description(open.size, Format.short(open.sumOf { it.value })),
        actions = {
            PMSegmentedControl(
                size = PMSegmentedControlSize.Sm,
                label = words.VIEW,
                options = listOf(
                    PMSegmentedControlOption(value = PipelineLayout.Board.key, label = words.BOARD, icon = PMIconRole.Table),
                    PMSegmentedControlOption(value = PipelineLayout.Table.key, label = words.TABLE, icon = PMIconRole.ListBulleted),
                ),
                value = view.layout.key,
                onChange = { value -> keyOf<PipelineLayout>(value)?.let { layout -> set { it.copy(layout = layout) } } },
            )
        },
        onRefresh = refresh.refresh,
        refreshing = refresh.refreshing,
        refreshLabel = Words.Common.REFRESH,
        body = PMListPageBody.Bare,
        emptyState = if (open.isEmpty()) {
            PMEmptyStateProps(
                icon = PMIconRole.Table,
                title = words.NONE_TITLE,
                description = words.NONE_BODY,
                action = { PMButton(label = Words.Shell.NEW_DEAL, appearance = PMButtonAppearance.SoftAccent, onClick = { store.openOverlay(Overlay.Form(null)) }) },
            )
        } else {
            PMEmptyStateProps(
                icon = PMIconRole.Search,
                title = words.EMPTY_TITLE,
                description = words.EMPTY_BODY,
                action = { PMButton(label = words.CLEAR, appearance = PMButtonAppearance.OutlineNeutral, onClick = clear) },
            )
        },
        filters = {
            PMFilterBar(
                fold = PMFilterBarFold.Always,
                isFiltered = isFiltered,
                onClear = clear,
                resultCount = PMFilterResultCount(shown = filtered.size.toDouble(), total = open.size.toDouble()),
                messages = PMFilterBarMessages(
                    clear = words.CLEAR,
                    filters = words.FILTERS,
                    resultCount = { count -> words.results(count.shown.toInt(), (count.total ?: count.shown).toInt()) },
                ),
                search = {
                    PMSearchInput(
                        size = PMControlSize.Sm,
                        ariaLabel = words.SEARCH,
                        placeholder = words.SEARCH_PLACEHOLDER,
                        value = view.query,
                        onChange = { query -> set { it.copy(query = query) } },
                    )
                },
            ) {
                PMSelect(
                    size = PMControlSize.Sm,
                    ariaLabel = words.OWNER,
                    options = options(state.reps.map { it.id to it.name }),
                    emptyOption = words.ANY_OWNER,
                    value = view.ownerId,
                    onChange = { ownerId -> set { it.copy(ownerId = ownerId) } },
                )
                PMSelect(
                    size = PMControlSize.Sm,
                    ariaLabel = words.REGION,
                    options = options(Region.entries.map { it.key to Words.region(it) }),
                    emptyOption = words.ANY_REGION,
                    value = view.region?.key,
                    onChange = { region -> set { it.copy(region = keyOf<Region>(region)) } },
                )
                PMSelect(
                    size = PMControlSize.Sm,
                    ariaLabel = words.CLOSING,
                    options = options(listOf(Closing.Period, Closing.Overdue).map { it.key to words.closing(it) }),
                    emptyOption = words.closing(Closing.Any),
                    value = view.closing.takeIf { it != Closing.Any }?.key,
                    onChange = { closing -> set { it.copy(closing = keyOf<Closing>(closing) ?: Closing.Any) } },
                )
                PMSelect(
                    size = PMControlSize.Sm,
                    ariaLabel = words.HEALTH,
                    options = options(listOf(Health.Attention.key to words.health(Health.Attention))),
                    emptyOption = words.health(Health.Any),
                    value = view.health.takeIf { it != Health.Any }?.key,
                    onChange = { health -> set { it.copy(health = keyOf<Health>(health) ?: Health.Any) } },
                )
            }
        },
    ) {
        when (view.layout) {
            PipelineLayout.Board -> Board(store, state, sorted, today)
            PipelineLayout.Table -> PMDataTable(
                label = words.TABLE_LABEL,
                columns = columns(state, today),
                data = sorted.drop((at - 1) * Queries.PAGE_SIZE).take(Queries.PAGE_SIZE),
                getRowId = { it.id },
                getRowLabel = { words.selectRow(it.name) },
                getRowName = { it.name },
                onRowClick = { store.router.open(Destination.Deal(it.id)) },
                sort = PMDataTableSort(key = sortKey.key, direction = if (ascending) PMSortDirection.Asc else PMSortDirection.Desc),
                onSortChange = { next ->
                    keyOf<DealSort>(next.key)?.let { sortKey = it }
                    ascending = next.direction == PMSortDirection.Asc
                    page = 1
                },
                selection = selection,
                onSelectionChange = { selection = it },
                messages = PMDataTableMessages(
                    selected = { count -> words.selected(count.toInt()) },
                    selectAll = words.SELECT_ALL,
                    selectRow = words.SELECT_ALL,
                ),
                bulkActions = {
                    PMInline(gap = PMSpaceStep.S2, wrap = true) {
                        PMMenu(
                            trigger = {
                                PMButton(
                                    label = words.MOVE,
                                    icon = PMIconRole.Next,
                                    trailingIcon = PMIconRole.Down,
                                    appearance = PMButtonAppearance.OutlineNeutral,
                                    size = PMControlSize.Sm,
                                )
                            },
                            items = Stage.OPEN.map { stage ->
                                PMMenuEntry.Item(
                                    PMMenuItemEntry(label = Words.stage(stage)) {
                                        moveDeals(store, chosen, stage)
                                        selection = emptySet()
                                    },
                                )
                            },
                        )
                        PMButton(
                            label = words.DELETE,
                            icon = PMIconRole.Delete,
                            appearance = PMButtonAppearance.OutlineDanger,
                            size = PMControlSize.Sm,
                            onClick = {
                                store.openOverlay(Overlay.Remove(chosen))
                                selection = emptySet()
                            },
                        )
                    }
                },
                emptyState = null,
                pagination = if (pageCount > 1) {
                    { PMPagination(label = words.PAGES, page = at.toDouble(), pageCount = pageCount.toDouble(), onPageChange = { page = it.toInt() }) }
                } else {
                    null
                },
            )
        }
    }
}

private fun columns(state: AppState, today: Int): List<PMDataTableColumn<Deal>> {
    val words = Words.Pipeline
    return listOf(
        PMDataTableColumn(key = DealSort.Deal.key, header = words.COL_DEAL, value = { it.name }, sortable = true, width = PMDataTableColumnWidth.Fill),
        PMDataTableColumn(key = DealSort.Stage.key, header = words.COL_STAGE, value = { Words.stage(it.stage) }, cell = { StageBadge(it.stage) }, sortable = true, hideOrder = 4.0),
        PMDataTableColumn(key = DealSort.Owner.key, header = words.COL_OWNER, value = { state.name(it.ownerId) }, sortable = true, hideOrder = 2.0),
        PMDataTableColumn(key = DealSort.Value.key, header = words.COL_VALUE, value = { Format.short(it.value) }, sortable = true, numeric = true),
        PMDataTableColumn(
            key = DealSort.Close.key,
            header = words.COL_CLOSE,
            value = { if (it.close < today) words.overdue(today - it.close) else Format.dayShort(it.close) },
            cell = { deal ->
                if (deal.close < today) {
                    PMBadge(children = words.overdue(today - deal.close), tone = PMBadgeTone.Danger)
                } else {
                    PMText(text = Format.dayShort(deal.close), size = PMTextSize.Sm)
                }
            },
            sortable = true,
            hideOrder = 3.0,
        ),
    )
}

/** The board on a phone: a tab a stage, each with its count, and the chosen stage's deals as cards. */
@Composable
private fun Board(store: PlumblineStore, state: AppState, deals: List<Deal>, today: Int) {
    val words = Words.Pipeline
    val stage = state.pipeline.stage.takeIf { it.open } ?: Stage.Lead
    PMTabs(
        tabs = Stage.OPEN.map { option ->
            PMTabDescriptor(value = option.key, label = Words.stage(option), count = deals.count { it.stage == option }.toDouble())
        },
        value = stage.key,
        onChange = { value -> keyOf<Stage>(value)?.let { chosen -> store.dispatch(Action.SetPipeline { it.copy(stage = chosen) }) } },
    ) {
        Stage.OPEN.forEach { option ->
            PMTabsContent(value = option.key) {
                Column(store, state, option, deals.filter { it.stage == option }, today)
            }
        }
    }
}

/** One stage of the board: its count and value, a way to start a deal in it, and its deals. */
@Composable
private fun Column(store: PlumblineStore, state: AppState, stage: Stage, here: List<Deal>, today: Int) {
    val words = Words.Pipeline
    PMStack(gap = PMSpaceStep.S4) {
        PMInline(justify = PMInlineJustify.Between, align = PMInlineAlign.Center, gap = PMSpaceStep.S2) {
            PMText(
                text = words.column(Words.stage(stage), here.size, Format.short(here.sumOf { it.value })),
                size = PMTextSize.Sm,
                tone = PMTextTone.Secondary,
            )
            PMButton(
                label = words.addTo(Words.stage(stage)),
                icon = PMIconRole.Add,
                iconOnly = true,
                appearance = PMButtonAppearance.GhostNeutral,
                size = PMControlSize.Sm,
                onClick = { store.openOverlay(Overlay.Form(null, stage = stage)) },
            )
        }
        if (here.isEmpty()) {
            PMText(text = words.COLUMN_EMPTY, tone = PMTextTone.Secondary)
        } else {
            here.forEach { deal -> DealCard(store, state, deal, today) }
        }
    }
}

@Composable
private fun DealCard(store: PlumblineStore, state: AppState, deal: Deal, today: Int) {
    val words = Words.Pipeline
    val owner = state.person(deal.ownerId)
    val openDeal = { store.router.open(Destination.Deal(deal.id)) }
    PMCard(
        size = PMCardSize.Sm,
        title = deal.name,
        href = "deal:${deal.id}",
        // The covering link has no text of its own: the deal's name says where it goes.
        label = deal.name,
        onNavigate = { openDeal() },
        trailing = {
            PMMenu(
                align = PMMenuAlign.End,
                trigger = {
                    PMButton(
                        label = words.actionsFor(deal.name),
                        icon = PMIconRole.Overflow,
                        iconOnly = true,
                        appearance = PMButtonAppearance.GhostNeutral,
                        size = PMControlSize.Sm,
                    )
                },
                items = dealEntries(store, deal, open = openDeal),
            )
        },
    ) {
        PMStack(gap = PMSpaceStep.S2) {
            PMInline(justify = PMInlineJustify.Between, align = PMInlineAlign.Center, gap = PMSpaceStep.S2) {
                PMText(text = Format.money(deal.value))
                owner?.let { PMAvatar(name = it.name, size = PMControlSize.Sm) }
            }
            PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center, wrap = true) {
                if (deal.close < today) {
                    PMBadge(children = words.overdue(today - deal.close), tone = PMBadgeTone.Danger)
                } else {
                    PMText(text = words.closes(Words.Common.fromToday(deal.close - today)), size = PMTextSize.Sm, tone = PMTextTone.Secondary)
                }
                ForecastBadge(deal.forecast)
            }
        }
    }
}
