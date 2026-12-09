// A report is a definition, and running it reads the events through `Query`. The result holds what
// a chart member takes and the same numbers as a table, so the chart and the table under it cannot
// disagree. It is the web's `logic/reports.ts`; the chart data is in this module's own types, which
// the app maps to the members' props.

package dev.polymorph.examples.tidemark

import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToLong
import kotlin.math.sqrt

data class FunnelStep(
    val type: StepType,
    /** For a `Feature` step: the feature's key, or null for any feature. */
    val feature: String? = null,
)

/** What every report keeps: its dates, its filters and its segment. */
sealed interface ReportDef {
    val kind: ReportKind
    val range: RangeChoice
    val filters: List<Filter>
    val segmentId: String?

    /** The same definition with another scope. */
    fun scoped(range: RangeChoice = this.range, filters: List<Filter> = this.filters, segmentId: String? = this.segmentId): ReportDef =
        when (this) {
            is TrendDef -> copy(range = range, filters = filters, segmentId = segmentId)
            is FunnelDef -> copy(range = range, filters = filters, segmentId = segmentId)
            is RetentionDef -> copy(range = range, filters = filters, segmentId = segmentId)
            is BreakdownDef -> copy(range = range, filters = filters, segmentId = segmentId)
            is DistributionDef -> copy(range = range, filters = filters, segmentId = segmentId)
            is ScatterDef -> copy(range = range, filters = filters, segmentId = segmentId)
            is ProfileDef -> copy(range = range, filters = filters, segmentId = segmentId)
        }
}

data class TrendDef(
    override val range: RangeChoice,
    override val filters: List<Filter>,
    override val segmentId: String?,
    /** A measure's key. A key Tidemark no longer has is kept, and `fault` names it. */
    val measure: String,
    /** The grain, or null for the one the range reads best at. */
    val grain: Grain?,
    val dim: Dim?,
    val compare: Boolean,
    val display: TrendDisplay,
    val annotations: Boolean,
) : ReportDef {
    override val kind get() = ReportKind.Trend
}

data class FunnelDef(
    override val range: RangeChoice,
    override val filters: List<Filter>,
    override val segmentId: String?,
    val steps: List<FunnelStep>,
    /** Days after the first step in which the rest must happen. */
    val windowDays: Int,
    val dim: Dim?,
) : ReportDef {
    override val kind get() = ReportKind.Funnel
}

data class RetentionDef(
    override val range: RangeChoice,
    override val filters: List<Filter>,
    override val segmentId: String?,
    val every: Every,
    /** The first cohort's month, `2026-03`. */
    val from: String,
    val cohorts: Int,
    /** The feature that counts as coming back, or null for any. */
    val feature: String?,
) : ReportDef {
    override val kind get() = ReportKind.Retention
}

data class BreakdownDef(
    override val range: RangeChoice,
    override val filters: List<Filter>,
    override val segmentId: String?,
    val measure: String,
    val dim: Dim,
    val then: Dim?,
    val display: BreakdownDisplay,
) : ReportDef {
    override val kind get() = ReportKind.Breakdown
}

data class DistributionDef(
    override val range: RangeChoice,
    override val filters: List<Filter>,
    override val segmentId: String?,
    val metric: MetricKey,
    val bins: Int?,
) : ReportDef {
    override val kind get() = ReportKind.Distribution
}

data class ScatterDef(
    override val range: RangeChoice,
    override val filters: List<Filter>,
    override val segmentId: String?,
    val x: MetricKey,
    val y: MetricKey,
    val size: MetricKey?,
    val group: ScatterGroup,
) : ReportDef {
    override val kind get() = ReportKind.Scatter
}

/** What is profiled: segments by id, or the values of one dimension by key. */
sealed interface ProfileBy {
    data object Segment : ProfileBy
    data class Of(val dim: Dim) : ProfileBy
}

data class ProfileDef(
    override val range: RangeChoice,
    override val filters: List<Filter>,
    override val segmentId: String?,
    val by: ProfileBy,
    val groups: List<String>,
    val axes: List<AxisKey>,
) : ReportDef {
    override val kind get() = ReportKind.Profile
}

data class Annotation(
    val id: String,
    /** The day it marks, `2026-08-04`. */
    val date: String,
    val label: String,
    val kind: AnnotationKind,
)

/** What a mark or a table row stands for: a name for it, and the accounts behind it, by index. */
data class Drill(val label: String, val accounts: List<Int>)

data class Column(val key: String, val header: String, val unit: ValueUnit)

/** A table row. A cell holds a String, a Double or null. */
data class Row(
    val id: String,
    val cells: Map<String, Any?>,
    /** The accounts behind the row, found when asked for. */
    val drill: (() -> Drill?)? = null,
    /** One account the row is about. */
    val accountId: String? = null,
)

data class Table(val columns: List<Column>, val rows: List<Row>)

data class Headline(
    val label: String,
    val value: Double?,
    val unit: ValueUnit,
    val text: String? = null,
    /** The change against the previous period, as a share of it. */
    val change: Double? = null,
    val lowerIsBetter: Boolean = false,
)

/** One row of a chart's data: a String, a Double or null by key. */
typealias ChartRow = Map<String, Any?>

data class ChartSeries(val key: String, val label: String)

/** A point a trend marks, on the row whose `date` is `x`, at the height `y`. */
data class ChartPoint(val x: String, val y: Double, val label: String)

data class FunnelStage(val key: String, val label: String, val value: Double)

data class TreemapItem(val key: String, val label: String, val value: Double, val children: List<TreemapItem>? = null)

data class AxisLabel(val key: String, val label: String)

sealed interface View {
    data class Trend(
        /** Line, area (stacked) or bar. */
        val type: TrendDisplay,
        /** A line drawn with a wash under it: one series as an area. */
        val wash: Boolean,
        val data: List<ChartRow>,
        val series: List<ChartSeries>,
        val unit: ValueUnit,
        val grain: Grain,
        val annotations: List<ChartPoint>,
        /** The accounts behind a bucket, and behind one group of it when a key is given. */
        val drill: (index: Int, key: String?) -> Drill?,
    ) : View

    data class Funnel(val stages: List<FunnelStage>, val drill: (Int) -> Drill?) : View

    /** Rows of `cohort`, `period` and `value`. */
    data class Heatmap(val data: List<ChartRow>, val drill: (cohort: String, period: String) -> Drill?) : View

    /** Rows of `key`, `name` and `value`. */
    data class Bars(val data: List<ChartRow>, val unit: ValueUnit, val drill: (String) -> Drill?) : View

    data class Treemap(val items: List<TreemapItem>, val unit: ValueUnit, val drill: (String) -> Drill?) : View

    data class Histogram(val values: List<Double>, val unit: ValueUnit, val bins: Int?, val drill: (from: Double, to: Double) -> Drill) : View

    /** Rows of `x`, `name`, `id`, one key a series holding `y` or null, and `size`. */
    data class Scatter(
        val data: List<ChartRow>,
        val series: List<ChartSeries>,
        val xLabel: String,
        val yLabel: String,
        val sizeLabel: String?,
        val xUnit: ValueUnit,
        val yUnit: ValueUnit,
        val sizeUnit: ValueUnit?,
    ) : View

    /** One row an axis, holding each group's share by the group's key. */
    data class Radar(val data: List<ChartRow>, val series: List<ChartSeries>, val axes: List<AxisLabel>) : View
}

data class Result(
    /** What the values are, in words. */
    val measure: String,
    val view: View,
    val table: Table,
    val headlines: List<Headline>,
    /** Nothing matched: the chart and the table show their empty states. */
    val empty: Boolean,
    /** What a reader should know about how the numbers were made. */
    val notes: List<String>,
    /** The days the report covers. */
    val range: DayRange,
)

class RunContext(
    override val data: Dataset,
    override val segments: List<Segment>,
    override val workspace: Workspace,
    /** What one US dollar is in the workspace's currency. */
    val rate: Double,
    val annotations: List<Annotation>,
    /** Writes a bucket's first day: a day, a week or a month. */
    val bucketLabel: (day: Int, grain: Grain) -> String,
) : Context

object Reports {
    /** The most points a scatter draws. */
    const val SCATTER_LIMIT = 600

    /** Why a definition cannot run, or null when it can. */
    fun fault(def: ReportDef): String? = when {
        def is TrendDef && Query.measureOf(def.measure) == null -> Words.Report.Errors.measure(def.measure)
        def is BreakdownDef && Query.measureOf(def.measure) == null -> Words.Report.Errors.measure(def.measure)
        def is FunnelDef && def.steps.size < 2 -> Words.Report.Errors.STEPS
        def is ProfileDef && (def.axes.size < 3 || def.axes.size > 6) -> Words.Report.Errors.AXES
        def is ProfileDef && def.groups.isEmpty() -> Words.Report.Errors.GROUPS
        else -> null
    }

    private fun scopeOf(def: ReportDef, range: DayRange) = Scope(range, def.filters, def.segmentId)

    private fun changeOf(now: Double?, before: Double?): Double? =
        if (now == null || before == null || before == 0.0) null else (now - before) / kotlin.math.abs(before)

    private fun num(value: Any?): Double = (value as? Double) ?: 0.0

    private fun runTrend(def: TrendDef, context: RunContext): Result {
        val measureKey = Query.measureOf(def.measure)!!
        val measure = Query.measure(measureKey)
        val asked = Time.resolveRange(def.range, context.data.lastDay)
        val grain = def.grain ?: Time.grainFor(asked)
        // A trend starts on a whole bucket, so its first point is not a part of a week or a month.
        val range = DayRange(Time.bucketOf(asked.start, grain, context.workspace.weekStart), asked.end)
        val before = Time.comparisonRange(range, grain)
        val scope = scopeOf(def, range)
        val dim = if (def.dim != null && def.dim in measure.dims) def.dim else null
        val money = if (measure.unit == ValueUnit.Money) context.rate else 1.0
        fun scale(value: Double?) = value?.let { it * money }
        val current = Query.series(context, scope, measureKey, grain, dim)
        val compare = def.compare && dim == null
        val earlier = if (compare) Query.series(context, scope.copy(range = before), measureKey, grain, null) else null
        val previousTotal = Query.total(context, measureKey, scope.copy(range = before))

        val chartSeries = if (dim == null) {
            listOfNotNull(
                ChartSeries("current", if (compare) Words.Report.CURRENT else Words.measureLabel(measureKey)),
                if (compare) ChartSeries("previous", Words.Report.PREVIOUS) else null,
            )
        } else {
            current.groups.map { ChartSeries(it.key, it.label) }
        }

        val data: List<ChartRow> = current.buckets.mapIndexed { index, bucket ->
            // Bars by month are named by the app, with the year: a year of months has two Decembers.
            val named = def.display == TrendDisplay.Bar && grain == Grain.Month
            val row = LinkedHashMap<String, Any?>()
            row["date"] = if (named) context.bucketLabel(bucket, grain) else Time.isoOfDay(bucket)
            if (dim == null) {
                row["current"] = scale(current.groups.firstOrNull()?.values?.getOrNull(index))
                if (earlier != null) row["previous"] = scale(earlier.groups.firstOrNull()?.values?.getOrNull(index))
            } else {
                for (group in current.groups) row[group.key] = scale(group.values.getOrNull(index))
            }
            row
        }

        fun bucketRange(index: Int): DayRange? {
            val start = current.buckets.getOrNull(index) ?: return null
            return DayRange(max(start, range.start), min(Time.nextBucket(start, grain) - 1, range.end))
        }
        val drill: (Int, String?) -> Drill? = drill@{ index, key ->
            val days = bucketRange(index) ?: return@drill null
            val start = current.buckets[index]
            val group = if (dim != null && key != null && key != Query.OTHER) current.groups.firstOrNull { it.key == key } else null
            val filters = if (dim != null && group != null) {
                def.filters.filter { it.dim != dim } + Filter(dim, listOf(group.key))
            } else {
                def.filters
            }
            val label = listOfNotNull(Words.measureLabel(measureKey), group?.label, context.bucketLabel(start, grain))
                .filter { it.isNotEmpty() }
                .joinToString(" · ")
            Drill(label, Query.accountsBehind(context, measureKey, scope.copy(range = days, filters = filters)))
        }

        // An annotation sits on the bucket its day is in, at the height of what the chart draws there.
        val annotations = ArrayList<ChartPoint>()
        if (def.annotations) {
            for (annotation in context.annotations) {
                val day = Time.dayOfIso(annotation.date) ?: continue
                if (day < range.start || day > range.end) continue
                val index = current.buckets.indexOfLast { it <= day }
                val row = data.getOrNull(index) ?: continue
                var height = 0.0
                if (dim == null) {
                    height = num(row["current"])
                } else if (def.display == TrendDisplay.Line) {
                    height = current.groups.maxOfOrNull { num(row[it.key]) } ?: Double.NEGATIVE_INFINITY
                } else {
                    for (group in current.groups) height += max(0.0, num(row[group.key]))
                }
                annotations.add(ChartPoint(row["date"].toString(), height, annotation.label))
            }
        }

        val columns = arrayListOf(Column("date", Words.Report.DATE, ValueUnit.Text))
        if (dim == null) {
            columns.add(Column("current", if (compare) Words.Report.CURRENT else Words.measureLabel(measureKey), measure.unit))
            if (compare) {
                columns.add(Column("previous", Words.Report.PREVIOUS, measure.unit))
                columns.add(Column("change", Words.Report.CHANGE, ValueUnit.Percent))
            }
        } else {
            for (group in current.groups) columns.add(Column(group.key, group.label, measure.unit))
            if (measure.unit == ValueUnit.Count && measureKey != MeasureKey.ActiveAccounts) {
                columns.add(Column("total", Words.Report.TOTAL, measure.unit))
            }
        }
        val rows = data.mapIndexed { index, row ->
            val start = current.buckets.getOrNull(index) ?: 0
            val cells = LinkedHashMap(row)
            cells["date"] = context.bucketLabel(start, grain)
            if (compare) cells["change"] = changeOf(row["current"] as Double?, row["previous"] as Double?)
            if (dim != null) {
                var sum = 0.0
                for (group in current.groups) sum += num(row[group.key])
                cells["total"] = sum
            }
            Row(id = row["date"].toString(), cells = cells, drill = { drill(index, null) })
        }

        val headlines = listOf(
            Headline(
                label = Words.measureLabel(measureKey),
                value = scale(current.total),
                unit = measure.unit,
                change = changeOf(current.total, previousTotal),
                lowerIsBetter = measure.lowerIsBetter,
            ),
            Headline(Words.Report.PREVIOUS, scale(previousTotal), measure.unit),
        )
        val values = current.groups.flatMap { it.values }
        val empty = current.groups.isEmpty() || values.all { it == null || it == 0.0 }
        val lastBucket = current.buckets.lastOrNull()
        val notes = ArrayList<String>()
        if (grain != Grain.Day && lastBucket != null && Time.nextBucket(lastBucket, grain) - 1 > range.end) {
            notes.add(Words.Report.incomplete(grain, range.end - lastBucket + 1, Time.nextBucket(lastBucket, grain) - lastBucket))
        }
        val type = if (dim == null && def.display == TrendDisplay.Area) TrendDisplay.Line else def.display
        return Result(
            measure = Words.measureLabel(measureKey),
            view = View.Trend(
                type = type,
                wash = dim == null && def.display == TrendDisplay.Area,
                data = data,
                series = chartSeries,
                unit = measure.unit,
                grain = grain,
                annotations = annotations,
                drill = drill,
            ),
            table = Table(columns, rows),
            headlines = headlines,
            empty = empty,
            notes = notes,
            range = range,
        )
    }

    private fun matchesStep(step: FunnelStep, type: Int, feature: Int): Boolean = when (step.type) {
        StepType.Signup -> type == EventType.SIGNUP
        StepType.Activate -> type == EventType.ACTIVATE
        StepType.Upgrade -> type == EventType.UPGRADE
        StepType.Feature -> type == EventType.FEATURE &&
            (step.feature == null || Catalog.FEATURES.getOrNull(feature)?.key == step.feature)
    }

    fun stepLabel(step: FunnelStep): String = when (step.type) {
        StepType.Signup -> Words.Report.Steps.SIGNUP
        StepType.Activate -> Words.Report.Steps.ACTIVATE
        StepType.Upgrade -> Words.Report.Steps.UPGRADE
        StepType.Feature -> Catalog.FEATURES.firstOrNull { it.key == step.feature }
            ?.let { Words.Report.Steps.feature(it.label) }
            ?: Words.Report.Steps.ANY_FEATURE
    }

    private fun median(values: List<Double>): Double? {
        if (values.isEmpty()) return null
        val sorted = values.sorted()
        val middle = sorted.size shr 1
        return if (sorted.size % 2 == 1) sorted[middle] else (sorted[middle - 1] + sorted[middle]) / 2
    }

    private fun groupIndex(dim: Dim, account: Account): Int = when (dim) {
        Dim.Plan -> account.plan
        Dim.Country -> account.country
        Dim.Channel -> account.channel
        else -> account.device
    }

    private fun runFunnel(def: FunnelDef, context: RunContext): Result {
        val range = Time.resolveRange(def.range, context.data.lastDay)
        val offset = context.workspace.zoneOffset
        val steps = def.steps
        val dim = if (def.dim != null && def.dim != Dim.Feature) def.dim else null
        // The accounts that reached each step, and how long each took from the step before.
        val reached = steps.map { ArrayList<Int>() }
        val waits = steps.map { ArrayList<Double>() }
        val byGroup = LinkedHashMap<Int, IntArray>()
        val events = context.data.events

        for (account in Query.accountsIn(context, scopeOf(def, range))) {
            var depth = 0
            var first = 0
            var last = 0
            for (index in context.data.byAccount[account.index]) {
                val step = steps.getOrNull(depth) ?: break
                val t = events.t[index]
                if (depth > 0 && t > first + def.windowDays * DAY_MINUTES) break
                if (!matchesStep(step, events.type[index], events.feature[index]) || (depth > 0 && t < last)) continue
                if (depth == 0) {
                    val day = Time.dayOfMinute(t, offset)
                    if (day < range.start) continue
                    if (day > range.end) break
                    first = t
                } else {
                    waits[depth].add((t - last).toDouble())
                }
                reached[depth].add(account.index)
                last = t
                depth += 1
            }
            if (dim != null && depth > 0) {
                val counts = byGroup.getOrPut(groupIndex(dim, account)) { IntArray(steps.size) }
                for (index in 0 until depth) counts[index] += 1
            }
        }

        val stages = steps.mapIndexed { index, step ->
            FunnelStage("step-$index", stepLabel(step), reached[index].size.toDouble())
        }
        val firstCount = stages.firstOrNull()?.value ?: 0.0
        val lastCount = stages.lastOrNull()?.value ?: 0.0
        val drill: (Int) -> Drill? = { index ->
            val stage = stages.getOrNull(index)
            if (stage == null) null else Drill(stage.label, reached[index].toList())
        }

        val table = if (dim == null) {
            Table(
                columns = listOf(
                    Column("step", Words.Report.STEP, ValueUnit.Text),
                    Column("accounts", Words.Report.ACCOUNTS, ValueUnit.Count),
                    Column("ofFirst", Words.Report.OF_FIRST, ValueUnit.Percent),
                    Column("ofPrevious", Words.Report.OF_PREVIOUS, ValueUnit.Percent),
                    Column("wait", Words.Report.MEDIAN_TIME, ValueUnit.Text),
                ),
                rows = stages.mapIndexed { index, stage ->
                    val before = stages.getOrNull(index - 1)?.value
                    val wait = median(waits[index])
                    Row(
                        id = stage.key,
                        cells = linkedMapOf(
                            "step" to stage.label,
                            "accounts" to stage.value,
                            "ofFirst" to if (firstCount == 0.0) null else stage.value / firstCount,
                            "ofPrevious" to if (before == null || before == 0.0) null else stage.value / before,
                            "wait" to wait?.let(Words.Report::minutes),
                        ),
                        drill = { drill(index) },
                    )
                },
            )
        } else {
            val values = Query.dimValues(dim)
            Table(
                columns = listOf(Column("group", Words.dimLabel(dim), ValueUnit.Text)) +
                    stages.map { Column(it.key, it.label, ValueUnit.Count) } +
                    Column("conversion", Words.Report.CONVERSION, ValueUnit.Percent),
                rows = byGroup.entries
                    .sortedByDescending { it.value[0] }
                    .map { (group, counts) ->
                        val cells = LinkedHashMap<String, Any?>()
                        cells["group"] = values.getOrNull(group)?.label ?: ""
                        stages.forEachIndexed { index, stage -> cells[stage.key] = counts[index].toDouble() }
                        cells["conversion"] = if (counts[0] == 0) null else counts.last().toDouble() / counts[0]
                        Row(id = values.getOrNull(group)?.key ?: group.toString(), cells = cells)
                    },
            )
        }

        return Result(
            measure = Words.Report.ACCOUNTS,
            view = View.Funnel(stages, drill),
            table = table,
            headlines = listOf(
                Headline(Words.Report.CONVERSION, if (firstCount == 0.0) null else lastCount / firstCount, ValueUnit.Percent),
                Headline(stages.firstOrNull()?.label ?: "", firstCount, ValueUnit.Count),
                Headline(stages.lastOrNull()?.label ?: "", lastCount, ValueUnit.Count),
            ),
            empty = firstCount == 0.0,
            notes = emptyList(),
            range = range,
        )
    }

    /** The first day of a month written `2026-03`, or the month eleven months before the last day of data. */
    fun monthStart(month: String, lastDay: Int): Int = Time.dayOfIso("$month-01") ?: Time.addMonths(lastDay, -11)

    private fun grainOf(every: Every) = if (every == Every.Month) Grain.Month else Grain.Week

    private fun runRetention(def: RetentionDef, context: RunContext): Result {
        val data = context.data
        val offset = context.workspace.zoneOffset
        val first = if (def.every == Every.Month) {
            Time.monthOf(monthStart(def.from, data.lastDay))
        } else {
            Time.weekOf(monthStart(def.from, data.lastDay) + 6, context.workspace.weekStart)
        }
        fun step(start: Int, count: Int) = if (def.every == Every.Month) Time.addMonths(start, count) else start + count * 7
        val cohorts = max(1, min(12, def.cohorts))
        val starts = (0 until cohorts).map { step(first, it) }.filter { it <= data.lastDay }
        val range = DayRange(first, data.lastDay)
        val featureIndex = if (def.feature == null) -1 else Catalog.FEATURES.indexOfFirst { it.key == def.feature }

        val members = starts.map { ArrayList<Int>() }
        val back = starts.map { HashMap<Int, ArrayList<Int>>() }
        val events = data.events
        for (account in Query.accountsIn(context, scopeOf(def, range))) {
            val signedUp = Time.dayOfMinute(account.signupMinute, offset)
            val cohort = starts.indexOfLast { it <= signedUp }
            val start = starts.getOrNull(cohort) ?: continue
            if (signedUp >= step(start, 1)) continue
            members[cohort].add(account.index)
            val seen = HashSet<Int>()
            for (index in data.byAccount[account.index]) {
                if (events.type[index] != EventType.FEATURE) continue
                if (featureIndex >= 0 && events.feature[index] != featureIndex) continue
                val day = Time.dayOfMinute(events.t[index], offset)
                var period = 0
                while (step(start, period + 1) <= day) period += 1
                if (seen.add(period)) back[cohort].getOrPut(period) { ArrayList() }.add(account.index)
            }
        }

        val grain = grainOf(def.every)
        fun label(start: Int) = context.bucketLabel(start, grain)
        val periods = starts.indices.toList()
        val chart = ArrayList<ChartRow>()
        val rows = ArrayList<Row>()
        var sizeTotal = 0
        val firstPeriod = ArrayList<Double>()
        starts.forEachIndexed { cohort, start ->
            val size = members[cohort].size
            sizeTotal += size
            val cells = linkedMapOf<String, Any?>("cohort" to label(start), "size" to size.toDouble())
            for (period in periods) {
                val begins = step(start, period)
                val known = begins <= data.lastDay && size > 0
                val value = if (known) (back[cohort][period]?.size ?: 0).toDouble() / size else null
                cells["p$period"] = value
                if (known) {
                    chart.add(linkedMapOf("cohort" to label(start), "period" to Words.Report.period(def.every, period), "value" to value))
                }
                if (period == 1 && value != null) firstPeriod.add(value)
            }
            rows.add(Row(id = start.toString(), cells = cells, drill = { Drill(label(start), members[cohort].toList()) }))
        }

        val drill: (String, String) -> Drill? = drill@{ cohortLabel, periodLabel ->
            val cohort = starts.indexOfFirst { label(it) == cohortLabel }
            val period = periods.firstOrNull { Words.Report.period(def.every, it) == periodLabel }
            if (cohort < 0 || period == null) return@drill null
            Drill("$cohortLabel · $periodLabel", back[cohort][period]?.toList() ?: emptyList())
        }
        val mean = if (firstPeriod.isEmpty()) null else firstPeriod.sum() / firstPeriod.size

        return Result(
            measure = Words.Report.SHARE_ACTIVE,
            view = View.Heatmap(chart, drill),
            table = Table(
                columns = listOf(
                    Column("cohort", Words.Report.COHORT, ValueUnit.Text),
                    Column("size", Words.Report.COHORT_SIZE, ValueUnit.Count),
                ) + periods.map { Column("p$it", Words.Report.period(def.every, it), ValueUnit.Percent) },
                rows = rows,
            ),
            headlines = listOf(
                Headline("${Words.Report.period(def.every, 1)}, on average", mean, ValueUnit.Percent),
                Headline(Words.Report.ACCOUNTS, sizeTotal.toDouble(), ValueUnit.Count),
            ),
            empty = sizeTotal == 0,
            notes = emptyList(),
            range = range,
        )
    }

    private fun runBreakdown(def: BreakdownDef, context: RunContext): Result {
        val measureKey = Query.measureOf(def.measure)!!
        val measure = Query.measure(measureKey)
        val range = Time.resolveRange(def.range, context.data.lastDay)
        val scope = scopeOf(def, range)
        val dim = if (def.dim in measure.dims) def.dim else Dim.Plan
        val then = if (def.display == BreakdownDisplay.Treemap && def.then != null && def.then != dim && def.then in measure.dims) def.then else null
        val money = if (measure.unit == ValueUnit.Money) context.rate else 1.0
        fun scale(value: Double?) = value?.let { it * money }
        val parts = Query.breakdown(context, measureKey, dim, scope, then)
        val whole = Query.total(context, measureKey, scope)
        val additive = measure.unit == ValueUnit.Count || measure.unit == ValueUnit.Money
        val positive = parts.sumOf { max(0.0, it.value ?: 0.0) }

        fun filtersFor(part: Part, sub: Part? = null): List<Filter> =
            def.filters.filter { it.dim != dim && it.dim != then } +
                Filter(dim, listOf(part.key)) +
                (if (sub != null && then != null) listOf(Filter(then, listOf(sub.key))) else emptyList())
        val drill: (String) -> Drill? = drill@{ key ->
            for (part in parts) {
                if (part.key == key) {
                    return@drill Drill(
                        "${Words.measureLabel(measureKey)} · ${part.label}",
                        Query.accountsBehind(context, measureKey, scope.copy(filters = filtersFor(part))),
                    )
                }
                for (sub in part.parts ?: emptyList()) {
                    if ("${part.key}/${sub.key}" == key) {
                        return@drill Drill(
                            "${Words.measureLabel(measureKey)} · ${part.label} · ${sub.label}",
                            Query.accountsBehind(context, measureKey, scope.copy(filters = filtersFor(part, sub))),
                        )
                    }
                }
            }
            null
        }

        val columns = arrayListOf(Column("name", Words.dimLabel(dim), ValueUnit.Text))
        if (then != null) columns.add(Column("sub", Words.dimLabel(then), ValueUnit.Text))
        columns.add(Column("value", Words.measureLabel(measureKey), measure.unit))
        if (additive) columns.add(Column("share", Words.Report.SHARE, ValueUnit.Percent))
        fun share(value: Double?) = if (value == null || positive == 0.0 || value < 0) null else value / positive
        val rows = if (then == null) {
            parts.map { part ->
                Row(
                    id = part.key,
                    cells = linkedMapOf("name" to part.label, "value" to scale(part.value), "share" to share(part.value)),
                    drill = { drill(part.key) },
                )
            }
        } else {
            parts.flatMap { part ->
                (part.parts ?: emptyList()).map { sub ->
                    Row(
                        id = "${part.key}/${sub.key}",
                        cells = linkedMapOf("name" to part.label, "sub" to sub.label, "value" to scale(sub.value), "share" to share(sub.value)),
                        drill = { drill("${part.key}/${sub.key}") },
                    )
                }
            }
        }

        val view = if (def.display == BreakdownDisplay.Treemap) {
            View.Treemap(
                items = parts.map { part ->
                    TreemapItem(
                        key = part.key,
                        label = part.label,
                        value = scale(part.value) ?: 0.0,
                        children = part.parts?.map { sub -> TreemapItem("${part.key}/${sub.key}", sub.label, scale(sub.value) ?: 0.0) },
                    )
                },
                unit = measure.unit,
                drill = drill,
            )
        } else {
            View.Bars(
                data = parts.map { linkedMapOf("key" to it.key, "name" to it.label, "value" to scale(it.value)) },
                unit = measure.unit,
                drill = drill,
            )
        }

        return Result(
            measure = Words.measureLabel(measureKey),
            view = view,
            table = Table(columns, rows),
            headlines = listOf(
                Headline(Words.measureLabel(measureKey), scale(whole), measure.unit),
                Headline("Largest ${Words.dimLabel(dim).lowercase()}", null, ValueUnit.Text, text = parts.firstOrNull()?.label ?: ""),
            ),
            empty = parts.isEmpty() || parts.all { it.value == null || it.value == 0.0 },
            notes = emptyList(),
            range = range,
        )
    }

    private fun quantile(sorted: List<Double>, share: Double): Double {
        val at = (sorted.size - 1) * share
        val low = floor(at).toInt()
        val high = ceil(at).toInt()
        return sorted[low] + (sorted[high] - sorted[low]) * (at - low)
    }

    private fun runDistribution(def: DistributionDef, context: RunContext): Result {
        val range = Time.resolveRange(def.range, context.data.lastDay)
        val unit = Query.metricUnit(def.metric)
        val money = if (unit == ValueUnit.Money) context.rate else 1.0
        val measured = ArrayList<Pair<Int, Double>>()
        for (account in Query.accountsIn(context, scopeOf(def, range))) {
            val value = Query.metricOf(context, def.metric, account, range)
            if (value != null) measured.add(account.index to value * money)
        }
        val sorted = measured.map { it.second }.sorted()
        val mean = if (sorted.isEmpty()) null else sorted.sum() / sorted.size
        val meanUnit = if (unit == ValueUnit.Count) ValueUnit.Decimal else unit
        fun stat(key: String, label: String, value: Double?, as_: ValueUnit) =
            Row(id = key, cells = linkedMapOf("statistic" to label, "value" to value, "unit" to as_.value))
        val stats = Words.Report.Stats
        val rows = if (sorted.isEmpty()) {
            emptyList()
        } else {
            listOf(
                stat("count", stats.COUNT, sorted.size.toDouble(), ValueUnit.Count),
                stat("mean", stats.MEAN, mean, meanUnit),
                stat("min", stats.MIN, sorted.first(), unit),
                stat("p10", stats.P10, quantile(sorted, 0.1), meanUnit),
                stat("p25", stats.P25, quantile(sorted, 0.25), meanUnit),
                stat("median", stats.MEDIAN, quantile(sorted, 0.5), meanUnit),
                stat("p75", stats.P75, quantile(sorted, 0.75), meanUnit),
                stat("p90", stats.P90, quantile(sorted, 0.9), meanUnit),
                stat("max", stats.MAX, sorted.last(), unit),
            )
        }
        val label = Words.metricLabel(def.metric)
        return Result(
            measure = label,
            view = View.Histogram(
                values = sorted,
                unit = unit,
                bins = def.bins,
                drill = { from, to ->
                    Drill(
                        "$label · ${plainNumber(from)}–${plainNumber(to)}",
                        measured.filter { it.second >= from && it.second <= to }.map { it.first },
                    )
                },
            ),
            table = Table(
                columns = listOf(Column("statistic", Words.Report.STATISTIC, ValueUnit.Text), Column("value", label, unit)),
                rows = rows,
            ),
            headlines = listOf(
                Headline(stats.MEDIAN, if (sorted.isEmpty()) null else quantile(sorted, 0.5), meanUnit),
                Headline(stats.MEAN, mean, meanUnit),
                Headline(Words.Report.ACCOUNTS, sorted.size.toDouble(), ValueUnit.Count),
            ),
            empty = sorted.isEmpty(),
            notes = emptyList(),
            range = range,
        )
    }

    /** A number as JavaScript writes it: `12` for a whole number, `12.5` otherwise. */
    private fun plainNumber(value: Double): String =
        if (value == floor(value) && kotlin.math.abs(value) < 1e15) value.toLong().toString() else value.toString()

    private fun runScatter(def: ScatterDef, context: RunContext): Result {
        val range = Time.resolveRange(def.range, context.data.lastDay)
        val devices = Query.dimValues(Dim.Device)
        val chartSeries = when (def.group) {
            ScatterGroup.Device -> devices.map { ChartSeries(it.key, it.label) }
            ScatterGroup.Paying -> listOf(ChartSeries("paying", Words.Report.PAYING), ChartSeries("free", Words.Report.FREE))
            ScatterGroup.None -> listOf(ChartSeries("all", Words.Report.ALL))
        }
        fun groupOf(account: Account): String = when (def.group) {
            ScatterGroup.Device -> devices.getOrNull(account.device)?.key ?: "desktop"
            ScatterGroup.Paying -> if (account.mrr > 0) "paying" else "free"
            ScatterGroup.None -> "all"
        }
        fun rate(metric: MetricKey) = if (Query.metricUnit(metric) == ValueUnit.Money) context.rate else 1.0

        class Point(val account: Account, val x: Double, val y: Double, val size: Double?)
        val points = ArrayList<Point>()
        for (account in Query.accountsIn(context, scopeOf(def, range))) {
            val x = Query.metricOf(context, def.x, account, range) ?: continue
            val y = Query.metricOf(context, def.y, account, range) ?: continue
            val size = def.size?.let { (Query.metricOf(context, it, account, range) ?: 0.0) * rate(it) }
            points.add(Point(account, x * rate(def.x), y * rate(def.y), size))
        }
        val stride = max(1, ceil(points.size.toDouble() / SCATTER_LIMIT).toInt())
        val shown = points.filterIndexed { index, _ -> index % stride == 0 }

        // Pearson's r over every account, not only the ones drawn.
        var r: Double? = null
        if (points.size > 2) {
            val meanX = points.sumOf { it.x } / points.size
            val meanY = points.sumOf { it.y } / points.size
            var cross = 0.0
            var squareX = 0.0
            var squareY = 0.0
            for (point in points) {
                cross += (point.x - meanX) * (point.y - meanY)
                squareX += (point.x - meanX) * (point.x - meanX)
                squareY += (point.y - meanY) * (point.y - meanY)
            }
            r = if (squareX == 0.0 || squareY == 0.0) null else cross / sqrt(squareX * squareY)
        }

        val data = shown.map { point ->
            val row = linkedMapOf<String, Any?>("x" to point.x, "name" to point.account.name, "id" to point.account.id)
            for (entry in chartSeries) row[entry.key] = if (entry.key == groupOf(point.account)) point.y else null
            if (point.size != null) row["size"] = point.size
            row
        }
        val columns = buildList {
            add(Column("name", Words.Report.ACCOUNT, ValueUnit.Text))
            if (def.group != ScatterGroup.None) add(Column("group", Words.Report.GROUP, ValueUnit.Text))
            add(Column("x", Words.metricLabel(def.x), Query.metricUnit(def.x)))
            add(Column("y", Words.metricLabel(def.y), Query.metricUnit(def.y)))
            def.size?.let { add(Column("size", Words.metricLabel(it), Query.metricUnit(it))) }
        }
        return Result(
            measure = Words.metricLabel(def.y),
            view = View.Scatter(
                data = data,
                series = chartSeries,
                xLabel = Words.metricLabel(def.x),
                yLabel = Words.metricLabel(def.y),
                sizeLabel = def.size?.let(Words::metricLabel),
                xUnit = Query.metricUnit(def.x),
                yUnit = Query.metricUnit(def.y),
                sizeUnit = def.size?.let(Query::metricUnit),
            ),
            table = Table(
                columns = columns,
                rows = points.map { point ->
                    Row(
                        id = point.account.id,
                        accountId = point.account.id,
                        cells = linkedMapOf(
                            "name" to point.account.name,
                            "group" to (chartSeries.firstOrNull { it.key == groupOf(point.account) }?.label ?: ""),
                            "x" to point.x,
                            "y" to point.y,
                            "size" to point.size,
                        ),
                    )
                },
            ),
            headlines = listOf(
                Headline(Words.Report.CORRELATION, r, ValueUnit.Decimal),
                Headline(Words.Report.ACCOUNTS, points.size.toDouble(), ValueUnit.Count),
            ),
            empty = points.isEmpty(),
            notes = if (stride > 1) listOf(Words.Report.sampled(shown.size, points.size)) else emptyList(),
            range = range,
        )
    }

    /** One axis of a profile for a set of accounts: a share from 0 to 1, or null over nobody. */
    private fun axisValue(context: Context, axis: AxisKey, accounts: List<Account>): Double? {
        val data = context.data
        val events = data.events
        if (accounts.isEmpty()) return null
        var counted = accounts.size
        var yes = 0
        for (account in accounts) {
            val own = data.byAccount[account.index]
            when (axis) {
                AxisKey.Activated -> if (account.activatedMinute != null) yes += 1
                AxisKey.Paying -> if (account.mrr > 0) yes += 1
                AxisKey.Handheld -> if (account.device != 0) yes += 1
                AxisKey.MultiFeature -> {
                    var used = 0
                    for (index in own) if (events.feature[index] >= 0) used = used or (1 shl events.feature[index])
                    if (Integer.bitCount(used) >= 3) yes += 1
                }
                AxisKey.WeeklyActive -> {
                    val from = (data.lastDay - 6) * DAY_MINUTES - context.workspace.zoneOffset
                    if (own.any { events.type[it] == EventType.FEATURE && events.t[it] >= from }) yes += 1
                }
                AxisKey.Retained -> {
                    val from = account.signupMinute + 28 * DAY_MINUTES
                    val to = from + 7 * DAY_MINUTES
                    if (to > (data.lastDay + 1) * DAY_MINUTES) {
                        counted -= 1
                    } else if (own.any { events.type[it] == EventType.FEATURE && events.t[it] >= from && events.t[it] < to }) {
                        yes += 1
                    }
                }
            }
        }
        return if (counted == 0) null else yes.toDouble() / counted
    }

    private fun runProfile(def: ProfileDef, context: RunContext): Result {
        val range = Time.resolveRange(def.range, context.data.lastDay)
        val kept = Query.accountsIn(context, scopeOf(def, range))
        class Grouped(val key: String, val label: String, val accounts: List<Account>)
        val groups = ArrayList<Grouped>()
        for (key in def.groups.take(3)) {
            when (val by = def.by) {
                ProfileBy.Segment -> {
                    val segment = context.segments.firstOrNull { it.id == key } ?: continue
                    val members = Query.segmentAccounts(context, key) ?: continue
                    groups.add(Grouped(key, segment.name, kept.filter { members.get(it.index) }))
                }
                is ProfileBy.Of -> {
                    if (by.dim == Dim.Feature) continue
                    val index = Query.indexOfKey(by.dim, key)
                    if (index < 0) continue
                    groups.add(Grouped(key, Query.dimValues(by.dim)[index].label, kept.filter { groupIndex(by.dim, it) == index }))
                }
            }
        }
        val axes = def.axes.map { AxisLabel(it.value, Words.Report.axis(it)) }
        val data: List<ChartRow> = def.axes.map { axis ->
            LinkedHashMap<String, Any?>().apply { for (group in groups) put(group.key, axisValue(context, axis, group.accounts)) }
        }
        return Result(
            measure = Words.Report.SHARE_OF_ACCOUNTS,
            view = View.Radar(data, groups.map { ChartSeries(it.key, it.label) }, axes),
            table = Table(
                columns = listOf(Column("axis", Words.Report.AXIS, ValueUnit.Text)) +
                    groups.map { Column(it.key, it.label, ValueUnit.Percent) },
                rows = axes.mapIndexed { index, axis ->
                    Row(id = axis.key, cells = linkedMapOf<String, Any?>("axis" to axis.label) + data[index])
                } + Row(
                    id = "size",
                    cells = linkedMapOf<String, Any?>("axis" to Words.Report.ACCOUNTS, "unit" to ValueUnit.Count.value) +
                        groups.associate { it.key to it.accounts.size.toDouble() },
                ),
            ),
            headlines = groups.map { Headline(it.label, it.accounts.size.toDouble(), ValueUnit.Count) },
            empty = groups.all { it.accounts.isEmpty() },
            notes = emptyList(),
            range = range,
        )
    }

    /** Runs a definition. The caller checks `fault` first. */
    fun run(def: ReportDef, context: RunContext): Result = when (def) {
        is TrendDef -> runTrend(def, context)
        is FunnelDef -> runFunnel(def, context)
        is RetentionDef -> runRetention(def, context)
        is BreakdownDef -> runBreakdown(def, context)
        is DistributionDef -> runDistribution(def, context)
        is ScatterDef -> runScatter(def, context)
        is ProfileDef -> runProfile(def, context)
    }

    /** The unit of one cell. A row that holds one kind of number names its own unit in `unit`. */
    fun unitOf(row: Row, column: Column): ValueUnit {
        val own = row.cells["unit"] as? String
        return if (column.unit != ValueUnit.Text && own != null) keyOf<ValueUnit>(own) ?: column.unit else column.unit
    }

    /** A cell as text for a file: a full number with a point, never a formatted one. */
    private fun plain(value: Any?, unit: ValueUnit): String = when {
        value == null -> ""
        value is String -> value
        value !is Double -> value.toString()
        unit == ValueUnit.Percent -> String.format(java.util.Locale.US, "%.1f", value * 100)
        unit == ValueUnit.Count -> value.roundToLong().toString()
        else -> String.format(java.util.Locale.US, "%.2f", value)
    }

    /** A table as text, one row a line: tab-separated to paste into a sheet, or comma-separated. */
    fun tableText(table: Table, separator: Char): String {
        fun quote(text: String) =
            if (separator == ',' && text.any { it == '"' || it == ',' || it == '\n' }) "\"${text.replace("\"", "\"\"")}\"" else text
        val header = table.columns.map { quote(if (it.unit == ValueUnit.Percent) "${it.header} (%)" else it.header) }
        val lines = table.rows.map { row ->
            table.columns.joinToString(separator.toString()) { quote(plain(row.cells[it.key], unitOf(row, it))) }
        }
        return (listOf(header.joinToString(separator.toString())) + lines).joinToString("\n")
    }

    private fun rangeText(range: RangeChoice): String = when (range) {
        is RangeChoice.Of -> Words.presetLabel(range.preset).lowercase()
        is RangeChoice.Dates -> "${range.start} to ${range.end}"
    }

    /** A definition as text a person can read and paste into a message: what is measured, over what, for whom. */
    fun describe(def: ReportDef, segments: List<Segment>): String {
        val lines = ArrayList<String>()
        fun label(dim: Dim?) = dim?.let { Words.dimLabel(it).lowercase() }
        fun measureText(key: String) = Query.measureOf(key)?.let { Words.measureLabel(it).lowercase() } ?: key
        when (def) {
            is TrendDef -> {
                lines.add("trend of ${measureText(def.measure)}")
                lines.add("  by ${def.grain?.let { Words.grainLabel(it).lowercase() } ?: "a grain that fits the range"}")
                if (def.dim != null) lines.add("  split by ${label(def.dim)}")
                if (def.compare && def.dim == null) lines.add("  against the previous period")
            }
            is FunnelDef -> {
                lines.add("funnel")
                def.steps.forEachIndexed { index, step -> lines.add("  ${index + 1}. ${stepLabel(step).lowercase()}") }
                lines.add("  within ${def.windowDays} days of the first step")
                if (def.dim != null) lines.add("  compared by ${label(def.dim)}")
            }
            is RetentionDef -> {
                lines.add("retention of ${if (def.every == Every.Week) "weekly" else "monthly"} sign-up cohorts")
                lines.add("  ${def.cohorts} cohorts from ${def.from}")
                val feature = def.feature?.let { key -> Catalog.FEATURES.firstOrNull { it.key == key }?.label ?: key } ?: "any feature"
                lines.add("  coming back means using $feature")
            }
            is BreakdownDef -> {
                lines.add("${measureText(def.measure)} by ${label(def.dim)}")
                if (def.display == BreakdownDisplay.Treemap && def.then != null) lines.add("  then by ${label(def.then)}")
                lines.add("  drawn as ${if (def.display == BreakdownDisplay.Treemap) "a treemap" else "bars"}")
            }
            is DistributionDef -> lines.add("distribution of ${Words.metricLabel(def.metric).lowercase()} per account")
            is ScatterDef -> {
                lines.add("${Words.metricLabel(def.y).lowercase()} against ${Words.metricLabel(def.x).lowercase()}, one point an account")
                if (def.size != null) lines.add("  sized by ${Words.metricLabel(def.size).lowercase()}")
                if (def.group != ScatterGroup.None) {
                    lines.add("  grouped by ${if (def.group == ScatterGroup.Device) "main device" else "paying or free"}")
                }
            }
            is ProfileDef -> {
                val by = def.by
                lines.add("profile of ${if (by is ProfileBy.Of) "${label(by.dim)} values" else "segments"}")
                val names = def.groups.map { key ->
                    when (by) {
                        ProfileBy.Segment -> segments.firstOrNull { it.id == key }?.name ?: key
                        is ProfileBy.Of -> Query.dimValues(by.dim).firstOrNull { it.key == key }?.label ?: key
                    }
                }
                lines.add("  groups: ${names.joinToString(", ")}")
                lines.add("  on: ${def.axes.joinToString(", ") { Words.Report.axis(it).lowercase() }}")
            }
        }
        if (def !is RetentionDef) lines.add("over ${rangeText(def.range)}")
        for (filter in def.filters) {
            if (filter.values.isEmpty()) continue
            val values = filter.values.map { key -> Query.dimValues(filter.dim).firstOrNull { it.key == key }?.label ?: key }
            lines.add("where ${label(filter.dim)} is ${values.joinToString(" or ")}")
        }
        if (def.segmentId != null) {
            lines.add("for the segment \"${segments.firstOrNull { it.id == def.segmentId }?.name ?: def.segmentId}\"")
        }
        return lines.joinToString("\n")
    }

    /** A new definition of a kind, with choices that show something at once. */
    fun blank(kind: ReportKind, lastDay: Int): ReportDef {
        val range = RangeChoice.Of(Preset.D90)
        val none = emptyList<Filter>()
        return when (kind) {
            ReportKind.Trend -> TrendDef(range, none, null, "signups", null, null, true, TrendDisplay.Line, true)
            ReportKind.Funnel -> FunnelDef(
                range,
                none,
                null,
                listOf(FunnelStep(StepType.Signup), FunnelStep(StepType.Activate), FunnelStep(StepType.Upgrade)),
                30,
                null,
            )
            ReportKind.Retention -> RetentionDef(
                range,
                none,
                null,
                Every.Month,
                Time.isoOfDay(Time.addMonths(lastDay, -8)).substring(0, 7),
                9,
                null,
            )
            ReportKind.Breakdown -> BreakdownDef(range, none, null, "signups", Dim.Channel, null, BreakdownDisplay.Bars)
            ReportKind.Distribution -> DistributionDef(range, none, null, MetricKey.Uses, null)
            ReportKind.Scatter -> ScatterDef(range, none, null, MetricKey.Seats, MetricKey.Uses, null, ScatterGroup.Paying)
            ReportKind.Profile -> ProfileDef(
                range,
                none,
                null,
                ProfileBy.Of(Dim.Plan),
                listOf("free", "starter", "team"),
                listOf(AxisKey.Activated, AxisKey.MultiFeature, AxisKey.Retained, AxisKey.WeeklyActive, AxisKey.Handheld),
            )
        }
    }
}
