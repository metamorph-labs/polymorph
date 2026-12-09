// What the list screens show (`screens/PipelinePage.tsx`, `screens/AccountsPage.tsx`, the command
// palette in `App.tsx`): the pipeline's open deals through its filters and sort, the accounts
// through theirs, and one search over pages, deals and accounts.

package dev.polymorph.examples.plumbline

enum class DealSort(override val key: String) : Keyed {
    Deal("deal"), Stage("stage"), Owner("owner"), Value("value"), Close("close"),
}

enum class AccountSort(override val key: String) : Keyed {
    Pipeline("pipeline"), Won("won"), Last("last"), Name("name"),
}

object Queries {
    /** Rows a list page shows at once. */
    const val PAGE_SIZE = 12

    /** The open deals the pipeline's filters let through, in no order. */
    fun pipeline(state: AppState, today: Int): List<Deal> {
        val view = state.pipeline
        val text = view.query.trim().lowercase()
        val range = Periods.resolve(state.period, today, state.settings.fiscalStart)
        val open = state.deals.filter { it.isOpen }
        val needs = if (view.health == Health.Attention) {
            Metrics.attention(open, state.activities, today, state.settings.stalledDays).map { it.deal.id }.toSet()
        } else {
            emptySet()
        }
        val accounts = state.accounts.associateBy { it.id }
        return open.filter { deal ->
            val account = accounts[deal.accountId]
            when {
                view.ownerId != null && deal.ownerId != view.ownerId -> false
                view.region != null && account?.region != view.region -> false
                view.closing == Closing.Overdue && deal.close >= today -> false
                view.closing == Closing.Period && deal.close !in range -> false
                view.health == Health.Attention && deal.id !in needs -> false
                else -> text.isEmpty() ||
                    deal.name.lowercase().contains(text) ||
                    deal.id.contains(text) ||
                    account?.name?.lowercase()?.contains(text) == true
            }
        }
    }

    fun isFiltered(view: PipelineView): Boolean =
        view.query.isNotEmpty() || view.ownerId != null || view.region != null || view.closing != Closing.Any || view.health != Health.Any

    fun sorted(deals: List<Deal>, state: AppState, sort: DealSort, ascending: Boolean): List<Deal> {
        val by: Comparator<Deal> = when (sort) {
            DealSort.Deal -> compareBy { it.name.lowercase() }
            DealSort.Stage -> compareBy { Stage.OPEN.indexOf(it.stage) }
            DealSort.Owner -> compareBy { state.person(it.ownerId)?.name ?: "" }
            DealSort.Value -> compareBy { it.value }
            DealSort.Close -> compareBy { it.close }
        }
        val ordered = if (ascending) by else by.reversed()
        return deals.sortedWith(ordered.thenByDescending { it.value })
    }

    data class AccountFilter(
        val sort: AccountSort = AccountSort.Pipeline,
        val query: String = "",
        val region: Region? = null,
        val industry: String? = null,
        val ownerId: String? = null,
    ) {
        val isFiltered: Boolean get() = query.isNotEmpty() || region != null || industry != null || ownerId != null
    }

    /** The accounts a filter lets through, in the order it names, then by name. */
    fun accounts(rows: List<Metrics.AccountRow>, filter: AccountFilter): List<Metrics.AccountRow> {
        val text = filter.query.trim().lowercase()
        return rows.filter { row ->
            val account = row.account
            (filter.region == null || account.region == filter.region) &&
                (filter.industry == null || account.industry == filter.industry) &&
                (filter.ownerId == null || account.ownerId == filter.ownerId) &&
                (text.isEmpty() || account.name.lowercase().contains(text) || account.city.lowercase().contains(text))
        }.sortedWith(
            when (filter.sort) {
                AccountSort.Pipeline -> compareByDescending<Metrics.AccountRow> { it.pipeline }
                AccountSort.Won -> compareByDescending { it.won }
                AccountSort.Last -> compareByDescending { it.last ?: Int.MIN_VALUE }
                AccountSort.Name -> compareBy { it.account.name.lowercase() }
            }.thenBy { it.account.name },
        )
    }

    /** One search over open deals and accounts, as the web's command palette finds them. */
    data class Found(val deals: List<Deal>, val accounts: List<Account>)

    fun search(state: AppState, query: String, limit: Int = 8): Found {
        val text = query.trim().lowercase()
        if (text.isEmpty()) return Found(emptyList(), emptyList())
        val accounts = state.accounts.associateBy { it.id }
        val deals = state.deals.filter { deal ->
            deal.isOpen && (deal.name.lowercase().contains(text) || accounts[deal.accountId]?.name?.lowercase()?.contains(text) == true)
        }.sortedByDescending { it.value }.take(limit)
        val found = state.accounts.filter { it.name.lowercase().contains(text) || it.city.lowercase().contains(text) }.take(limit)
        return Found(deals, found)
    }
}
