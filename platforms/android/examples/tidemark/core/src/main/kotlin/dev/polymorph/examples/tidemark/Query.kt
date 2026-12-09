// The one place a number is computed. A page asks for a measure over a range, with filters, a
// segment, a grain and a breakdown, and every page asks the same functions, so one filter gives one
// answer everywhere. It is the web's `logic/query.ts`.

package dev.polymorph.examples.tidemark

import java.util.BitSet
import kotlin.math.max

data class Measure(
    val key: MeasureKey,
    val unit: ValueUnit,
    /** The dimensions it can be broken down by. Only a feature use has a feature. */
    val dims: List<Dim>,
    /** Whether a rise is bad news, so a page tones its change the other way. */
    val lowerIsBetter: Boolean,
    /** A balance at the end of a period, not something that happened in it. */
    val stock: Boolean,
)

/** Keeps the events whose value of `dim` is one of `values`. */
data class Filter(val dim: Dim, val values: List<String>)

/** One rule of a segment. `value` is a key of the field's list, or a number written as text. */
data class Rule(val field: RuleField, val op: RuleOp, val value: String)

data class Segment(
    val id: String,
    val name: String,
    val description: String,
    val match: Match,
    val rules: List<Rule>,
)

data class Workspace(
    val weekStart: WeekStart,
    /** Minutes the workspace's zone is ahead of UTC. */
    val zoneOffset: Int,
)

/** What a query reads: the stream, the segments a scope can name, and the workspace's calendar. */
interface Context {
    val data: Dataset
    val segments: List<Segment>
    val workspace: Workspace
}

data class QueryContext(
    override val data: Dataset,
    override val segments: List<Segment>,
    override val workspace: Workspace,
) : Context

/** The days, the filters and the segment a number is read over. */
data class Scope(val range: DayRange, val filters: List<Filter> = emptyList(), val segmentId: String? = null)

/** What one group did in one bucket: enough to state any measure. */
class Cell {
    /** How many events of each type. */
    val counts = IntArray(6)

    /** Revenue moved, in US cents. */
    var money = 0L

    /** The accounts that used a feature. */
    val active = BitSet()

    fun merge(from: Cell) {
        for (index in 0 until 6) counts[index] += from.counts[index]
        money += from.money
        active.or(from.active)
    }
}

data class Group(
    /** The value's key in its dimension, `all` with no breakdown, `other` for the folded rest. */
    val key: String,
    val label: String,
    /** One value a bucket. Null is a bucket with nothing to state, never a zero. */
    val values: List<Double?>,
    /** The measure over the whole range. */
    val total: Double?,
)

data class Series(
    /** Each bucket's first day. */
    val buckets: List<Int>,
    /** The groups, largest total first, with `other` last. */
    val groups: List<Group>,
    val total: Double?,
)

data class Part(
    val key: String,
    val label: String,
    val value: Double?,
    /** The parts of this part, by the second dimension. */
    val parts: List<Part>? = null,
)

object Query {
    const val OTHER = "other"
    const val ALL = "all"

    private val ACCOUNT_DIMS = listOf(Dim.Plan, Dim.Country, Dim.Channel, Dim.Device)
    private val ALL_DIMS = ACCOUNT_DIMS + Dim.Feature

    val MEASURE: Map<MeasureKey, Measure> = mapOf(
        MeasureKey.Signups to Measure(MeasureKey.Signups, ValueUnit.Count, ACCOUNT_DIMS, false, false),
        MeasureKey.Activations to Measure(MeasureKey.Activations, ValueUnit.Count, ACCOUNT_DIMS, false, false),
        MeasureKey.ActivationRate to Measure(MeasureKey.ActivationRate, ValueUnit.Percent, ACCOUNT_DIMS, false, false),
        MeasureKey.ActiveAccounts to Measure(MeasureKey.ActiveAccounts, ValueUnit.Count, ALL_DIMS, false, false),
        MeasureKey.FeatureUses to Measure(MeasureKey.FeatureUses, ValueUnit.Count, ALL_DIMS, false, false),
        MeasureKey.UsesPerActive to Measure(MeasureKey.UsesPerActive, ValueUnit.Decimal, ALL_DIMS, false, false),
        MeasureKey.Upgrades to Measure(MeasureKey.Upgrades, ValueUnit.Count, ACCOUNT_DIMS, false, false),
        MeasureKey.Churned to Measure(MeasureKey.Churned, ValueUnit.Count, ACCOUNT_DIMS, true, false),
        MeasureKey.NetMrr to Measure(MeasureKey.NetMrr, ValueUnit.Money, ACCOUNT_DIMS, false, false),
        MeasureKey.Mrr to Measure(MeasureKey.Mrr, ValueUnit.Money, ACCOUNT_DIMS, false, true),
    )

    fun measure(key: MeasureKey): Measure = MEASURE.getValue(key)

    /** The measure a key names, or null when Tidemark has no such measure. */
    fun measureOf(key: String): MeasureKey? = keyOf<MeasureKey>(key)

    /** The values of a dimension, in the order the data indexes them. */
    fun dimValues(dim: Dim): List<Labelled> = when (dim) {
        Dim.Plan -> Catalog.PLANS
        Dim.Country -> Catalog.COUNTRIES
        Dim.Channel -> Catalog.CHANNELS
        Dim.Device -> Catalog.DEVICES
        Dim.Feature -> Catalog.FEATURES
    }

    fun indexOfKey(dim: Dim, key: String): Int = dimValues(dim).indexOfFirst { it.key == key }

    /** A filter's values as the indexes the data holds. A filter with no value keeps everything. */
    private fun indexSets(filters: List<Filter>): Map<Dim, BooleanArray> {
        val sets = HashMap<Dim, BooleanArray>()
        for (filter in filters) {
            if (filter.values.isEmpty()) continue
            val set = sets.getOrPut(filter.dim) { BooleanArray(dimValues(filter.dim).size + 1) }
            for (key in filter.values) {
                val index = indexOfKey(filter.dim, key)
                // A key the list lacks keeps nothing, as an index of -1 matches no event.
                if (index >= 0) set[index] = true
            }
        }
        return sets
    }

    private fun BooleanArray?.keeps(index: Int): Boolean = this == null || (index in indices && this[index])

    private fun ruleHolds(rule: Rule, account: Account, data: Dataset): Boolean {
        val number = rule.value.trim().let { if (it.isEmpty()) 0.0 else it.toDoubleOrNull() ?: Double.NaN }
        fun compare(actual: Double): Boolean = when (rule.op) {
            RuleOp.AtLeast -> actual >= number
            RuleOp.AtMost -> actual <= number
            RuleOp.Is -> actual == number
            RuleOp.IsNot -> actual != number
        }
        fun among(dim: Dim, actual: Int): Boolean {
            val same = actual == indexOfKey(dim, rule.value)
            return if (rule.op == RuleOp.IsNot) !same else same
        }
        return when (rule.field) {
            RuleField.Plan -> among(Dim.Plan, account.plan)
            RuleField.Country -> among(Dim.Country, account.country)
            RuleField.Channel -> among(Dim.Channel, account.channel)
            RuleField.Device -> among(Dim.Device, account.device)
            RuleField.Feature -> {
                val index = indexOfKey(Dim.Feature, rule.value)
                val used = index >= 0 && data.usedFeature[index].get(account.index)
                if (rule.op == RuleOp.IsNot) !used else used
            }
            RuleField.Seats -> compare(account.seats.toDouble())
            RuleField.Mrr -> compare(account.mrr / 100.0)
            RuleField.Tenure -> compare((data.lastDay - Math.floorDiv(account.signupMinute, DAY_MINUTES)).toDouble())
            RuleField.Activated -> {
                val yes = account.activatedMinute != null
                (rule.value == "yes") == (if (rule.op == RuleOp.IsNot) !yes else yes)
            }
            RuleField.Churned -> (rule.value == "yes") == (if (rule.op == RuleOp.IsNot) !account.churned else account.churned)
        }
    }

    /** The accounts a set of rules holds for, as they stand on the last day of data, by index. */
    fun accountsMatching(data: Dataset, match: Match, rules: List<Rule>): BitSet {
        val found = BitSet(data.accounts.size)
        for (account in data.accounts) {
            val holds = rules.isEmpty() || if (match == Match.All) {
                rules.all { ruleHolds(it, account, data) }
            } else {
                rules.any { ruleHolds(it, account, data) }
            }
            if (holds) found.set(account.index)
        }
        return found
    }

    /** A segment's accounts, or null for no segment. A segment that no longer exists holds nobody. */
    fun segmentAccounts(context: Context, segmentId: String?): BitSet? {
        if (segmentId == null) return null
        val segment = context.segments.firstOrNull { it.id == segmentId } ?: return BitSet()
        val key = "${segment.match.value}:" + segment.rules.joinToString(";") { "${it.field.value},${it.op.value},${it.value}" }
        return context.data.segmentCache.getOrPut(key) { accountsMatching(context.data, segment.match, segment.rules) }
    }

    /** A measure's value for a cell. Null where it has none: a rate over nothing. */
    fun valueOf(measure: MeasureKey, cell: Cell?): Double? {
        fun count(type: Int): Int = cell?.counts?.get(type) ?: 0
        return when (measure) {
            MeasureKey.Signups -> count(EventType.SIGNUP).toDouble()
            MeasureKey.Activations -> count(EventType.ACTIVATE).toDouble()
            MeasureKey.ActivationRate ->
                if (count(EventType.SIGNUP) == 0) null else count(EventType.ACTIVATE).toDouble() / count(EventType.SIGNUP)
            MeasureKey.ActiveAccounts -> (cell?.active?.cardinality() ?: 0).toDouble()
            MeasureKey.FeatureUses -> count(EventType.FEATURE).toDouble()
            MeasureKey.UsesPerActive -> {
                val active = cell?.active?.cardinality() ?: 0
                if (active == 0) null else count(EventType.FEATURE).toDouble() / active
            }
            MeasureKey.Upgrades -> count(EventType.UPGRADE).toDouble()
            MeasureKey.Churned -> count(EventType.CHURN).toDouble()
            MeasureKey.NetMrr, MeasureKey.Mrr -> (cell?.money ?: 0L) / 100.0
        }
    }

    private class Collected {
        /** By bucket's first day, then by group index. With no grain there is one bucket, 0. */
        val cells = HashMap<Int, HashMap<Int, Cell>>()

        /** Each group over the whole range, in the order first met. */
        val groups = LinkedHashMap<Int, Cell>()

        /** Everything over the whole range. */
        val all = Cell()

        /** Revenue before the range, by group, in US cents: where a balance starts. */
        val opening = LinkedHashMap<Int, Long>()
        var openingAll = 0L

        fun cellAt(bucket: Int, group: Int): Cell = cells.getOrPut(bucket) { HashMap() }.getOrPut(group) { Cell() }

        fun groupAt(group: Int): Cell = groups.getOrPut(group) { Cell() }

        /** The groups that have anything, events or an opening balance, in the order first met. */
        fun present(): List<Int> = LinkedHashSet<Int>().apply {
            addAll(groups.keys)
            addAll(opening.keys)
        }.toList()
    }

    private fun groupOf(dim: Dim?, events: Events, index: Int, account: Account): Int = when (dim) {
        null -> 0
        Dim.Plan -> events.plan[index]
        Dim.Country -> account.country
        Dim.Channel -> account.channel
        Dim.Device -> events.device[index]
        Dim.Feature -> events.feature[index]
    }

    /**
     * Reads the events once. Every event in the range that the filters and the segment keep is added
     * to its bucket and group. With `stock`, the events before the range are read too, for the
     * balance the range opens with.
     */
    private fun collect(context: Context, scope: Scope, grain: Grain?, dim: Dim?, stock: Boolean): Collected {
        val data = context.data
        val workspace = context.workspace
        val events = data.events
        val accounts = data.accounts
        val sets = indexSets(scope.filters)
        val segment = segmentAccounts(context, scope.segmentId)
        val plans = sets[Dim.Plan]
        val countries = sets[Dim.Country]
        val channels = sets[Dim.Channel]
        val devices = sets[Dim.Device]
        val features = sets[Dim.Feature]
        val offset = workspace.zoneOffset
        val startMinute = scope.range.start * DAY_MINUTES - offset
        val endMinute = (scope.range.end + 1) * DAY_MINUTES - offset
        val from = if (stock) 0 else events.firstAt(startMinute)
        val to = events.firstAt(endMinute)
        val collected = Collected()

        for (index in from until to) {
            val a = events.a[index]
            if (segment != null && !segment.get(a)) continue
            val account = accounts[a]
            if (!countries.keeps(account.country)) continue
            if (!channels.keeps(account.channel)) continue
            if (!devices.keeps(events.device[index])) continue
            val feature = events.feature[index]
            if (features != null && !features.keeps(feature)) continue
            if (dim == Dim.Feature && feature < 0) continue

            val t = events.t[index]
            val before = t < startMinute
            val day = Time.dayOfMinute(t, offset)
            val bucket = if (grain == null) 0 else Time.bucketOf(day, grain, workspace.weekStart)
            val planKept = plans.keeps(events.plan[index])
            val fromKept = plans.keeps(events.fromPlan[index])

            // Revenue moves between plans: an upgrade takes the old amount from the old plan and gives
            // the new amount to the new one. Grouped or filtered by plan, each plan gets its own leg.
            fun addMoney(group: Int, cents: Long) {
                if (cents == 0L) return
                if (before) {
                    collected.opening[group] = (collected.opening[group] ?: 0L) + cents
                    collected.openingAll += cents
                    return
                }
                collected.cellAt(bucket, group).money += cents
                collected.groupAt(group).money += cents
                collected.all.money += cents
            }
            val amount = events.amount[index].toLong()
            val prev = events.prev[index].toLong()
            if (dim == Dim.Plan || plans != null) {
                if (planKept) addMoney(if (dim == Dim.Plan) events.plan[index] else groupOf(dim, events, index, account), amount + prev)
                if (fromKept) addMoney(if (dim == Dim.Plan) events.fromPlan[index] else groupOf(dim, events, index, account), -prev)
            } else {
                addMoney(groupOf(dim, events, index, account), amount)
            }

            if (before || !planKept) continue
            val group = groupOf(dim, events, index, account)
            val type = events.type[index]
            for (cell in arrayOf(collected.cellAt(bucket, group), collected.groupAt(group), collected.all)) {
                cell.counts[type] += 1
                if (type == EventType.FEATURE) cell.active.set(a)
            }
        }
        return collected
    }

    /** A measure over a range as one number. */
    fun total(context: Context, measure: MeasureKey, scope: Scope): Double? {
        val stock = measure(measure).stock
        val collected = collect(context, scope, null, null, stock)
        val value = valueOf(measure, collected.all)
        return if (stock && value != null) value + collected.openingAll / 100.0 else value
    }

    /** A measure over time: one value a bucket for each group of the breakdown. */
    fun series(
        context: Context,
        scope: Scope,
        measureKey: MeasureKey,
        grain: Grain,
        dim: Dim?,
        keep: Int = 6,
        otherLabel: String = Words.Report.OTHER,
    ): Series {
        val measure = measure(measureKey)
        val by = if (dim != null && dim in measure.dims) dim else null
        val collected = collect(context, scope, grain, by, measure.stock)
        val buckets = Time.bucketsOf(scope.range, grain, context.workspace.weekStart)

        fun state(cells: List<Cell?>, opening: Long): List<Double?> {
            if (!measure.stock) return cells.map { valueOf(measureKey, it) }
            var balance = opening / 100.0
            return cells.map {
                balance += (it?.money ?: 0L) / 100.0
                balance
            }
        }
        fun totalOf(whole: Cell?, opening: Long): Double? {
            val value = valueOf(measureKey, whole)
            return if (measure.stock && value != null) value + opening / 100.0 else value
        }

        val names: List<Labelled>? = by?.let(::dimValues)
        class Ranked(val index: Int, val whole: Cell, val opening: Long, val total: Double?)
        val ranked = collected.present()
            .filter { it >= 0 }
            .map {
                val whole = collected.groups[it]
                val opening = collected.opening[it] ?: 0L
                Ranked(it, whole ?: Cell(), opening, totalOf(whole, opening))
            }
            .sortedByDescending { it.total ?: Double.NEGATIVE_INFINITY }

        val fold = ranked.size > keep + 1
        val kept = if (fold) ranked.take(keep) else ranked
        val folded = if (fold) ranked.drop(keep) else emptyList()
        val result = ArrayList<Group>()
        for (group in kept) {
            val cells = buckets.map { collected.cells[it]?.get(group.index) }
            result.add(
                Group(
                    key = names?.getOrNull(group.index)?.key ?: if (by == null) ALL else group.index.toString(),
                    label = names?.getOrNull(group.index)?.label ?: "",
                    values = state(cells, group.opening),
                    total = group.total,
                ),
            )
        }
        if (folded.isNotEmpty()) {
            val whole = Cell()
            var opening = 0L
            for (group in folded) {
                whole.merge(group.whole)
                opening += group.opening
            }
            val cells = buckets.map { bucket ->
                val cell = Cell()
                for (group in folded) collected.cells[bucket]?.get(group.index)?.let(cell::merge)
                cell
            }
            result.add(Group(OTHER, otherLabel, state(cells, opening), totalOf(whole, opening)))
        }
        if (by == null && result.isEmpty()) {
            result.add(
                Group(ALL, "", state(buckets.map { null }, collected.openingAll), totalOf(null, collected.openingAll)),
            )
        }
        return Series(buckets, result, totalOf(collected.all, collected.openingAll))
    }

    /**
     * A measure over a range, split by one dimension, largest first. With `then`, each part is split
     * again by the second, which reads the events once more for each part.
     */
    fun breakdown(context: Context, measure: MeasureKey, dim: Dim, scope: Scope, then: Dim? = null): List<Part> {
        val stock = measure(measure).stock
        val collected = collect(context, scope, null, dim, stock)
        val names = dimValues(dim)
        val parts = collected.present()
            .filter { it >= 0 }
            .map {
                val value = valueOf(measure, collected.groups[it])
                val opening = (collected.opening[it] ?: 0L) / 100.0
                Part(
                    key = names.getOrNull(it)?.key ?: it.toString(),
                    label = names.getOrNull(it)?.label ?: "",
                    value = if (stock && value != null) value + opening else value,
                )
            }
            .sortedByDescending { it.value ?: Double.NEGATIVE_INFINITY }
        if (then == null || then == dim) return parts
        return parts.map { part ->
            part.copy(
                parts = breakdown(
                    context,
                    measure,
                    then,
                    scope.copy(filters = scope.filters.filter { it.dim != dim } + Filter(dim, listOf(part.key))),
                    null,
                ),
            )
        }
    }

    /** Which events count towards a measure, by type. */
    private fun counted(measure: MeasureKey): IntArray = when (measure) {
        MeasureKey.Signups, MeasureKey.ActivationRate -> intArrayOf(EventType.SIGNUP)
        MeasureKey.Activations -> intArrayOf(EventType.ACTIVATE)
        MeasureKey.ActiveAccounts, MeasureKey.FeatureUses, MeasureKey.UsesPerActive -> intArrayOf(EventType.FEATURE)
        MeasureKey.Upgrades -> intArrayOf(EventType.UPGRADE)
        MeasureKey.Churned -> intArrayOf(EventType.CHURN)
        MeasureKey.NetMrr, MeasureKey.Mrr ->
            intArrayOf(EventType.SIGNUP, EventType.UPGRADE, EventType.DOWNGRADE, EventType.CHURN)
    }

    /**
     * The accounts behind a number, by index: every account with an event in the scope that the
     * measure counts. For a revenue measure that is an event that moved revenue.
     */
    fun accountsBehind(context: Context, measure: MeasureKey, scope: Scope): List<Int> {
        val data = context.data
        val events = data.events
        val sets = indexSets(scope.filters)
        val segment = segmentAccounts(context, scope.segmentId)
        val counted = counted(measure)
        val money = measure(measure).unit == ValueUnit.Money
        val startMinute = scope.range.start * DAY_MINUTES - context.workspace.zoneOffset
        val endMinute = (scope.range.end + 1) * DAY_MINUTES - context.workspace.zoneOffset
        val plans = sets[Dim.Plan]
        val found = LinkedHashSet<Int>()
        for (index in events.firstAt(startMinute) until events.firstAt(endMinute)) {
            if (events.type[index] !in counted) continue
            if (money && events.amount[index] == 0) continue
            val a = events.a[index]
            if (segment != null && !segment.get(a)) continue
            val account = data.accounts[a]
            if (!sets[Dim.Country].keeps(account.country)) continue
            if (!sets[Dim.Channel].keeps(account.channel)) continue
            if (!sets[Dim.Device].keeps(events.device[index])) continue
            val features = sets[Dim.Feature]
            if (features != null && !features.keeps(events.feature[index])) continue
            if (plans != null && !plans.keeps(events.plan[index]) && !(money && plans.keeps(events.fromPlan[index]))) continue
            found.add(a)
        }
        return found.toList()
    }

    /**
     * The accounts a scope's filters and segment keep, read as accounts and not as events: an account
     * is kept by its plan and device as they stand, and by a feature filter when it has used one of
     * the features. Only accounts that had signed up by the end of the range are kept.
     */
    fun accountsIn(context: Context, scope: Scope): List<Account> {
        val data = context.data
        val sets = indexSets(scope.filters)
        val segment = segmentAccounts(context, scope.segmentId)
        val used = data.usedFeature
        val endMinute = (scope.range.end + 1) * DAY_MINUTES - context.workspace.zoneOffset
        val features = sets[Dim.Feature]
        return data.accounts.filter { account ->
            if (account.signupMinute >= endMinute) return@filter false
            if (segment != null && !segment.get(account.index)) return@filter false
            if (!sets[Dim.Plan].keeps(account.plan)) return@filter false
            if (!sets[Dim.Country].keeps(account.country)) return@filter false
            if (!sets[Dim.Channel].keeps(account.channel)) return@filter false
            if (!sets[Dim.Device].keeps(account.device)) return@filter false
            if (features != null) {
                var any = false
                for (feature in features.indices) if (features[feature] && used.getOrNull(feature)?.get(account.index) == true) any = true
                if (!any) return@filter false
            }
            true
        }
    }

    fun metricUnit(metric: MetricKey): ValueUnit = if (metric == MetricKey.Mrr) ValueUnit.Money else ValueUnit.Count

    /**
     * One number about one account over a range. Null where the account has none: an account that
     * never finished setting up has no days to activate, and one that used nothing in the range has
     * no uses, active days or features.
     */
    fun metricOf(context: Context, metric: MetricKey, account: Account, range: DayRange): Double? {
        val data = context.data
        val offset = context.workspace.zoneOffset
        return when (metric) {
            MetricKey.Seats -> account.seats.toDouble()
            MetricKey.Mrr -> account.mrr / 100.0
            MetricKey.Tenure -> max(0, range.end - Time.dayOfMinute(account.signupMinute, offset)).toDouble()
            MetricKey.DaysToActivate -> account.activatedMinute?.let {
                (Time.dayOfMinute(it, offset) - Time.dayOfMinute(account.signupMinute, offset)).toDouble()
            }
            else -> {
                val events = data.events
                var uses = 0
                val days = HashSet<Int>()
                var features = 0
                for (index in data.byAccount[account.index]) {
                    if (events.type[index] != EventType.FEATURE) continue
                    val day = Time.dayOfMinute(events.t[index], offset)
                    if (day < range.start || day > range.end) continue
                    uses += 1
                    days.add(day)
                    features = features or (1 shl events.feature[index])
                }
                // An account that did nothing in the range has no value: it is not a reading of zero
                // use, and most accounts are quiet in any one range, so counting them would bury the rest.
                when {
                    uses == 0 -> null
                    metric == MetricKey.Uses -> uses.toDouble()
                    metric == MetricKey.ActiveDays -> days.size.toDouble()
                    else -> Integer.bitCount(features).toDouble()
                }
            }
        }
    }
}
