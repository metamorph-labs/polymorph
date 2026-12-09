package dev.polymorph.examples.tidemark

import kotlin.math.abs
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotEquals
import kotlin.test.assertNull
import kotlin.test.assertTrue

class QueryTest {
    private val data = testData
    private val context = testContext()
    private val year = Scope(DayRange(data.lastDay - 364, data.lastDay))

    private fun sum(values: List<Double?>) = values.sumOf { it ?: 0.0 }
    private fun near(expected: Double, actual: Double?) =
        assertTrue(actual != null && abs(expected - actual) < 1e-6, "expected $expected, got $actual")

    @Test
    fun theStreamIsTheSameForTheSameSeedDayAndQuick() {
        val started = System.nanoTime()
        val again = generate(SEED_DAY)
        val seconds = (System.nanoTime() - started) / 1e9
        assertEquals(data.events.size, again.events.size)
        assertEquals(data.accounts.last(), again.accounts.last())
        assertTrue(seconds < 2, "the stream took $seconds s")
    }

    @Test
    fun theStreamCoversTwoYearsWithTensOfThousandsOfEvents() {
        assertEquals(730, data.lastDay - data.firstDay + 1)
        assertTrue(data.events.size > 40_000)
        assertTrue(data.accounts.size > 2_000)
        assertEquals(data.accounts.size, data.accounts.map { it.name }.toSet().size)
    }

    @Test
    fun theLaunchTriplesSignUpsAndTheOutageLosesCustomers() {
        val launch = year.copy(range = DayRange(data.launchDay, data.launchDay + 4))
        val before = year.copy(range = DayRange(data.launchDay - 7, data.launchDay - 3))
        assertTrue(Query.total(context, MeasureKey.Signups, launch)!! > Query.total(context, MeasureKey.Signups, before)!! * 2)
        val outage = year.copy(range = DayRange(data.outageDay, data.outageDay + 6))
        val earlier = outage.copy(range = Time.previousRange(outage.range))
        assertTrue(Query.total(context, MeasureKey.Churned, outage)!! > Query.total(context, MeasureKey.Churned, earlier)!! * 2)
        assertTrue(Query.total(context, MeasureKey.NetMrr, outage)!! < 0)
    }

    @Test
    fun aBreakdownAndTheBucketsOfATrendAddUpToTheTotal() {
        for (dim in listOf(Dim.Plan, Dim.Country, Dim.Channel, Dim.Device)) {
            assertEquals(Query.total(context, MeasureKey.Signups, year), sum(Query.breakdown(context, MeasureKey.Signups, dim, year).map { it.value }))
        }
        for (grain in Grain.entries) {
            val result = Query.series(context, year, MeasureKey.FeatureUses, grain, null)
            assertEquals(Query.total(context, MeasureKey.FeatureUses, year), sum(result.groups[0].values))
        }
    }

    @Test
    fun theGroupsPastTheSixthFoldIntoOne() {
        val result = Query.series(context, year, MeasureKey.Signups, Grain.Month, Dim.Country)
        assertEquals(7, result.groups.size)
        assertEquals(Query.OTHER, result.groups.last().key)
        assertEquals(result.total, sum(result.groups.map { it.total }))
    }

    @Test
    fun anActiveAccountCountsOnceInAPeriod() {
        val days = Query.series(context, year, MeasureKey.ActiveAccounts, Grain.Day, null)
        assertTrue(sum(days.groups[0].values) > days.total!!)
        assertEquals(days.total, Query.accountsBehind(context, MeasureKey.ActiveAccounts, year).size.toDouble())
    }

    @Test
    fun aRateOverNothingHasNoValue() {
        val nobody = year.copy(filters = listOf(Filter(Dim.Feature, listOf("api"))))
        assertEquals(0.0, Query.total(context, MeasureKey.Signups, nobody))
        assertNull(Query.total(context, MeasureKey.ActivationRate, nobody))
    }

    @Test
    fun revenueEndsAtWhatTheAccountsPayToday() {
        val today = data.accounts.sumOf { it.mrr.toLong() } / 100.0
        near(today, Query.total(context, MeasureKey.Mrr, year))
        near(today, Query.total(context, MeasureKey.NetMrr, Scope(DayRange(data.firstDay, data.lastDay))))
        val month = Query.series(context, Scope(DayRange(data.lastDay - 29, data.lastDay)), MeasureKey.Mrr, Grain.Day, null)
        near(today, month.groups[0].values.last())
        for (part in Query.breakdown(context, MeasureKey.Mrr, Dim.Plan, year)) {
            val index = Catalog.PLANS.indexOfFirst { it.key == part.key }
            near(data.accounts.filter { it.plan == index && !it.churned }.sumOf { it.mrr.toLong() } / 100.0, part.value)
        }
    }

    @Test
    fun theZoneAndTheWeekStartMoveTheBuckets() {
        val day = year.copy(range = DayRange(data.lastDay - 6, data.lastDay - 6))
        val tokyo = testContext(workspace = Workspace(WeekStart.Monday, 540))
        assertNotEquals(Query.total(context, MeasureKey.FeatureUses, day), Query.total(tokyo, MeasureKey.FeatureUses, day))
        val range = year.copy(range = DayRange(data.lastDay - 27, data.lastDay))
        val monday = Query.series(context, range, MeasureKey.Signups, Grain.Week, null)
        val sunday = Query.series(testContext(workspace = Workspace(WeekStart.Sunday, 0)), range, MeasureKey.Signups, Grain.Week, null)
        assertEquals(monday.buckets[0] - 1, sunday.buckets[0])
        assertEquals(sum(monday.groups[0].values), sum(sunday.groups[0].values))
    }

    @Test
    fun aSegmentIsTheSameAsAFilterAndAsAList() {
        val large = Segment("s-large", "Large teams", "", Match.All, listOf(Rule(RuleField.Seats, RuleOp.AtLeast, "20"), Rule(RuleField.Plan, RuleOp.IsNot, "free")))
        val members = Query.accountsMatching(data, Match.All, large.rules)
        assertTrue(members.cardinality() > 0)
        members.stream().forEach { assertTrue(data.accounts[it].seats >= 20 && data.accounts[it].plan > 0) }
        assertTrue(Query.accountsMatching(data, Match.Any, large.rules).cardinality() > members.cardinality())
        val with = testContext(segments = listOf(large))
        val scope = year.copy(segmentId = "s-large")
        assertEquals(members.cardinality(), Query.accountsIn(with, scope.copy(range = DayRange(data.firstDay, data.lastDay))).size)
        assertEquals(Query.total(with, MeasureKey.Signups, scope), Query.accountsBehind(with, MeasureKey.Signups, scope).size.toDouble())
        assertEquals(0.0, Query.total(context, MeasureKey.Signups, year.copy(segmentId = "s-gone")))
    }

    @Test
    fun oneAccountHasNoUseInARangeItDidNothingIn() {
        val account = data.accounts.last()
        val first = DayRange(data.firstDay, data.firstDay)
        assertNull(Query.metricOf(context, MetricKey.Uses, account, first))
        assertEquals(account.seats.toDouble(), Query.metricOf(context, MetricKey.Seats, account, first))
        val never = data.accounts.first { it.activatedMinute == null }
        assertNull(Query.metricOf(context, MetricKey.DaysToActivate, never, year.range))
    }
}
