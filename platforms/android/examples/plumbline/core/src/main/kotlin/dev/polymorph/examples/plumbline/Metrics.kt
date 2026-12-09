// The figures every page draws (`apps/sales/src/logic/metrics.ts`): revenue, pipeline, win rate,
// the trend against the period before, stages, conversion, reps, regions, what needs attention,
// the forecast and the accounts. Each is worked out from the deals as they are now, so a change to
// one deal moves every figure that reads it.

package dev.polymorph.examples.plumbline

object Metrics {
    private fun sum(deals: List<Deal>): Double = deals.sumOf { it.value }

    fun wonIn(deals: List<Deal>, range: DayRange): List<Deal> = deals.filter { it.stage == Stage.Won && it.close in range }

    fun lostIn(deals: List<Deal>, range: DayRange): List<Deal> = deals.filter { it.stage == Stage.Lost && it.close in range }

    /** The stage a deal was in on a day, or `null` before it was created. */
    fun stageAt(deal: Deal, day: Int): Stage? {
        var stage: Stage? = null
        for (entry in deal.history) {
            if (entry.day > day) break
            stage = entry.stage
        }
        return stage
    }

    /** The deals that were open at the end of a day. */
    fun openAt(deals: List<Deal>, day: Int): List<Deal> = deals.filter { stageAt(it, day)?.open == true }

    data class Headline(
        val revenue: Double,
        val pipeline: Double,
        val winRate: Double?,
        val averageDeal: Double?,
        val won: Int,
        val lost: Int,
        val openDeals: Int,
    )

    /** The four figures the overview opens with, for the days of a range that have happened. */
    fun headline(deals: List<Deal>, range: DayRange): Headline {
        val won = wonIn(deals, range)
        val lost = lostIn(deals, range)
        val closed = won.size + lost.size
        val open = openAt(deals, range.end)
        return Headline(
            revenue = sum(won),
            pipeline = sum(open),
            winRate = if (closed == 0) null else won.size.toDouble() / closed,
            averageDeal = if (won.isEmpty()) null else sum(won) / won.size,
            won = won.size,
            lost = lost.size,
            openDeals = open.size,
        )
    }

    /** A change as a share of what was before, or `null` when there is nothing to set it against. */
    fun changeOf(now: Double?, before: Double?): Double? {
        if (now == null || before == null || before == 0.0) return null
        return (now - before) / kotlin.math.abs(before)
    }

    enum class Grain { Day, Week, Month }

    fun grainOf(range: DayRange): Grain = when {
        range.days <= 45 -> Grain.Day
        range.days <= 190 -> Grain.Week
        else -> Grain.Month
    }

    /** The first day of each bucket of a range. The first bucket starts where the range does. */
    fun buckets(range: DayRange, grain: Grain): List<Int> {
        val starts = mutableListOf(range.start)
        fun step(day: Int) = when (grain) {
            Grain.Day -> day + 1
            Grain.Week -> day + 7
            Grain.Month -> Days.addMonths(day, 1)
        }
        var next = when (grain) {
            Grain.Day -> range.start + 1
            Grain.Week -> Days.startOfWeek(range.start) + 7
            Grain.Month -> Days.addMonths(range.start, 1)
        }
        while (next <= range.end) {
            starts += next
            next = step(next)
        }
        return starts
    }

    data class TrendPoint(val day: Int, val revenue: Double?, val before: Double?)

    /** Revenue as it adds up over a range, with the period before laid over it by its distance from its own start. */
    fun revenueTrend(deals: List<Deal>, range: DayRange, before: DayRange?, today: Int): List<TrendPoint> {
        val starts = buckets(range, grainOf(range))
        val won = wonIn(deals, range)
        val wonBefore = if (before == null) emptyList() else wonIn(deals, before)
        return starts.mapIndexed { index, start ->
            val end = (starts.getOrNull(index + 1) ?: (range.end + 1)) - 1
            val offset = end - range.start
            TrendPoint(
                day = start,
                revenue = if (start > today) null else sum(won.filter { it.close <= end }),
                before = before?.let { b -> sum(wonBefore.filter { it.close - b.start <= offset }) },
            )
        }
    }

    data class StageValue(val stage: Stage, val value: Double, val count: Int)

    /** The open deals of a list, by the stage each is in now. */
    fun byStage(deals: List<Deal>): List<StageValue> = Stage.OPEN.map { stage ->
        val here = deals.filter { it.stage == stage }
        StageValue(stage, sum(here), here.size)
    }

    /** How far along a deal has been: 0 for a lead, 3 for negotiation, 4 for won. */
    private fun reached(deal: Deal): Int {
        var most = 0
        for (entry in deal.history) {
            if (entry.stage == Stage.Won) {
                most = 4
            } else if (entry.stage != Stage.Lost) {
                most = maxOf(most, Stage.OPEN.indexOf(entry.stage))
            }
        }
        return most
    }

    /** Of the deals closed in a range, how many reached each stage, then how many were won. */
    fun conversion(deals: List<Deal>, range: DayRange): List<Int> {
        val closed = wonIn(deals, range) + lostIn(deals, range)
        return (0..4).map { step -> closed.count { reached(it) >= step } }
    }

    data class RepRow(
        val person: Person,
        val revenue: Double,
        val won: Int,
        val lost: Int,
        val winRate: Double?,
        val averageDeal: Double?,
        val cycle: Double?,
        val pipeline: Double,
        val open: Int,
    )

    fun repRows(deals: List<Deal>, reps: List<Person>, range: DayRange): List<RepRow> = reps.map { person ->
        val mine = deals.filter { it.ownerId == person.id }
        val won = wonIn(mine, range)
        val lost = lostIn(mine, range)
        val open = mine.filter { it.isOpen }
        val closed = won.size + lost.size
        RepRow(
            person = person,
            revenue = sum(won),
            won = won.size,
            lost = lost.size,
            winRate = if (closed == 0) null else won.size.toDouble() / closed,
            averageDeal = if (won.isEmpty()) null else sum(won) / won.size,
            cycle = if (won.isEmpty()) null else won.sumOf { (it.close - it.created).toDouble() } / won.size,
            pipeline = sum(open),
            open = open.size,
        )
    }

    /** A rep's won revenue in each of the last `count` months, oldest first. */
    fun monthlyRevenue(deals: List<Deal>, ownerId: String, today: Int, count: Int): List<Double> {
        val first = Days.addMonths(Days.startOfMonth(today), -(count - 1))
        return (0 until count).map { index ->
            val start = Days.addMonths(first, index)
            val range = DayRange(start, Days.addMonths(start, 1) - 1)
            sum(wonIn(deals, range).filter { it.ownerId == ownerId })
        }
    }

    /** Won revenue in a range by the region of each deal's account. */
    fun byRegion(deals: List<Deal>, accounts: List<Account>, range: DayRange): List<Pair<Region, Double>> {
        val regionOf = accounts.associate { it.id to it.region }
        val won = wonIn(deals, range)
        return Region.entries.map { region -> region to sum(won.filter { regionOf[it.accountId] == region }) }
    }

    /** The day of the newest activity on each deal. A deal with none has the day of its last stage change. */
    fun lastTouch(deals: List<Deal>, activities: List<Activity>): Map<String, Int> {
        val last = HashMap<String, Int>()
        for (deal in deals) last[deal.id] = deal.history.lastOrNull()?.day ?: deal.created
        for (activity in activities) {
            val known = last[activity.dealId]
            if (known != null && activity.day > known) last[activity.dealId] = activity.day
        }
        return last
    }

    enum class Reason { Overdue, NextStep, Stalled }

    data class Attention(val deal: Deal, val reason: Reason, val days: Int)

    /**
     * The open deals that need someone today: past their close date, with a next step due, or with
     * no activity for the stalled span. A deal is listed once, for the first of the three that
     * holds, and the list is in the order of value.
     */
    fun attention(deals: List<Deal>, activities: List<Activity>, today: Int, stalledDays: Int): List<Attention> {
        val last = lastTouch(deals, activities)
        val found = mutableListOf<Attention>()
        for (deal in deals) {
            if (!deal.isOpen) continue
            val quiet = today - (last[deal.id] ?: deal.created)
            val step = deal.nextStepDay
            when {
                deal.close < today -> found += Attention(deal, Reason.Overdue, today - deal.close)
                step != null && step <= today -> found += Attention(deal, Reason.NextStep, today - step)
                quiet >= stalledDays -> found += Attention(deal, Reason.Stalled, quiet)
            }
        }
        return found.sortedByDescending { it.deal.value }
    }

    data class ForecastTotals(val closed: Double = 0.0, val commit: Double = 0.0, val best: Double = 0.0, val pipeline: Double = 0.0)

    /** Where a deal counts in a quarter's forecast, or `null` when it does not close in it. */
    fun forecastKey(deal: Deal, quarter: DayRange): String? = when {
        deal.close !in quarter -> null
        deal.stage == Stage.Won -> "closed"
        deal.stage == Stage.Lost -> null
        else -> deal.forecast.key
    }

    fun forecastTotals(deals: List<Deal>, quarter: DayRange): ForecastTotals {
        var totals = ForecastTotals()
        for (deal in deals) {
            totals = when (forecastKey(deal, quarter)) {
                "closed" -> totals.copy(closed = totals.closed + deal.value)
                "commit" -> totals.copy(commit = totals.commit + deal.value)
                "best" -> totals.copy(best = totals.best + deal.value)
                "pipeline" -> totals.copy(pipeline = totals.pipeline + deal.value)
                else -> totals
            }
        }
        return totals
    }

    /** The forecast of each month of a quarter, by the month's first day. */
    fun forecastByMonth(deals: List<Deal>, quarter: DayRange): List<Pair<Int, ForecastTotals>> = (0..2).map { index ->
        val start = Days.addMonths(quarter.start, index)
        start to forecastTotals(deals, DayRange(start, Days.addMonths(start, 1) - 1))
    }

    /** The open deals closing in a quarter, largest first. */
    fun forecastDeals(deals: List<Deal>, quarter: DayRange): List<Deal> =
        deals.filter { it.isOpen && it.close in quarter }.sortedByDescending { it.value }

    /** The value open in each stage at the end of each of the last `weeks` weeks, oldest first. */
    fun pipelineHistory(deals: List<Deal>, today: Int, weeks: Int): List<Pair<Int, Map<Stage, Double>>> = (0 until weeks).map { index ->
        val day = today - (weeks - 1 - index) * 7
        val row = Stage.OPEN.associateWith { 0.0 }.toMutableMap()
        for (deal in deals) {
            val stage = stageAt(deal, day)
            if (stage != null && stage.open) row[stage] = (row[stage] ?: 0.0) + deal.value
        }
        day to row
    }

    data class AccountRow(
        val account: Account,
        val open: Int,
        val pipeline: Double,
        val won: Double,
        val deals: Int,
        /** The newest activity or stage change on any of its deals, or `null` with no deal. */
        val last: Int?,
    )

    fun accountRows(accounts: List<Account>, deals: List<Deal>, activities: List<Activity>): List<AccountRow> {
        val last = lastTouch(deals, activities)
        val byAccount = deals.groupBy { it.accountId }
        return accounts.map { account ->
            val mine = byAccount[account.id].orEmpty()
            val open = mine.filter { it.isOpen }
            AccountRow(
                account = account,
                open = open.size,
                pipeline = sum(open),
                won = sum(mine.filter { it.stage == Stage.Won }),
                deals = mine.size,
                last = mine.maxOfOrNull { last[it.id] ?: it.created },
            )
        }
    }

    /** Won revenue in each of the last `count` quarters, oldest first, by each quarter's first day. */
    fun quarterlyRevenue(deals: List<Deal>, quarter: DayRange, count: Int): List<Pair<Int, Double>> = (0 until count).map { index ->
        val start = Days.addMonths(quarter.start, -3 * (count - 1 - index))
        start to sum(wonIn(deals, DayRange(start, Days.addMonths(start, 3) - 1)))
    }

    data class CyclePoint(val days: Int, val value: Double, val won: Boolean, val name: String)

    /** The closed deals of a range as points: days from created to closed against value. */
    fun cyclePoints(deals: List<Deal>, range: DayRange): List<CyclePoint> =
        (wonIn(deals, range) + lostIn(deals, range)).map { CyclePoint(it.close - it.created, it.value, it.stage == Stage.Won, it.name) }
}
