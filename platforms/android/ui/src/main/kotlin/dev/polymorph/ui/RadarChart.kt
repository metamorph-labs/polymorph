// RadarChart (`design/components/radar-chart.md`): items profiled over axes
// that share one unit, drawn on Compose's canvas from the engine's model
// (`radar-chart.ts` and `polar.ts`, ported here as `PMRadarChartModel`): one
// spoke per axis, clockwise from 12 o'clock, row i bound to axis i; rings
// through the spokes as polygons at the nice'd ticks of one scale from zero
// to the largest shown value, hairlines in `chart.grid` with no figures; each
// series a polygon, a 2dp stroke over a wash of its paint, with a ringed
// vertex at every value, broken at a gap. The axes' names sit past the
// spokes' ends in `text.xs`, `text.muted`. The polygons fade in a stagger step
// apart; with a reading, the others ease to the lift.
//
// The reading is a vertex: the arrows walk the axes around the polygon and
// wrap, Up and Down walk the series at an axis. A touch reads the vertex
// nearest the finger within the least hit area, and a tap on the vertex
// already read calls `onSelect` with its axis, its series and its value.
// Each vertex is a TalkBack node.

package dev.polymorph.ui

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.drawText
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin

/** What RadarChart draws, from its props and the series the legend hides: the engine's `radarChartModel`. */
internal class PMRadarChartModel(
    props: PMRadarChartProps,
    hidden: Set<String>,
    text: PMChartFormat,
    messages: PMChartMessages,
    box: PMChartBox?,
    estimate: Double = PMChartGeometry.ESTIMATED_TEXT,
) {
    class Profile(val key: String, val series: Int, val paint: PMChartPaint, val path: PMChartPath, val points: List<Pair<Double, Double>?>)

    /** An axis's name: its baseline's place about the centre, and the end of the text that sits there. */
    class Label(val text: String, val x: Double, val y: Double, val anchor: PMChartAlign?)
    class Plot(
        val width: Double,
        val height: Double,
        val center: Pair<Double, Double>,
        val radius: Double,
        val angles: List<Double>,
        val top: Double,
        val rings: List<PMChartPath>,
        val spokes: List<PMChartRule>,
        val profiles: List<Profile>,
        val labels: List<Label>,
    )

    val axes: List<PMRadarAxis> = props.axes
    val rows: List<PMChartRow> = props.data
    val painted: List<PMChartResolved> = PMChartSeriesMath.resolve(props.series)
    val visible: List<PMChartResolved> = painted.filter { it.key !in hidden }

    /** Every visible series' vertex at every axis, from the plot's corner, series by series; null at a gap. */
    var positions: List<Pair<Double, Double>?> = emptyList()
        private set
    val plot: Plot?
    val summary: String
    val twin: PMChartTwin

    init {
        plot = if (box == null || box.width <= 0 || box.height <= 0 || axes.isEmpty() || rows.isEmpty()) null else {
            val center = box.width / 2 to box.height / 2
            val angles = axes.indices.map { PMChartPolar.angle(it, axes.size) }
            val radius = outerRadius(box, angles, axes.map { it.label }, estimate)
            val keys = (visible.ifEmpty { painted }).map { it.key }
            var top = 0.0
            for (index in axes.indices) {
                val row = rows.getOrNull(index) ?: continue
                for (key in keys) row.measure(key)?.let { if (it > top) top = it }
            }
            val scale = PMChartPolar.radialScale(top, radius, RING_COUNT)
            val profiles = visible.mapIndexed { at, entry ->
                val points = angles.mapIndexed { index, angle ->
                    rows.getOrNull(index)?.measure(entry.key)?.let { PMChartPolar.point(angle, scale.at(it)) }
                }
                Profile(entry.key, at, entry.paint, PMChartPolar.profile(points), points)
            }
            positions = profiles.flatMap { profile -> profile.points.map { point -> point?.let { center.first + it.first to center.second + it.second } } }
            Plot(
                box.width, box.height, center, radius, angles, scale.domain.second,
                scale.ticks.filter { it > 0 }.map { PMChartPolar.ring(angles, scale.at(it)) },
                angles.map { angle -> PMChartPolar.point(angle, radius).let { (x, y) -> PMChartRule(0.0, 0.0, x, y) } },
                profiles,
                angles.mapIndexed { index, angle ->
                    val (x, y) = PMChartPolar.point(angle, radius + LABEL_OFFSET)
                    val sideways = abs(sin(angle)) > LABEL_TILT
                    val anchor = if (!sideways) null else if (sin(angle) > 0) PMChartAlign.Start else PMChartAlign.End
                    val below = cos(angle) < -LABEL_TILT
                    val above = cos(angle) > LABEL_TILT
                    Label(axes[index].label, x, y + if (above) ABOVE else if (below) BELOW else BESIDE, anchor)
                },
            )
        }
        summary = PMChartReadouts.spoken(
            messages.radarSummary(
                PMRadarSummaryFacts(
                    label = props.label,
                    axes = axes.size.toDouble(),
                    series = painted.size.toDouble(),
                    max = plot?.let { text.number(it.top, props.format) } ?: "",
                ),
            ),
            messages,
            props.onSelect != null,
        )
        twin = PMChartTwin(
            listOf(PMChartTwinColumn(messages.axisColumn)) + painted.map { PMChartTwinColumn(it.label, numeric = true) },
            axes.mapIndexed { index, axis ->
                listOf(axis.label) + painted.map { entry -> rows.getOrNull(index)?.measure(entry.key)?.let { text.number(it, props.format) } ?: "" }
            },
        )
    }

    /** The readout's one row at a vertex (`radarChartReadout`). */
    fun row(index: Int, series: Int, format: PMValueFormat?, text: PMChartFormat, noData: String): PMChartReadoutRow? {
        val entry = visible.getOrNull(series) ?: return null
        if (axes.getOrNull(index) == null) return null
        val value = rows.getOrNull(index)?.measure(entry.key)
        return PMChartReadoutRow(entry.key, entry.label, value?.let { text.number(it, format) } ?: noData, entry.paint)
    }

    /** What a reader hears at a vertex: "CSAT: Priya R., 4.8". */
    fun announcement(index: Int, series: Int, format: PMValueFormat?, text: PMChartFormat, noData: String): String {
        val axis = axes.getOrNull(index) ?: return ""
        val row = row(index, series, format, text, noData) ?: return ""
        return "${axis.label}: ${row.label}, ${row.value}"
    }

    /** Where the readout sits at a vertex (`readoutAt`): past it along its spoke, kept off the plot's top and bottom. */
    fun anchor(index: Int, series: Int): PMChartAnchor? {
        val drawn = plot ?: return null
        val point = drawn.profiles.getOrNull(series)?.points?.getOrNull(index) ?: return null
        val angle = drawn.angles.getOrNull(index) ?: 0.0
        val (ox, oy) = PMChartPolar.point(angle, hypot(point.first, point.second) + LABEL_OFFSET)
        val x = drawn.center.first + ox
        val y = min(drawn.height - READOUT_MARGIN, max(READOUT_MARGIN, drawn.center.second + oy))
        return PMChartAnchor(x, y, opensStart = x > drawn.width / 2)
    }

    /** What `onSelect` receives at a vertex (`radarChartSelection`); null at a gap. */
    fun selection(index: Int?, series: Int?): PMRadarSelection? {
        val axis = index?.let { axes.getOrNull(it) } ?: return null
        val entry = visible.getOrNull(series ?: 0) ?: return null
        val value = rows.getOrNull(index)?.measure(entry.key) ?: return null
        return PMRadarSelection(axis = axis.key, key = entry.key, value = value)
    }

    companion object {
        /** The rings the scale aims for (`RING_COUNT`). */
        const val RING_COUNT = 4.0

        /**
         * The outer radius in `box` (`radarRadius`): the largest that keeps every axis name inside
         * the plot, and at most half its shorter side. Beside a sideways spoke a name runs outward
         * its estimated width; above or below a vertical one it is centred on it, a line tall. A
         * name too wide for the plot at any radius sets no bound.
         */
        fun outerRadius(box: PMChartBox, angles: List<Double>, names: List<String>, estimate: Double): Double {
            val halfWidth = box.width / 2
            val halfHeight = box.height / 2
            val line = estimate * PMRecipe.chartLineEstimate
            var radius = min(halfWidth, halfHeight)
            fun bound(room: Double, share: Double) {
                if (share < 1e-9 || room <= 0) return
                radius = min(radius, room / share - LABEL_OFFSET)
            }
            angles.forEachIndexed { index, angle ->
                val width = PMChartGeometry.textWidth(names.getOrElse(index) { "" }, estimate)
                bound(halfWidth - if (abs(sin(angle)) > LABEL_TILT) width else width / 2, abs(sin(angle)))
                bound(halfHeight - if (abs(cos(angle)) > LABEL_TILT) line else line / 2, abs(cos(angle)))
            }
            return max(0.0, radius)
        }

        /** How far past a spoke's end its name sits (`LABEL_OFFSET_PX`). */
        const val LABEL_OFFSET = 8.0

        /** How near the plot's top or bottom the readout is centred, at most (`READOUT_MARGIN_PX`). */
        const val READOUT_MARGIN = 24.0

        /** The sine past which a name sits beside its spoke, the cosine past which above or below (`0.35`). */
        private const val LABEL_TILT = 0.35

        /** A name's baseline above, below and beside its spoke's end (`-2`, `10`, `4`). */
        private const val ABOVE = -2.0
        private const val BELOW = 10.0
        private const val BESIDE = 4.0
    }
}

object PMRadarChart : PMRadarChartRendering {
    @Composable
    override fun Render(props: PMRadarChartProps) = Chart(props)

    @Composable
    internal fun Chart(props: PMRadarChartProps, reading: PMChartReading = PMChartReading(series = 0), hidden: Set<String> = emptySet()) {
        val theme = PM.theme
        val messages = props.messages ?: PMSpecDefault.chartMessages
        val text = remember(props.locale, messages) { PMChartText(props.locale, messages) }
        var shown by remember { mutableStateOf(reading) }
        var hiddenSeries by remember { mutableStateOf(hidden) }
        // The scale's top does not depend on the plot's size, so the composition reads the summary at a unit box.
        val model = PMRadarChartModel(props, hiddenSeries, text, messages, PMChartUnitBox)
        val count = props.axes.size
        val seriesCount = model.visible.size
        val view = PMChartWalk.view(shown, count, seriesCount)
        val active = PMChartWalk.active(view, count) && props.data.isNotEmpty()
        val series = view.series ?: 0
        val style = PMChartTooltipStyle.of(props.tooltip)
        val announcement = if (active) model.announcement(view.index ?: 0, series, props.format, text, messages.noData) else ""
        val flat = view.index?.let { series * count + it }
        val names = theme.text.xs.textStyle.copy(color = theme.colors.textMuted.color)

        PMChartFrame(
            member = "RadarChart",
            label = props.label,
            size = props.size ?: PMControlSize.Md,
            state = PMChartState.of(props.data.isEmpty(), props.loading),
            attributes = emptyMap(),
            empty = messages.empty,
            twin = model.twin,
            messages = messages,
            announcement = announcement.ifEmpty { null },
            legend = if (model.painted.size >= 2) {
                {
                    PMChartLegend(model.painted, PMChartKeyShape.Line, hidden = hiddenSeries) { key ->
                        hiddenSeries = if (key in hiddenSeries) hiddenSeries - key else hiddenSeries + key
                        shown = PMChartReading(series = 0)
                    }
                }
            } else {
                null
            },
        ) {
            if (props.data.isEmpty()) {
                PMChartSkeleton()
                return@PMChartFrame
            }
            val lift = rememberPMChartLift(active)
            val entrance = rememberPMChartEntrance(PROFILE_STAGGER)
            PMChartPlot(
                label = props.label,
                spoken = if (active) announcement else model.summary,
                selectable = props.onSelect != null,
                reading = PMChartReading(flat),
                announcements = List(seriesCount * count) { model.announcement(it % count, it / count, props.format, text, messages.noData) },
                xAxis = false,
                onKey = { key, _ ->
                    val next = PMChartWalk.key(view, key, count, seriesCount, walkSeries = true, wrap = true, seriesStart = 0)
                    if (next != null) shown = next
                    next != null
                },
                onRead = { hit -> shown = if (hit == null || count == 0) PMChartReading(series = 0) else PMChartReading(hit % count, hit / count) },
                onActivate = {
                    val onSelect = props.onSelect
                    if (onSelect != null) model.selection(view.index, view.series)?.let(onSelect)
                },
                readout = if (style.visible) {
                    {
                        val index = view.index ?: 0
                        model.row(index, series, props.format, text, messages.noData)?.let {
                            PMChartReadout(if (style.hideLabel) null else model.axes.getOrNull(index)?.label, listOf(it), style)
                        }
                    }
                } else {
                    null
                },
            ) { box, estimate ->
                val measured = PMRadarChartModel(props, hiddenSeries, text, messages, box, estimate)
                measured.plot?.let { Geometry(measured, it, view, lift, entrance, theme, names) }
            }
        }
    }

    private class Geometry(
        val model: PMRadarChartModel,
        val plot: PMRadarChartModel.Plot,
        val reading: PMChartReading,
        val lift: Float,
        val entrance: () -> Float,
        val theme: dev.polymorph.tokens.PMTheme,
        val names: TextStyle,
    ) : PMChartPlotGeometry {
        override val yTicks: List<PMChartAxisTick> = emptyList()
        override val xTicks: List<PMChartAxisTick> = emptyList()
        override val hits: List<PMChartRect?> = model.positions.map { point ->
            point?.let {
                val side = PMChartGeometry.HIT_TARGET_MIN
                PMChartRect(it.first - side / 2, it.second - side / 2, side, side)
            }
        }

        override fun indexAt(x: Double, y: Double): Int = PMChartGeometry.nearest2D(model.positions, x, y)

        override fun anchor(index: Int): PMChartAnchor? {
            val count = model.axes.size
            return if (count == 0) null else model.anchor(index % count, index / count)
        }

        override fun DrawScope.marks(ink: PMChartInk) {
            val elapsed = entrance()
            translate(px(plot.center.first), px(plot.center.second)) {
                for (ring in plot.rings) drawChartLine(ring, ink.grid, stroke = PMRecipe.chartHairline)
                for (spoke in plot.spokes) drawChartRule(spoke, ink.grid)
                for (profile in plot.profiles) {
                    val faded = theme.staggered(elapsed, profile.series, PROFILE_STAGGER)
                    val read = reading.index == null || (reading.series ?: 0) == profile.series
                    val alpha = faded * (if (read) 1f else lift)
                    val color = ink.color(profile.paint)
                    drawPath(profile.path.toPath(this), color, alpha = PMRecipe.chartWash * faded)
                    drawChartLine(profile.path, color, alpha)
                    profile.points.forEachIndexed { index, point ->
                        point ?: return@forEachIndexed
                        val active = reading.index == index && (reading.series ?: 0) == profile.series
                        drawChartMarker(point.first, point.second, color.copy(alpha = alpha), ink, active)
                    }
                }
                for (label in plot.labels) {
                    val layout = ink.measurer.measure(label.text, names)
                    val left = when (label.anchor) {
                        PMChartAlign.Start -> px(label.x)
                        PMChartAlign.End -> px(label.x) - layout.size.width
                        null -> px(label.x) - layout.size.width / 2f
                    }
                    drawText(layout, topLeft = Offset(left, px(label.y) - layout.firstBaseline))
                }
            }
        }
    }

    /** The polygons the recipe staggers, each a step after the one before. */
    private const val PROFILE_STAGGER = 2
}

/** RadarChart's states, from the spec's States table, with a vertex read and a series hidden. */
object RadarChartStates : PMStates {
    override val member = "RadarChart"

    private val skills = listOf(
        PMRadarAxis(key = "firstResponse", label = "First response"),
        PMRadarAxis(key = "resolution", label = "Resolution"),
        PMRadarAxis(key = "csat", label = "CSAT"),
        PMRadarAxis(key = "escalation", label = "Escalation judgment"),
        PMRadarAxis(key = "coverage", label = "Coverage"),
    )
    private val coaching = listOf(
        pmRow("agent" to 4.5, "team" to 3.8),
        pmRow("agent" to 3.2, "team" to 3.6),
        pmRow("agent" to 4.8, "team" to 4.1),
        pmRow("agent" to 2.9, "team" to 3.4),
        pmRow("agent" to 3.9, "team" to 3.7),
    )
    private val teams = listOf(
        pmRow("triage" to 4.2, "escalations" to 3.5, "billing" to 3.9),
        pmRow("triage" to 3.8, "escalations" to 4.3, "billing" to 3.2),
        pmRow("triage" to 4.5, "escalations" to 3.9, "billing" to 4.0),
        pmRow("triage" to 3.1, "escalations" to 4.6, "billing" to 3.6),
        pmRow("triage" to 3.7, "escalations" to 3.3, "billing" to 4.4),
    )
    private val six = skills + PMRadarAxis(key = "tooling", label = "Tooling fluency")
    private val sixRows = coaching + pmRow("agent" to 4.1, "team" to 3.9)
    private val gapped = coaching.mapIndexed { index, row -> if (index == 2) pmRow("agent" to null, "team" to row["team"]) else row }
    private val ratios = listOf(
        pmRow("weekdays" to 0.92, "weekends" to 0.54),
        pmRow("weekdays" to 0.81, "weekends" to 0.4),
        pmRow("weekdays" to 0.88, "weekends" to 0.61),
        pmRow("weekdays" to 0.74, "weekends" to 0.35),
        pmRow("weekdays" to 0.9, "weekends" to 0.5),
    )
    private val pair = listOf(PMChartSeries(key = "agent", label = "Priya R."), PMChartSeries(key = "team", label = "Team median"))
    private val profile = PMRadarChartProps(axes = skills, data = coaching, label = "Coaching profile against the team", series = pair)

    override val entries: List<PMStateEntry>
        get() = listOf(
            PMStateEntry("skills matrix", expect = mapOf("size" to "md")) { PMRadarChart.Render(profile) },
            PMStateEntry("three series") {
                PMRadarChart(
                    axes = skills,
                    data = teams,
                    label = "Three teams on the rubric",
                    series = listOf(
                        PMChartSeries(key = "triage", label = "Triage"),
                        PMChartSeries(key = "escalations", label = "Escalations"),
                        PMChartSeries(key = "billing", label = "Billing"),
                    ),
                )
            },
            PMStateEntry("six axes") { PMRadarChart(axes = six, data = sixRows, label = "The full rubric — the readable limit", series = pair) },
            PMStateEntry("gap") { PMRadarChart(axes = skills, data = gapped, label = "Coaching profile with an unmeasured axis", series = pair) },
            PMStateEntry("format") {
                PMRadarChart(
                    axes = listOf("mon" to "Mon", "wed" to "Wed", "fri" to "Fri", "sat" to "Sat", "sun" to "Sun").map { (key, label) -> PMRadarAxis(key = key, label = label) },
                    data = ratios,
                    format = PMValueFormat(style = PMValueFormatStyle.Percent),
                    label = "Coverage by day",
                    series = listOf(PMChartSeries(key = "weekdays", label = "Day shift"), PMChartSeries(key = "weekends", label = "Night shift")),
                )
            },
            PMStateEntry("single series") {
                PMRadarChart(axes = skills, data = coaching, label = "The team profile", series = listOf(PMChartSeries(key = "team", label = "Team median")))
            },
            PMStateEntry("empty", expect = mapOf("state" to "empty")) {
                PMRadarChart(axes = skills, data = emptyList(), label = "Coaching profile against the team", series = pair)
            },
            PMStateEntry("loading", expect = mapOf("state" to "loading")) {
                PMRadarChart(axes = skills, data = coaching, label = "Coaching profile against the team", loading = true, series = pair)
            },
            PMStateEntry("tooltip off") {
                PMRadarChart.Chart(
                    PMRadarChartProps(axes = skills, data = coaching, label = "Coaching profile, print", series = pair, tooltip = PMChartTooltip.Off),
                    reading = PMChartReading(2, 0),
                )
            },
            PMStateEntry("selectable") { PMRadarChart(axes = skills, data = coaching, label = "Coaching profile against the team", onSelect = {}, series = pair) },
            PMStateEntry("reading a vertex") { PMRadarChart.Chart(profile, reading = PMChartReading(2, 1)) },
            PMStateEntry("a series hidden") { PMRadarChart.Chart(profile, hidden = setOf("agent")) },
        )
}
