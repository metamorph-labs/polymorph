// DonutChart (`design/components/donut-chart.md`): part-to-whole shares at a
// glance, drawn on Compose's canvas from the engine's model
// (`donut-chart.ts`, ported here as `PMDonutChartModel`): the segments in
// their order clockwise from 12 o'clock, a ring 24dp thick whose outer
// diameter fits the plot's shorter side, a 2dp surface gap at both radial
// edges of every segment (a pad angle from the gap at the mid-radius) and
// 4dp rounded corners, d3-shape's arc ported. A zero segment draws nothing and
// a negative one is not drawn; both stay in the legend and the twin. The
// centre is text laid out over the ring, in a box as wide as the square
// inscribed in the hole, so a block that fits it is inside the hole: the
// app's pre-formatted value as a figure (`PMFigure`), one line in `text.2xl`,
// `text.xl` or `text.lg`, the first that fits, `text.primary`, tabular; and
// under it, `space.1` apart, its label in `text.xs`, `text.muted`, wrapping
// between words. It is hidden from TalkBack, as the ring is: the summary and
// the twin carry the numbers.
//
// The segments fade in a stagger step apart; with a reading, the others ease
// to the lift. The reading walks the segments clockwise; a touch on a segment
// reads it, its hit area the arc floored at 24dp along the ring and across
// it, and the readout sits outside the ring at the segment's bearing. Each
// segment with an arc is a node for TalkBack at its middle.

package dev.polymorph.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.semantics.hideFromAccessibility
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import kotlin.math.PI
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.floor
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin
import kotlin.math.sqrt

/** What DonutChart draws from its props: the engine's `donutChartModel`. */
internal class PMDonutChartModel(
    props: PMDonutChartProps,
    text: PMChartFormat,
    messages: PMChartMessages,
    box: PMChartBox?,
) {
    class Arc(val key: String, val index: Int, val path: PMChartPath, val hit: PMChartPath, val paint: PMChartPaint)
    /**
     * The centre (`DonutCenterDrawing`): its words, its middle, the label's
     * baseline the engine still writes, and `width`, the side of the square
     * inscribed in the hole in whole dp, which the text is laid out in.
     */
    class Center(val value: String, val label: String?, val x: Double, val y: Double, val labelY: Double, val width: Double)
    class Plot(val width: Double, val height: Double, val arcs: List<Arc>, val center: Center?)

    val segments: List<PMDonutSegment> = props.segments
    val painted: List<PMChartResolved> = PMChartSeriesMath.resolve(
        segments.map { PMChartSeries(key = it.key, label = it.label, slot = it.slot) },
    )
    val total: Double = segments.sumOf { max(0.0, measured(it.value)) }
    val radius: Double = if (box == null) 0.0 else min(box.width, box.height) / 2
    val ring: List<PMChartPaths.RingArc> = if (radius <= 0 || total <= 0) {
        emptyList()
    } else {
        PMChartPaths.ring(
            segments.map { PMChartPaths.ArcSegment(it.key, share(it.value)) },
            outerRadius = radius,
            thickness = RING_THICKNESS,
            gap = PMChartGeometry.MARK_GAP,
            cornerRadius = PMChartGeometry.BAR_END_RADIUS,
            minHit = PMChartGeometry.HIT_TARGET_MIN,
        )
    }
    val summary: String = PMChartReadouts.spoken(
        messages.donutSummary(PMDonutSummaryFacts(label = props.label, segments = segments.size.toDouble())),
        messages,
        props.onSelect != null,
    )
    val twin = PMChartTwin(
        listOf(
            PMChartTwinColumn(messages.segmentColumn),
            PMChartTwinColumn(messages.valueColumn, numeric = true),
            PMChartTwinColumn(messages.shareColumn, numeric = true),
        ),
        segments.map { listOf(it.label, text.number(it.value, props.format), text.number(share(it.value), SHARE)) },
    )
    val plot: Plot? = box?.let {
        val middle = it.width / 2 to it.height / 2
        Plot(
            it.width,
            it.height,
            ring.mapIndexedNotNull { index, arc ->
                val path = arc.path ?: return@mapIndexedNotNull null
                Arc(arc.key, index, path, arc.hit ?: path, painted.getOrNull(index)?.paint ?: PMChartPaint.Other)
            },
            props.center?.let { center ->
                Center(
                    center.value,
                    center.label,
                    middle.first,
                    middle.second,
                    middle.second + CENTER_LABEL_OFFSET,
                    max(0.0, floor((radius - RING_THICKNESS) * 2 / sqrt(2.0))),
                )
            },
        )
    }

    /** A segment's share of the whole; nothing for a value that is not a count. */
    fun share(value: Double): Double = if (total <= 0) 0.0 else max(0.0, measured(value)) / total

    private fun measured(value: Double) = if (value.isFinite()) value else 0.0

    /** The readout's one row at a segment (`donutChartReadout`): its value and its share, "214 · 58%". */
    fun row(index: Int, format: PMValueFormat?, text: PMChartFormat): PMChartReadoutRow? {
        val read = segments.getOrNull(index) ?: return null
        val value = if (read.value.isFinite()) text.number(read.value, format) else EM_DASH
        val share = text.number(share(read.value), SHARE)
        return PMChartReadoutRow(read.key, read.label, "$value · $share", painted.getOrNull(index)?.paint ?: PMChartPaint.Other)
    }

    /** What a reader hears at a segment: "Email: 214, 58%". */
    fun announcement(index: Int, format: PMValueFormat?, text: PMChartFormat): String {
        val read = segments.getOrNull(index) ?: return ""
        val value = if (read.value.isFinite()) text.number(read.value, format) else EM_DASH
        return "${read.label}: $value, ${text.number(share(read.value), SHARE)}"
    }

    /** Where the readout sits: outside the ring at the segment's bearing, kept off the plot's top and bottom. */
    fun anchor(index: Int): PMChartAnchor? {
        val bearing = ring.getOrNull(index)?.midAngle ?: return null
        val drawn = plot ?: return null
        val away = radius + READOUT_OFFSET
        val x = drawn.width / 2 + sin(bearing) * away
        val y = min(drawn.height - READOUT_MARGIN, max(READOUT_MARGIN, drawn.height / 2 - cos(bearing) * away))
        return PMChartAnchor(x, y, opensStart = x > drawn.width / 2)
    }

    /** The segment whose hit area holds a point, from the plot's corner; -1 for none. */
    fun indexAt(x: Double, y: Double): Int {
        val drawn = plot ?: return -1
        val dx = x - drawn.width / 2
        val dy = y - drawn.height / 2
        val r = hypot(dx, dy)
        val inner = max(0.0, radius - RING_THICKNESS)
        val mid = (radius + inner) / 2
        val grow = max(0.0, (PMChartGeometry.HIT_TARGET_MIN - RING_THICKNESS) / 2)
        if (r < inner - grow || r > radius + grow) return -1
        val angle = (atan2(dx, -dy) + PI * 2) % (PI * 2)
        val least = if (mid <= 0) 0.0 else PMChartGeometry.HIT_TARGET_MIN / mid
        for ((index, arc) in ring.withIndex()) {
            val sweep = arc.end - arc.start
            if (sweep <= 0) continue
            val half = max(sweep, least) / 2
            val from = arc.midAngle - half
            val to = arc.midAngle + half
            if (angle in from..to || angle + PI * 2 in from..to || angle - PI * 2 in from..to) return index
        }
        return -1
    }

    /** A node for TalkBack at each segment's middle, a hit target square; none for a segment with no arc. */
    fun hits(): List<PMChartRect?> {
        val drawn = plot ?: return emptyList()
        val mid = radius - RING_THICKNESS / 2
        val side = PMChartGeometry.HIT_TARGET_MIN
        return segments.indices.map { index ->
            val arc = ring.getOrNull(index)
            if (arc == null || arc.end - arc.start <= 0) {
                null
            } else {
                val (x, y) = PMChartPolar.point(arc.midAngle, mid)
                PMChartRect(drawn.width / 2 + x - side / 2, drawn.height / 2 + y - side / 2, side, side)
            }
        }
    }

    /** What `onSelect` receives at a segment (`donutChartSelection`); null for a value that is not a number. */
    fun selection(index: Int?): PMDonutSelection? {
        val segment = index?.let { segments.getOrNull(it) } ?: return null
        if (!segment.value.isFinite()) return null
        return PMDonutSelection(key = segment.key, label = segment.label, value = segment.value, share = share(segment.value))
    }

    companion object {
        /** The ring's thickness: the bar-thickness cap applied radially (`RING_THICKNESS`). */
        const val RING_THICKNESS = 24.0

        /** How far outside the ring the readout opens (`READOUT_OFFSET_PX`). */
        const val READOUT_OFFSET = 8.0

        /** How near the plot's top or bottom the readout is centred, at most (`READOUT_MARGIN_PX`). */
        const val READOUT_MARGIN = 24.0

        /** The centre label's place under the value (`CENTER_LABEL_OFFSET`). */
        const val CENTER_LABEL_OFFSET = 18.0

        /** A share: a percentage to one decimal place. */
        val SHARE = PMValueFormat(style = PMValueFormatStyle.Percent, maximumFractionDigits = 1.0)

        private const val EM_DASH = "—"
    }
}

object PMDonutChart : PMDonutChartRendering {
    @Composable
    override fun Render(props: PMDonutChartProps) = Chart(props)

    /** The chart, read at `reading`: the states fixture's way to show the readout. */
    @Composable
    internal fun Chart(props: PMDonutChartProps, reading: PMChartReading = PMChartReading()) {
        val theme = PM.theme
        val messages = props.messages ?: PMSpecDefault.chartMessages
        val text = remember(props.locale, messages) { PMChartText(props.locale, messages) }
        var shown by remember { mutableStateOf(reading) }
        val model = PMDonutChartModel(props, text, messages, null)
        val count = props.segments.size
        val view = PMChartWalk.view(shown, count)
        val active = PMChartWalk.active(view, count)
        val style = PMChartTooltipStyle.of(props.tooltip)
        val announcement = if (active) model.announcement(view.index ?: 0, props.format, text) else ""
        val caption = theme.text.xs.textStyle.copy(color = theme.colors.textMuted.color, textAlign = TextAlign.Center)

        fun activate() {
            val onSelect = props.onSelect ?: return
            model.selection(shown.index)?.let(onSelect)
        }

        PMChartFrame(
            member = "DonutChart",
            label = props.label,
            size = props.size ?: PMControlSize.Md,
            state = PMChartState.of(props.segments.isEmpty(), props.loading),
            attributes = emptyMap(),
            empty = messages.empty,
            twin = model.twin,
            messages = messages,
            announcement = announcement.ifEmpty { null },
            legend = if (model.painted.size >= 2) {
                { PMChartLegend(model.painted, PMChartKeyShape.Rect) }
            } else {
                null
            },
        ) {
            if (props.segments.isEmpty()) {
                PMChartSkeleton()
                return@PMChartFrame
            }
            val lift = rememberPMChartLift(active)
            val entrance = rememberPMChartEntrance(SEGMENT_STAGGER)
            PMChartPlot(
                label = props.label,
                spoken = if (active) announcement else model.summary,
                selectable = props.onSelect != null,
                reading = view,
                announcements = List(count) { model.announcement(it, props.format, text) },
                xAxis = false,
                onKey = { key, _ ->
                    val next = PMChartWalk.key(shown, key, count)
                    if (next != null) shown = next
                    next != null
                },
                onRead = { index -> shown = PMChartReading(index) },
                onActivate = ::activate,
                readout = if (style.visible) {
                    { model.row(view.index ?: 0, props.format, text)?.let { PMChartReadout(null, listOf(it), style) } }
                } else {
                    null
                },
                overlay = props.center?.let { center ->
                    {
                        Column(
                            modifier = Modifier.fillMaxWidth().semantics { hideFromAccessibility() },
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(theme.defaultDensity.spacing.s1),
                        ) {
                            PMFigure(
                                text = center.value,
                                ladder = listOf(theme.text.text2xl, theme.text.xl, theme.text.lg),
                                color = theme.colors.textPrimary.color,
                                tabular = true,
                            )
                            center.label?.let { BasicText(it, style = caption) }
                        }
                    }
                },
            ) { box, _ ->
                val measured = PMDonutChartModel(props, text, messages, box)
                measured.plot?.let { Geometry(measured, it, view, lift, entrance, theme) }
            }
        }
    }

    private class Geometry(
        val model: PMDonutChartModel,
        val plot: PMDonutChartModel.Plot,
        val reading: PMChartReading,
        val lift: Float,
        val entrance: () -> Float,
        val theme: dev.polymorph.tokens.PMTheme,
    ) : PMChartPlotGeometry {
        override val yTicks: List<PMChartAxisTick> = emptyList()
        override val xTicks: List<PMChartAxisTick> = emptyList()
        override val hits: List<PMChartRect?> = model.hits()

        override fun indexAt(x: Double, y: Double): Int = model.indexAt(x, y)

        override fun anchor(index: Int): PMChartAnchor? = model.anchor(index)

        override val overlay: PMChartOverlayBox? = plot.center?.let { PMChartOverlayBox(it.x, it.y, it.width) }

        override fun DrawScope.marks(ink: PMChartInk) {
            val elapsed = entrance()
            val center = Offset(px(plot.width / 2), px(plot.height / 2))
            translate(center.x, center.y) {
                for (arc in plot.arcs) {
                    val faded = theme.staggered(elapsed, arc.index, SEGMENT_STAGGER)
                    val alpha = if (reading.index == null || reading.index == arc.index) faded else faded * lift
                    drawPath(arc.path.toPath(this), ink.color(arc.paint), alpha = alpha)
                }
            }
        }
    }

    /** The segments the recipe staggers, each a step after the one before. */
    private const val SEGMENT_STAGGER = 5
}

/** DonutChart's states, from the spec's States table, with the readout shown at a segment. */
object DonutChartStates : PMStates {
    override val member = "DonutChart"

    private val channels = listOf(
        PMDonutSegment(key = "email", label = "Email", value = 214.0),
        PMDonutSegment(key = "chat", label = "Chat", value = 96.0),
        PMDonutSegment(key = "phone", label = "Phone", value = 41.0),
        PMDonutSegment(key = "social", label = "Social", value = 18.0),
    )

    private val teams = listOf(
        PMDonutSegment(key = "frontline", label = "Frontline", value = 128.0),
        PMDonutSegment(key = "billing", label = "Billing", value = 74.0),
        PMDonutSegment(key = "technical", label = "Technical", value = 61.0),
        PMDonutSegment(key = "escalations", label = "Escalations", value = 39.0),
        PMDonutSegment(key = "partners", label = "Partners", value = 22.0),
        PMDonutSegment(key = "onboarding", label = "Onboarding", value = 14.0),
    )

    private val open = PMDonutCenter(value = "369", label = "Open tickets")

    override val entries: List<PMStateEntry>
        get() = listOf(
            PMStateEntry("channels", expect = mapOf("size" to "md")) {
                PMDonutChart(center = open, label = "Open tickets by channel", segments = channels)
            },
            PMStateEntry("six segments") {
                PMDonutChart(center = PMDonutCenter(value = "338", label = "Open tickets"), label = "Open tickets by team", segments = teams)
            },
            PMStateEntry("two segments") {
                PMDonutChart(
                    center = PMDonutCenter(value = "1,181", label = "This month"),
                    label = "Resolved against open",
                    segments = listOf(
                        PMDonutSegment(key = "resolved", label = "Resolved", value = 812.0),
                        PMDonutSegment(key = "open", label = "Open", value = 369.0),
                    ),
                )
            },
            PMStateEntry("dominant share") {
                PMDonutChart(
                    center = PMDonutCenter(value = "88%", label = "Self-serve"),
                    label = "Resolution path",
                    segments = listOf(
                        PMDonutSegment(key = "self", label = "Self-serve", value = 880.0),
                        PMDonutSegment(key = "assisted", label = "Assisted", value = 120.0),
                    ),
                )
            },
            PMStateEntry("zero segment") {
                PMDonutChart(
                    center = PMDonutCenter(value = "351", label = "Open tickets"),
                    label = "Open tickets by channel, with an unused channel",
                    segments = channels.take(3) + PMDonutSegment(key = "social", label = "Social", value = 0.0),
                )
            },
            PMStateEntry("no center") { PMDonutChart(label = "Open tickets by channel", segments = channels) },
            PMStateEntry("format") {
                PMDonutChart(
                    center = PMDonutCenter(value = "$79,200", label = "Monthly revenue"),
                    format = PMValueFormat(style = PMValueFormatStyle.Currency, currency = "USD", maximumFractionDigits = 0.0),
                    label = "Revenue by line",
                    segments = listOf(
                        PMDonutSegment(key = "plan", label = "Subscriptions", value = 48_200.0),
                        PMDonutSegment(key = "seats", label = "Seats", value = 21_400.0),
                        PMDonutSegment(key = "support", label = "Support", value = 9600.0),
                    ),
                )
            },
            PMStateEntry("empty", expect = mapOf("state" to "empty")) {
                PMDonutChart(label = "Open tickets by channel", segments = emptyList())
            },
            PMStateEntry("loading", expect = mapOf("state" to "loading")) {
                PMDonutChart(label = "Open tickets by channel", loading = true, segments = channels)
            },
            PMStateEntry("tooltip off") {
                PMDonutChart.Chart(
                    PMDonutChartProps(label = "Open tickets by channel, print", segments = channels, tooltip = PMChartTooltip.Off),
                    reading = PMChartReading(0),
                )
            },
            PMStateEntry("selectable") {
                PMDonutChart(center = open, label = "Open tickets by channel", onSelect = {}, segments = channels)
            },
            PMStateEntry("reading a segment") {
                PMDonutChart.Chart(PMDonutChartProps(center = open, label = "Open tickets by channel", segments = channels), reading = PMChartReading(1))
            },
        )
}
