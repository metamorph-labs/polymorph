// Histogram (`design/components/histogram.md`): the distribution of one
// sample, drawn on Compose's canvas from the engine's model (`histogram.ts`,
// ported here as `PMHistogramModel`): the raw observations binned by d3's
// `bin` (Sturges' count by default, `bins` as a target, thresholds on clean
// steps; every bin half-open but the last), the bins touching but for a 1dp
// surface gap each side of a shared edge, their tops rounded, in `chart.1`. A
// bin with no observations draws nothing. The count axis always starts at
// zero; the x axis is linear, its ticks at bin edges thinned to clean steps,
// a label that centred would leave the plot anchored at its end. The bins
// rise from the zero line a stagger step apart; with a reading, the others
// ease to the lift.
//
// The reading walks the bins; a touch reads the bin under the finger and a
// tap on the bin already read calls `onSelect` with its edges and count. The
// readout and the reading say the bin's range and its count. Each bin is a
// TalkBack node over its hit area.

package dev.polymorph.ui

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.graphics.drawscope.DrawScope
import kotlin.math.max

/** What Histogram draws from its props: the engine's `histogramModel`. */
internal class PMHistogramModel(
    props: PMHistogramProps,
    text: PMChartFormat,
    messages: PMChartMessages,
    box: PMChartBox?,
    estimate: Double = PMChartGeometry.ESTIMATED_TEXT,
) {
    class Bar(val index: Int, val hit: PMChartRect, val shape: PMChartBarShape?)
    class Plot(val width: Double, val height: Double, val zero: Double, val grid: List<PMChartRule>, val bars: List<Bar>, val zeroRule: PMChartRule)

    val bins: List<PMChartScales.Bin> = PMChartScales.binSample(props.data, props.bins)
    val ranges: List<String> = bins.map { "${text.number(it.from, props.x?.format)}–${text.number(it.to, props.x?.format)}" }
    val countLabel: String = props.y?.label ?: messages.countColumn
    val summary: String = PMChartReadouts.spoken(
        messages.summary(PMChartSummaryFacts(label = props.label, series = emptyList(), points = props.data.size.toDouble())),
        messages,
        props.onSelect != null,
    )
    val twin = PMChartTwin(
        listOf(PMChartTwinColumn(props.x?.label ?: messages.rangeColumn), PMChartTwinColumn(countLabel, numeric = true)),
        bins.mapIndexed { index, bin -> listOf(ranges.getOrNull(index) ?: "", text.number(bin.count.toDouble(), props.y?.format)) },
    )
    val yTicks: List<PMChartAxisTick>
    val xTicks: List<PMChartAxisTick>
    val positions: List<Double>
    val plot: Plot?

    init {
        val first = bins.firstOrNull()
        val last = bins.lastOrNull()
        if (box == null || box.width <= 0 || box.height <= 0 || first == null || last == null) {
            yTicks = emptyList()
            xTicks = emptyList()
            positions = emptyList()
            plot = null
        } else {
            val (width, height) = box
            val flat = !(last.to > first.from)
            val lo = if (flat) first.from - PMChartMath.HALF else first.from
            val hi = if (flat) first.from + PMChartMath.HALF else last.to
            val atX = { value: Double -> (value - lo) / (hi - lo) * width }
            val value = PMChartScales.continuous(
                false,
                PMChartScales.valueDomain(bins.map { it.count.toDouble() }, zero = true),
                height to 0.0,
                props.y?.ticks ?: PMChartMath.DEFAULT_VALUE_TICKS,
            )
            val zero = value.at(0.0)
            val edges = if (flat) listOf(first.from) else listOf(first.from) + bins.map { it.to }
            val widest = edges.maxOf { PMChartGeometry.textWidth(text.number(it, props.x?.format), estimate) }
            val kept = PMChartScales.thin(edges, PMChartGeometry.labelCapacity(width, widest, PMChartGeometry.LABEL_GAP)).toSet()
            val valueTicks = value.ticks.map { PMChartAxisTick(PMChartMath.js(it), value.at(it), text.number(it, props.y?.format)) }
            yTicks = valueTicks
            xTicks = PMChartCartesian.anchorAtEnds(
                edges.filter { it in kept }.map { PMChartAxisTick(PMChartMath.js(it), atX(it), text.number(it, props.x?.format)) },
                width, estimate, PMChartGeometry.LABEL_GAP,
            )
            positions = bins.map { atX((it.from + it.to) / 2) }
            val c = PMChartGeometry::crisp
            plot = Plot(
                width, height, zero,
                valueTicks.map { PMChartRule(0.0, c(it.at, 1.0), width, c(it.at, 1.0)) },
                bins.mapIndexed { index, bin ->
                    val from = if (flat) 0.0 else atX(bin.from)
                    val to = if (flat) width else atX(bin.to)
                    val start = from + (if (index > 0) EDGE_GAP else 0.0)
                    val span = max(0.0, to - (if (index < bins.size - 1) EDGE_GAP else 0.0) - start)
                    val top = value.at(bin.count.toDouble())
                    val (hitStart, hitSize) = PMChartGeometry.hitBox((from + to) / 2, to - from)
                    Bar(
                        index,
                        PMChartRect(hitStart, 0.0, hitSize, height),
                        if (bin.count > 0) PMChartBarShape(start, top, span, max(0.0, zero - top), PMBarEnd.Top, PMChartGeometry.BAR_END_RADIUS) else null,
                    )
                },
                PMChartRule(0.0, c(zero, 1.0), width, c(zero, 1.0)),
            )
        }
    }

    /** The readout's one row at a bin (`histogramReadout`): its count, in `chart.1`. */
    fun row(index: Int, format: PMValueFormat?, text: PMChartFormat): PMChartReadoutRow? =
        bins.getOrNull(index)?.let { PMChartReadoutRow(COUNT_KEY, countLabel, text.number(it.count.toDouble(), format), PMChartPaint.Slot(PMChartSlot.Slot1)) }

    /** What a reader hears at a bin: "10–15: 42". */
    fun announcement(index: Int, format: PMValueFormat?, text: PMChartFormat): String {
        val bin = bins.getOrNull(index) ?: return ""
        return "${ranges.getOrNull(index) ?: ""}: ${text.number(bin.count.toDouble(), format)}"
    }

    fun anchor(index: Int): PMChartAnchor? {
        val drawn = plot ?: return null
        val along = positions.getOrNull(index) ?: 0.0
        return PMChartAnchor(along, drawn.height / 2, opensStart = along > drawn.width / 2)
    }

    /** What `onSelect` receives at a bin (`histogramSelection`). */
    fun selection(index: Int?): PMHistogramSelection? =
        index?.let { bins.getOrNull(it) }?.let { PMHistogramSelection(bin = PMHistogramBin(from = it.from, to = it.to, count = it.count.toDouble())) }

    private companion object {
        /** The surface gap each side of a shared bin edge, the engine's `1`: two bins are the marks' gap apart. */
        const val EDGE_GAP = 1.0

        /** The readout row's key (`count`). */
        const val COUNT_KEY = "count"
    }
}

object PMHistogram : PMHistogramRendering {
    @Composable
    override fun Render(props: PMHistogramProps) = Chart(props)

    @Composable
    internal fun Chart(props: PMHistogramProps, reading: PMChartReading = PMChartReading()) {
        val theme = PM.theme
        val messages = props.messages ?: PMSpecDefault.chartMessages
        val text = remember(props.locale, messages) { PMChartText(props.locale, messages) }
        var shown by remember { mutableStateOf(reading) }
        val model = PMHistogramModel(props, text, messages, null)
        val count = model.bins.size
        val view = PMChartWalk.view(shown, count)
        val active = PMChartWalk.active(view, count)
        val style = PMChartTooltipStyle.of(props.tooltip)
        val format = props.y?.format
        val announcement = if (active) model.announcement(view.index ?: 0, format, text) else ""

        PMChartFrame(
            member = "Histogram",
            label = props.label,
            size = props.size ?: PMControlSize.Md,
            state = PMChartState.of(props.data.isEmpty(), props.loading),
            attributes = emptyMap(),
            empty = messages.empty,
            twin = model.twin,
            messages = messages,
            announcement = announcement.ifEmpty { null },
        ) {
            if (props.data.isEmpty()) {
                PMChartSkeleton()
                return@PMChartFrame
            }
            val lift = rememberPMChartLift(active)
            val entrance = rememberPMChartEntrance()
            PMChartPlot(
                label = props.label,
                spoken = if (active) announcement else model.summary,
                selectable = props.onSelect != null,
                reading = view,
                announcements = List(count) { model.announcement(it, format, text) },
                xAxis = true,
                onKey = { key, _ ->
                    val next = PMChartWalk.key(view, key, count)
                    if (next != null) shown = next
                    next != null
                },
                onRead = { index -> shown = PMChartReading(index) },
                onActivate = {
                    val onSelect = props.onSelect
                    if (onSelect != null) model.selection(view.index)?.let(onSelect)
                },
                readout = if (style.visible) {
                    {
                        val index = view.index ?: 0
                        model.row(index, format, text)?.let { PMChartReadout(if (style.hideLabel) null else model.ranges.getOrNull(index), listOf(it), style) }
                    }
                } else {
                    null
                },
            ) { box, estimate ->
                val measured = PMHistogramModel(props, text, messages, box, estimate)
                measured.plot?.let { Geometry(measured, it, view, lift, entrance, theme) }
            }
        }
    }

    private class Geometry(
        val model: PMHistogramModel,
        val plot: PMHistogramModel.Plot,
        val reading: PMChartReading,
        val lift: Float,
        val entrance: () -> Float,
        val theme: dev.polymorph.tokens.PMTheme,
    ) : PMChartPlotGeometry {
        override val yTicks = model.yTicks
        override val xTicks = model.xTicks
        override val hits: List<PMChartRect?> = plot.bars.map { it.hit }

        override fun indexAt(x: Double, y: Double): Int = PMChartGeometry.nearestIndex(model.positions, x)

        override fun anchor(index: Int): PMChartAnchor? = model.anchor(index)

        override fun DrawScope.marks(ink: PMChartInk) {
            for (rule in plot.grid) drawChartRule(rule, ink.grid)
            val elapsed = entrance()
            val paint = ink.color(PMChartPaint.Slot(PMChartSlot.Slot1))
            for (bar in plot.bars) {
                val shape = bar.shape ?: continue
                val rise = theme.staggered(elapsed, bar.index)
                val alpha = if (reading.index == null || reading.index == bar.index) 1f else lift
                val risen = if (rise >= 1f) shape else shape.copy(y = plot.zero + (shape.y - plot.zero) * rise, height = shape.height * rise)
                drawChartBar(risen, paint, alpha)
            }
            drawChartRule(plot.zeroRule, ink.axis)
        }
    }
}

/** Histogram's states, from the spec's States table, with a bin read. */
object HistogramStates : PMStates {
    override val member = "Histogram"

    private val firstResponse = List(200) { PMChartMath.jsRound(((it * 7919) % 1000) / 10.0) / 10 } +
        List(40) { 10 + PMChartMath.jsRound(((it * 104729) % 3500) / 10.0) / 10 }
    private val resolutionHours = List(150) { PMChartMath.jsRound(((it * 31) % 400) / 10.0) / 10 } +
        List(30) { 4 + PMChartMath.jsRound((it / 30.0) * (it / 30.0) * 680) / 10 }
    private val few = listOf(2.1, 3.4, 3.8, 4.2, 5.0, 5.5, 6.1, 6.8, 7.2, 8.0, 9.4, 11.2, 12.8, 14.5)
    private val orderValues = List(120) { (((it * 53) % 140) + ((it * 17) % 23)).toDouble() }
    private val minutes = PMHistogramXAxis(label = "Minutes to first response")
    private val week = PMHistogramProps(data = firstResponse, label = "First response time, this week", x = minutes)

    override val entries: List<PMStateEntry>
        get() = listOf(
            PMStateEntry("first-response minutes", expect = mapOf("size" to "md")) { PMHistogram.Render(week) },
            PMStateEntry("skewed") {
                PMHistogram(data = resolutionHours, label = "Resolution time, this month", x = PMHistogramXAxis(label = "Hours to resolution"))
            },
            PMStateEntry("few points") { PMHistogram(data = few, label = "First responses, new queue", x = PMHistogramXAxis(label = "Minutes")) },
            PMStateEntry("bins override") {
                PMHistogram(bins = 20.0, data = firstResponse, label = "First response time, the finer read", x = minutes)
            },
            PMStateEntry("format") {
                PMHistogram(
                    data = orderValues,
                    label = "Order values",
                    x = PMHistogramXAxis(label = "Order value", format = PMValueFormat(style = PMValueFormatStyle.Currency, currency = "USD")),
                )
            },
            PMStateEntry("empty", expect = mapOf("state" to "empty")) { PMHistogram(data = emptyList(), label = "First response time, this week") },
            PMStateEntry("loading", expect = mapOf("state" to "loading")) {
                PMHistogram(data = firstResponse, label = "First response time, this week", loading = true)
            },
            PMStateEntry("tooltip off") {
                PMHistogram.Chart(PMHistogramProps(data = firstResponse, label = "First response time, print", tooltip = PMChartTooltip.Off), reading = PMChartReading(2))
            },
            PMStateEntry("selectable") { PMHistogram(data = firstResponse, label = "First response time, this week", onSelect = {}, x = minutes) },
            PMStateEntry("reading a bin") { PMHistogram.Chart(week, reading = PMChartReading(3)) },
        )
}
