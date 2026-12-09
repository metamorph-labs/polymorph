package dev.polymorph.examples.plumbline

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class MetricsTest {
    private val state = Seed.state(TODAY)
    private val quarter = Periods.quarterOf(TODAY, 0)

    @Test
    fun theHeadlineCountsWhatClosedInTheRange() {
        val headline = Metrics.headline(state.deals, quarter)
        val won = state.deals.filter { it.stage == Stage.Won && it.close in quarter }
        assertEquals(won.size, headline.won)
        assertEquals(won.sumOf { it.value }, headline.revenue)
        assertTrue(headline.winRate != null && headline.winRate in 0.0..1.0)
    }

    @Test
    fun theForecastCategoriesAddUpToEveryDealClosingInTheQuarter() {
        val totals = Metrics.forecastTotals(state.deals, quarter)
        val closing = state.deals.filter { it.close in quarter && it.stage != Stage.Lost }
        assertEquals(closing.sumOf { it.value }, totals.closed + totals.commit + totals.best + totals.pipeline, 0.01)
    }

    @Test
    fun theMonthsOfTheForecastAddUpToTheQuarter() {
        val totals = Metrics.forecastTotals(state.deals, quarter)
        val months = Metrics.forecastByMonth(state.deals, quarter)
        assertEquals(3, months.size)
        assertEquals(totals.commit, months.sumOf { it.second.commit }, 0.01)
    }

    @Test
    fun theStagesHoldEveryOpenDeal() {
        val open = state.deals.filter { it.isOpen }
        val stages = Metrics.byStage(open)
        assertEquals(open.size, stages.sumOf { it.count })
        assertEquals(open.sumOf { it.value }, stages.sumOf { it.value }, 0.01)
    }

    @Test
    fun theFunnelNarrowsAtEveryStep() {
        val steps = Metrics.conversion(state.deals, Periods.yearOf(TODAY, 0))
        assertEquals(steps.sortedDescending(), steps)
    }

    @Test
    fun aDealPastItsCloseDateNeedsAttention() {
        val found = Metrics.attention(state.deals, state.activities, TODAY, 14)
        val overdue = state.deals.filter { it.isOpen && it.close < TODAY }
        assertTrue(overdue.all { deal -> found.any { it.deal.id == deal.id } })
    }

    @Test
    fun everyRepHasARowAndTheRowsAddUpToTheTeam() {
        val rows = Metrics.repRows(state.deals, state.reps, quarter)
        assertEquals(state.reps.size, rows.size)
        assertEquals(Metrics.headline(state.deals, quarter).revenue, rows.sumOf { it.revenue }, 0.01)
    }

    @Test
    fun aFiscalYearFromAprilPutsDecemberInTheThirdQuarter() {
        val fiscal = Periods.quarterOf(TODAY, 3)
        assertEquals(3 to 2027, Periods.quarterName(fiscal, 3))
        assertEquals("2026-10-01", Days.iso(fiscal.start))
    }
}
