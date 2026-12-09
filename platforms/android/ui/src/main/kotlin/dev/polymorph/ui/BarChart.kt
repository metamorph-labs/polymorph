// BarChart (`design/components/bar-chart.md`): magnitudes compared, grouped,
// stacked or diverging (the Likert form), vertical or horizontal, drawn on
// Compose's canvas from the engine's model (`bar-chart.ts`, ported here as
// `PMBarChartModel`): the value axis anchored at zero and nice'd to the web's
// ticks; a stack with values on both sides of zero drawn grouped; the
// diverging stack with each sign outward from zero and each series painted by
// its arm; one signed series in arm 3 by sign; a gap drawing no bar. A bar is
// at most 24dp thick, its band's leftover is air, touching bars and segments
// are 2dp apart, and only a series' outermost data end is rounded. `lines`
// draws further series over vertical bars on the same axis: a 2dp monotone
// stroke through each band's centre with a ringed point at every value, broken
// at a gap.
//
// The bars rise from the zero line, each band a stagger step after the one
// before, and the lines fade in; with a reading, the bands not read ease to
// the lift. The legend toggles a series and the axis refits to what is shown;
// the twin always holds every series. The reading walks the bands, Up and
// Down walk the series in a band, bars then lines (`PolymorphUICharts.kt`).

package dev.polymorph.ui

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.graphics.drawscope.DrawScope
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min

/** What BarChart draws, from its props and the series the legend hides: the engine's `barChartModel`. */
internal class PMBarChartModel(
    props: PMBarChartProps,
    hidden: Set<String>,
    text: PMChartFormat,
    messages: PMChartMessages,
    box: PMChartBox?,
    estimate: Double = PMChartGeometry.ESTIMATED_TEXT,
) {
    class Mark(val key: String, val series: Int, val shape: PMChartBarShape, val paint: PMChartPaint)
    class Band(val key: String, val index: Int, val hit: PMChartRect, val marks: List<Mark>)
    class LinePoint(val index: Int, val x: Double, val y: Double)
    class Line(val key: String, val series: Int, val paint: PMChartPaint, val path: PMChartPath, val points: List<LinePoint>)
    class Plot(
        val width: Double,
        val height: Double,
        val zero: Double,
        val grid: List<PMChartRule>,
        val layers: PMChartAnnotations.Layers?,
        val bands: List<Band>,
        val zeroRule: PMChartRule,
        val lines: List<Line>,
    )

    val rows: List<PMChartRow> = props.data
    val vertical = props.orientation != PMBarChartOrientation.Horizontal
    val drawn: String
    val painted: List<PMChartResolved>
    val visible: List<PMChartResolved>
    val lineKeys: List<String>
    val categories: List<String>
    val summary: String
    val twin: PMChartTwin
    val yTicks: List<PMChartAxisTick>
    val xTicks: List<PMChartAxisTick>
    val positions: List<Double?>
    val plot: Plot?

    /** What the readout says for each annotation whose label has no clear place (`annotationNotes`). */
    val notes: List<PMChartAnnotations.Note>

    init {
        var found: List<PMChartAnnotations.Note> = emptyList()
        val mode = props.mode ?: PMBarChartMode.Grouped
        val lines = if (vertical) props.lines.orEmpty() else emptyList()
        val resolution = PMChartSeriesMath.resolve(props.series + lines)
        val bars = resolution.take(props.series.size)
        val lineSeries = resolution.drop(props.series.size)
        val diverging = mode == PMBarChartMode.Diverging
        val armed = if (diverging && bars.size >= 2) {
            val arms = PMChartSeriesMath.divergingArms(rows, bars.map { it.key })
            bars.mapIndexed { index, entry ->
                val arm = arms[index]
                if (arm == null || entry.tone != null) entry else entry.copy(paint = arm)
            }
        } else {
            bars
        }
        val paintedBars = PMChartSeriesMath.emphasised(armed, props.emphasis)
        val paintedLines = PMChartSeriesMath.emphasised(lineSeries, props.emphasis)
        painted = paintedBars + paintedLines
        val visibleBars = paintedBars.filter { it.key !in hidden }
        val visibleLines = paintedLines.filter { it.key !in hidden }
        visible = visibleBars + visibleLines
        lineKeys = paintedLines.map { it.key }

        val signs = PMChartSeriesMath.mixedSigns(rows, visibleBars.map { it.key })
        val mixed = mode == PMBarChartMode.Stacked && signs
        val stacked = mode == PMBarChartMode.Stacked && !mixed && visibleBars.size > 1
        val layered = stacked || (diverging && visibleBars.isNotEmpty())
        drawn = if (layered) (if (diverging) "diverging" else "stacked") else "grouped"
        val segments = if (layered) {
            PMChartSeriesMath.stack(
                rows, visibleBars.map { it.key },
                if (diverging) PMChartSeriesMath.StackMode.Diverging else PMChartSeriesMath.StackMode.Stacked,
            )
        } else {
            emptyList()
        }
        val lineValues = PMChartScales.seriesValues(rows, visibleLines.map { it.key })
        val override = when {
            layered -> segments.flatten().flatMap { listOf(it.from, it.to) } + lineValues
            visible.isEmpty() -> PMChartScales.seriesValues(rows, painted.map { it.key })
            else -> null
        }
        // The x axis is a band whatever its scale says: bars over a continuum are
        // Histogram's. The value axis starts at zero whatever its domain says: a
        // truncated bar misstates its value. The engine warns of both in development.
        val x = if (props.x.scale == null || props.x.scale == PMChartScaleKind.Band) props.x else props.x.copy(scale = PMChartScaleKind.Band)
        val y = props.y?.let { if (it.domain == PMChartYAxisDomain.Auto) it.copy(domain = PMChartYAxisDomain.Zero) else it }
        val geometry = PMChartCartesian.geometry(
            rows, x, PMChartScaleKind.Band, y, visible.map { it.key }, text, box, zero = true,
            override = override, vertical = vertical, estimate = estimate,
        )
        categories = PMChartCartesian.categories(rows, x, PMChartScaleKind.Band, text)
        val signed = paintedBars.size == 1 && rows.any { (it.measure(paintedBars[0].key) ?: 0.0) < 0 }
        val axes = geometry != null && rows.isNotEmpty()
        yTicks = if (!axes) emptyList() else if (vertical) geometry.valueTicks else geometry.categoryTicks
        xTicks = if (!axes) emptyList() else if (vertical) geometry.categoryTicks else geometry.valueTicks
        positions = geometry?.positions.orEmpty()
        summary = PMChartReadouts.summary(messages, props.label, painted, rows.size, props.onSelect != null, measure = props.y?.label)
        twin = PMChartTwin(PMChartReadouts.twinColumns(props.x, painted), PMChartReadouts.twinRows(rows, categories, painted, props.y?.format, text))

        plot = if (geometry == null || box == null) null else {
            val mapped = if (rows.isEmpty() || (props.baseline == null && props.annotations.isNullOrEmpty())) {
                null
            } else {
                PMChartAnnotations.map(props.annotations, props.baseline, { geometry.value.at(it) }, geometry.categoryAt, vertical)
            }
            val bands = rows.mapIndexed { index, row ->
                val center = geometry.positions.getOrNull(index) ?: 0.0
                val bandWidth = geometry.band?.bandwidth ?: 0.0
                val slotCount = if (layered) 1 else max(1, visibleBars.size)
                var lastPos = -1
                var lastNeg = -1
                if (diverging && layered) {
                    visibleBars.forEachIndexed { at, entry ->
                        val value = row.measure(entry.key)
                        if (value == null || value == 0.0) return@forEachIndexed
                        if (value > 0) lastPos = at else lastNeg = at
                    }
                }
                val slot = min(MAX_BAR, max(1.0, (bandWidth - PMChartGeometry.MARK_GAP * (slotCount - 1)) / slotCount))
                val groupWidth = slot * slotCount + PMChartGeometry.MARK_GAP * (slotCount - 1)
                val groupStart = center - groupWidth / 2
                val (hitStart, hitSize) = PMChartGeometry.hitBox(center, bandWidth)
                val marks = mutableListOf<Mark>()
                visibleBars.forEachIndexed { at, entry ->
                    val value = row.measure(entry.key)
                    if (value == null && !layered) return@forEachIndexed
                    val bounds = if (layered) {
                        segments.getOrNull(at)?.getOrNull(index)
                    } else {
                        PMChartSeriesMath.Segment(entry.key, index, 0.0, value ?: 0.0, value != null)
                    }
                    if (bounds == null || !bounds.present) return@forEachIndexed
                    val near = geometry.value.at(bounds.from)
                    val far = geometry.value.at(bounds.to)
                    val positive = if (diverging) bounds.from + bounds.to > 0 else bounds.to >= bounds.from
                    val outermost = when {
                        !layered -> true
                        diverging -> at == (if (positive) lastPos else lastNeg)
                        else -> at == visibleBars.size - 1
                    }
                    val inner = if (diverging) {
                        visibleBars.take(at).any { before ->
                            val earlier = row.measure(before.key)
                            earlier != null && earlier != 0.0 && (earlier > 0) == positive
                        }
                    } else {
                        at > 0
                    }
                    val gap = if (layered && inner) PMChartGeometry.MARK_GAP else 0.0
                    val start = min(near, far) + (if (positive == vertical) 0.0 else gap)
                    val length = max(0.0, abs(far - near) - gap)
                    val offset = if (layered) 0.0 else at * (slot + PMChartGeometry.MARK_GAP)
                    val bandPos = groupStart + offset
                    val paint = if (signed) PMChartPaint.Arm(positive, PMChartScales.DIVERGING_ARMS) else entry.paint
                    val radius = if (outermost) PMChartGeometry.BAR_END_RADIUS else 0.0
                    val shape = if (vertical) {
                        PMChartBarShape(bandPos, start, slot, length, if (positive) PMBarEnd.Top else PMBarEnd.Bottom, radius)
                    } else {
                        PMChartBarShape(start, bandPos, length, slot, if (positive) PMBarEnd.Right else PMBarEnd.Left, radius)
                    }
                    marks += Mark(entry.key, at, shape, paint)
                }
                Band(
                    categories.getOrNull(index) ?: index.toString(),
                    index,
                    if (vertical) PMChartRect(hitStart, 0.0, hitSize, box.height) else PMChartRect(0.0, hitStart, box.width, hitSize),
                    marks,
                )
            }
            val barLines = (if (rows.isEmpty()) emptyList() else visibleLines).mapIndexed { at, entry ->
                val points = points(entry.key, geometry.positions) { geometry.value.at(it) }
                Line(
                    entry.key, visibleBars.size + at, entry.paint, PMChartPaths.line(points),
                    points.mapIndexedNotNull { index, point -> point?.let { LinePoint(index, it.first, it.second) } },
                )
            }
            val layers = mapped?.let {
                PMChartAnnotations.layers(
                    it, vertical, box.width, box.height, estimate,
                    PMChartAnnotations.Data(
                        boxes = bands.flatMap { band ->
                            band.marks.map { mark ->
                                val shape = mark.shape
                                PMChartAnnotations.Box(shape.x, shape.x + shape.width, shape.y, shape.y + shape.height)
                            }
                        } + barLines.flatMap { line ->
                            line.points.map { point -> PMChartAnnotations.dot(point.x, point.y, PMChartGeometry.MARKER_RADIUS) }
                        },
                        strokes = barLines.map { line -> points(line.key, geometry.positions) { geometry.value.at(it) } },
                        curve = PMChartCurve.Monotone,
                    ),
                )
            }
            found = PMChartAnnotations.notes(props.annotations, props.baseline, mapped, layers, props.y?.format, text) { x, y ->
                PMChartGeometry.nearestIndex(geometry.positions, if (vertical) x else y).takeIf { it >= 0 }
            }
            val c = PMChartGeometry::crisp
            Plot(
                width = box.width,
                height = box.height,
                zero = geometry.zero,
                grid = geometry.valueTicks.map { tick ->
                    if (vertical) {
                        PMChartRule(0.0, c(tick.at, 1.0), box.width, c(tick.at, 1.0))
                    } else {
                        PMChartRule(c(tick.at, 1.0), 0.0, c(tick.at, 1.0), box.height)
                    }
                },
                layers = layers,
                bands = bands,
                zeroRule = if (vertical) {
                    PMChartRule(0.0, c(geometry.zero, 1.0), box.width, c(geometry.zero, 1.0))
                } else {
                    PMChartRule(c(geometry.zero, 1.0), 0.0, c(geometry.zero, 1.0), box.height)
                },
                lines = barLines,
            )
        }
        notes = found
    }

    /** A line series' points (`barLinePoints`): each value at its band's centre, a gap none. */
    private fun points(key: String, positions: List<Double?>, toPx: (Double) -> Double): List<Pair<Double, Double>?> =
        rows.mapIndexed { index, row ->
            val value = row.measure(key)
            val at = positions.getOrNull(index)
            if (value == null || at == null) null else at to toPx(value)
        }

    /**
     * Every series at a band, as the readout lists them (`readingRows`), then the notes read
     * there. The composition's model has no box, so it passes the notes of the model at the drawn box.
     */
    fun rows(
        index: Int,
        format: PMValueFormat?,
        text: PMChartFormat,
        noData: String,
        notes: List<PMChartAnnotations.Note> = this.notes,
    ): List<PMChartReadoutRow> =
        PMChartReadouts.rows(rows, index, visible, format, text, noData) + PMChartAnnotations.notesAt(notes, index)

    /** What a reader hears at a reading (`barChartReadout`'s announcement): a walked series says only itself. */
    fun announcement(
        reading: PMChartReading,
        format: PMValueFormat?,
        text: PMChartFormat,
        noData: String,
        notes: List<PMChartAnnotations.Note> = this.notes,
    ): String {
        val index = reading.index ?: return ""
        val rows = rows(index, format, text, noData, notes)
        val category = categories.getOrNull(index) ?: ""
        val walked = reading.series?.takeIf { it < visible.size }?.let { rows.getOrNull(it) }
        return if (walked == null) PMChartReadouts.announcement(category, rows) else PMChartReadouts.seriesAnnouncement(category, walked)
    }

    /** Where the readout sits at a band (`readoutAt`): over it, opening away from the plot's nearer side. */
    fun anchor(index: Int): PMChartAnchor? {
        val box = plot ?: return null
        val along = positions.getOrNull(index) ?: 0.0
        val x = if (vertical) along else box.width / 2
        return PMChartAnchor(x, if (vertical) box.height / 2 else along, opensStart = x > box.width / 2)
    }

    /** What `onSelect` receives at a reading (`barChartSelection`); null where there is nothing to select. */
    fun selection(reading: PMChartReading): PMChartSeriesSelection? {
        val index = reading.index ?: return null
        val datum = rows.getOrNull(index) ?: return null
        val entry = visible.getOrNull(reading.series ?: 0) ?: visible.firstOrNull() ?: return null
        if (reading.series != null && datum.measure(entry.key) == null) return null
        return PMChartSeriesSelection(index.toDouble(), entry.key, datum)
    }

    private companion object {
        /** A bar's greatest thickness (`MAX_BAR_PX`, `bar-chart.md`: at most `space-6`). */
        const val MAX_BAR = 24.0
    }
}

object PMBarChart : PMBarChartRendering {
    @Composable
    override fun Render(props: PMBarChartProps) = Chart(props)

    /** The chart, read at `reading` and with `hidden` toggled off: the states fixture's way to show both. */
    @Composable
    internal fun Chart(props: PMBarChartProps, reading: PMChartReading = PMChartReading(), hidden: Set<String> = emptySet()) {
        val messages = props.messages ?: PMSpecDefault.chartMessages
        val text = remember(props.locale, messages) { PMChartText(props.locale, messages) }
        var shownReading by remember { mutableStateOf(reading) }
        var hiddenSeries by remember { mutableStateOf(hidden) }
        val model = PMBarChartModel(props, hiddenSeries, text, messages, null)
        val measured = rememberPMChartMeasured()
        val notes = measured.at?.takeIf { props.baseline != null || !props.annotations.isNullOrEmpty() }
            ?.let { (box, estimate) -> PMBarChartModel(props, hiddenSeries, text, messages, box, estimate).notes }
            .orEmpty()
        val count = props.data.size
        val view = PMChartWalk.view(shownReading, count, model.visible.size)
        val active = PMChartWalk.active(view, count)
        val state = PMChartState.of(props.data.isEmpty(), props.loading)
        val style = PMChartTooltipStyle.of(props.tooltip)
        val format = props.y?.format
        val announcement = if (active) model.announcement(view, format, text, messages.noData, notes) else ""
        val horizontal = props.orientation == PMBarChartOrientation.Horizontal
        val identity = mapOf("orientation" to (props.orientation ?: PMBarChartOrientation.Vertical).value, "mode" to model.drawn) +
            (if (horizontal && props.data.isNotEmpty()) mapOf("rows" to props.data.size.toString()) else emptyMap())

        fun activate() {
            val onSelect = props.onSelect ?: return
            model.selection(shownReading)?.let(onSelect)
        }

        PMChartFrame(
            member = "BarChart",
            label = props.label,
            size = props.size ?: PMControlSize.Md,
            state = state,
            attributes = identity,
            empty = messages.empty,
            twin = model.twin,
            messages = messages,
            announcement = announcement.ifEmpty { null },
            rows = if (horizontal) model.categories.size else 0,
            legend = if (model.painted.size >= 2) {
                {
                    PMChartLegend(model.painted, PMChartKeyShape.Rect, model.lineKeys.toSet(), hiddenSeries) { key ->
                        hiddenSeries = if (key in hiddenSeries) hiddenSeries - key else hiddenSeries + key
                        shownReading = PMChartReading()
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
            val theme = PM.theme
            val lift = rememberPMChartLift(active)
            val entrance = rememberPMChartEntrance()
            PMChartPlot(
                label = props.label,
                spoken = if (active) announcement else model.summary,
                selectable = props.onSelect != null,
                reading = view,
                announcements = List(count) { index -> model.announcement(PMChartReading(index), format, text, messages.noData, notes) },
                xAxis = true,
                onKey = { key, _ ->
                    val next = PMChartWalk.key(shownReading, key, count, model.visible.size, walkSeries = true)
                    if (next != null) shownReading = next
                    next != null
                },
                onRead = { index -> shownReading = PMChartReading(index, shownReading.series) },
                onActivate = ::activate,
                readout = if (style.visible) {
                    {
                        val index = view.index ?: 0
                        PMChartReadout(model.categories.getOrNull(index), model.rows(index, format, text, messages.noData, notes), style)
                    }
                } else {
                    null
                },
                onMeasured = measured::report,
            ) { box, estimate ->
                val measured = PMBarChartModel(props, hiddenSeries, text, messages, box, estimate)
                measured.plot?.let { plot -> Geometry(measured, plot, view, lift, entrance, theme) }
            }
        }
    }

    /** The bars, their axes and their lines at one measured box. */
    private class Geometry(
        val model: PMBarChartModel,
        val plot: PMBarChartModel.Plot,
        val reading: PMChartReading,
        val lift: Float,
        val entrance: () -> Float,
        val theme: dev.polymorph.tokens.PMTheme,
    ) : PMChartPlotGeometry {
        override val yTicks = model.yTicks
        override val xTicks = model.xTicks
        override val hits: List<PMChartRect?> = plot.bands.map { it.hit }

        override fun indexAt(x: Double, y: Double): Int =
            PMChartGeometry.nearestIndex(model.positions, if (model.vertical) x else y)

        override fun anchor(index: Int): PMChartAnchor? = model.anchor(index)

        override fun DrawScope.marks(ink: PMChartInk) {
            for (rule in plot.grid) drawChartRule(rule, ink.grid)
            drawChartWash(plot.layers, ink)
            val elapsed = entrance()
            val reading = reading.index
            for (band in plot.bands) {
                val rise = theme.staggered(elapsed, band.index)
                val alpha = if (reading == null || reading == band.index) 1f else lift
                for (mark in band.marks) drawChartBar(risen(mark.shape, rise), ink.color(mark.paint), alpha)
            }
            drawChartRule(plot.zeroRule, ink.axis)
            drawChartInk(plot.layers, ink)
            val shown = theme.staggered(elapsed, 0)
            for (line in plot.lines) {
                drawChartLine(line.path, ink.color(line.paint), shown)
                for (point in line.points) {
                    val active = reading == point.index && (this@Geometry.reading.series == null || this@Geometry.reading.series == line.series)
                    drawChartMarker(point.x, point.y, ink.color(line.paint).copy(alpha = shown), ink, active)
                }
            }
        }

        /** A bar part-way through its rise from the zero line. */
        private fun risen(shape: PMChartBarShape, rise: Float): PMChartBarShape {
            if (rise >= 1f) return shape
            val zero = plot.zero
            return if (model.vertical) {
                shape.copy(y = zero + (shape.y - zero) * rise, height = shape.height * rise)
            } else {
                shape.copy(x = zero + (shape.x - zero) * rise, width = shape.width * rise)
            }
        }
    }
}

/** BarChart's states, from the spec's States table, with the reading shown and a series hidden. */
object BarChartStates : PMStates {
    override val member = "BarChart"

    private val byChannel = listOf(
        pmRow("channel" to "Email", "tickets" to 214),
        pmRow("channel" to "Chat", "tickets" to 96),
        pmRow("channel" to "Phone", "tickets" to 41),
        pmRow("channel" to "Social", "tickets" to 18),
    )

    private val byWeekday = listOf(
        pmRow("day" to "Mon", "opened" to 32, "resolved" to 28),
        pmRow("day" to "Tue", "opened" to 41, "resolved" to 39),
        pmRow("day" to "Wed", "opened" to 37, "resolved" to 40),
        pmRow("day" to "Thu", "opened" to 29, "resolved" to 31),
        pmRow("day" to "Fri", "opened" to 22, "resolved" to 25),
    )

    private val byPriority = listOf(
        pmRow("day" to "Mon", "urgent" to 4, "high" to 11, "normal" to 17),
        pmRow("day" to "Tue", "urgent" to 6, "high" to 14, "normal" to 21),
        pmRow("day" to "Wed", "urgent" to 3, "high" to 12, "normal" to 22),
        pmRow("day" to "Thu", "urgent" to 5, "high" to 9, "normal" to 15),
        pmRow("day" to "Fri", "urgent" to 2, "high" to 8, "normal" to 12),
    )

    private val byAgent = listOf(
        pmRow("agent" to "Priya Raghunathan-Iyer", "tickets" to 88),
        pmRow("agent" to "Tomás Oyelaran", "tickets" to 74),
        pmRow("agent" to "Wei Zhang", "tickets" to 61),
        pmRow("agent" to "Amara Okonkwo-Bell", "tickets" to 52),
        pmRow("agent" to "Sam Ferreira", "tickets" to 39),
    )

    private val backlogDelta = listOf(
        pmRow("week" to "W31", "delta" to 12),
        pmRow("week" to "W32", "delta" to -8),
        pmRow("week" to "W33", "delta" to 3),
        pmRow("week" to "W34", "delta" to -15),
    )

    private val pair = listOf(PMChartSeries(key = "opened", label = "Opened"), PMChartSeries(key = "resolved", label = "Resolved"))

    private val four = pair + listOf(PMChartSeries(key = "reopened", label = "Reopened"), PMChartSeries(key = "escalated", label = "Escalated"))

    private val fourRows = byWeekday.mapIndexed { index, row ->
        row + pmRow("reopened" to listOf(4, 6, 3, 5, 2)[index], "escalated" to listOf(2, 3, 1, 4, 1)[index])
    }

    private val eight = listOf("Email", "Chat", "Phone", "Social", "Portal", "API", "Partner", "Walk-in")
        .map { PMChartSeries(key = it.lowercase().filter(Char::isLetter), label = it) }

    private val eightRows = listOf(pmRow("day" to "Mon") + eight.mapIndexed { index, entry -> entry.key to PMChartValue.Number(40.0 - index * 4) })

    private val thousands = listOf(
        pmRow("month" to "May", "tickets" to 18_400),
        pmRow("month" to "Jun", "tickets" to 21_900),
        pmRow("month" to "Jul", "tickets" to 24_100),
        pmRow("month" to "Aug", "tickets" to 22_700),
    )

    private val likert = listOf(
        pmRow("question" to "Response speed", "strongDisagree" to -9, "disagree" to -16, "agree" to 31, "strongAgree" to 14),
        pmRow("question" to "Ease of contact", "strongDisagree" to -4, "disagree" to -11, "agree" to 38, "strongAgree" to 17),
        pmRow("question" to "Issue resolved", "strongDisagree" to -12, "disagree" to -19, "agree" to 26, "strongAgree" to 13),
    )

    private val byWeek = listOf(182, 205, 197, 231, 214, 188, 243, 226, 251, 238)
        .zip(listOf(182, 194, 195, 204, 212, 208, 219, 218, 227, 240))
        .mapIndexed { index, (opened, average) -> pmRow("week" to "W${40 + index}", "opened" to opened, "average" to average) }

    private val tickets = listOf(PMChartSeries(key = "tickets", label = "Tickets"))
    private val average = listOf(PMChartSeries(key = "average", label = "Four-week average"))
    private val day = PMChartXAxis(key = "day", label = "Day")
    private val week = PMChartXAxis(key = "week", label = "Week")
    private val priorities = listOf(
        PMChartSeries(key = "urgent", label = "Urgent"),
        PMChartSeries(key = "high", label = "High"),
        PMChartSeries(key = "normal", label = "Normal"),
    )

    private val weekday = PMBarChartProps(data = byWeekday, label = "Opened and resolved by weekday", series = pair, x = day)

    override val entries: List<PMStateEntry>
        get() = listOf(
            PMStateEntry("single series", expect = mapOf("size" to "md", "mode" to "grouped")) {
                PMBarChart(data = byChannel, label = "Tickets by channel", series = tickets, x = PMChartXAxis(key = "channel", label = "Channel"))
            },
            PMStateEntry("grouped", expect = mapOf("mode" to "grouped")) { PMBarChart.Render(weekday) },
            PMStateEntry("stacked", expect = mapOf("mode" to "stacked")) {
                PMBarChart(data = byPriority, label = "Tickets by priority and weekday", mode = PMBarChartMode.Stacked, series = priorities, x = day)
            },
            PMStateEntry("horizontal", expect = mapOf("orientation" to "horizontal")) {
                PMBarChart(
                    data = byAgent,
                    label = "Tickets by agent",
                    orientation = PMBarChartOrientation.Horizontal,
                    series = tickets,
                    x = PMChartXAxis(key = "agent", label = "Agent"),
                )
            },
            PMStateEntry("signed single") {
                PMBarChart(
                    data = backlogDelta,
                    label = "Backlog change by week",
                    series = listOf(PMChartSeries(key = "delta", label = "Backlog change")),
                    x = PMChartXAxis(key = "week", label = "Week"),
                )
            },
            PMStateEntry("status-toned") {
                PMBarChart(
                    data = byWeekday.map { row -> pmRow("day" to row.text("day"), "breaches" to (row.measure("opened") ?: 0.0) / 8) },
                    label = "SLA breaches by weekday",
                    series = listOf(PMChartSeries(key = "breaches", label = "SLA breaches", tone = PMSeriesTone.Danger)),
                    x = day,
                )
            },
            PMStateEntry("baseline") {
                PMBarChart(
                    baseline = PMChartBaseline(value = 40.0, label = "Target"),
                    data = byWeekday,
                    label = "Opened and resolved against target",
                    series = pair,
                    x = day,
                )
            },
            PMStateEntry("emphasis") {
                PMBarChart(data = fourRows, emphasis = "resolved", label = "Ticket flow, resolved emphasised", series = four, x = day)
            },
            PMStateEntry("max series") {
                PMBarChart(data = eightRows, label = "Every channel, one day", series = eight, x = day)
            },
            PMStateEntry("y format") {
                PMBarChart(
                    data = thousands,
                    label = "Tickets by month",
                    series = tickets,
                    x = PMChartXAxis(key = "month", label = "Month"),
                    y = PMChartYAxis(format = PMValueFormat(style = PMValueFormatStyle.Compact)),
                )
            },
            PMStateEntry("empty", expect = mapOf("state" to "empty")) {
                PMBarChart(data = emptyList(), label = "Tickets by channel", series = tickets, x = PMChartXAxis(key = "channel"))
            },
            PMStateEntry("loading", expect = mapOf("state" to "loading")) {
                PMBarChart(data = byWeekday, label = "Opened and resolved by weekday", loading = true, series = pair, x = PMChartXAxis(key = "day"))
            },
            PMStateEntry("loading, first render", expect = mapOf("state" to "loading")) {
                PMBarChart(data = emptyList(), label = "Opened and resolved by weekday", loading = true, series = pair, x = PMChartXAxis(key = "day"))
            },
            PMStateEntry("tooltip off") {
                PMBarChart.Chart(
                    PMBarChartProps(
                        data = byWeekday,
                        label = "Opened and resolved, print",
                        series = pair,
                        tooltip = PMChartTooltip.Off,
                        x = PMChartXAxis(key = "day"),
                    ),
                    reading = PMChartReading(1),
                )
            },
            PMStateEntry("diverging (Likert)", expect = mapOf("mode" to "diverging", "orientation" to "horizontal")) {
                PMBarChart(
                    data = likert,
                    label = "Survey agreement by question",
                    mode = PMBarChartMode.Diverging,
                    orientation = PMBarChartOrientation.Horizontal,
                    series = listOf(
                        PMChartSeries(key = "disagree", label = "Disagree"),
                        PMChartSeries(key = "strongDisagree", label = "Strongly disagree"),
                        PMChartSeries(key = "agree", label = "Agree"),
                        PMChartSeries(key = "strongAgree", label = "Strongly agree"),
                    ),
                    x = PMChartXAxis(key = "question", label = "Question"),
                )
            },
            PMStateEntry("line") {
                PMBarChart(
                    data = byWeek,
                    label = "Tickets opened by week, with the four-week average",
                    lines = average,
                    series = listOf(PMChartSeries(key = "opened", label = "Opened")),
                    x = week,
                )
            },
            PMStateEntry("grouped with line") {
                PMBarChart(
                    data = byWeekday.mapIndexed { index, row -> row + pmRow("lastWeek" to listOf(30, 38, 35, 31, 20)[index]) },
                    label = "Opened and resolved by weekday, with last week",
                    lines = listOf(PMChartSeries(key = "lastWeek", label = "Opened last week")),
                    series = pair,
                    x = day,
                )
            },
            PMStateEntry("stacked with line", expect = mapOf("mode" to "stacked")) {
                PMBarChart(
                    data = byPriority.mapIndexed { index, row -> row + pmRow("capacity" to listOf(36, 38, 38, 34, 28)[index]) },
                    label = "Tickets by priority, against capacity",
                    lines = listOf(PMChartSeries(key = "capacity", label = "Capacity")),
                    mode = PMBarChartMode.Stacked,
                    series = priorities,
                    x = day,
                )
            },
            PMStateEntry("line with a gap") {
                PMBarChart.Chart(
                    PMBarChartProps(
                        data = byWeek.map { row -> if (row.text("week") == "W45") row + pmRow("average" to null) else row },
                        label = "Tickets opened by week, one average missing",
                        lines = average,
                        series = listOf(PMChartSeries(key = "opened", label = "Opened")),
                        x = week,
                    ),
                    reading = PMChartReading(2, series = 1),
                )
            },
            PMStateEntry("signed with line") {
                PMBarChart(
                    data = backlogDelta.mapIndexed { index, row -> row + pmRow("trend" to listOf(6, 2, -1, -5)[index]) },
                    label = "Backlog change by week, with its trend",
                    lines = listOf(PMChartSeries(key = "trend", label = "Trend")),
                    series = listOf(PMChartSeries(key = "delta", label = "Backlog change")),
                    x = week,
                )
            },
            PMStateEntry("long labels with line") {
                PMBarChart(
                    data = byAgent.mapIndexed { index, row -> row + pmRow("lastMonth" to listOf(80, 71, 66, 49, 41)[index]) },
                    label = "Tickets by agent, with last month",
                    lines = listOf(PMChartSeries(key = "lastMonth", label = "Last month")),
                    series = tickets,
                    x = PMChartXAxis(key = "agent", label = "Agent"),
                )
            },
            PMStateEntry("selectable") {
                PMBarChart(
                    data = byChannel,
                    label = "Tickets by channel",
                    onSelect = {},
                    series = tickets,
                    x = PMChartXAxis(key = "channel", label = "Channel"),
                )
            },
            PMStateEntry("reading a band", expect = mapOf("mode" to "grouped")) {
                PMBarChart.Chart(weekday, reading = PMChartReading(1))
            },
            PMStateEntry("a series hidden", expect = mapOf("mode" to "grouped")) {
                PMBarChart.Chart(weekday, hidden = setOf("resolved"))
            },
        )
}
