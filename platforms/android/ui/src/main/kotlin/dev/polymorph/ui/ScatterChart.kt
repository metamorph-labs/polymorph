// ScatterChart (`design/components/scatter-chart.md`): correlation between two
// measures, drawn on Compose's canvas from the engine's model
// (`scatter-chart.ts`, ported here as `PMScatterChartModel`): a linear or time
// x and a linear y, each fitted to the data and nice'd to the web's ticks,
// gridlines on both, a zero rule on each axis zero is in view on; a dot per
// row and series, an 8dp dot in the series' paint ringed in `bg.surface`, or a
// bubble whose area encodes `bubble`'s value, 8dp to 24dp across on a sqrt
// scale. A row with no x, no y or no bubble value draws no dot. The dots fade
// in a stagger step apart up to the stagger's longest; with a reading, the
// other series ease to the lift.
//
// The reading is a mark: the arrows walk the rows of the series read, Up and
// Down walk the series at a row. A touch reads the dot nearest the finger
// within the least hit area, and a tap on the dot already read calls
// `onSelect`. Each dot is a TalkBack node, named by its x, its y and its
// bubble, then its series.

package dev.polymorph.ui

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.graphics.drawscope.DrawScope
import kotlin.math.min

/** What ScatterChart draws, from its props and the series the legend hides: the engine's `scatterChartModel`. */
internal class PMScatterChartModel(
    props: PMScatterChartProps,
    hidden: Set<String>,
    text: PMChartFormat,
    messages: PMChartMessages,
    box: PMChartBox?,
    estimate: Double = PMChartGeometry.ESTIMATED_TEXT,
) {
    class Dot(val index: Int, val x: Double, val y: Double, val r: Double)
    class Group(val key: String, val series: Int, val paint: PMChartPaint, val dots: List<Dot>)
    class Plot(
        val width: Double,
        val height: Double,
        val grid: List<PMChartRule>,
        val zero: List<PMChartRule>,
        val layers: PMChartAnnotations.Layers?,
        val groups: List<Group>,
    )

    val rows: List<PMChartRow> = props.data
    val painted: List<PMChartResolved> = PMChartSeriesMath.resolve(props.series)
    val visible: List<PMChartResolved> = painted.filter { it.key !in hidden }
    val time = props.x.scale == PMChartScaleKind.Time
    val categories: List<String>
    val summary: String = PMChartReadouts.summary(
        messages, props.label, painted, rows.size, props.onSelect != null, measure = props.y?.label, xMeasure = props.x.label,
    )
    val bubbleLabel: String = props.bubble?.let { it.label ?: it.key } ?: ""
    val twin: PMChartTwin
    val yTicks: List<PMChartAxisTick>
    val xTicks: List<PMChartAxisTick>

    /** Every visible series' point at every row, series by series; null where no dot is drawn. */
    val points: List<Pair<Double, Double>?>
    val plot: Plot?

    /** What the readout says for each annotation whose label has no clear place (`annotationNotes`). */
    val notes: List<PMChartAnnotations.Note>

    init {
        var found: List<PMChartAnnotations.Note> = emptyList()
        var format = props.x.format
        var radiusOf: ((Double) -> Double)? = null
        var xScale: PMContinuousScale? = null
        var yScale: PMContinuousScale? = null
        if (box == null || box.width <= 0 || box.height <= 0 || rows.isEmpty()) {
            yTicks = emptyList()
            xTicks = emptyList()
            points = emptyList()
        } else {
            val extent = if (time) {
                PMChartScales.timeDomain(rows, props.x.key)
            } else {
                PMChartScales.valueDomain(rows.mapNotNull { (it[props.x.key] as? PMChartValue.Number)?.value }, zero = false)
            }
            val xs = PMChartScales.continuous(time, extent, 0.0 to box.width, props.x.ticks ?: PMChartMath.DEFAULT_VALUE_TICKS)
            val keys = (visible.ifEmpty { painted }).map { it.key }
            val ys = PMChartScales.continuous(
                false,
                PMChartScales.valueDomain(rows.flatMap { row -> keys.mapNotNull { row.measure(it) } }, zero = props.y?.domain == PMChartYAxisDomain.Zero),
                box.height to 0.0,
                props.y?.ticks ?: PMChartMath.DEFAULT_VALUE_TICKS,
            )
            radiusOf = props.bubble?.let { bubble -> PMChartScales.sqrtRadius(PMChartScales.valueExtent(rows, bubble.key), BUBBLE_RADIUS_MIN to BUBBLE_RADIUS_MAX) }
            points = visible.flatMap { entry ->
                rows.map { row ->
                    val at = xValueOf(row, props.x.key)
                    val value = row.measure(entry.key)
                    if (at == null || value == null || !drawsPoint(props, row, entry.key)) null else xs.at(at) to ys.at(value)
                }
            }
            if (time) format = PMValueFormat(style = PMValueFormatStyle.Date, granularity = props.x.format?.granularity ?: PMChartTime.granularity(xs.step))
            xTicks = PMChartCartesian.anchorAtEnds(
                xs.ticks.map { tick ->
                    PMChartAxisTick(
                        PMChartMath.js(tick), xs.at(tick),
                        if (time) text.date(tick, format?.granularity ?: PMDateGranularity.Day) else text.number(tick, format),
                    )
                },
                box.width, estimate, PMChartGeometry.LABEL_GAP, keepTicks = true,
            )
            yTicks = ys.ticks.map { PMChartAxisTick(PMChartMath.js(it), ys.at(it), text.number(it, props.y?.format)) }
            xScale = xs
            yScale = ys
        }
        categories = rows.map { text.value(it[props.x.key] ?: PMChartValue.Text(""), props.x.format ?: format) }
        val xs = xScale
        val ys = yScale
        plot = if (xs == null || ys == null || box == null) null else {
            val mapped = if (props.annotations.isNullOrEmpty()) {
                null
            } else {
                PMChartAnnotations.map(
                    props.annotations, null, { ys.at(it) },
                    { cell ->
                        if (time) {
                            (cell as? PMChartValue.Text)?.let { PMChartTime.parse(it.value) }?.let { xs.at(it) }
                        } else {
                            (cell as? PMChartValue.Number)?.value?.takeIf { it.isFinite() }?.let { xs.at(it) }
                        }
                    },
                    vertical = true,
                )
            }
            val groups = visible.mapIndexed { series, entry ->
                Group(
                    entry.key, series, entry.paint,
                    rows.indices.mapNotNull { index ->
                        val point = points.getOrNull(series * rows.size + index) ?: return@mapNotNull null
                        val r = radiusOf?.invoke(props.bubble?.let { rows[index].measure(it.key) } ?: 0.0) ?: PMChartGeometry.MARKER_RADIUS
                        Dot(index, point.first, point.second, r)
                    },
                )
            }
            val layers = mapped?.let {
                PMChartAnnotations.layers(
                    it, upright = true, box.width, box.height, estimate,
                    PMChartAnnotations.Data(boxes = groups.flatMap { group -> group.dots.map { dot -> PMChartAnnotations.dot(dot.x, dot.y, dot.r) } }),
                )
            }
            found = PMChartAnnotations.notes(props.annotations, null, mapped, layers, props.y?.format, text) { x, y ->
                PMChartGeometry.nearest2D(points, x, y, Double.POSITIVE_INFINITY).takeIf { it >= 0 }
            }
            val c = PMChartGeometry::crisp
            val zero = buildList {
                if (ys.domain.first <= 0 && ys.domain.second >= 0) c(ys.at(0.0), 1.0).let { add(PMChartRule(0.0, it, box.width, it)) }
                if (xs.domain.first <= 0 && xs.domain.second >= 0) c(xs.at(0.0), 1.0).let { add(PMChartRule(it, 0.0, it, box.height)) }
            }
            Plot(
                box.width,
                box.height,
                yTicks.map { PMChartRule(0.0, c(it.at, 1.0), box.width, c(it.at, 1.0)) } + xTicks.map { PMChartRule(c(it.at, 1.0), 0.0, c(it.at, 1.0), box.height) },
                zero,
                layers,
                groups,
            )
        }
        val bubble = props.bubble
        twin = PMChartTwin(
            PMChartReadouts.twinColumns(props.x, painted) + (if (bubble == null) emptyList() else listOf(PMChartTwinColumn(bubbleLabel, numeric = true))),
            PMChartReadouts.twinRows(rows, categories, painted, props.y?.format, text).mapIndexed { index, row ->
                if (bubble == null) row else row + text.value(rows[index][bubble.key], bubble.format)
            },
        )
        notes = found
    }

    private fun xValueOf(row: PMChartRow, key: String): Double? =
        if (time) row.text(key)?.let { PMChartTime.parse(it) } else row.measure(key)

    /** Whether a row draws a dot for a series (`drawsPoint`): an x, a y, and a bubble value when there is a bubble. */
    fun drawsPoint(props: PMScatterChartProps, row: PMChartRow, key: String): Boolean =
        xValueOf(row, props.x.key) != null && row.measure(key) != null && (props.bubble == null || row.measure(props.bubble.key) != null)

    /**
     * The readout's rows at a mark (`scatterChartReadout`): its y, then its bubble, then the notes
     * read at it. The composition's model is at a unit box, so it passes the notes of the model at
     * the drawn box.
     */
    fun rows(
        props: PMScatterChartProps,
        text: PMChartFormat,
        index: Int,
        series: Int,
        noData: String,
        notes: List<PMChartAnnotations.Note> = this.notes,
    ): List<PMChartReadoutRow> {
        val entry = visible.getOrNull(series) ?: return emptyList()
        val row = rows.getOrNull(index) ?: return emptyList()
        val value = row.measure(entry.key)
        val y = if (value == null) noData else text.number(value, props.y?.format)
        val bubble = props.bubble
        val bubbleText = if (bubble == null) "" else text.value(row[bubble.key], bubble.format)
        val bubbleKey = entry.key + BUBBLE_SUFFIX
        return listOf(PMChartReadoutRow(entry.key, entry.label, y, entry.paint)) +
            (if (bubble != null && bubbleText.isNotEmpty()) listOf(PMChartReadoutRow(bubbleKey, bubbleLabel, bubbleText, entry.paint)) else emptyList()) +
            PMChartAnnotations.notesAt(notes, series * rows.size + index)
    }

    /** What a reader hears at a mark: "4.2, 4.6, 88: CSAT", then each note read at it. */
    fun announcement(
        props: PMScatterChartProps,
        text: PMChartFormat,
        index: Int,
        series: Int,
        noData: String,
        notes: List<PMChartAnnotations.Note> = this.notes,
    ): String {
        val entry = visible.getOrNull(series) ?: return ""
        val row = rows.getOrNull(index) ?: return ""
        val value = row.measure(entry.key)
        val y = if (value == null) noData else text.number(value, props.y?.format)
        val bubble = props.bubble
        val bubbleText = if (bubble == null) "" else text.value(row[bubble.key], bubble.format)
        val noted = PMChartAnnotations.notesAt(notes, series * rows.size + index).joinToString("") { ", ${it.label} ${it.value}" }
        return "${categories.getOrNull(index) ?: ""}, $y${if (bubbleText.isEmpty()) "" else ", $bubbleText"}: ${entry.label}$noted"
    }

    fun anchor(index: Int, series: Int): PMChartAnchor? {
        val drawn = plot ?: return null
        val point = points.getOrNull(series * rows.size + index) ?: return null
        return PMChartAnchor(point.first, point.second, opensStart = point.first > drawn.width / 2)
    }

    /** What `onSelect` receives at a mark (`scatterChartSelection`); null where no dot is drawn. */
    fun selection(props: PMScatterChartProps, index: Int?, series: Int?): PMChartSeriesSelection? {
        val datum = index?.let { rows.getOrNull(it) } ?: return null
        val entry = visible.getOrNull(series ?: 0) ?: return null
        if (!drawsPoint(props, datum, entry.key)) return null
        return PMChartSeriesSelection(index = index.toDouble(), key = entry.key, datum = datum)
    }

    companion object {
        /** A bubble's least and greatest radius: an 8dp and a 24dp dot (`BUBBLE_RADIUS_MIN`, `BUBBLE_RADIUS_MAX`). */
        const val BUBBLE_RADIUS_MIN = 4.0
        const val BUBBLE_RADIUS_MAX = 12.0

        /** A bubble row's key in the readout, after its series' (`-bubble`). */
        private const val BUBBLE_SUFFIX = "-bubble"
    }
}

object PMScatterChart : PMScatterChartRendering {
    @Composable
    override fun Render(props: PMScatterChartProps) = Chart(props)

    @Composable
    internal fun Chart(props: PMScatterChartProps, reading: PMChartReading = PMChartReading(series = 0), hidden: Set<String> = emptySet()) {
        val theme = PM.theme
        val messages = props.messages ?: PMSpecDefault.chartMessages
        val text = remember(props.locale, messages) { PMChartText(props.locale, messages) }
        var shown by remember { mutableStateOf(reading) }
        var hiddenSeries by remember { mutableStateOf(hidden) }
        // The x axis's words follow its ticks' step, not its size, so the composition reads them at a unit box.
        val model = PMScatterChartModel(props, hiddenSeries, text, messages, PMChartUnitBox)
        val measured = rememberPMChartMeasured()
        val notes = measured.at?.takeIf { !props.annotations.isNullOrEmpty() }
            ?.let { (box, estimate) -> PMScatterChartModel(props, hiddenSeries, text, messages, box, estimate).notes }
            .orEmpty()
        val count = props.data.size
        val seriesCount = model.visible.size
        val view = PMChartWalk.view(shown, count, seriesCount)
        val active = PMChartWalk.active(view, count)
        val series = view.series ?: 0
        val style = PMChartTooltipStyle.of(props.tooltip)
        val announcement = if (active) model.announcement(props, text, view.index ?: 0, series, messages.noData, notes) else ""
        val flat = view.index?.let { series * count + it }

        PMChartFrame(
            member = "ScatterChart",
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
                    PMChartLegend(model.painted, PMChartKeyShape.Rect, hidden = hiddenSeries) { key ->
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
            val stagger = theme.defaultMotion.stagger
            val entrance = rememberPMChartEntrance(if (stagger.step > 0) stagger.max / stagger.step + 1 else 0)
            PMChartPlot(
                label = props.label,
                spoken = if (active) announcement else model.summary,
                selectable = props.onSelect != null,
                reading = PMChartReading(flat),
                announcements = List(seriesCount * count) { model.announcement(props, text, it % count, it / count, messages.noData, notes) },
                xAxis = true,
                onKey = { key, _ ->
                    val next = PMChartWalk.key(view, key, count, seriesCount, walkSeries = true, seriesStart = 0)
                    if (next != null) shown = next
                    next != null
                },
                onRead = { hit -> shown = if (hit == null || count == 0) PMChartReading(series = 0) else PMChartReading(hit % count, hit / count) },
                onActivate = {
                    val onSelect = props.onSelect
                    if (onSelect != null) model.selection(props, view.index, view.series)?.let(onSelect)
                },
                readout = if (style.visible) {
                    {
                        val index = view.index ?: 0
                        PMChartReadout(if (style.hideLabel) null else model.categories.getOrNull(index), model.rows(props, text, index, series, messages.noData, notes), style)
                    }
                } else {
                    null
                },
                onMeasured = measured::report,
            ) { box, estimate ->
                val measured = PMScatterChartModel(props, hiddenSeries, text, messages, box, estimate)
                measured.plot?.let { Geometry(measured, it, view, lift, entrance, theme) }
            }
        }
    }

    private class Geometry(
        val model: PMScatterChartModel,
        val plot: PMScatterChartModel.Plot,
        val reading: PMChartReading,
        val lift: Float,
        val entrance: () -> Float,
        val theme: dev.polymorph.tokens.PMTheme,
    ) : PMChartPlotGeometry {
        override val yTicks = model.yTicks
        override val xTicks = model.xTicks
        override val hits: List<PMChartRect?> = model.points.map { point ->
            point?.let {
                val side = PMChartGeometry.HIT_TARGET_MIN
                PMChartRect(it.first - side / 2, it.second - side / 2, side, side)
            }
        }

        override fun indexAt(x: Double, y: Double): Int = PMChartGeometry.nearest2D(model.points, x, y)

        override fun anchor(index: Int): PMChartAnchor? {
            val count = model.rows.size
            return if (count == 0) null else model.anchor(index % count, index / count)
        }

        override fun DrawScope.marks(ink: PMChartInk) {
            for (rule in plot.grid) drawChartRule(rule, ink.grid)
            for (rule in plot.zero) drawChartRule(rule, ink.axis)
            drawChartWash(plot.layers, ink)
            val elapsed = entrance()
            val motion = theme.defaultMotion
            for (group in plot.groups) {
                val read = reading.index == null || (reading.series ?: 0) == group.series
                val color = ink.color(group.paint)
                for (dot in group.dots) {
                    val delay = min(dot.index * motion.stagger.step, motion.stagger.max).toFloat()
                    val total = motion.duration.surface.toFloat()
                    val shown = if (total <= 0f) 1f else motion.easing.enter.easing.transform(((elapsed - delay) / total).coerceIn(0f, 1f))
                    drawChartMarker(dot.x, dot.y, color.copy(alpha = shown * (if (read) 1f else lift)), ink, radius = dot.r)
                }
            }
            drawChartInk(plot.layers, ink)
        }
    }
}

/** ScatterChart's states, from the spec's States table, with a mark read and a series hidden. */
object ScatterChartStates : PMStates {
    override val member = "ScatterChart"

    private val agents = List(24) { index ->
        val minutes = 2 + ((index * 7) % 12) + ((index * 13) % 10) / 10.0
        val wobble = (((index * 29) % 11) - 5) / 12.0
        pmRow("minutes" to PMChartMath.jsRound(minutes * 10) / 10, "csat" to PMChartMath.jsRound((5.1 - minutes * 0.14 + wobble) * 100) / 100)
    }
    private val teams = agents.mapIndexed { index, row ->
        if (index % 2 == 0) pmRow("minutes" to row["minutes"], "triage" to row["csat"], "escalations" to null)
        else pmRow("minutes" to row["minutes"], "triage" to null, "escalations" to row["csat"])
    }
    private val withLoad = agents.mapIndexed { index, row -> row + pmRow("tickets" to 20 + (index * 37) % 141) }
    private val fourKeys = listOf("triage", "escalations", "billing", "onboarding")
    private val fourTeams = agents.mapIndexed { index, row ->
        pmRow("minutes" to row["minutes"]) + fourKeys.associateWith { key -> if (key == fourKeys[index % 4]) row["csat"] else null }
    }
    private val dense = List(500) { index ->
        val minutes = 1 + ((index * 17) % 130) / 10.0
        val wobble = (((index * 31) % 23) - 11) / 14.0
        pmRow("minutes" to PMChartMath.jsRound(minutes * 10) / 10, "csat" to PMChartMath.jsRound((5.2 - minutes * 0.12 + wobble) * 100) / 100)
    }
    private val deploys = List(18) { index ->
        pmRow("date" to "2026-07-${(1 + (index * 5) % 28).toString().padStart(2, '0')}", "minutes" to (index * 43) % 90 + 4)
    }
    private val csat = listOf(PMChartSeries(key = "csat", label = "CSAT"))
    private val minutes = PMChartXAxis(key = "minutes", label = "Handle minutes")
    private val pairTeams = listOf(PMChartSeries(key = "triage", label = "Triage"), PMChartSeries(key = "escalations", label = "Escalations"))
    private val handle = PMScatterChartProps(data = agents, label = "Handle time against satisfaction", series = csat, x = minutes)

    override val entries: List<PMStateEntry>
        get() = listOf(
            PMStateEntry("handle time vs CSAT", expect = mapOf("size" to "md")) { PMScatterChart.Render(handle) },
            PMStateEntry("two teams") { PMScatterChart(data = teams, label = "Handle time against satisfaction, by team", series = pairTeams, x = minutes) },
            PMStateEntry("bubble") {
                PMScatterChart(
                    bubble = PMScatterBubble(key = "tickets", label = "Tickets handled"),
                    data = withLoad,
                    label = "Handle time, satisfaction and load",
                    series = csat,
                    x = minutes,
                )
            },
            PMStateEntry("cap warning") {
                PMScatterChart(
                    data = fourTeams,
                    label = "Four teams — past the cap",
                    series = fourKeys.map { PMChartSeries(key = it, label = it.replaceFirstChar(Char::uppercase)) },
                    x = minutes,
                )
            },
            PMStateEntry("dense") { PMScatterChart(data = dense, label = "Every conversation this quarter", series = csat, x = minutes) },
            PMStateEntry("time x") {
                PMScatterChart(
                    data = deploys,
                    label = "Deploys against incident minutes",
                    series = listOf(PMChartSeries(key = "minutes", label = "Incident minutes")),
                    x = PMChartXAxis(key = "date", scale = PMChartScaleKind.Time, label = "Deploy date"),
                )
            },
            PMStateEntry("annotations") {
                PMScatterChart(
                    annotations = listOf(
                        PMChartAnnotation.Band(PMChartBandAnnotation(from = 4.5, to = 5.0, label = "CSAT target")),
                        PMChartAnnotation.Line(PMChartLineAnnotation(value = 4.0, label = "Floor")),
                    ),
                    data = agents,
                    label = "Handle time against satisfaction, with the target zone",
                    series = csat,
                    x = minutes,
                )
            },
            PMStateEntry("empty", expect = mapOf("state" to "empty")) {
                PMScatterChart(data = emptyList(), label = "Handle time against satisfaction", series = csat, x = PMChartXAxis(key = "minutes"))
            },
            PMStateEntry("loading", expect = mapOf("state" to "loading")) {
                PMScatterChart(data = agents, label = "Handle time against satisfaction", loading = true, series = csat, x = PMChartXAxis(key = "minutes"))
            },
            PMStateEntry("tooltip off") {
                PMScatterChart.Chart(
                    PMScatterChartProps(data = agents, label = "Handle time against satisfaction, print", series = csat, tooltip = PMChartTooltip.Off, x = PMChartXAxis(key = "minutes")),
                    reading = PMChartReading(5, 0),
                )
            },
            PMStateEntry("selectable") { PMScatterChart(data = agents, label = "Handle time against satisfaction", onSelect = {}, series = csat, x = minutes) },
            PMStateEntry("reading a mark") { PMScatterChart.Chart(handle, reading = PMChartReading(7, 0)) },
            PMStateEntry("a series hidden") {
                PMScatterChart.Chart(PMScatterChartProps(data = teams, label = "Handle time against satisfaction, by team", series = pairTeams, x = minutes), hidden = setOf("triage"))
            },
        )
}
