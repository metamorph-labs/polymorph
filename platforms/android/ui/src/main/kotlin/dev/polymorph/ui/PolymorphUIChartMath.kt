// The chart engine's arithmetic, in Kotlin (`docs/charts.md`, `docs/native.md`
// "Charts"): what `packages/engine/src/charts/` computes and the d3 arithmetic
// under it, ported once so a chart on Android shows the web's numbers. It holds
// no Compose: every function is of data and a measured box, in dp, as the
// engine's are of data and a box in CSS pixels.
//
// - d3-array's `ticks`, `tickIncrement`, `tickStep`, `nice` and `bin` with
//   Sturges' rule; d3-scale's linear, band, sqrt and time scales with `nice`;
//   d3-time's intervals, which a time axis ticks on.
// - The engine's `scales.ts`, `series.ts` (`resolveSeries`, `emphasised`,
//   `stackSegments` over d3-shape's stack offsets, `divergingArms`),
//   `geometry.ts`, `cartesian.ts`, `annotations.ts`, `readout.ts`,
//   `reading.ts`, `paths.ts` (d3-shape's linear, monotone-x and step-after
//   curves and its arc, with corners and pad) and `polar.ts`.
//
// A time is the engine's epoch milliseconds, read in the civil calendar with
// no time zone: a date-only string is that date's midnight, and a timestamp
// with an offset is read at its instant, as Material's date pickers read a
// date. The engine reads both in the device's zone, so a time axis's ticks and
// labels agree with the web's wherever the device's zone is UTC, and elsewhere
// differ only for a timestamp near midnight. JavaScript's `Math.round` rounds
// a half up, where Kotlin's `round` rounds it to even, so `jsRound` is used
// wherever the engine rounds.
//
// `src/test/fixtures/chart-vectors.json`, written from the engine by
// `node packages/native/bin/chart-vectors.js`, holds this file to the web's
// numbers (`ChartMathTest`); `packages/native/src/chart-vectors.test.ts` holds
// the file to the engine.

package dev.polymorph.ui

import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.acos
import kotlin.math.asin
import kotlin.math.atan2
import kotlin.math.ceil
import kotlin.math.cos
import kotlin.math.floor
import kotlin.math.ln
import kotlin.math.log10
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.sin
import kotlin.math.sqrt

/* Rows -------------------------------------------------------------------- */

/** A chart row, the web's `ChartDatum`: each field a cell, `null` a gap. */
internal typealias PMChartRow = Map<String, PMChartValue?>

/** The measure at `key`; null for text, a gap and a value that is not finite, which is never a zero. */
internal fun PMChartRow.measure(key: String): Double? =
    (this[key] as? PMChartValue.Number)?.value?.takeIf { it.isFinite() }

/** The text at `key`; null for a number and a gap. */
internal fun PMChartRow.text(key: String): String? = (this[key] as? PMChartValue.Text)?.value

/** A cell as JavaScript's `String(value)` writes it: text as it is, a number in its shortest form. */
internal val PMChartValue.written: String
    get() = when (this) {
        is PMChartValue.Text -> value
        is PMChartValue.Number -> PMChartMath.js(value)
    }

/** A plot as measured: its width and height in dp. */
internal data class PMChartBox(val width: Double, val height: Double)

/**
 * A box for what a chart says rather than where it draws it: a time axis's
 * words follow its ticks' step and a grid's its cells' values, neither its
 * size, so a member reads its words at this box before it is measured.
 */
internal val PMChartUnitBox = PMChartBox(1.0, 1.0)

/** One tick of an axis: its place along the axis, its label, and the end its label is anchored at. */
internal data class PMChartAxisTick(val key: String, val at: Double, val label: String, val align: PMChartAlign? = null)

/** Which end of a tick a label is anchored at, when centred it would leave the plot. */
internal enum class PMChartAlign { Start, End }

/**
 * What prints a value: the locale's numbers and dates, and the catalog's
 * quarter (the engine's `formatValue`). The Compose side implements it
 * (`PMChartText`); a test implements it as the web prints in `en-US`.
 */
internal interface PMChartFormat {
    /** A number by a format: empty for one that is not finite. */
    fun number(value: Double, format: PMValueFormat?): String

    /** A date at a granularity, from epoch milliseconds. */
    fun date(time: Double, granularity: PMDateGranularity): String

    /** A cell: a number by `format`, text as written or as a date when the style is `date`, a gap empty. */
    fun value(cell: PMChartValue?, format: PMValueFormat?): String = when (cell) {
        null -> ""
        is PMChartValue.Number -> number(cell.value, format)
        is PMChartValue.Text -> if (format?.style == PMValueFormatStyle.Date) {
            PMChartTime.parse(cell.value)?.let { date(it, format.granularity ?: PMDateGranularity.Day) } ?: cell.value
        } else {
            cell.value
        }
    }
}

/* Numbers ------------------------------------------------------------------ */

internal object PMChartMath {
    private val e10 = sqrt(50.0)
    private val e5 = sqrt(10.0)
    private val e2 = sqrt(2.0)

    /** The engine's default tick count for a value axis (`DEFAULT_VALUE_TICKS`). */
    const val DEFAULT_VALUE_TICKS = 5.0

    /** JavaScript's `Math.round`: to the nearest integer, a half towards positive infinity. */
    fun jsRound(value: Double): Double {
        if (!value.isFinite()) return value
        val down = floor(value)
        return if (value - down >= HALF) down + 1 else down
    }

    /** JavaScript's `String(number)`: an integer without a point, a fraction in its shortest form. */
    fun js(value: Double): String {
        if (value.isNaN()) return "NaN"
        if (value.isInfinite()) return if (value > 0) "Infinity" else "-Infinity"
        if (value == floor(value) && abs(value) < LONG_EXACT) return value.toLong().toString()
        val written = value.toString()
        val e = written.indexOfFirst { it == 'E' || it == 'e' }
        if (e < 0) return written
        val mantissa = written.substring(0, e).removeSuffix(".0")
        val exponent = written.substring(e + 1).toInt()
        return "${mantissa}e${if (exponent >= 0) "+" else "-"}${abs(exponent)}"
    }

    /** Two texts as one key, as `JSON.stringify([first, second])` writes them (`grid.ts`'s `pairKey`). */
    fun pairKey(first: String, second: String): String = "[" + quoted(first) + "," + quoted(second) + "]"

    /** A text as JSON writes it: in double quotes, with a quote, a backslash and a control character escaped. */
    private fun quoted(text: String): String = buildString {
        append('"')
        for (c in text) {
            val short = JSON_ESCAPES[c]
            when {
                short != null -> append('\\').append(short)
                c < ' ' -> append('\\').append('u').append(c.code.toString(16).padStart(4, '0'))
                else -> append(c)
            }
        }
        append('"')
    }

    /** The characters JSON writes as a backslash and one character, by that character. */
    private val JSON_ESCAPES = mapOf('"' to '"', '\\' to '\\', '\n' to 'n', '\r' to 'r', '\t' to 't', '\b' to 'b', '\u000C' to 'f')

    private data class Spec(val i1: Double, val i2: Double, val increment: Double)

    private fun spec(start: Double, stop: Double, count: Double): Spec {
        val step = (stop - start) / max(0.0, count)
        val power = floor(log10(step))
        val error = step / 10.0.pow(power)
        val factor = if (error >= e10) 10.0 else if (error >= e5) 5.0 else if (error >= e2) 2.0 else 1.0
        var i1: Double
        var i2: Double
        var increment: Double
        if (power < 0) {
            increment = 10.0.pow(-power) / factor
            i1 = jsRound(start * increment)
            i2 = jsRound(stop * increment)
            if (i1 / increment < start) ++i1
            if (i2 / increment > stop) --i2
            increment = -increment
        } else {
            increment = 10.0.pow(power) * factor
            i1 = jsRound(start / increment)
            i2 = jsRound(stop / increment)
            if (i1 * increment < start) ++i1
            if (i2 * increment > stop) --i2
        }
        if (i2 < i1 && count >= HALF && count < 2) return spec(start, stop, count * 2)
        return Spec(i1, i2, increment)
    }

    /** d3's `ticks`: about `count` clean values from `start` to `stop`. */
    fun ticks(start: Double, stop: Double, count: Double): List<Double> {
        if (!(count > 0)) return emptyList()
        if (start == stop) return listOf(start)
        val reverse = stop < start
        val (i1, i2, increment) = if (reverse) spec(stop, start, count) else spec(start, stop, count)
        if (!(i2 >= i1)) return emptyList()
        val n = (i2 - i1 + 1).toInt()
        return List(n) { i ->
            if (reverse) {
                if (increment < 0) (i2 - i) / -increment else (i2 - i) * increment
            } else {
                if (increment < 0) (i1 + i) / -increment else (i1 + i) * increment
            }
        }
    }

    /** d3's `tickIncrement`: the step between ticks, negative for a step under one. */
    fun tickIncrement(start: Double, stop: Double, count: Double): Double = spec(start, stop, count).increment

    /** d3's `tickStep`: the step between ticks, as a step. */
    fun tickStep(start: Double, stop: Double, count: Double): Double {
        val reverse = stop < start
        val increment = if (reverse) tickIncrement(stop, start, count) else tickIncrement(start, stop, count)
        return (if (reverse) -1.0 else 1.0) * (if (increment < 0) 1 / -increment else increment)
    }

    /** d3-array's `nice`: the domain widened to clean ends. */
    fun nice(start: Double, stop: Double, count: Double): Pair<Double, Double> {
        var low = start
        var high = stop
        var previous: Double? = null
        while (true) {
            val step = tickIncrement(low, high, count)
            if (step == previous || step == 0.0 || !step.isFinite()) return low to high
            if (step > 0) {
                low = floor(low / step) * step
                high = ceil(high / step) * step
            } else if (step < 0) {
                low = ceil(low * step) / step
                high = floor(high * step) / step
            }
            previous = step
        }
    }

    /**
     * A linear scale's `nice(count)`: as `nice`, but at most ten rounds, and
     * the domain is changed only once the step settles.
     */
    fun linearNice(domain: Pair<Double, Double>, count: Double): Pair<Double, Double> {
        val reversed = domain.second < domain.first
        var start = if (reversed) domain.second else domain.first
        var stop = if (reversed) domain.first else domain.second
        var previous: Double? = null
        repeat(LINEAR_NICE_ROUNDS) {
            val step = tickIncrement(start, stop, count)
            when {
                step == previous -> return if (reversed) stop to start else start to stop
                step > 0 -> {
                    start = floor(start / step) * step
                    stop = ceil(stop / step) * step
                }
                step < 0 -> {
                    start = ceil(start * step) / step
                    stop = floor(stop * step) / step
                }
                else -> return domain
            }
            previous = step
        }
        return domain
    }

    /** d3's two-point interpolation of a continuous scale, `range` over `domain`. */
    fun interpolate(value: Double, domain: Pair<Double, Double>, range: Pair<Double, Double>): Double {
        val (d0, d1) = domain
        val (r0, r1) = range
        val (a, b, from, to) = if (d1 < d0) Quad(d1, d0, r1, r0) else Quad(d0, d1, r0, r1)
        val span = b - a
        val t = if (span != 0.0) (value - a) / span else if (span.isNaN()) Double.NaN else HALF
        return from * (1 - t) + to * t
    }

    private data class Quad(val a: Double, val b: Double, val c: Double, val d: Double)

    /** The least and greatest of `values`, or null for none. */
    fun extent(values: List<Double>): Pair<Double, Double>? =
        if (values.isEmpty()) null else (values.min() to values.max())

    const val HALF = 0.5
    private const val LINEAR_NICE_ROUNDS = 10
    private const val LONG_EXACT = 1e15
}

/* Times -------------------------------------------------------------------- */

/** ISO-8601 values on a time axis, as epoch milliseconds in the civil calendar. */
internal object PMChartTime {
    const val SECOND = 1_000.0
    const val MINUTE = SECOND * 60
    const val HOUR = MINUTE * 60
    const val DAY = HOUR * 24
    const val WEEK = DAY * 7
    const val MONTH = DAY * 30
    const val YEAR = DAY * 365

    private val dateOnly = Regex("""^(\d{4})-(\d{2})-(\d{2})$""")
    private val stamp = Regex(
        """^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?(Z|[+-]\d{2}:?\d{2})?$""",
    )

    /** An ISO string as epoch milliseconds; null for one that is not a date. */
    fun parse(text: String): Double? {
        dateOnly.matchEntire(text)?.let { match ->
            val (year, month, day) = match.destructured
            return civil(year.toInt(), month.toInt(), day.toInt()) ?: return null
        }
        val match = stamp.matchEntire(text) ?: return null
        val groups = match.groupValues
        val midnight = civil(groups[1].toInt(), groups[2].toInt(), groups[3].toInt()) ?: return null
        val hour = groups[4].toInt()
        val minute = groups[5].toInt()
        val second = groups[6].ifEmpty { "0" }.toInt()
        val fraction = groups[7].padEnd(3, '0').take(3).ifEmpty { "0" }.toInt()
        if (hour > 23 || minute > 59 || second > 59) return null
        val offset = groups[8].let { zone ->
            if (zone.isEmpty() || zone == "Z") {
                0.0
            } else {
                val digits = zone.drop(1).replace(":", "")
                val minutes = digits.take(2).toInt() * 60 + digits.drop(2).toInt()
                (if (zone[0] == '-') -1 else 1) * minutes * MINUTE
            }
        }
        return midnight + hour * HOUR + minute * MINUTE + second * SECOND + fraction - offset
    }

    /** Midnight of a civil date, or null for a date the calendar does not hold. */
    private fun civil(year: Int, month: Int, day: Int): Double? {
        if (month !in 1..12 || day < 1 || day > PMDates.daysIn(year, month)) return null
        return PMDates.epochDay(year, month, day) * DAY
    }

    /** The calendar fields of a time: year, month 0–11, day 1–31, weekday 0 (Sunday)–6, and the time of day. */
    data class Fields(val year: Int, val month: Int, val day: Int, val weekday: Int, val ofDay: Double)

    fun fields(time: Double): Fields {
        val days = floor(time / DAY)
        val date = PMDates.fromEpochDay(days.toLong())
        val weekday = (((days.toLong() + THURSDAY) % 7 + 7) % 7).toInt()
        return Fields(date.year.toInt(), date.month.toInt() - 1, date.day.toInt(), weekday, time - days * DAY)
    }

    /** Midnight of a date given as year and a month index that may run past either end of the year. */
    fun date(year: Int, month: Int, day: Int): Double {
        val shifted = year + month.floorDiv(12)
        val index = month.mod(12)
        return PMDates.epochDay(shifted, index + 1, 1) * DAY + (day - 1) * DAY
    }

    /** The granularity a tick step implies (`granularityFor`): each threshold sits below its unit's length. */
    fun granularity(step: Double): PMDateGranularity = when {
        step >= GRANULARITY_YEAR * DAY -> PMDateGranularity.Year
        step >= GRANULARITY_QUARTER * DAY -> PMDateGranularity.Quarter
        step >= GRANULARITY_MONTH * DAY -> PMDateGranularity.Month
        step >= GRANULARITY_WEEK * DAY -> PMDateGranularity.Week
        else -> PMDateGranularity.Day
    }

    /** The quarter a time falls in, 1 to 4. */
    fun quarter(time: Double): Int = fields(time).month / 3 + 1

    private const val THURSDAY = 4L
    private const val GRANULARITY_YEAR = 300
    private const val GRANULARITY_QUARTER = 80
    private const val GRANULARITY_MONTH = 27
    private const val GRANULARITY_WEEK = 6
}

/**
 * A d3-time interval over the civil calendar: where a unit starts (`floor`),
 * the time a number of units later (`offset`), and the field `every` filters
 * on. `every`, `range` and `ceil` are d3's.
 */
internal open class PMTimeInterval(
    private val floorOf: (Double) -> Double,
    private val offsetOf: (Double, Int) -> Double,
    private val field: ((Double) -> Int)? = null,
    private val counted: ((Double, Double) -> Double)? = null,
) {
    open fun floor(time: Double): Double = floorOf(time)

    open fun offset(time: Double, step: Int): Double = offsetOf(time, step)

    fun ceil(time: Double): Double = floor(offset(floor(time - 1), 1))

    /** Every unit from `start`, rounded up, to before `stop` (`interval.range`). */
    fun range(start: Double, stop: Double): List<Double> {
        val values = mutableListOf<Double>()
        var at = ceil(start)
        if (!(at < stop)) return values
        var previous: Double
        do {
            previous = at
            values += previous
            at = floor(offset(at, 1))
        } while (previous < at && at < stop)
        return values
    }

    /** The units whose field is a multiple of `step` (`interval.every`); null for no such step. */
    open fun every(step: Double): PMTimeInterval? {
        val whole = kotlin.math.floor(step)
        if (!whole.isFinite() || !(whole > 0)) return null
        if (!(whole > 1)) return this
        val k = whole.toInt()
        val test: (Double) -> Boolean = field?.let { read -> { time -> read(time) % k == 0 } }
            ?: { time -> kotlin.math.floor(count(0.0, time)) % k == 0.0 }
        return Filtered(this, test)
    }

    /** Whole units from `start` to `end` (`interval.count`). */
    fun count(start: Double, end: Double): Double = counted!!(floor(start), floor(end))

    private class Filtered(private val base: PMTimeInterval, private val test: (Double) -> Boolean) :
        PMTimeInterval({ it }, { time, _ -> time }) {
        override fun floor(time: Double): Double {
            var at = base.floor(time)
            while (!test(at)) at = base.floor(at - 1)
            return at
        }

        override fun offset(time: Double, step: Int): Double {
            var at = time
            if (step < 0) {
                repeat(-step) {
                    do at = base.offset(at, -1) while (!test(at))
                }
            } else {
                repeat(step) {
                    do at = base.offset(at, 1) while (!test(at))
                }
            }
            return at
        }

        override fun every(step: Double): PMTimeInterval? = null
    }

    companion object {
        private val T = PMChartTime

        val millisecond = object : PMTimeInterval({ it }, { time, step -> time + step }, counted = { a, b -> b - a }) {
            override fun every(step: Double): PMTimeInterval? {
                val k = kotlin.math.floor(step)
                if (!k.isFinite() || !(k > 0)) return null
                if (!(k > 1)) return this
                return PMTimeInterval({ kotlin.math.floor(it / k) * k }, { time, n -> time + n * k }, counted = { a, b -> (b - a) / k })
            }
        }

        val second = PMTimeInterval(
            { time -> time - (((time % T.SECOND) + T.SECOND) % T.SECOND) },
            { time, step -> time + step * T.SECOND },
            field = { time -> (T.fields(time).ofDay / T.SECOND).toInt() % 60 },
            counted = { a, b -> (b - a) / T.SECOND },
        )

        val minute = PMTimeInterval(
            { time -> time - (((time % T.MINUTE) + T.MINUTE) % T.MINUTE) },
            { time, step -> time + step * T.MINUTE },
            field = { time -> (T.fields(time).ofDay / T.MINUTE).toInt() % 60 },
            counted = { a, b -> (b - a) / T.MINUTE },
        )

        val hour = PMTimeInterval(
            { time -> time - (((time % T.HOUR) + T.HOUR) % T.HOUR) },
            { time, step -> time + step * T.HOUR },
            field = { time -> (T.fields(time).ofDay / T.HOUR).toInt() },
            counted = { a, b -> (b - a) / T.HOUR },
        )

        val day = PMTimeInterval(
            { time -> kotlin.math.floor(time / T.DAY) * T.DAY },
            { time, step -> time + step * T.DAY },
            field = { time -> T.fields(time).day - 1 },
            counted = { a, b -> (b - a) / T.DAY },
        )

        /** Weeks from Sunday, as d3's `timeSunday`. */
        val week = PMTimeInterval(
            { time ->
                val midnight = kotlin.math.floor(time / T.DAY) * T.DAY
                midnight - T.fields(midnight).weekday * T.DAY
            },
            { time, step -> time + step * T.WEEK },
            counted = { a, b -> (b - a) / T.WEEK },
        )

        val month = PMTimeInterval(
            { time -> T.fields(time).let { T.date(it.year, it.month, 1) } },
            { time, step -> T.fields(time).let { T.date(it.year, it.month + step, it.day) + it.ofDay } },
            field = { time -> T.fields(time).month },
            counted = { a, b ->
                val from = T.fields(a)
                val to = T.fields(b)
                (to.month - from.month + (to.year - from.year) * 12).toDouble()
            },
        )

        val year = object : PMTimeInterval(
            { time -> T.date(T.fields(time).year, 0, 1) },
            { time, step -> T.fields(time).let { T.date(it.year + step, it.month, it.day) + it.ofDay } },
            field = { time -> T.fields(time).year },
            counted = { a, b -> (T.fields(b).year - T.fields(a).year).toDouble() },
        ) {
            override fun every(step: Double): PMTimeInterval? {
                val k = kotlin.math.floor(step)
                if (!k.isFinite() || !(k > 0)) return null
                val n = k.toInt()
                return PMTimeInterval(
                    { time -> T.date(T.fields(time).year.floorDiv(n) * n, 0, 1) },
                    { time, step2 -> T.fields(time).let { T.date(it.year + step2 * n, it.month, it.day) + it.ofDay } },
                )
            }
        }

        private class Tier(val interval: PMTimeInterval, val step: Int, val duration: Double)

        private val tiers = listOf(
            Tier(second, 1, T.SECOND), Tier(second, 5, 5 * T.SECOND), Tier(second, 15, 15 * T.SECOND),
            Tier(second, 30, 30 * T.SECOND), Tier(minute, 1, T.MINUTE), Tier(minute, 5, 5 * T.MINUTE),
            Tier(minute, 15, 15 * T.MINUTE), Tier(minute, 30, 30 * T.MINUTE), Tier(hour, 1, T.HOUR),
            Tier(hour, 3, 3 * T.HOUR), Tier(hour, 6, 6 * T.HOUR), Tier(hour, 12, 12 * T.HOUR),
            Tier(day, 1, T.DAY), Tier(day, 2, 2 * T.DAY), Tier(week, 1, T.WEEK),
            Tier(month, 1, T.MONTH), Tier(month, 3, 3 * T.MONTH), Tier(year, 1, T.YEAR),
        )

        /** d3-time's `timeTickInterval`: the interval about `count` ticks from `start` to `stop` fall on. */
        fun tickInterval(start: Double, stop: Double, count: Double): PMTimeInterval? {
            val target = abs(stop - start) / count
            val i = tiers.indexOfFirst { it.duration > target }.let { if (it < 0) tiers.size else it }
            if (i == tiers.size) return year.every(PMChartMath.tickStep(start / T.YEAR, stop / T.YEAR, count))
            if (i == 0) return millisecond.every(max(PMChartMath.tickStep(start, stop, count), 1.0))
            val tier = if (target / tiers[i - 1].duration < tiers[i].duration / target) tiers[i - 1] else tiers[i]
            return tier.interval.every(tier.step.toDouble())
        }

        /** d3-time's `timeTicks`. */
        fun ticks(start: Double, stop: Double, count: Double): List<Double> {
            val reverse = stop < start
            val (low, high) = if (reverse) stop to start else start to stop
            val interval = tickInterval(low, high, count)
            val values = interval?.range(low, high + 1) ?: emptyList()
            return if (reverse) values.reversed() else values
        }
    }
}

/* Scales ------------------------------------------------------------------- */

/** A category axis (`BandScale`): each band's start and centre, its width, and the band under a position. */
internal class PMBandScale(val domain: List<String>, width: Double) {
    val step: Double
    val bandwidth: Double
    private val starts: List<Double>
    private val index = domain.withIndex().associate { it.value to it.index }

    init {
        val stop = max(0.0, width)
        val n = domain.size
        step = stop / max(1.0, n - PADDING_INNER + PADDING_OUTER * 2)
        val first = (stop - step * (n - PADDING_INNER)) * ALIGN
        bandwidth = step * (1 - PADDING_INNER)
        starts = List(n) { first + step * it }
    }

    fun start(value: String): Double? = index[value]?.let { starts[it] }

    fun center(value: String): Double? = start(value)?.let { it + bandwidth / 2 }

    /** The category under a position, for hit testing. */
    fun at(px: Double): String? {
        if (domain.isEmpty() || step == 0.0) return null
        val i = floor((px - PADDING_OUTER * step) / step).toInt()
        return domain[min(domain.size - 1, max(0, i))]
    }

    companion object {
        /**
         * The share of a band the mark leaves empty, and the outer padding
         * (`BAND_PADDING_INNER`, `BAND_PADDING_OUTER`). The inner is the recipe's
         * `chartBandPadding`, which Kotlin holds as a `Float`; the engine's
         * arithmetic is in doubles, so the number is the engine's own.
         */
        const val PADDING_INNER = 0.2
        const val PADDING_OUTER = 0.1
        private const val ALIGN = 0.5
    }
}

/** A continuous axis (`ContinuousScale`): its nice'd domain, its ticks and the step between them. */
internal class PMContinuousScale(
    val time: Boolean,
    val domain: Pair<Double, Double>,
    val range: Pair<Double, Double>,
    val ticks: List<Double>,
) {
    val step: Double = if (ticks.size > 1) ticks[1] - ticks[0] else domain.second - domain.first

    fun at(value: Double): Double = PMChartMath.interpolate(value, domain, range)

    fun invert(px: Double): Double = PMChartMath.interpolate(px, range, domain)
}

internal object PMChartScales {
    /** `continuousScale`: a linear or time scale, nice'd to about `count` ticks. */
    fun continuous(time: Boolean, domain: Pair<Double, Double>, range: Pair<Double, Double>, count: Double = PMChartMath.DEFAULT_VALUE_TICKS): PMContinuousScale {
        if (time) {
            val interval = PMTimeInterval.tickInterval(domain.first, domain.second, count)
            val nice = if (interval == null) {
                domain
            } else {
                val reversed = domain.second < domain.first
                val low = if (reversed) domain.second else domain.first
                val high = if (reversed) domain.first else domain.second
                val (a, b) = interval.floor(low) to interval.ceil(high)
                if (reversed) b to a else a to b
            }
            return PMContinuousScale(true, nice, range, PMTimeInterval.ticks(nice.first, nice.second, count))
        }
        val nice = PMChartMath.linearNice(domain, count)
        return PMContinuousScale(false, nice, range, PMChartMath.ticks(nice.first, nice.second, count))
    }

    /**
     * A value axis's domain (`valueDomain`): `zero` anchors it at the origin, `auto` fits the
     * data, and a domain with no spread is widened.
     */
    fun valueDomain(values: List<Double>, zero: Boolean = true): Pair<Double, Double> {
        val finite = values.filter { it.isFinite() }
        if (finite.isEmpty()) return 0.0 to 1.0
        var low = finite.min()
        var high = finite.max()
        if (zero) {
            low = min(0.0, low)
            high = max(0.0, high)
        }
        if (low == high) {
            if (!zero) {
                val pad = abs(low).takeIf { it != 0.0 } ?: 1.0
                return (low - pad) to (high + pad)
            }
            return if (high == 0.0) 0.0 to 1.0 else min(0.0, low) to max(0.0, high)
        }
        return low to high
    }

    /** Every finite number the series contribute (`seriesValues`); a gap is not a zero. */
    fun seriesValues(rows: List<PMChartRow>, keys: List<String>): List<Double> =
        rows.flatMap { row -> keys.mapNotNull { row.measure(it) } }

    /** The time extent of a column (`timeDomain`). */
    fun timeDomain(rows: List<PMChartRow>, key: String): Pair<Double, Double> {
        val times = rows.mapNotNull { row -> row.text(key)?.let { PMChartTime.parse(it) } }
        val (low, high) = PMChartMath.extent(times) ?: return 0.0 to 1.0
        return if (low == high) low to low + 1 else low to high
    }

    /** The category column in row order, each once (`bandDomain`). */
    fun bandDomain(rows: List<PMChartRow>, key: String): List<String> =
        rows.map { it[key]?.written ?: "" }.distinct()

    /** The scale a column takes when the spec names none (`inferScale`): time for a column of ISO dates. */
    fun infer(rows: List<PMChartRow>, key: String): PMChartScaleKind {
        if (rows.isEmpty()) return PMChartScaleKind.Band
        val strings = rows.mapNotNull { it.text(key) }
        val dates = strings.count { PMChartTime.parse(it) != null }
        return if (strings.isNotEmpty() && dates == strings.size) PMChartScaleKind.Time else PMChartScaleKind.Band
    }

    /** Band labels thinned to what fits, the first and last always kept (`thinLabels`). */
    fun <T> thin(domain: List<T>, maxLabels: Int): List<T> {
        if (domain.isEmpty()) return emptyList()
        if (maxLabels <= 1) return listOf(domain[0])
        val stride = max(1, ceil(domain.size.toDouble() / maxLabels).toInt())
        val kept = domain.filterIndexed { index, _ -> index % stride == 0 }.toMutableList()
        val lastIndex = domain.size - 1
        if (lastIndex % stride != 0) {
            if (kept.size > 1) kept.removeAt(kept.size - 1)
            kept += domain[lastIndex]
        }
        return kept
    }

    /** Which of `count` equal bins a value falls in (`binOf`); a flat extent puts it in the top bin. */
    fun binOf(value: Double, extent: Pair<Double, Double>, count: Int): Int {
        if (count <= 1) return 0
        val (low, high) = extent
        if (!(high > low)) return count - 1
        val at = floor((value - low) / (high - low) * count).toInt()
        return min(count - 1, max(0, at))
    }

    /** The diverging arm of a signed value (`signedBinOf`): `-arms..-1`, `0` for zero, `1..arms`. */
    fun signedBinOf(value: Double, amplitude: Double, arms: Int = DIVERGING_ARMS): Int {
        if (value == 0.0 || amplitude <= 0 || arms < 1) return 0
        val share = min(1.0, abs(value) / amplitude)
        val step = min(arms, floor(share * arms).toInt() + 1)
        return if (value > 0) step else -step
    }

    /** How far the larger side of an extent reaches (`signedAmplitude`). */
    fun signedAmplitude(extent: Pair<Double, Double>): Double = max(abs(extent.first), abs(extent.second))

    /** The extent of one numeric column, ignoring gaps (`valueExtent`). */
    fun valueExtent(rows: List<PMChartRow>, key: String): Pair<Double, Double> =
        PMChartMath.extent(rows.mapNotNull { it.measure(key) }) ?: (0.0 to 1.0)

    /** One bin of a sample: half-open but the last, which is closed (`SampleBin`). */
    data class Bin(val from: Double, val to: Double, val count: Int)

    /** d3-array's `bin` with Sturges' count or a target (`binSample`). */
    fun binSample(sample: List<Double>, bins: Double? = null): List<Bin> {
        val values = sample.filter { it.isFinite() }
        if (values.isEmpty()) return emptyList()
        val count = bins?.let { max(1.0, floor(it)) } ?: max(1.0, ceil(ln(values.size.toDouble()) / ln(2.0)) + 1)
        val (minimum, maximum) = PMChartMath.extent(values)!!
        var (x0, x1) = PMChartMath.nice(minimum, maximum, count)
        var thresholds = PMChartMath.ticks(x0, x1, count).toMutableList()
        var step = Double.NaN
        if (thresholds.isNotEmpty() && thresholds[0] <= x0) step = PMChartMath.tickIncrement(x0, x1, count)
        if (thresholds.isNotEmpty() && thresholds.last() >= x1) {
            if (maximum >= x1) {
                val increment = PMChartMath.tickIncrement(x0, x1, count)
                if (increment.isFinite()) {
                    if (increment > 0) {
                        x1 = (floor(x1 / increment) + 1) * increment
                    } else if (increment < 0) {
                        x1 = (ceil(x1 * -increment) + 1) / -increment
                    }
                }
            } else {
                thresholds.removeAt(thresholds.size - 1)
            }
        }
        var a = 0
        var b = thresholds.size
        while (a < thresholds.size && thresholds[a] <= x0) ++a
        while (b > 0 && thresholds[b - 1] > x1) --b
        thresholds = thresholds.subList(a, max(a, b)).toMutableList()
        val m = thresholds.size
        val counts = IntArray(m + 1)
        for (x in values) {
            if (!(x0 <= x && x <= x1)) continue
            val at = when {
                step.isFinite() && step > 0 -> min(m, floor((x - x0) / step).toInt())
                step.isFinite() && step < 0 -> {
                    val j = floor((x0 - x) * step).toInt()
                    min(m, j + if (j < m && thresholds[j] <= x) 1 else 0)
                }
                else -> thresholds.count { it <= x }
            }
            counts[at] += 1
        }
        return List(m + 1) { i ->
            Bin(if (i > 0) thresholds[i - 1] else x0, if (i < m) thresholds[i] else x1, counts[i])
        }
    }

    /** The bubble radius (`sqrtRadiusScale`): area encodes the value; a flat extent gives every bubble the largest. */
    fun sqrtRadius(extent: Pair<Double, Double>, range: Pair<Double, Double>): (Double) -> Double {
        val (low, high) = extent
        if (!(high > low)) return { range.second }
        val root = { x: Double -> if (x < 0) -sqrt(-x) else sqrt(x) }
        val domain = root(low) to root(high)
        return { value -> PMChartMath.interpolate(root(value), domain, range) }
    }

    /** Three arms a side of a diverging scale. */
    const val DIVERGING_ARMS = 3
}

/* Series ------------------------------------------------------------------- */

/** What a mark is painted in: one of the pairing's chart roles, named as the grammar names it. */
internal sealed interface PMChartPaint {
    data class Slot(val slot: PMChartSlot) : PMChartPaint
    data class Tone(val tone: PMSeriesTone) : PMChartPaint
    data object Other : PMChartPaint
    /** A diverging arm, `chart.pos.N` or `chart.neg.N`, 1 to 3. */
    data class Arm(val positive: Boolean, val step: Int) : PMChartPaint
    data object Mid : PMChartPaint
    /** A sequential step, `chart.seq.N`, 1 to 7. */
    data class Sequential(val step: Int) : PMChartPaint
    data object Axis : PMChartPaint
}

/** A series as the chart paints it (`ResolvedSeries`). */
internal data class PMChartResolved(
    val key: String,
    val label: String,
    val paint: PMChartPaint,
    val slot: PMChartSlot? = null,
    val tone: PMSeriesTone? = null,
    val icon: PMIconRole? = null,
    /** Past the eighth seat, drawn in `chart.other`. */
    val folded: Boolean = false,
)

internal object PMChartSeriesMath {
    /** The wheel's seats (`CHART_SLOT_COUNT`). */
    val SLOTS: List<PMChartSlot> = PMChartSlot.entries

    /**
     * `resolveSeries`: an explicit slot is honoured and reserves its seat, the rest take the free
     * seats in declaration order, a tone wins over a slot, and a series past the eighth seat folds
     * to `chart.other`.
     */
    fun resolve(series: List<PMChartSeries>): List<PMChartResolved> {
        val taken = series.filter { it.tone == null }.mapNotNull { it.slot }.toMutableSet()
        var next = 0
        fun free(): PMChartSlot? {
            while (next < SLOTS.size && SLOTS[next] in taken) next += 1
            if (next >= SLOTS.size) return null
            val slot = SLOTS[next]
            taken += slot
            next += 1
            return slot
        }
        return series.map { entry ->
            val tone = entry.tone
            if (tone != null) return@map PMChartResolved(entry.key, entry.label, PMChartPaint.Tone(tone), tone = tone, icon = entry.icon)
            val slot = entry.slot ?: free()
                ?: return@map PMChartResolved(entry.key, entry.label, PMChartPaint.Other, icon = entry.icon, folded = true)
            PMChartResolved(entry.key, entry.label, PMChartPaint.Slot(slot), slot = slot, icon = entry.icon)
        }
    }

    /** `emphasised`: the named series keeps its paint, the rest take `chart.other`, a status tone never greys. */
    fun emphasised(series: List<PMChartResolved>, emphasis: String?): List<PMChartResolved> {
        if (emphasis == null) return series
        return series.map { if (it.key == emphasis || it.tone != null) it else it.copy(paint = PMChartPaint.Other) }
    }

    /** `stackSegments`'s one segment: its bounds and whether its source value is present. */
    data class Segment(val key: String, val row: Int, val from: Double, val to: Double, val present: Boolean)

    enum class StackMode { Stacked, Percent, Diverging }

    /** `stackSegments` over d3-shape's stack, order as given, with the mode's offset. Per series, per row. */
    fun stack(rows: List<PMChartRow>, keys: List<String>, mode: StackMode = StackMode.Stacked): List<List<Segment>> {
        if (keys.isEmpty() || rows.isEmpty()) return emptyList()
        // Each point starts as [0, value], as d3's stack writes it.
        val low = Array(keys.size) { DoubleArray(rows.size) }
        val high = Array(keys.size) { s -> DoubleArray(rows.size) { r -> rows[r].measure(keys[s]) ?: 0.0 } }
        when (mode) {
            StackMode.Stacked -> stackNone(low, high)
            StackMode.Percent -> {
                for (j in rows.indices) {
                    var total = 0.0
                    for (i in keys.indices) total += high[i][j].takeUnless { it.isNaN() } ?: 0.0
                    if (total != 0.0) for (i in keys.indices) high[i][j] /= total
                }
                stackNone(low, high)
            }
            StackMode.Diverging -> {
                for (j in rows.indices) {
                    var positive = 0.0
                    var negative = 0.0
                    for (i in keys.indices) {
                        val dy = high[i][j] - low[i][j]
                        if (dy > 0) {
                            low[i][j] = positive
                            positive += dy
                            high[i][j] = positive
                        } else if (dy < 0) {
                            high[i][j] = negative
                            negative += dy
                            low[i][j] = negative
                        } else {
                            low[i][j] = 0.0
                            high[i][j] = dy
                        }
                    }
                }
            }
        }
        return keys.mapIndexed { i, key ->
            rows.indices.map { r ->
                Segment(
                    key, r,
                    low[i][r].takeIf { it.isFinite() } ?: 0.0,
                    high[i][r].takeIf { it.isFinite() } ?: 0.0,
                    rows[r].measure(key) != null,
                )
            }
        }
    }

    /** d3's `stackOffsetNone`: each layer starts where the one before it ends. */
    private fun stackNone(low: Array<DoubleArray>, high: Array<DoubleArray>) {
        for (i in 1 until low.size) {
            for (j in low[i].indices) {
                val below = if (high[i - 1][j].isNaN()) low[i - 1][j] else high[i - 1][j]
                low[i][j] = below
                high[i][j] += below
            }
        }
    }

    /** Whether the series hold values on both sides of zero (`hasMixedSigns`). */
    fun mixedSigns(rows: List<PMChartRow>, keys: List<String>): Boolean {
        val values = rows.flatMap { row -> keys.mapNotNull { row.measure(it) } }
        return values.any { it > 0 } && values.any { it < 0 }
    }

    /**
     * `divergingArms`: each series takes an arm by its side of zero, from its first signed value,
     * and its rank on that side in declaration order, clamped at arm 3; null for no signed value.
     */
    fun divergingArms(rows: List<PMChartRow>, keys: List<String>): List<PMChartPaint.Arm?> {
        var positives = 0
        var negatives = 0
        return keys.map { key ->
            val first = rows.firstNotNullOfOrNull { row -> row.measure(key)?.takeIf { it != 0.0 } } ?: return@map null
            if (first > 0) {
                positives += 1
                PMChartPaint.Arm(true, min(PMChartScales.DIVERGING_ARMS, positives))
            } else {
                negatives += 1
                PMChartPaint.Arm(false, min(PMChartScales.DIVERGING_ARMS, negatives))
            }
        }
    }
}

/* Geometry ----------------------------------------------------------------- */

/** The least hit area of a mark (`HIT_TARGET_MIN`), and the other measures the engine's geometry is in. */
internal object PMChartGeometry {
    val HIT_TARGET_MIN: Double = PMRecipe.chartHitMinimum.value.toDouble()
    val MARKER_RADIUS: Double = PMRecipe.chartMarker.value.toDouble()
    val BAR_END_RADIUS: Double = PMRecipe.chartBarEnd.value.toDouble()
    val MARK_GAP: Double = PMRecipe.chartGap.value.toDouble()

    /** The type size the engine estimates words at (`ESTIMATED_AXIS_TEXT_PX`), before the font scale. */
    val ESTIMATED_TEXT: Double = PMRecipe.chartTextEstimate.value.toDouble()

    /** The least space between two axis labels (`LABEL_GAP_PX`). */
    const val LABEL_GAP = 12.0

    /** A band label's line, as a multiple of the estimated type size, on a vertical band axis. */
    const val LABEL_LINE = 1.5

    /** A Heatmap row label's pitch, as a multiple of the estimated type size (`ROW_LABEL_LINE`). */
    const val ROW_LABEL_LINE = 1.2

    /** Two end labels' least distance, as a multiple of the estimated type size (`endLabelsFor`). */
    const val END_LABEL_SPACING = 1.4

    /** The gap between an endpoint's marker and its label (`END_LABEL_GAP`). */
    const val END_LABEL_GAP = 2.0

    /** The index whose position is nearest `px`, or -1 (`nearestIndex`). */
    fun nearestIndex(positions: List<Double?>, px: Double): Int {
        var best = -1
        var bestDistance = Double.POSITIVE_INFINITY
        positions.forEachIndexed { index, at ->
            if (at == null) return@forEachIndexed
            val distance = abs(at - px)
            if (distance < bestDistance) {
                bestDistance = distance
                best = index
            }
        }
        return best
    }

    /** The point nearest `x`, `y` within `within`, or -1 (`nearest2D`). */
    fun nearest2D(points: List<Pair<Double, Double>?>, x: Double, y: Double, within: Double = HIT_TARGET_MIN): Int {
        var best = -1
        var bestDistance = within * within
        points.forEachIndexed { index, point ->
            if (point == null) return@forEachIndexed
            val dx = point.first - x
            val dy = point.second - y
            val distance = dx * dx + dy * dy
            if (distance < bestDistance) {
                bestDistance = distance
                best = index
            }
        }
        return best
    }

    /** A hit area at least `least` across, centred on `center` (`hitBox`): its start and its size. */
    fun hitBox(center: Double, size: Double, least: Double = HIT_TARGET_MIN): Pair<Double, Double> {
        val inflated = max(size, least)
        return (center - inflated / 2) to inflated
    }

    /** How many labels `labelWidth` long and `gap` apart fit along `width`; at least one (`labelCapacity`). */
    fun labelCapacity(width: Double, labelWidth: Double, gap: Double): Int {
        val each = labelWidth + gap
        if (each <= 0) return 1
        return max(1, floor(width / each).toInt())
    }

    /**
     * A run of text's width, estimated (`estimateTextWidth`): an advance per
     * UTF-16 unit. The advance is the recipe's `chartTextAdvance`, in the
     * engine's double, as `PMBandScale.PADDING_INNER` is.
     */
    fun textWidth(text: String, size: Double): Double = text.length * size * TEXT_ADVANCE

    private const val TEXT_ADVANCE = 0.6

    /** A coordinate on a whole pixel for an even stroke, on a half for an odd one (`crisp`). */
    fun crisp(value: Double, strokeWidth: Double = 1.0): Double =
        if (strokeWidth % 2 == 0.0) PMChartMath.jsRound(value) else PMChartMath.jsRound(value) + PMChartMath.HALF
}

/** Which end of a bar is its data end, the end `barPath` rounds. */
internal enum class PMBarEnd { Top, Bottom, Left, Right }

/** A bar as `barPath` draws it: its box, its data end and that end's radius. */
internal data class PMChartBarShape(
    val x: Double,
    val y: Double,
    val width: Double,
    val height: Double,
    val end: PMBarEnd,
    val radius: Double,
) {
    /** The radius drawn: at most half the bar's width and length. */
    val drawnRadius: Double get() = max(0.0, min(radius, min(max(0.0, width) / 2, max(0.0, height) / 2)))
}

/** A straight rule from one point to another (`rulePath`). */
internal data class PMChartRule(val x1: Double, val y1: Double, val x2: Double, val y2: Double)

/* Cartesian ---------------------------------------------------------------- */

internal object PMChartCartesian {
    private val GRANULARITY_DAYS = mapOf(
        PMDateGranularity.Day to 1.0,
        PMDateGranularity.Week to 7.0,
        PMDateGranularity.Month to 30.44,
        PMDateGranularity.Quarter to 91.31,
        PMDateGranularity.Year to 365.25,
    )

    /** Consecutive ticks with one label, kept once (`dropRepeats`). */
    private fun dropRepeats(ticks: List<PMChartAxisTick>): List<PMChartAxisTick> {
        val kept = mutableListOf<PMChartAxisTick>()
        for (tick in ticks) if (kept.lastOrNull()?.label != tick.label) kept += tick
        return kept
    }

    /**
     * `spaceLabels`: on an axis whose ticks the scale chose, labels are emptied at an even stride
     * (`thin`) where two centred neighbours would come nearer than `gap`, the first and the last
     * kept; every tick stays. Labels that keep the gap are returned as they are.
     */
    fun spaceLabels(ticks: List<PMChartAxisTick>, estimate: Double, gap: Double): List<PMChartAxisTick> {
        val widths = ticks.map { PMChartGeometry.textWidth(it.label, estimate) }
        fun clear(kept: List<Int>): Boolean = kept.zipWithNext().all { (before, index) ->
            (ticks[index].at - widths[index] / 2) - (ticks[before].at + widths[before] / 2) >= gap
        }
        val every = ticks.indices.toList()
        if (ticks.size < 3 || clear(every)) return ticks
        var kept = listOf(0)
        for (most in ticks.size - 1 downTo 2) {
            val strided = PMChartScales.thin(every, most)
            if (clear(strided)) {
                kept = strided
                break
            }
        }
        val labelled = kept.toSet()
        return ticks.mapIndexed { index, tick -> if (index in labelled) tick else tick.copy(label = "") }
    }

    /**
     * On an axis that runs down the plot, labels are emptied at an even stride (`thin`) where
     * two neighbours' centres would come nearer than `pitch`, a label's line, the first and the
     * last kept; every tick stays. At a large font scale on a short plot the value axis's labels
     * would otherwise overlap. The engine's web axis keeps every label: its estimate does not
     * follow a font scale.
     */
    fun spaceRows(ticks: List<PMChartAxisTick>, pitch: Double): List<PMChartAxisTick> {
        fun clear(kept: List<Int>): Boolean = kept.zipWithNext().all { (before, index) -> abs(ticks[index].at - ticks[before].at) >= pitch }
        val every = ticks.indices.toList()
        if (ticks.size < 3 || clear(every)) return ticks
        var kept = listOf(0)
        for (most in ticks.size - 1 downTo 2) {
            val strided = PMChartScales.thin(every, most)
            if (clear(strided)) {
                kept = strided
                break
            }
        }
        val labelled = kept.toSet()
        return ticks.mapIndexed { index, tick -> if (index in labelled) tick else tick.copy(label = "") }
    }

    /**
     * `anchorAtEnds`: a label that centred would leave the plot is anchored at that end, and the
     * label beside an anchored one gives way when the two come nearer than `gap`: dropped, or
     * emptied when `keepTicks` keeps the scale's ticks, whose labels are spaced first
     * (`spaceLabels`).
     */
    fun anchorAtEnds(ticks: List<PMChartAxisTick>, length: Double, estimate: Double, gap: Double? = null, keepTicks: Boolean = false): List<PMChartAxisTick> {
        val spaced = if (keepTicks && gap != null) spaceLabels(ticks, estimate, gap) else ticks
        val anchored = spaced.map { tick ->
            val half = PMChartGeometry.textWidth(tick.label, estimate) / 2
            when {
                tick.at - half < 0 -> tick.copy(align = PMChartAlign.Start)
                tick.at + half > length -> tick.copy(align = PMChartAlign.End)
                else -> tick
            }
        }
        val last = anchored.size - 1
        if (gap == null || last < 2) return anchored
        fun span(tick: PMChartAxisTick): Pair<Double, Double> {
            val width = PMChartGeometry.textWidth(tick.label, estimate)
            val from = when (tick.align) {
                PMChartAlign.Start -> tick.at
                PMChartAlign.End -> tick.at - width
                null -> tick.at - width / 2
            }
            return from to from + width
        }
        fun crowded(end: Int, index: Int): Boolean {
            val anchor = anchored[end]
            val beside = anchored[index]
            if (anchor.align == null) return false
            val (before, after) = if (end < index) anchor to beside else beside to anchor
            return span(after).first - span(before).second < gap
        }
        /** The nearest tick from `index` towards `step` that draws a label. */
        fun beside(index: Int, step: Int): Int {
            var at = index + step
            while (keepTicks && anchored[at].label.isEmpty() && at > 0 && at < last) at += step
            return at
        }
        val dropped = mutableSetOf<Int>()
        val second = beside(0, 1)
        val penultimate = beside(last, -1)
        if (second < last && crowded(0, second)) dropped += second
        if (penultimate > 0 && crowded(last, penultimate)) dropped += penultimate
        return if (keepTicks) {
            anchored.mapIndexed { index, tick -> if (index in dropped) tick.copy(label = "") else tick }
        } else {
            anchored.filterIndexed { index, _ -> index !in dropped }
        }
    }

    /** What `cartesianGeometry` gives: the scales, each row's position, the ticks and the zero. */
    class Geometry(
        val value: PMContinuousScale,
        val band: PMBandScale?,
        val positions: List<Double?>,
        val valueTicks: List<PMChartAxisTick>,
        val categoryTicks: List<PMChartAxisTick>,
        val zero: Double,
        val hasZero: Boolean,
        val categoryAt: (PMChartValue) -> Double?,
        val categoryStep: Double,
    )

    /** The category label of each row (`categoriesOf`): text as written, or a date at its granularity. */
    fun categories(rows: List<PMChartRow>, x: PMChartXAxis, kind: PMChartScaleKind, text: PMChartFormat, step: Double = 0.0): List<String> {
        val format = if (kind == PMChartScaleKind.Time) {
            PMValueFormat(style = PMValueFormatStyle.Date, granularity = x.format?.granularity ?: PMChartTime.granularity(step))
        } else {
            x.format
        }
        return rows.map { text.value(it[x.key] ?: PMChartValue.Text(""), format) }
    }

    /**
     * `cartesianGeometry`: scales, positions and ticks for one measured plot; null for a plot
     * with no area. `override` is the values a stack's axis must reach.
     */
    fun geometry(
        rows: List<PMChartRow>,
        x: PMChartXAxis,
        kind: PMChartScaleKind,
        y: PMChartYAxis?,
        keys: List<String>,
        text: PMChartFormat,
        box: PMChartBox?,
        zero: Boolean,
        override: List<Double>? = null,
        vertical: Boolean = true,
        estimate: Double = PMChartGeometry.ESTIMATED_TEXT,
    ): Geometry? {
        if (box == null || box.width <= 0 || box.height <= 0) return null
        val bandLength = if (vertical) box.width else box.height
        val valueLength = if (vertical) box.height else box.width
        val domain = PMChartScales.valueDomain(override ?: PMChartScales.seriesValues(rows, keys), zero)
        val value = PMChartScales.continuous(
            false, domain, if (vertical) valueLength to 0.0 else 0.0 to valueLength, y?.ticks ?: PMChartMath.DEFAULT_VALUE_TICKS,
        )
        var band: PMBandScale? = null
        val positions: List<Double?>
        var categoryTicks: List<PMChartAxisTick>
        var categoryStep = 0.0
        val categoryAt: (PMChartValue) -> Double?
        if (kind == PMChartScaleKind.Time || kind == PMChartScaleKind.Linear) {
            val time = kind == PMChartScaleKind.Time
            val extent = if (time) {
                PMChartScales.timeDomain(rows, x.key)
            } else {
                PMChartScales.valueDomain(rows.mapNotNull { (it[x.key] as? PMChartValue.Number)?.value }, zero = false)
            }
            val granularity = x.format?.granularity
            val asked = if (time && x.ticks == null && granularity != null) {
                max(2.0, PMChartMath.jsRound((extent.second - extent.first) / (GRANULARITY_DAYS.getValue(granularity) * PMChartTime.DAY)))
            } else {
                x.ticks ?: PMChartMath.DEFAULT_VALUE_TICKS
            }
            val scale = PMChartScales.continuous(time, extent, 0.0 to bandLength, asked)
            categoryStep = scale.step
            categoryAt = { cell ->
                if (time) {
                    (cell as? PMChartValue.Text)?.let { PMChartTime.parse(it.value) }?.let { scale.at(it) }
                } else {
                    (cell as? PMChartValue.Number)?.value?.takeIf { it.isFinite() }?.let { scale.at(it) }
                }
            }
            positions = rows.map { row -> row[x.key]?.let(categoryAt) }
            val format = if (time) {
                PMValueFormat(style = PMValueFormatStyle.Date, granularity = granularity ?: PMChartTime.granularity(scale.step))
            } else {
                x.format
            }
            categoryTicks = dropRepeats(
                scale.ticks.map { tick ->
                    PMChartAxisTick(
                        PMChartMath.js(tick), scale.at(tick),
                        if (time) text.date(tick, format?.granularity ?: PMDateGranularity.Day) else text.number(tick, format),
                    )
                },
            )
        } else {
            val labels = PMChartScales.bandDomain(rows, x.key)
            val scale = PMBandScale(labels, bandLength)
            band = scale
            categoryAt = { cell -> scale.center(cell.written) }
            positions = rows.map { row -> scale.center(row[x.key]?.written ?: "") ?: 0.0 }
            val categories = categories(rows, x, kind, text)
            val each = if (vertical) {
                categories.maxOfOrNull { PMChartGeometry.textWidth(it, estimate) } ?: 0.0
            } else {
                estimate * PMChartGeometry.LABEL_LINE
            }
            // Names stacked down a horizontal chart's side keep no gap, because a line box holds
            // its own leading; names side by side along x keep the label gap.
            val fits = PMChartGeometry.labelCapacity(bandLength, each, if (vertical) PMChartGeometry.LABEL_GAP else 0.0)
            val kept = PMChartScales.thin(labels, fits).toSet()
            categoryTicks = labels.filter { it in kept }.map { entry ->
                PMChartAxisTick(entry, scale.center(entry) ?: 0.0, categories.getOrNull(labels.indexOf(entry)) ?: entry)
            }
        }
        val hasZero = value.domain.first <= 0 && value.domain.second >= 0
        val zeroAt = value.at(if (hasZero) 0.0 else value.domain.first)
        val valueTicks = value.ticks.map { PMChartAxisTick(PMChartMath.js(it), value.at(it), text.number(it, y?.format)) }
        return Geometry(
            value = value,
            band = band,
            positions = positions,
            valueTicks = if (vertical) {
                spaceRows(valueTicks, estimate * PMChartGeometry.ROW_LABEL_LINE)
            } else {
                anchorAtEnds(valueTicks, valueLength, estimate, PMChartGeometry.LABEL_GAP, keepTicks = true)
            },
            categoryTicks = if (vertical) {
                anchorAtEnds(categoryTicks, bandLength, estimate, PMChartGeometry.LABEL_GAP, keepTicks = band == null)
            } else {
                categoryTicks
            },
            zero = zeroAt,
            hasZero = hasZero,
            categoryAt = categoryAt,
            categoryStep = categoryStep,
        )
    }

    /** The baseline of a label `gap` above `at`, or below it where the plot has no room above (`labelBaseline`). */
    fun labelBaseline(at: Double, gap: Double, estimate: Double = PMChartGeometry.ESTIMATED_TEXT): Double {
        val above = at - gap
        return if (above - estimate >= 0) above else at + gap + estimate
    }

    /** An end label: the endpoint's place on the value axis, the text's baseline and the text (`EndLabel`). */
    data class EndLabel(val key: String, val y: Double, val baseline: Double, val text: String)

    /** `endLabelsFor`: each series' endpoint value, or none at all when two would collide. */
    fun endLabels(
        rows: List<PMChartRow>,
        series: List<PMChartResolved>,
        valueOf: (String) -> Double?,
        yAt: (Double) -> Double,
        format: PMValueFormat?,
        text: PMChartFormat,
        estimate: Double = PMChartGeometry.ESTIMATED_TEXT,
    ): List<EndLabel> {
        if (rows.isEmpty()) return emptyList()
        val labels = series.mapNotNull { entry ->
            val value = valueOf(entry.key) ?: return@mapNotNull null
            val y = yAt(value)
            EndLabel(
                entry.key, y,
                labelBaseline(y, PMChartGeometry.MARKER_RADIUS + PMChartGeometry.END_LABEL_GAP, estimate),
                text.number(value, format),
            )
        }
        val sorted = labels.map { it.baseline }.sorted()
        for (index in 1 until sorted.size) {
            if (sorted[index] - sorted[index - 1] < estimate * PMChartGeometry.END_LABEL_SPACING) return emptyList()
        }
        return labels
    }
}

/* Annotations -------------------------------------------------------------- */

internal object PMChartAnnotations {
    data class Rule(val key: String, val at: Double, val label: String?)
    data class Span(val key: String, val from: Double, val to: Double, val label: String?)
    data class Mark(val key: String, val x: Double, val y: Double, val label: String)
    data class Mapped(val rules: List<Rule>, val spans: List<Span>, val marks: List<Mark>)

    /** `mapAnnotations`: the baseline and each annotation, in px. A point the axis cannot place is dropped. */
    fun map(
        annotations: List<PMChartAnnotation>?,
        baseline: PMChartBaseline?,
        valueAt: (Double) -> Double,
        categoryAt: (PMChartValue) -> Double?,
        vertical: Boolean,
    ): Mapped {
        val rules = mutableListOf<Rule>()
        val spans = mutableListOf<Span>()
        val marks = mutableListOf<Mark>()
        if (baseline != null) rules += Rule("baseline", valueAt(baseline.value), baseline.label)
        annotations.orEmpty().forEachIndexed { index, annotation ->
            when (annotation) {
                is PMChartAnnotation.Line -> rules += Rule("line-$index", valueAt(annotation.value.value), annotation.value.label)
                is PMChartAnnotation.Band ->
                    spans += Span("band-$index", valueAt(annotation.value.from), valueAt(annotation.value.to), annotation.value.label)
                is PMChartAnnotation.Point -> {
                    val along = categoryAt(annotation.value.x) ?: return@forEachIndexed
                    val value = valueAt(annotation.value.y)
                    marks += Mark("point-$index", if (vertical) along else value, if (vertical) value else along, annotation.value.label)
                }
            }
        }
        return Mapped(rules, spans, marks)
    }

    /** A label's box, for collisions (`LabelBox`). */
    data class Box(val x0: Double, val x1: Double, val y0: Double, val y1: Double)

    fun endAligned(text: String, x: Double, y: Double, estimate: Double): Box {
        val width = PMChartGeometry.textWidth(text, estimate)
        return Box(x - width, x, y - estimate * PMChartGeometry.END_LABEL_SPACING, y)
    }

    private fun overlap(left: Box, right: Box): Boolean =
        !(left.x1 <= right.x0 || right.x1 <= left.x0 || left.y1 <= right.y0 || right.y1 <= left.y0)

    /**
     * `endLabelsClearOf`: a LineChart's end labels, end-aligned at `x`, or none where one would be
     * drawn over a label of the ink layer. The annotation's label is text the app asked for, so it stays.
     */
    fun endLabelsClear(
        ends: List<PMChartCartesian.EndLabel>,
        x: Double,
        ink: Ink?,
        estimate: Double = PMChartGeometry.ESTIMATED_TEXT,
    ): List<PMChartCartesian.EndLabel> {
        val asked = ink?.labels.orEmpty().map {
            boxAt(PMChartGeometry.textWidth(it.text, estimate), it.x, it.y, it.anchor, estimate)
        }
        val covers = ends.any { end ->
            val box = endAligned(end.text, x, end.baseline, estimate)
            asked.any { overlap(box, it) }
        }
        return if (covers) emptyList() else ends
    }

    data class Wash(val key: String, val x: Double, val y: Double, val width: Double, val height: Double)

    /** Which part of a label sits on its `x`: its end, its middle or its start (`AnnotationLabel.anchor`). */
    enum class Anchor(val value: String) { End("end"), Middle("middle"), Start("start") }

    /** A label drawn on the annotation layer, at its anchor, its baseline at `y`. */
    data class Label(val key: String, val text: String, val x: Double, val y: Double, val anchor: Anchor)

    data class Ink(
        val spans: List<Pair<PMChartRule, PMChartRule>>,
        val rules: List<PMChartRule>,
        val marks: List<Pair<Double, Double>>,
        /** The labels with a clear place. The annotation of a label with none still draws. */
        val labels: List<Label>,
        /** The keys of the annotations whose label has no clear place, which the readout says instead. */
        val unlabelled: List<String>,
    )

    data class Layers(val wash: List<Wash>, val ink: Ink?)

    /** A filled area: its top edge, and the y its fill reaches down to at each point (`DataFill`). */
    data class Fill(val tops: List<Pair<Double, Double>?>, val floors: List<Double>)

    /** What a member draws of its data, which an annotation's label keeps clear of (`DataInk`). */
    data class Data(
        val boxes: List<Box> = emptyList(),
        val strokes: List<List<Pair<Double, Double>?>> = emptyList(),
        val fills: List<Fill> = emptyList(),
        val curve: PMChartCurve = PMChartCurve.Linear,
    )

    /** The gap between a rule and its label (`RULE_LABEL_GAP`). */
    private const val RULE_LABEL_GAP = 4.0

    /** The first line box below the plot's top edge, for a label at the top (`ROTATED_LABEL_BASELINE`). */
    private const val ROTATED_LABEL_BASELINE = 12.0

    /** The air a label keeps from a stroke (`STROKE_CLEARANCE`). */
    private const val STROKE_CLEARANCE = 2.0

    /** The box a marker or a point of radius `r` covers, its ring included (`dotBox`). */
    fun dot(x: Double, y: Double, r: Double): Box {
        val reach = r + 2
        return Box(x - reach, x + reach, y - reach, y + reach)
    }

    /** A label's box of width `width` at `x` with `anchor`, on `baseline` (`boxAt`). */
    private fun boxAt(width: Double, x: Double, baseline: Double, anchor: Anchor, estimate: Double): Box {
        val x0 = when (anchor) {
            Anchor.End -> x - width
            Anchor.Middle -> x - width / 2
            Anchor.Start -> x
        }
        return Box(x0, x0 + width, baseline - estimate * PMChartGeometry.END_LABEL_SPACING, baseline)
    }

    /** The y range the curve from `from` to `to` covers between `x0` and `x1`, or null (`curveSpan`). */
    private fun curveSpan(
        from: Pair<Double, Double>,
        to: Pair<Double, Double>,
        x0: Double,
        x1: Double,
        curve: PMChartCurve,
    ): Pair<Double, Double>? {
        val (fx, fy) = from
        val (tx, ty) = to
        val low = max(x0, min(fx, tx))
        val high = min(x1, max(fx, tx))
        if (low > high) return null
        val rise = abs(ty - fy)
        if (curve == PMChartCurve.Step) {
            val turns = tx >= low && tx <= high
            return if (turns) min(fy, ty) to max(fy, ty) else fy to fy
        }
        if (fx == tx) return min(fy, ty) to max(fy, ty)
        fun at(x: Double) = fy + ((ty - fy) * (x - fx)) / (tx - fx)
        val stray = if (curve == PMChartCurve.Monotone) rise / 4 else 0.0
        return max(min(at(low), at(high)) - stray, min(fy, ty)) to min(max(at(low), at(high)) + stray, max(fy, ty))
    }

    /** Whether a label's box would be drawn over any of the data (`overData`). */
    private fun overData(box: Box, data: Data): Boolean {
        if (data.boxes.any { overlap(box, it) }) return true
        val near = Box(box.x0 - STROKE_CLEARANCE, box.x1 + STROKE_CLEARANCE, box.y0 - STROKE_CLEARANCE, box.y1 + STROKE_CLEARANCE)
        fun reaches(points: List<Pair<Double, Double>?>, index: Int, floors: List<Double>): Boolean {
            val from = points.getOrNull(index - 1) ?: return false
            val to = points.getOrNull(index) ?: return false
            val (y0, y1) = curveSpan(from, to, near.x0, near.x1, data.curve) ?: return false
            return !(near.y1 < (floors + y0).min() || (floors + y1).max() < near.y0)
        }
        return data.strokes.any { stroke -> stroke.indices.any { reaches(stroke, it, emptyList()) } } ||
            data.fills.any { fill ->
                fill.tops.indices.any { index ->
                    reaches(fill.tops, index, listOf(fill.floors.getOrNull(index - 1) ?: 0.0, fill.floors.getOrNull(index) ?: 0.0))
                }
            }
    }

    private class Candidate(val x: Double, val y: Double, val anchor: Anchor, val box: Box)

    /**
     * `annotationLayers`: the washes under the marks, and the rules, marks and
     * labels over them, each label at its first place inside the plot that is
     * clear of the data, of every other annotation's point and of every label
     * placed before it. A label with none is not drawn, and its key is in
     * `unlabelled`.
     */
    fun layers(
        mapped: Mapped,
        upright: Boolean,
        width: Double,
        height: Double,
        estimate: Double = PMChartGeometry.ESTIMATED_TEXT,
        data: Data = Data(),
    ): Layers {
        val across = if (upright) width else height
        val wash = mapped.spans.map { span ->
            val near = min(span.from, span.to)
            val size = abs(span.to - span.from)
            Wash(span.key, if (upright) 0.0 else near, if (upright) near else 0.0, if (upright) width else size, if (upright) size else height)
        }
        if (mapped.rules.isEmpty() && mapped.spans.isEmpty() && mapped.marks.isEmpty()) return Layers(wash, null)
        val c = PMChartGeometry::crisp
        fun ruleAt(at: Double) = if (upright) PMChartRule(0.0, c(at, 1.0), across, c(at, 1.0)) else PMChartRule(c(at, 1.0), 0.0, c(at, 1.0), height)
        fun inside(candidate: Candidate): Boolean {
            val box = candidate.box
            return box.x0 >= 0 && box.x1 <= width && box.y1 - estimate >= 0 && box.y1 <= height
        }
        fun besideRule(text: String, at: Double): List<Candidate> {
            val span = PMChartGeometry.textWidth(text, estimate)
            fun place(x: Double, y: Double, anchor: Anchor) = Candidate(x, y, anchor, boxAt(span, x, y, anchor, estimate))
            if (upright) {
                val above = at - RULE_LABEL_GAP
                val below = at + RULE_LABEL_GAP + estimate
                return listOf(place(width, above, Anchor.End), place(width, below, Anchor.End), place(0.0, above, Anchor.Start), place(0.0, below, Anchor.Start))
            }
            val top = ROTATED_LABEL_BASELINE
            val bottom = height - RULE_LABEL_GAP
            return listOf(place(at, top, Anchor.End), place(at + RULE_LABEL_GAP, top, Anchor.Start), place(at, bottom, Anchor.End), place(at + RULE_LABEL_GAP, bottom, Anchor.Start))
        }
        fun byPoint(text: String, x: Double, y: Double): List<Candidate> {
            val span = PMChartGeometry.textWidth(text, estimate)
            fun around(baseline: Double): Candidate {
                val anchor = if (x - span / 2 < 0) Anchor.Start else if (x + span / 2 > width) Anchor.End else Anchor.Middle
                val at = when (anchor) {
                    Anchor.Start -> 0.0
                    Anchor.End -> width
                    Anchor.Middle -> x
                }
                return Candidate(at, baseline, anchor, boxAt(span, at, baseline, anchor, estimate))
            }
            val gap = PMChartGeometry.MARKER_RADIUS + 2
            val top = around(ROTATED_LABEL_BASELINE)
            return listOfNotNull(
                around(y - gap),
                around(y + gap + estimate),
                top.takeUnless { overlap(it.box, dot(x, y, PMChartGeometry.MARKER_RADIUS)) },
            )
        }
        val points = mapped.marks.map { it.key to dot(it.x, it.y, PMChartGeometry.MARKER_RADIUS) }
        val placed = mutableListOf<Label>()
        val taken = mutableListOf<Box>()
        val unlabelled = mutableListOf<String>()
        fun place(key: String, text: String, candidates: List<Candidate>) {
            val clear = candidates.firstOrNull { candidate ->
                inside(candidate) &&
                    !overData(candidate.box, data) &&
                    points.none { (other, box) -> other != key && overlap(candidate.box, box) } &&
                    taken.none { overlap(candidate.box, it) }
            }
            if (clear == null) {
                unlabelled += key
                return
            }
            placed += Label(key, text, clear.x, clear.y, clear.anchor)
            taken += clear.box
        }
        for (rule in mapped.rules) rule.label?.let { place(rule.key, it, besideRule(it, rule.at)) }
        for (span in mapped.spans) span.label?.let { place(span.key, it, besideRule(it, min(span.from, span.to))) }
        for (mark in mapped.marks) place(mark.key, mark.label, byPoint(mark.label, mark.x, mark.y))
        return Layers(
            wash,
            Ink(
                spans = mapped.spans.map { ruleAt(it.from) to ruleAt(it.to) },
                rules = mapped.rules.map { ruleAt(it.at) },
                marks = mapped.marks.map { it.x to it.y },
                labels = placed,
                unlabelled = unlabelled,
            ),
        )
    }

    /** What the readout says of an annotation whose label is not drawn, and the reading it is read at (`AnnotationNote`). */
    data class Note(val at: Int?, val row: PMChartReadoutRow)

    /** What a note's row key starts with, so it never meets a series' key. */
    private const val NOTE_KEY = "annotation-"

    /**
     * `annotationNotes`: a note for each annotation whose label has no clear
     * place, a line's and a band's read at every reading, a point's at the
     * reading `readingAt` gives for its place.
     */
    fun notes(
        annotations: List<PMChartAnnotation>?,
        baseline: PMChartBaseline?,
        mapped: Mapped?,
        layers: Layers?,
        format: PMValueFormat?,
        text: PMChartFormat,
        readingAt: (Double, Double) -> Int?,
    ): List<Note> {
        val unlabelled = layers?.ink?.unlabelled.orEmpty()
        if (unlabelled.isEmpty()) return emptyList()
        fun note(key: String, label: String, value: String, at: Int?) = Note(at, PMChartReadoutRow(NOTE_KEY + key, label, value, PMChartPaint.Axis))
        return unlabelled.mapNotNull { key ->
            if (key == "baseline") {
                val label = baseline?.label ?: return@mapNotNull null
                return@mapNotNull note(key, label, text.number(baseline.value, format), null)
            }
            when (val annotation = annotations?.getOrNull(key.substringAfter('-').toInt())) {
                is PMChartAnnotation.Line -> annotation.value.label?.let { note(key, it, text.number(annotation.value.value, format), null) }
                is PMChartAnnotation.Band -> annotation.value.label?.let {
                    val low = min(annotation.value.from, annotation.value.to)
                    val high = max(annotation.value.from, annotation.value.to)
                    note(key, it, "${text.number(low, format)}–${text.number(high, format)}", null)
                }
                is PMChartAnnotation.Point -> {
                    val mark = mapped?.marks?.firstOrNull { it.key == key }
                    mark?.let { readingAt(it.x, it.y) }?.let { at -> note(key, annotation.value.label, text.number(annotation.value.y, format), at) }
                }
                null -> null
            }
        }
    }

    /** The notes read at a reading: every line's and band's, and each point's nearest it (`notesAt`). */
    fun notesAt(notes: List<Note>, at: Int): List<PMChartReadoutRow> = notes.filter { it.at == null || it.at == at }.map { it.row }
}

/* The readout and the twin ------------------------------------------------- */

/** One row of the readout: the series, its printed value and its paint (`ChartTooltipRow`). */
internal data class PMChartReadoutRow(val key: String, val label: String, val value: String, val paint: PMChartPaint)

/** One column of the twin (`ChartTwinColumn`): its heading, and whether it holds figures. */
internal data class PMChartTwinColumn(val label: String, val numeric: Boolean = false)

/** The twin's columns and its rows, every cell printed as the readout prints it. */
internal data class PMChartTwin(val columns: List<PMChartTwinColumn>, val rows: List<List<String>>)

internal object PMChartReadouts {
    /** `readingRows`: every series at a row, a gap printed as the catalog's `noData`. */
    fun rows(rows: List<PMChartRow>, index: Int, series: List<PMChartResolved>, format: PMValueFormat?, text: PMChartFormat, noData: String): List<PMChartReadoutRow> {
        val row = rows.getOrNull(index)
        return series.map { entry ->
            val value = row?.measure(entry.key)
            PMChartReadoutRow(entry.key, entry.label, if (value == null) noData else text.number(value, format), entry.paint)
        }
    }

    /** What a reader hears at a position (`announcement`): the category, then every series' value. */
    fun announcement(category: String, rows: List<PMChartReadoutRow>): String {
        if (rows.isEmpty()) return ""
        val values = rows.joinToString(", ") { "${it.label} ${it.value}" }
        return if (category.isEmpty()) values else "$category: $values"
    }

    /** One series first, its category last, for a reader walking the series (`seriesAnnouncement`). */
    fun seriesAnnouncement(category: String, row: PMChartReadoutRow): String {
        val lead = "${row.label}: ${row.value}"
        return if (category.isEmpty()) lead else "$lead — $category"
    }

    /** A series chart's twin columns (`twinColumns`): the x column, then one per series. */
    fun twinColumns(x: PMChartXAxis, series: List<PMChartResolved>): List<PMChartTwinColumn> =
        listOf(PMChartTwinColumn(x.label ?: columnName(x.key))) + series.map { PMChartTwinColumn(it.label, numeric = true) }

    /** A series chart's twin rows (`twinRows`): every series, shown or hidden, a gap empty. */
    fun twinRows(rows: List<PMChartRow>, categories: List<String>, series: List<PMChartResolved>, format: PMValueFormat?, text: PMChartFormat): List<List<String>> =
        rows.mapIndexed { index, row ->
            listOf(categories.getOrNull(index) ?: "") + series.map { entry -> row.measure(entry.key)?.let { text.number(it, format) } ?: "" }
        }

    /** A field name as a heading (`columnName`): `firstResponse` is `First response`. */
    fun columnName(key: String): String {
        val spaced = key
            .replace(Regex("([a-z0-9])([A-Z])"), "$1 $2")
            .replace(Regex("[_-]+"), " ")
        if (spaced.isEmpty()) return spaced
        return spaced.substring(0, 1).uppercase() + spaced.substring(1).lowercase()
    }

    /** The summary the plot speaks at rest, then the activation hint when the chart can be activated (`spokenSummary`). */
    fun spoken(summary: String, messages: PMChartMessages, selectable: Boolean): String =
        if (selectable) "$summary ${messages.activationHint}" else summary

    /** `summaryFor`: the catalog's sentence of the chart's name, its series, its rows and its measures. */
    fun summary(messages: PMChartMessages, label: String, series: List<PMChartResolved>, rows: Int, selectable: Boolean, measure: String? = null, xMeasure: String? = null): String =
        spoken(
            messages.summary(PMChartSummaryFacts(label = label, series = series.map { it.label }, points = rows.toDouble(), measure = measure, xMeasure = xMeasure)),
            messages, selectable,
        )
}

/* The reading -------------------------------------------------------------- */

/** Where a reader is (`ReadingPosition`): a position along the walk, and the series walked at it. */
internal data class PMChartReading(val index: Int? = null, val series: Int? = null) {
    val active: Boolean get() = index != null
}

/** A key the plot takes (`reading.ts`); `Activate` is Enter and Space, which the reading leaves to the member. */
internal enum class PMChartKey { Next, Previous, First, Last, Up, Down, Escape, Activate }

internal object PMChartWalk {
    /**
     * The reading after `key` (`createReading`'s `key`), or null when the key is not the chart's:
     * the first Right lands on the first position and the first Left on the last; they stop at the
     * ends unless `wrap`; Up and Down walk the series once a position is read; Escape clears.
     */
    fun key(now: PMChartReading, key: PMChartKey, count: Int, seriesCount: Int = 1, walkSeries: Boolean = false, wrap: Boolean = false, seriesStart: Int? = null): PMChartReading? {
        if (count == 0) return null
        fun step(delta: Int): PMChartReading = now.copy(
            index = when {
                now.index == null -> if (delta > 0) 0 else count - 1
                wrap -> ((now.index + delta) % count + count) % count
                else -> min(count - 1, max(0, now.index + delta))
            },
        )
        return when (key) {
            PMChartKey.Next -> step(1)
            PMChartKey.Previous -> step(-1)
            PMChartKey.First -> now.copy(index = 0)
            PMChartKey.Last -> now.copy(index = count - 1)
            PMChartKey.Up, PMChartKey.Down -> {
                if (!walkSeries || seriesCount <= 1 || now.index == null) return null
                val delta = if (key == PMChartKey.Up) -1 else 1
                now.copy(
                    series = when (now.series) {
                        null -> if (delta > 0) 0 else seriesCount - 1
                        else -> min(seriesCount - 1, max(0, now.series + delta))
                    },
                )
            }
            PMChartKey.Escape -> if (now.index == null) null else PMChartReading(null, seriesStart)
            PMChartKey.Activate -> null
        }
    }

    /** The reading clamped to what the chart holds (`readingView`); it is active only over data. */
    fun view(now: PMChartReading, count: Int, seriesCount: Int = 1): PMChartReading = PMChartReading(
        index = now.index?.let { min(max(0, count - 1), max(0, it)) },
        series = now.series?.let { min(max(0, seriesCount - 1), max(0, it)) },
    )

    /** Whether a reading shows anything: a position, over data (`ReadingView.active`). */
    fun active(now: PMChartReading, count: Int): Boolean = now.index != null && count > 0
}

/* The brush and the x-domain ---------------------------------------------- */

/** The brush (`BrushState`): the row it started from, the row it reaches, and whether it was committed. */
internal data class PMChartBrushState(val anchor: Int, val edge: Int, val committed: Boolean)

/** What LineChart and AreaChart share over a continuous x (`line-chart.ts`, `brush.ts`). */
internal object PMChartRange {
    /** Each row's x-domain value (`domainValuesOf`): epoch milliseconds, the number, or none on a band. */
    fun domainValues(rows: List<PMChartRow>, key: String, kind: PMChartScaleKind, continuous: Boolean): List<Double?> =
        rows.map { row ->
            when {
                !continuous -> null
                kind == PMChartScaleKind.Linear -> row.measure(key)
                else -> row.text(key)?.let { PMChartTime.parse(it) }
            }
        }

    /**
     * The brush after Shift and an arrow from the reading at `at` (`createBrush`'s
     * key): it extends an uncommitted brush, or starts one at the reading.
     */
    fun extend(state: PMChartBrushState?, at: Int?, count: Int, forward: Boolean): PMChartBrushState {
        val delta = if (forward) 1 else -1
        val next = if (at == null) (if (delta > 0) 0 else count - 1) else min(count - 1, max(0, at + delta))
        val anchor = if (state != null && !state.committed) state.anchor else (at ?: next)
        return PMChartBrushState(anchor, next, committed = false)
    }

    /** The brush's two ends along the plot (`brushSpan`); null when an end has no position. */
    fun span(positions: List<Double?>, state: PMChartBrushState): Pair<Double, Double>? {
        val from = positions.getOrNull(state.anchor) ?: return null
        val to = positions.getOrNull(state.edge) ?: return null
        return from to to
    }

    /**
     * What `onBrushEnd` receives (`brushValues`): the two rows sorted by their
     * x-domain values, as written on a time axis and as numbers on a linear one.
     */
    fun values(rows: List<PMChartRow>, key: String, kind: PMChartScaleKind, domain: List<Double?>, anchor: Int, edge: Int): PMChartBrushRange? {
        val (low, high) = listOf(anchor, edge).sortedBy { domain.getOrNull(it) ?: 0.0 }
        return if (kind == PMChartScaleKind.Time) {
            PMChartBrushRange.Time(Pair(rows.getOrNull(low)?.get(key)?.written ?: "", rows.getOrNull(high)?.get(key)?.written ?: ""))
        } else {
            PMChartBrushRange.Linear(Pair(rows.getOrNull(low)?.measure(key) ?: 0.0, rows.getOrNull(high)?.measure(key) ?: 0.0))
        }
    }
}

/* Paths -------------------------------------------------------------------- */

/**
 * A path as d3-shape's generators trace it, command by command: a move, a
 * line, a cubic, an arc about a centre (canvas angles, radians from the
 * positive x axis, clockwise down the screen) and a close. The Compose side
 * draws it (`toPath`); a test writes it as d3-path's string.
 */
internal class PMChartPath {
    sealed interface Op {
        data class Move(val x: Double, val y: Double) : Op
        data class Line(val x: Double, val y: Double) : Op
        data class Cubic(val x1: Double, val y1: Double, val x2: Double, val y2: Double, val x: Double, val y: Double) : Op
        data class Arc(val cx: Double, val cy: Double, val r: Double, val a0: Double, val a1: Double, val ccw: Boolean) : Op
        data object Close : Op
    }

    val ops = mutableListOf<Op>()
    val isEmpty: Boolean get() = ops.isEmpty()

    fun moveTo(x: Double, y: Double) { ops += Op.Move(x, y) }
    fun lineTo(x: Double, y: Double) { ops += Op.Line(x, y) }
    fun cubicTo(x1: Double, y1: Double, x2: Double, y2: Double, x: Double, y: Double) { ops += Op.Cubic(x1, y1, x2, y2, x, y) }
    fun arc(cx: Double, cy: Double, r: Double, a0: Double, a1: Double, ccw: Boolean) { ops += Op.Arc(cx, cy, r, a0, a1, ccw) }
    fun close() { ops += Op.Close }
}

/** The curve a line or an area takes between its points (`PathCurve`). */
internal enum class PMChartCurve { Monotone, Linear, Step }

internal object PMChartPaths {
    /** d3-shape's curve state machine, one per curve: its points, its line's start and end. */
    private abstract class Curve(val path: PMChartPath) {
        var line: Double = Double.NaN
        var started = false
        fun areaStart() { line = 0.0 }
        fun areaEnd() { line = Double.NaN }
        abstract fun lineStart()
        abstract fun lineEnd()
        abstract fun point(x: Double, y: Double)

        /** d3's `this._line || (this._line !== 0 && this._point === 1)`, then `this._line = 1 - this._line`. */
        fun endLine(onePoint: Boolean) {
            val truthy = !line.isNaN() && line != 0.0
            if (truthy || (line != 0.0 && onePoint)) path.close()
            line = 1 - line
        }

        fun startPoint(x: Double, y: Double) {
            if (!line.isNaN() && line != 0.0) path.lineTo(x, y) else path.moveTo(x, y)
        }
    }

    private class Linear(path: PMChartPath) : Curve(path) {
        var count = 0
        override fun lineStart() { count = 0 }
        override fun lineEnd() = endLine(count == 1)
        override fun point(x: Double, y: Double) {
            if (count == 0) {
                count = 1
                startPoint(x, y)
            } else {
                count = 2
                path.lineTo(x, y)
            }
        }
    }

    /**
     * `curveStepAfter`: the value holds until the next point's x. In an area,
     * the way back along the baseline steps before, as d3's curve flips its
     * `t` at each line's end.
     */
    private class StepAfter(path: PMChartPath) : Curve(path) {
        var t = 1.0
        var count = 0
        var px = Double.NaN
        var py = Double.NaN
        override fun lineStart() {
            px = Double.NaN
            py = Double.NaN
            count = 0
        }
        override fun lineEnd() {
            if (0 < t && t < 1 && count == 2) path.lineTo(px, py)
            val truthy = !line.isNaN() && line != 0.0
            if (truthy || (line != 0.0 && count == 1)) path.close()
            if (line >= 0) {
                t = 1 - t
                line = 1 - line
            }
        }
        override fun point(x: Double, y: Double) {
            if (count == 0) {
                count = 1
                startPoint(x, y)
            } else {
                count = 2
                if (t <= 0) {
                    path.lineTo(px, y)
                    path.lineTo(x, y)
                } else {
                    val x1 = px * (1 - t) + x * t
                    path.lineTo(x1, py)
                    path.lineTo(x1, y)
                }
            }
            px = x
            py = y
        }
    }

    /** `curveMonotoneX` (Steffen's method): a cubic that never overshoots its points. */
    private class MonotoneX(path: PMChartPath) : Curve(path) {
        var x0 = Double.NaN
        var y0 = Double.NaN
        var x1 = Double.NaN
        var y1 = Double.NaN
        var t0 = Double.NaN
        var count = 0

        override fun lineStart() {
            x0 = Double.NaN; x1 = Double.NaN; y0 = Double.NaN; y1 = Double.NaN; t0 = Double.NaN
            count = 0
        }

        override fun lineEnd() {
            when (count) {
                2 -> path.lineTo(x1, y1)
                3 -> curve(t0, slope2(t0))
            }
            endLine(count == 1)
        }

        override fun point(x: Double, y: Double) {
            var t1 = Double.NaN
            if (x == x1 && y == y1) return
            when (count) {
                0 -> {
                    count = 1
                    startPoint(x, y)
                }
                1 -> count = 2
                2 -> {
                    count = 3
                    t1 = slope3(x, y)
                    curve(slope2(t1), t1)
                }
                else -> {
                    t1 = slope3(x, y)
                    curve(t0, t1)
                }
            }
            x0 = x1; x1 = x
            y0 = y1; y1 = y
            t0 = t1
        }

        private fun sign(v: Double) = if (v < 0) -1.0 else 1.0

        private fun slope3(x2: Double, y2: Double): Double {
            val h0 = x1 - x0
            val h1 = x2 - x1
            // d3 divides by `h0 || h1 < 0 && -0`: a zero span takes the sign of the other.
            val s0 = (y1 - y0) / (if (h0 != 0.0) h0 else if (h1 < 0) -0.0 else 0.0)
            val s1 = (y2 - y1) / (if (h1 != 0.0) h1 else if (h0 < 0) -0.0 else 0.0)
            val p = (s0 * h1 + s1 * h0) / (h0 + h1)
            val slope = (sign(s0) + sign(s1)) * min(min(abs(s0), abs(s1)), PMChartMath.HALF * abs(p))
            return if (slope.isNaN() || slope == 0.0) 0.0 else slope
        }

        private fun slope2(t: Double): Double {
            val h = x1 - x0
            return if (h != 0.0 && !h.isNaN()) (3 * (y1 - y0) / h - t) / 2 else t
        }

        private fun curve(t0: Double, t1: Double) {
            val dx = (x1 - x0) / 3
            path.cubicTo(x0 + dx, y0 + dx * t0, x1 - dx, y1 - dx * t1, x1, y1)
        }
    }

    private fun curveOf(kind: PMChartCurve, path: PMChartPath): Curve = when (kind) {
        PMChartCurve.Monotone -> MonotoneX(path)
        PMChartCurve.Linear -> Linear(path)
        PMChartCurve.Step -> StepAfter(path)
    }

    /** `linePath`: a line through the defined points, broken at each gap. */
    fun line(points: List<Pair<Double, Double>?>, curve: PMChartCurve = PMChartCurve.Monotone): PMChartPath {
        val path = PMChartPath()
        val output = curveOf(curve, path)
        var defined = false
        for (i in 0..points.size) {
            val point = points.getOrNull(i)
            if ((i < points.size && point != null) != defined) {
                defined = !defined
                if (defined) output.lineStart() else output.lineEnd()
            }
            if (defined && point != null) output.point(point.first, point.second)
        }
        return path
    }

    /** `areaPath`: each defined run as a closed shape from the line down to `baseline`. */
    fun area(points: List<Pair<Double, Double>?>, baseline: Double, curve: PMChartCurve = PMChartCurve.Monotone): PMChartPath =
        band(points, points.map { point -> point?.let { it.first to baseline } }, curve)

    /** An area between two lines: `top` forward, then `bottom` back, each defined run closed. */
    fun band(top: List<Pair<Double, Double>?>, bottom: List<Pair<Double, Double>?>, curve: PMChartCurve = PMChartCurve.Monotone): PMChartPath {
        val path = PMChartPath()
        val output = curveOf(curve, path)
        var defined = false
        var j = 0
        for (i in 0..top.size) {
            val point = top.getOrNull(i)
            if ((i < top.size && point != null && bottom[i] != null) != defined) {
                defined = !defined
                if (defined) {
                    j = i
                    output.areaStart()
                    output.lineStart()
                } else {
                    output.lineEnd()
                    output.lineStart()
                    for (k in i - 1 downTo j) bottom[k]?.let { output.point(it.first, it.second) }
                    output.lineEnd()
                    output.areaEnd()
                }
            }
            if (defined && point != null) output.point(point.first, point.second)
        }
        return path
    }

    /** One segment's share of a ring (`ArcSegment`). */
    data class ArcSegment(val key: String, val share: Double)

    /** A ring's arc (`RingArc`): its path, its hit target and the angle of its middle, from 12 o'clock. */
    data class RingArc(val key: String, val path: PMChartPath?, val hit: PMChartPath?, val midAngle: Double, val start: Double, val end: Double)

    /** `ringArcs`: each segment's arc, in order clockwise from 12 o'clock, with a gap and rounded corners. */
    fun ring(segments: List<ArcSegment>, outerRadius: Double, thickness: Double, gap: Double, cornerRadius: Double, minHit: Double = 0.0): List<RingArc> {
        val inner = max(0.0, outerRadius - thickness)
        val mid = (outerRadius + inner) / 2
        val pad = if (mid <= 0) 0.0 else gap / mid
        val grow = max(0.0, (minHit - thickness) / 2)
        val minSweep = if (mid <= 0) 0.0 else minHit / mid
        var at = 0.0
        return segments.map { segment ->
            val sweep = max(0.0, segment.share) * PI * 2
            val midAngle = at + sweep / 2
            val hitSweep = max(sweep, minSweep)
            val arc = RingArc(
                segment.key,
                if (sweep > 0) arc(inner, outerRadius, at, at + sweep, cornerRadius, pad) else null,
                if (sweep > 0) arc(max(0.0, inner - grow), outerRadius + grow, midAngle - hitSweep / 2, midAngle + hitSweep / 2, 0.0, 0.0) else null,
                midAngle, at, at + sweep,
            )
            at += sweep
            arc
        }
    }

    private const val EPSILON = 1e-12
    private const val HALF_PI = PI / 2
    private const val TAU = PI * 2

    private fun asinClamped(x: Double) = if (x >= 1) HALF_PI else if (x <= -1) -HALF_PI else asin(x)
    private fun acosClamped(x: Double) = if (x > 1) 0.0 else if (x < -1) PI else acos(x)

    private fun intersect(x0: Double, y0: Double, x1: Double, y1: Double, x2: Double, y2: Double, x3: Double, y3: Double): Pair<Double, Double>? {
        val x10 = x1 - x0
        val y10 = y1 - y0
        val x32 = x3 - x2
        val y32 = y3 - y2
        var t = y32 * x10 - x32 * y10
        if (t * t < EPSILON) return null
        t = (x32 * (y0 - y2) - y32 * (x0 - x2)) / t
        return (x0 + t * x10) to (y0 + t * y10)
    }

    private class Tangents(val cx: Double, val cy: Double, val x01: Double, val y01: Double, val x11: Double, val y11: Double)

    private fun cornerTangents(x0: Double, y0: Double, x1: Double, y1: Double, r1: Double, rc: Double, cw: Boolean): Tangents {
        val x01 = x0 - x1
        val y01 = y0 - y1
        val lo = (if (cw) rc else -rc) / sqrt(x01 * x01 + y01 * y01)
        val ox = lo * y01
        val oy = -lo * x01
        val x11 = x0 + ox
        val y11 = y0 + oy
        val x10 = x1 + ox
        val y10 = y1 + oy
        val x00 = (x11 + x10) / 2
        val y00 = (y11 + y10) / 2
        val dx = x10 - x11
        val dy = y10 - y11
        val d2 = dx * dx + dy * dy
        val r = r1 - rc
        val bigD = x11 * y10 - x10 * y11
        val d = (if (dy < 0) -1 else 1) * sqrt(max(0.0, r * r * d2 - bigD * bigD))
        var cx0 = (bigD * dy - dx * d) / d2
        var cy0 = (-bigD * dx - dy * d) / d2
        val cx1 = (bigD * dy + dx * d) / d2
        val cy1 = (-bigD * dx + dy * d) / d2
        val dx0 = cx0 - x00
        val dy0 = cy0 - y00
        val dx1 = cx1 - x00
        val dy1 = cy1 - y00
        if (dx0 * dx0 + dy0 * dy0 > dx1 * dx1 + dy1 * dy1) {
            cx0 = cx1
            cy0 = cy1
        }
        return Tangents(cx0, cy0, -ox, -oy, cx0 * (r1 / r - 1), cy0 * (r1 / r - 1))
    }

    /**
     * d3-shape's `arc`: a ring's sector from `start` to `end` (radians clockwise from 12
     * o'clock), its ends padded by `padAngle` along the pad radius and its corners rounded by
     * `corner`, about the origin.
     */
    fun arc(innerRadius: Double, outerRadius: Double, start: Double, end: Double, corner: Double, padAngle: Double): PMChartPath {
        val path = PMChartPath()
        var r0 = innerRadius
        var r1 = outerRadius
        val a0 = start - HALF_PI
        val a1 = end - HALF_PI
        val da = abs(a1 - a0)
        val cw = a1 > a0
        if (r1 < r0) {
            val r = r1
            r1 = r0
            r0 = r
        }
        if (!(r1 > EPSILON)) {
            path.moveTo(0.0, 0.0)
        } else if (da > TAU - EPSILON) {
            path.moveTo(r1 * cos(a0), r1 * sin(a0))
            path.arc(0.0, 0.0, r1, a0, a1, !cw)
            if (r0 > EPSILON) {
                path.moveTo(r0 * cos(a1), r0 * sin(a1))
                path.arc(0.0, 0.0, r0, a1, a0, cw)
            }
        } else {
            var a01 = a0
            var a11 = a1
            var a00 = a0
            var a10 = a1
            var da0 = da
            var da1 = da
            val ap = padAngle / 2
            val rp = if (ap > EPSILON) sqrt(r0 * r0 + r1 * r1) else 0.0
            val rc = min(abs(r1 - r0) / 2, corner)
            var rc0 = rc
            var rc1 = rc
            if (rp > EPSILON) {
                var p0 = asinClamped(rp / r0 * sin(ap))
                var p1 = asinClamped(rp / r1 * sin(ap))
                da0 -= p0 * 2
                if (da0 > EPSILON) {
                    p0 *= if (cw) 1.0 else -1.0
                    a00 += p0
                    a10 -= p0
                } else {
                    da0 = 0.0
                    a00 = (a0 + a1) / 2
                    a10 = a00
                }
                da1 -= p1 * 2
                if (da1 > EPSILON) {
                    p1 *= if (cw) 1.0 else -1.0
                    a01 += p1
                    a11 -= p1
                } else {
                    da1 = 0.0
                    a01 = (a0 + a1) / 2
                    a11 = a01
                }
            }
            val x01 = r1 * cos(a01)
            val y01 = r1 * sin(a01)
            val x10 = r0 * cos(a10)
            val y10 = r0 * sin(a10)
            var x11 = 0.0
            var y11 = 0.0
            var x00 = 0.0
            var y00 = 0.0
            if (rc > EPSILON) {
                x11 = r1 * cos(a11)
                y11 = r1 * sin(a11)
                x00 = r0 * cos(a00)
                y00 = r0 * sin(a00)
                if (da < PI) {
                    val oc = intersect(x01, y01, x00, y00, x11, y11, x10, y10)
                    if (oc != null) {
                        val ax = x01 - oc.first
                        val ay = y01 - oc.second
                        val bx = x11 - oc.first
                        val by = y11 - oc.second
                        val kc = 1 / sin(acosClamped((ax * bx + ay * by) / (sqrt(ax * ax + ay * ay) * sqrt(bx * bx + by * by))) / 2)
                        val lc = sqrt(oc.first * oc.first + oc.second * oc.second)
                        rc0 = min(rc, (r0 - lc) / (kc - 1))
                        rc1 = min(rc, (r1 - lc) / (kc + 1))
                    } else {
                        rc0 = 0.0
                        rc1 = 0.0
                    }
                }
            }
            if (!(da1 > EPSILON)) {
                path.moveTo(x01, y01)
            } else if (rc1 > EPSILON) {
                val t0 = cornerTangents(x00, y00, x01, y01, r1, rc1, cw)
                val t1 = cornerTangents(x11, y11, x10, y10, r1, rc1, cw)
                path.moveTo(t0.cx + t0.x01, t0.cy + t0.y01)
                if (rc1 < rc) {
                    path.arc(t0.cx, t0.cy, rc1, atan2(t0.y01, t0.x01), atan2(t1.y01, t1.x01), !cw)
                } else {
                    path.arc(t0.cx, t0.cy, rc1, atan2(t0.y01, t0.x01), atan2(t0.y11, t0.x11), !cw)
                    path.arc(0.0, 0.0, r1, atan2(t0.cy + t0.y11, t0.cx + t0.x11), atan2(t1.cy + t1.y11, t1.cx + t1.x11), !cw)
                    path.arc(t1.cx, t1.cy, rc1, atan2(t1.y11, t1.x11), atan2(t1.y01, t1.x01), !cw)
                }
            } else {
                path.moveTo(x01, y01)
                path.arc(0.0, 0.0, r1, a01, a11, !cw)
            }
            if (!(r0 > EPSILON) || !(da0 > EPSILON)) {
                path.lineTo(x10, y10)
            } else if (rc0 > EPSILON) {
                val t0 = cornerTangents(x10, y10, x11, y11, r0, -rc0, cw)
                val t1 = cornerTangents(x01, y01, x00, y00, r0, -rc0, cw)
                path.lineTo(t0.cx + t0.x01, t0.cy + t0.y01)
                if (rc0 < rc) {
                    path.arc(t0.cx, t0.cy, rc0, atan2(t0.y01, t0.x01), atan2(t1.y01, t1.x01), !cw)
                } else {
                    path.arc(t0.cx, t0.cy, rc0, atan2(t0.y01, t0.x01), atan2(t0.y11, t0.x11), !cw)
                    path.arc(0.0, 0.0, r0, atan2(t0.cy + t0.y11, t0.cx + t0.x11), atan2(t1.cy + t1.y11, t1.cx + t1.x11), cw)
                    path.arc(t1.cx, t1.cy, rc0, atan2(t1.y11, t1.x11), atan2(t1.y01, t1.x01), !cw)
                }
            } else {
                path.arc(0.0, 0.0, r0, a10, a00, cw)
            }
        }
        path.close()
        return path
    }
}

/* Polar -------------------------------------------------------------------- */

/** `polar.ts`: angles run clockwise from 12 o'clock, and a point at θ, r lies at (sin θ · r, −cos θ · r). */
internal object PMChartPolar {
    fun angle(index: Int, count: Int): Double = if (count <= 0) 0.0 else PI * 2 * index / count

    fun point(angle: Double, radius: Double): Pair<Double, Double> = sin(angle) * radius to -cos(angle) * radius

    /** `radialScale`: zero to the domain maximum, nice'd, over the radius. */
    fun radialScale(maximum: Double, radius: Double, tickCount: Double = RADIAL_TICKS): PMContinuousScale {
        val top = if (maximum.isFinite() && maximum > 0) maximum else 1.0
        return PMChartScales.continuous(false, 0.0 to top, 0.0 to max(0.0, radius), tickCount)
    }

    /** A ring through the spokes, a polygon (`ringPath`). */
    fun ring(angles: List<Double>, radius: Double): PMChartPath {
        val path = PMChartPath()
        if (angles.isEmpty() || radius <= 0) return path
        angles.forEachIndexed { index, angle ->
            val (x, y) = point(angle, radius)
            if (index == 0) path.moveTo(x, y) else path.lineTo(x, y)
        }
        path.close()
        return path
    }

    /** A series' profile (`profilePath`): straight edges spoke to spoke, broken at a gap. */
    fun profile(points: List<Pair<Double, Double>?>): PMChartPath {
        if (points.size < 2) return PMChartPath()
        if (points.all { it != null }) {
            val path = PMChartPath()
            points.forEachIndexed { index, point ->
                if (index == 0) path.moveTo(point!!.first, point.second) else path.lineTo(point!!.first, point.second)
            }
            path.close()
            return path
        }
        return PMChartPaths.line(points + listOf(points[0]), PMChartCurve.Linear)
    }

    private const val RADIAL_TICKS = 4.0
}
