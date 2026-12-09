package dev.polymorph.examples.plumbline

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class QueriesTest {
    private val state = reduce(Seed.state(TODAY), Action.SignIn("mara"))

    private fun viewing(change: (PipelineView) -> PipelineView) = reduce(state, Action.SetPipeline(change))

    @Test
    fun withNoFilterThePipelineIsEveryOpenDeal() {
        assertEquals(state.deals.count { it.isOpen }, Queries.pipeline(state, TODAY).size)
    }

    @Test
    fun theOwnerFilterKeepsOnlyTheirDeals() {
        val shown = Queries.pipeline(viewing { it.copy(ownerId = "tobias") }, TODAY)
        assertTrue(shown.isNotEmpty())
        assertTrue(shown.all { it.ownerId == "tobias" })
    }

    @Test
    fun theOverdueFilterKeepsDealsPastTheirCloseDate() {
        val shown = Queries.pipeline(viewing { it.copy(closing = Closing.Overdue) }, TODAY)
        assertTrue(shown.all { it.close < TODAY })
    }

    @Test
    fun theSearchFindsADealByItsAccount() {
        val shown = Queries.pipeline(viewing { it.copy(query = "fjordline") }, TODAY)
        assertTrue(shown.any { it.id == "d-1001" })
    }

    @Test
    fun sortingByValueDescendingPutsTheLargestFirst() {
        val sorted = Queries.sorted(Queries.pipeline(state, TODAY), state, DealSort.Value, ascending = false)
        assertEquals(sorted.maxOf { it.value }, sorted.first().value)
    }

    @Test
    fun accountsNarrowByRegionAndSortByName() {
        val rows = Metrics.accountRows(state.accounts, state.deals, state.activities)
        val shown = Queries.accounts(rows, Queries.AccountFilter(region = Region.EMEA, sort = AccountSort.Name))
        assertTrue(shown.all { it.account.region == Region.EMEA })
        assertEquals(shown.map { it.account.name.lowercase() }.sorted(), shown.map { it.account.name.lowercase() })
    }

    @Test
    fun theSearchFindsOpenDealsAndAccounts() {
        val found = Queries.search(state, "fjord")
        assertTrue(found.accounts.any { it.name == "Fjordline Cargo" })
        assertTrue(found.deals.all { it.isOpen })
        assertTrue(Queries.search(state, "  ").let { it.deals.isEmpty() && it.accounts.isEmpty() })
    }
}
