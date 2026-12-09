// The accounts behind the numbers (`screens/AccountsPage.tsx`): the store side of
// `AccountsScreen`, and one account's page. The web shows the list and the account side by side;
// a phone opens the account over the list, and Back returns to the same page of it.

package dev.polymorph.examples.tidemark

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMBadgeTone
import dev.polymorph.ui.PMBadgeVariant
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMDescriptionList
import dev.polymorph.ui.PMDescriptionListItem
import dev.polymorph.ui.PMDetailPage
import dev.polymorph.ui.PMEmptyState
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMFilterBarMessages
import dev.polymorph.ui.PMFilterResultCount
import dev.polymorph.ui.PMHeading
import dev.polymorph.ui.PMHeadingLevel
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMSparkline
import dev.polymorph.ui.PMSparklineSize
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTimeline
import dev.polymorph.ui.PMTimelineEvent
import dev.polymorph.ui.PMTimelineTone
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/** One account as the list shows it. */
data class AccountRow(val id: String, val name: String, val detail: String, val mrr: String?)

private const val KEY = "accounts"
private const val PAGE_SIZE = 12
private const val FIRST_MOMENTS = 8

private enum class AccountSort(val value: String) { Mrr("mrr"), Newest("newest"), Name("name") }

private fun planOf(index: Int) = Catalog.PLANS.getOrNull(index)?.label ?: ""

/** Monthly revenue in US cents, in the workspace's currency. */
private fun money(format: Format, cents: Int) = format.value(cents / 100.0 * format.rate, ValueUnit.Money)

@Composable
fun AccountsRoute(store: TidemarkStore, session: Session) {
    val words = Words.Accounts
    val state = session.state
    val data = session.data
    val format = session.format
    val scope = rememberCoroutineScope()
    var query by rememberSaveable { mutableStateOf("") }
    var segmentId by rememberSaveable { mutableStateOf<String?>(null) }
    var plan by rememberSaveable { mutableStateOf<String?>(null) }
    var sort by rememberSaveable { mutableStateOf(AccountSort.Mrr.value) }
    var page by rememberSaveable { mutableIntStateOf(1) }
    var refreshing by rememberSaveable { mutableStateOf(false) }
    val drill = state.drill
    val segments = state.segments

    val filtered = computed(drill, segmentId, plan, sort, query, session.queryKey()) {
        val text = query.trim().lowercase()
        val behind = drill?.accounts?.toSet()
        val segment = Query.segmentAccounts(session.context, segmentId)
        val planIndex = Catalog.PLANS.indexOfFirst { it.key == plan }
        data.accounts.filter { account ->
            (behind == null || account.index in behind) &&
                (segment == null || segment.get(account.index)) &&
                (planIndex < 0 || account.plan == planIndex) &&
                (text.isEmpty() || account.name.lowercase().contains(text) || account.id.contains(text))
        }.sortedWith(
            when (sort) {
                AccountSort.Name.value -> compareBy(String.CASE_INSENSITIVE_ORDER) { it.name }
                AccountSort.Newest.value -> compareByDescending { it.signupMinute }
                else -> compareByDescending<Account> { it.mrr }.thenBy(String.CASE_INSENSITIVE_ORDER) { it.name }
            },
        )
    }
    val shownCount = filtered?.size ?: 0
    val pageCount = maxOf(1, (shownCount + PAGE_SIZE - 1) / PAGE_SIZE)
    val at = page.coerceIn(1, pageCount)
    val isFiltered = query.isNotEmpty() || segmentId != null || plan != null
    val clear = {
        query = ""
        segmentId = null
        plan = null
        page = 1
    }
    val turn = { next: Double -> page = next.toInt() }
    val status = loadStatus(store, session, KEY, empty = filtered != null && filtered.isEmpty())
    // The first answer is worked out off the main thread; until it is there the list is loading.
    val shown = if (filtered == null && status == PMLoadStatus.Ready) PMLoadStatus.Loading else status

    AccountsScreen(
        model = AccountsModel(
            loadStatus = shown,
            words = words,
            description = words.description(data.accounts.size),
            refreshing = refreshing,
            drilled = drill != null,
            drillTitle = drill?.let { words.drillTitle(it.accounts.size) } ?: "",
            drillBody = drill?.let { words.drillBody(it.label) } ?: "",
            query = query,
            segmentOptions = options(segments.map { it.id to it.name }),
            segment = segmentId,
            planOptions = options(Catalog.PLANS.map { it.key to it.label }),
            plan = plan,
            sortOptions = options(
                AccountSort.Mrr.value to words.SORT_MRR,
                AccountSort.Newest.value to words.SORT_NEWEST,
                AccountSort.Name.value to words.SORT_NAME,
            ),
            sort = sort,
            isFiltered = isFiltered,
            resultCount = PMFilterResultCount(shown = if (status == PMLoadStatus.Empty) 0.0 else shownCount.toDouble(), total = data.accounts.size.toDouble()),
            filterMessages = PMFilterBarMessages(
                clear = words.CLEAR,
                filters = words.FILTERS,
                resultCount = { count -> words.results(count.shown.toInt(), (count.total ?: count.shown).toInt()) },
            ),
            emptyState = PMEmptyStateProps(
                icon = PMIconRole.Search,
                title = Words.Accounts.None.TITLE,
                description = Words.Accounts.None.BODY,
                action = if (isFiltered) {
                    { PMButton(label = words.CLEAR, appearance = PMButtonAppearance.OutlineNeutral, onClick = clear) }
                } else {
                    null
                },
            ),
            rows = (filtered ?: emptyList()).drop((at - 1) * PAGE_SIZE).take(PAGE_SIZE).map { account ->
                AccountRow(
                    id = account.id,
                    name = account.name,
                    detail = words.row(planOf(account.plan), Catalog.COUNTRIES.getOrNull(account.country)?.label ?: ""),
                    mrr = if (account.mrr == 0) null else money(format, account.mrr),
                )
            },
            page = at.toDouble(),
            pageCount = pageCount.toDouble(),
            hasPages = pageCount > 1,
        ),
        actions = object : AccountsActions {
            override fun onRetry() = store.loads.retry(KEY)

            override fun onRefresh() {
                scope.launch {
                    refreshing = true
                    delay(maxOf(session.loadMillis, 400))
                    refreshing = false
                }
            }

            override fun onDrillClear() {
                store.dispatch(Action.SetDrill(null))
                page = 1
            }

            override fun onQueryChange(value: String) {
                query = value
                page = 1
            }

            override fun onSegmentChange(value: String?) {
                segmentId = value
                page = 1
            }

            override fun onPlanChange(value: String?) {
                plan = value
                page = 1
            }

            override fun onSortChange(value: String?) {
                if (value != null) {
                    sort = value
                    page = 1
                }
            }

            override fun onClear() = clear()

            override fun onOpen(accountId: String) = store.router.open(Destination.Account(accountId))

            override fun onPageChange(page: Double) = turn(page)
        },
    )
}

/** One account: who it is, how much it uses the product and what it has done. */
@Composable
fun AccountRoute(store: TidemarkStore, session: Session, accountId: String) {
    val words = Words.Accounts.Detail
    val data = session.data
    val format = session.format
    val offset = session.context.workspace.zoneOffset
    val account = remember(data, accountId) { data.accounts.firstOrNull { it.id == accountId } }
    val back = { store.router.back(); Unit }
    var all by rememberSaveable(accountId) { mutableStateOf(false) }
    val status = loadStatus(store, session, "account")
    if (account == null) {
        PMDetailPage(loadStatus = PMLoadStatus.Ready, title = Words.Accounts.Missing.TITLE, backLabel = AppWords.backTo(Words.Accounts.BACK), onBack = back) {
            PMEmptyState(
                icon = PMIconRole.Warning,
                title = Words.Accounts.Missing.TITLE,
                description = Words.Accounts.Missing.body(accountId),
                action = { PMButton(label = Words.Accounts.Missing.ACTION, appearance = PMButtonAppearance.SoftAccent, onClick = back) },
            )
        }
        return
    }
    val history = computed(account, offset) {
        Triple(
            AccountHistory.momentsOf(data, account, offset),
            AccountHistory.weeklyUses(data, account, 26),
            AccountHistory.usesOf(data, account),
        )
    }
    val moments = history?.first.orEmpty()
    val used = moments.filter { it.kind == MomentKind.FirstUse }.map { Catalog.FEATURES.getOrNull(it.feature)?.label ?: "" }.reversed()
    val said = Words.Accounts.Events
    val eventOf = { moment: Moment ->
        val time = format.day(moment.day)
        when (moment.kind) {
            MomentKind.Signup -> PMTimelineEvent(title = said.signup(planOf(moment.plan)), time = time, icon = PMIconRole.User)
            MomentKind.Activate -> PMTimelineEvent(title = said.ACTIVATE, time = time, icon = PMIconRole.Confirm, tone = PMTimelineTone.Success)
            MomentKind.FirstUse -> PMTimelineEvent(title = said.firstUse(Catalog.FEATURES.getOrNull(moment.feature)?.label ?: ""), time = time, icon = PMIconRole.Tool)
            MomentKind.Upgrade -> PMTimelineEvent(
                title = said.upgrade(planOf(moment.fromPlan), planOf(moment.plan)),
                detail = said.revenue(money(format, moment.mrr)),
                time = time,
                icon = PMIconRole.Up,
                tone = PMTimelineTone.Success,
            )
            MomentKind.Downgrade -> PMTimelineEvent(
                title = said.downgrade(planOf(moment.fromPlan), planOf(moment.plan)),
                detail = said.revenue(money(format, moment.mrr)),
                time = time,
                icon = PMIconRole.Down,
                tone = PMTimelineTone.Warning,
            )
            MomentKind.Churn -> PMTimelineEvent(title = said.churn(planOf(moment.fromPlan)), time = time, icon = PMIconRole.Close, tone = PMTimelineTone.Danger)
        }
    }
    val visible = if (all) moments else moments.take(FIRST_MOMENTS)
    val text = { value: String -> @Composable { PMText(text = value) } }

    PMDetailPage(
        loadStatus = if (status == PMLoadStatus.Ready && history == null) PMLoadStatus.Loading else status,
        onRetry = { store.loads.retry("account") },
        title = account.name,
        backLabel = AppWords.backTo(Words.Accounts.BACK),
        onBack = back,
        meta = {
            PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center, wrap = true) {
                PMBadge(children = planOf(account.plan))
                when {
                    account.churned -> PMBadge(children = words.CANCELLED, tone = PMBadgeTone.Danger)
                    account.activatedMinute == null -> PMBadge(children = words.NOT_ACTIVATED, tone = PMBadgeTone.Warning)
                    else -> PMBadge(children = words.ACTIVE, tone = PMBadgeTone.Success)
                }
            }
        },
    ) {
        PMStack(gap = PMSpaceStep.S5) {
            PMDescriptionList(
                items = listOf(
                    PMDescriptionListItem(words.ID, text(account.id)),
                    PMDescriptionListItem(words.MRR, text(money(format, account.mrr))),
                    PMDescriptionListItem(words.SEATS, text(format.value(account.seats.toDouble(), ValueUnit.Count))),
                    PMDescriptionListItem(words.COUNTRY, text(Catalog.COUNTRIES.getOrNull(account.country)?.label ?: "")),
                    PMDescriptionListItem(words.CHANNEL, text(Catalog.CHANNELS.getOrNull(account.channel)?.label ?: "")),
                    PMDescriptionListItem(words.DEVICE, text(Catalog.DEVICES.getOrNull(account.device)?.label ?: "")),
                    PMDescriptionListItem(words.SIGNED_UP, text(format.day(Time.dayOfMinute(account.signupMinute, offset)))),
                    PMDescriptionListItem(
                        words.ACTIVATED,
                        text(account.activatedMinute?.let { format.day(Time.dayOfMinute(it, offset)) } ?: words.NEVER),
                    ),
                    PMDescriptionListItem(words.FEATURES) {
                        if (used.isEmpty()) {
                            PMText(text = words.NO_FEATURES)
                        } else {
                            PMInline(gap = PMSpaceStep.S1, wrap = true) {
                                used.forEach { PMBadge(children = it, variant = PMBadgeVariant.Outline) }
                            }
                        }
                    },
                ),
            )
            history?.let { (_, weekly, uses) ->
                PMCard(title = words.USES) {
                    PMStack(gap = PMSpaceStep.S2) {
                        PMSparkline(data = weekly.map(Int::toDouble), label = words.USES_SPARK, size = PMSparklineSize.Md)
                        Note("${words.USES_SPARK}. ${words.usesTotal(uses)}.")
                    }
                }
            }
            PMStack(gap = PMSpaceStep.S3) {
                PMHeading(children = words.TIMELINE, level = PMHeadingLevel.Level3)
                PMTimeline(label = words.timelineLabel(account.name), events = visible.map(eventOf))
                if (moments.size > visible.size) {
                    PMInline {
                        PMButton(
                            label = words.older(moments.size - visible.size),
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
