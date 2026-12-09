// The accounts (`screens/AccountsPage.tsx`, `screens/AccountPage.tsx`): the store side of
// `AccountsScreen`, and one account's page.
//
// On a phone the web's table of accounts becomes a list, a row an account, with the open pipeline
// at its end. The table's column sort becomes an Order choice beside the filters. An account's
// deals are a list too, each opening its deal.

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
import dev.polymorph.ui.PMBarChart
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMChartSeries
import dev.polymorph.ui.PMChartValue
import dev.polymorph.ui.PMChartXAxis
import dev.polymorph.ui.PMChartYAxis
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMDescriptionList
import dev.polymorph.ui.PMDescriptionListItem
import dev.polymorph.ui.PMDetailPage
import dev.polymorph.ui.PMEmptyState
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMFilterBarMessages
import dev.polymorph.ui.PMFilterResultCount
import dev.polymorph.ui.PMGrid
import dev.polymorph.ui.PMGridColumns
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMStat
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone
import dev.polymorph.ui.PMTimeline
import dev.polymorph.ui.PMTimelineEvent
import dev.polymorph.ui.PMTimelineTone

/** One account as the list shows it. */
data class AccountItem(val id: String, val name: String, val detail: String, val pipeline: String?)

private const val KEY = "accounts"
private const val FIRST_EVENTS = 8

@Composable
fun AccountsRoute(store: PlumblineStore, state: AppState) {
    val words = Words.Accounts
    val today = store.today()
    var filter by remember { mutableStateOf(Queries.AccountFilter()) }
    var page by rememberSaveable { mutableIntStateOf(1) }
    val refresh = rememberRefresh(state)
    val rows = remember(state.accounts, state.deals, state.activities) { Metrics.accountRows(state.accounts, state.deals, state.activities) }
    val filtered = remember(rows, filter) { Queries.accounts(rows, filter) }
    val held = heldEmpty(store)
    val status = loadStatus(store, state, KEY, empty = filtered.isEmpty() || held)
    val pageCount = maxOf(1, (filtered.size + Queries.PAGE_SIZE - 1) / Queries.PAGE_SIZE)
    val at = minOf(page, pageCount)
    val narrow = { change: (Queries.AccountFilter) -> Queries.AccountFilter ->
        filter = change(filter)
        page = 1
    }
    val clear = { narrow { Queries.AccountFilter(sort = it.sort) } }
    val turn = { next: Double -> page = next.toInt() }

    AccountsScreen(
        model = AccountsModel(
            loadStatus = status,
            words = words,
            description = words.description(state.accounts.size),
            refreshing = refresh.refreshing,
            query = filter.query,
            regionOptions = options(Region.entries.map { it.key to Words.region(it) }),
            region = filter.region?.key,
            industryOptions = options(state.accounts.map { it.industry }.distinct().sorted().map { it to it }),
            industry = filter.industry,
            ownerOptions = options(state.reps.map { it.id to it.name }),
            owner = filter.ownerId,
            sortOptions = options(AccountSort.entries.map { it.key to words.sort(it) }),
            sort = filter.sort.key,
            isFiltered = filter.isFiltered,
            resultCount = PMFilterResultCount(shown = if (held) 0.0 else filtered.size.toDouble(), total = state.accounts.size.toDouble()),
            filterMessages = PMFilterBarMessages(
                clear = words.CLEAR,
                filters = words.FILTERS,
                resultCount = { count -> words.results(count.shown.toInt(), (count.total ?: count.shown).toInt()) },
            ),
            emptyState = PMEmptyStateProps(
                icon = PMIconRole.Search,
                title = words.EMPTY_TITLE,
                description = words.EMPTY_BODY,
                action = if (filter.isFiltered) {
                    { PMButton(label = words.CLEAR, appearance = PMButtonAppearance.OutlineNeutral, onClick = clear) }
                } else {
                    null
                },
            ),
            rows = filtered.drop((at - 1) * Queries.PAGE_SIZE).take(Queries.PAGE_SIZE).map { row ->
                AccountItem(
                    id = row.account.id,
                    name = row.account.name,
                    detail = words.row(Words.region(row.account.region), state.name(row.account.ownerId), row.open) +
                        " · " + (row.last?.let { Words.Common.fromToday(it - today) } ?: words.NEVER),
                    pipeline = if (row.pipeline == 0.0) null else Format.short(row.pipeline),
                )
            },
            page = at.toDouble(),
            pageCount = pageCount.toDouble(),
            hasPages = pageCount > 1,
        ),
        actions = object : AccountsActions {
            override fun onRetry() = store.loads.retry(KEY)

            override fun onRefresh() = refresh.refresh()

            override fun onQueryChange(value: String) = narrow { it.copy(query = value) }

            override fun onRegionChange(value: String?) = narrow { it.copy(region = keyOf<Region>(value)) }

            override fun onIndustryChange(value: String?) = narrow { it.copy(industry = value) }

            override fun onOwnerChange(value: String?) = narrow { it.copy(ownerId = value) }

            override fun onSortChange(value: String?) {
                keyOf<AccountSort>(value)?.let { sort -> narrow { it.copy(sort = sort) } }
            }

            override fun onClear() = clear()

            override fun onOpen(accountId: String) = store.router.open(Destination.Account(accountId))

            override fun onPageChange(page: Double) = turn(page)
        },
    )
}

/** One account: what it is worth, every deal with it, and everything that has happened. */
@Composable
fun AccountRoute(store: PlumblineStore, state: AppState, accountId: String) {
    val account = state.account(accountId)
    if (account == null) {
        Missing(
            title = Words.Account.NOT_FOUND_TITLE,
            body = Words.Account.NOT_FOUND_BODY,
            action = Words.Account.NOT_FOUND_ACTION,
            backLabel = Words.Account.BACK,
            onBack = { store.router.back() },
            onAction = { store.router.select(Tab.Accounts) },
        )
        return
    }
    AccountView(store, state, account)
}

@Composable
private fun AccountView(store: PlumblineStore, state: AppState, account: Account) {
    val words = Words.Account
    val today = store.today()
    val status = loadStatus(store, state, "account:${account.id}")
    val loading = status == PMLoadStatus.Loading
    var all by rememberSaveable { mutableStateOf(false) }
    val deals = remember(state.deals, account.id) {
        state.deals.filter { it.accountId == account.id }
            .sortedWith(compareByDescending<Deal> { it.isOpen }.thenByDescending { it.close })
    }
    val events = remember(deals, state.activities) { history(state, deals) }
    val open = deals.filter { it.isOpen }
    val won = deals.filter { it.stage == Stage.Won }
    val lost = deals.filter { it.stage == Stage.Lost }
    val closed = won.size + lost.size
    val quarters = Metrics.quarterlyRevenue(deals, Periods.quarterOf(today, state.settings.fiscalStart), 8)
    val people = state.contacts.filter { it.accountId == account.id }
    val visible = if (all) events else events.take(FIRST_EVENTS)
    val owner = state.person(account.ownerId)

    PMDetailPage(
        loadStatus = if (status is PMLoadStatus.Failed) status else PMLoadStatus.Ready,
        onRetry = { store.loads.retry("account:${account.id}") },
        title = account.name,
        backLabel = words.BACK,
        onBack = { store.router.back() },
        meta = {
            PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center, wrap = true) {
                PMBadge(children = Words.region(account.region))
                PMText(text = words.meta(account.industry, account.city), size = PMTextSize.Sm, tone = PMTextTone.Secondary)
                owner?.let {
                    PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center) {
                        PMAvatar(name = it.name, size = PMControlSize.Sm)
                        PMText(text = it.name, size = PMTextSize.Sm)
                    }
                }
            }
        },
        actions = {
            PMButton(
                label = words.NEW_DEAL,
                icon = PMIconRole.Add,
                appearance = PMButtonAppearance.SolidAccent,
                onClick = { store.openOverlay(Overlay.Form(null, accountId = account.id)) },
            )
        },
        aside = {
            PMStack(gap = PMSpaceStep.S5) {
                PMCard(title = words.ABOUT) {
                    PMDescriptionList(
                        items = listOf(
                            words.OWNER to (owner?.name ?: ""),
                            words.REGION to Words.region(account.region),
                            words.INDUSTRY to account.industry,
                            words.CITY to account.city,
                            words.EMPLOYEES to Format.count(account.employees),
                            words.SINCE to Format.day(account.since),
                        ).map { (term, detail) -> PMDescriptionListItem(term) { PMText(text = detail) } },
                    )
                }
                PMCard(title = words.CONTACTS_TITLE) {
                    PMList(label = words.CONTACTS_LABEL) {
                        people.forEach { contact ->
                            PMListItem(
                                title = contact.name,
                                description = contact.title,
                                leading = { PMAvatar(name = contact.name, size = PMControlSize.Sm) },
                            )
                        }
                    }
                }
            }
        },
    ) {
        PMStack(gap = PMSpaceStep.S5) {
            PMCard {
                PMGrid(columns = PMGridColumns.Columns2, gap = PMSpaceStep.S5) {
                    PMStat(
                        label = words.WON,
                        value = Format.short(won.sumOf { it.value }),
                        numeric = true,
                        description = words.deals(won.size, lost.size, Format.percent(if (closed == 0) null else won.size.toDouble() / closed)),
                        loading = loading,
                    )
                    PMStat(
                        label = words.PIPELINE,
                        value = Format.short(open.sumOf { it.value }),
                        numeric = true,
                        description = words.open(open.size),
                        loading = loading,
                    )
                }
            }
            PMCard(title = words.REVENUE_TITLE) {
                PMBarChart(
                    locale = Format.LOCALE,
                    label = words.REVENUE_LABEL,
                    size = PMControlSize.Sm,
                    loading = loading,
                    data = if (won.isEmpty()) {
                        emptyList()
                    } else {
                        quarters.map { (start, revenue) ->
                            val named = Periods.quarterName(DayRange(start, start), state.settings.fiscalStart)
                            mapOf(
                                "quarter" to PMChartValue.Text(Words.Common.quarter(named.first, named.second, state.settings.fiscalStart != 0)),
                                "revenue" to PMChartValue.Number(revenue),
                            )
                        }
                    },
                    x = PMChartXAxis(key = "quarter", label = words.REVENUE_X),
                    y = PMChartYAxis(label = words.REVENUE_MEASURE, format = MONEY),
                    series = listOf(PMChartSeries(key = "revenue", label = words.REVENUE_SERIES)),
                )
            }
            PMCard(title = words.DEALS_TITLE) {
                if (deals.isEmpty()) {
                    PMEmptyState(
                        icon = PMIconRole.Document,
                        title = words.DEALS_EMPTY_TITLE,
                        description = words.DEALS_EMPTY_BODY,
                    )
                } else {
                    PMList(label = words.DEALS_LABEL) {
                        deals.forEach { deal ->
                            PMListItem(
                                title = deal.name,
                                description = "${Words.stage(deal.stage)} · ${state.name(deal.ownerId)} · ${Format.day(deal.close)}",
                                meta = Format.money(deal.value),
                                onSelect = { store.router.open(Destination.Deal(deal.id)) },
                            )
                        }
                    }
                }
            }
            PMCard(title = words.HISTORY_TITLE) {
                if (events.isEmpty()) {
                    PMText(text = words.HISTORY_NONE, tone = PMTextTone.Secondary)
                } else {
                    PMStack(gap = PMSpaceStep.S3) {
                        PMTimeline(label = words.historyLabel(account.name), events = visible)
                        if (events.size > visible.size) {
                            PMInline {
                                PMButton(
                                    label = words.older(events.size - visible.size),
                                    appearance = PMButtonAppearance.GhostNeutral,
                                    size = PMControlSize.Sm,
                                    onClick = { all = true },
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

/** Each deal's start and close, and every activity on the account's deals, newest first. */
private fun history(state: AppState, deals: List<Deal>): List<PMTimelineEvent> {
    val dated = mutableListOf<Pair<Int, PMTimelineEvent>>()
    val names = deals.associateBy { it.id }
    for (deal in deals) {
        deal.history.forEachIndexed { index, entry ->
            if (index != 0 && entry.stage != Stage.Won && entry.stage != Stage.Lost) return@forEachIndexed
            dated += entry.day to PMTimelineEvent(
                title = if (index == 0) "${Words.Deal.Activity.CREATED}: ${deal.name}" else "${Words.stage(entry.stage)}: ${deal.name}",
                time = Format.day(entry.day),
                detail = Format.money(deal.value),
                icon = when (entry.stage) {
                    Stage.Won -> PMIconRole.Confirm
                    Stage.Lost -> PMIconRole.Close
                    else -> PMIconRole.Add
                },
                tone = when (entry.stage) {
                    Stage.Won -> PMTimelineTone.Success
                    Stage.Lost -> PMTimelineTone.Danger
                    else -> PMTimelineTone.Accent
                },
            )
        }
    }
    for (activity in state.activities) {
        val deal = names[activity.dealId] ?: continue
        dated += activity.day to PMTimelineEvent(
            title = activity.text,
            time = Format.day(activity.day),
            detail = "${Words.kind(activity.kind)} · ${deal.name}",
            icon = kindIcon(activity.kind),
        )
    }
    return dated.sortedByDescending { it.first }.map { it.second }
}
