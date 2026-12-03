// LineChart (`design/components/line-chart.md`): change over time, drawn on
// Compose's canvas from the engine's model (`line-chart.ts`, ported here as
// `PMLineChartModel`): a 2dp stroke per series, monotone or a step that holds
// until the next measurement; the `area` variant's wash under each line, down
// to the domain's floor; markers for a second channel besides colour; end
// labels with each series' last value, all dropped when two would collide.
// The x scale is inferred as `time` when every value is an ISO date; a gap
// breaks a line and never drops it to zero; the value axis fits the data
// unless `y.domain` is `zero`, nice'd to the web's ticks; the zero rule is
// drawn only when zero is in view. The legend toggles a series and the axis
// refits; the twin always holds every series. The strokes fade in a stagger
// step apart, series by series.
//
// The reading is a crosshair at the nearest row, in `chart.axis`, with a
// readout of every shown series. A touch reads the row under the finger and a
// tap on the row already read calls `onSelect`; the arrows walk the rows. The
// brush, on a `time` or `linear` x with `onBrushEnd`, is a long press and a
// drag, or Shift with the arrows and Enter to commit (`brush.ts`); it reports
// the rows it spans when it is committed and never filters the chart. Escape
// cancels a brush, then clears the reading. `syncId` shares the reading with
// sibling charts as the x-domain value (`PMChartSync`).

package dev.polymorph.ui

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.text.TextStyle
import kotlin.math.max
import kotlin.math.min

/** What LineChart draws, from its props and the series the legend hides: the engine's `lineChartModel`. */
internal class PMLineChartModel(
    props: PMLineChartProps,
    hidden: Set<String>,
    text: PMChartFormat,
    messages: PMChartMessages,
    box: PMChartBox?,
    estimate: Double = PMChartGeometry.ESTIMATED_TEXT,
) {
    class Marker(val index: Int, val x: Double, val y: Double)
    class Stroke(val key: String, val paint: PMChartPaint, val wash: PMChartPath?, val line: PMChartPath, val markers: List<Marker>)
    class EndLabel(val key: String, val x: Double, val y: Double, val text: String)
    class Plot(
        val width: Double,
        val height: Double,
        val grid: List<PMChartRule>,
        val zeroRule: PMChartRule?,
        val layers: PMChartAnnotations.Layers?,
        val strokes: List<Stroke>,
        val endLabels: List<EndLabel>,
    )

    val rows: List<PMChartRow> = props.data
    val painted: List<PMChartResolved> = PMChartSeriesMath.emphasised(PMChartSeriesMath.resolve(props.series), props.emphasis)
    val visible: List<PMChartResolved> = painted.filter { it.key !in hidden }
    val kind: PMChartScaleKind = props.x.scale ?: PMChartScales.infer(rows, props.x.key)
    val continuous = kind == PMChartScaleKind.Time || kind == PMChartScaleKind.Linear
    val brushOn = props.onBrushEnd != null && continuous
    val syncGroup: String? = props.syncId?.takeIf { continuous }
    val categories: List<String>
    val positions: List<Double?>
    val domainValues: List<Double?> = PMChartRange.domainValues(rows, props.x.key, kind, continuous)
    val summary: String = PMChartReadouts.summary(messages, props.label, painted, rows.size, props.onSelect != null, measure = props.y?.label)
    val twin: PMChartTwin
    val yTicks: List<PMChartAxisTick>
    val xTicks: List<PMChartAxisTick>
    val plot: Plot?

    /** What the readout says for each annotation whose label has no clear place (`annotationNotes`). */
    val notes: List<PMChartAnnotations.Note>

    init {
        var found: List<PMChartAnnotations.Note> = emptyList()
        val geometry = PMChartCartesian.geometry(
            rows, props.x, kind, props.y, visible.map { it.key }, text, box,
            zero = props.y?.domain == PMChartYAxisDomain.Zero,
            override = if (visible.isEmpty()) PMChartScales.seriesValues(rows, painted.map { it.key }) else null,
            estimate = estimate,
        )
        categories = PMChartCartesian.categories(rows, props.x, kind, text, geometry?.categoryStep ?: 0.0)
        positions = geometry?.positions.orEmpty()
        twin = PMChartTwin(PMChartReadouts.twinColumns(props.x, painted), PMChartReadouts.twinRows(rows, categories, painted, props.y?.format, text))
        val axes = geometry != null && rows.isNotEmpty()
        yTicks = if (axes) geometry.valueTicks else emptyList()
        xTicks = if (axes) geometry.categoryTicks else emptyList()
        plot = if (geometry == null || box == null) null else {
            val mapped = if (rows.isEmpty() || (props.baseline == null && props.annotations.isNullOrEmpty())) {
                null
            } else {
                PMChartAnnotations.map(props.annotations, props.baseline, { geometry.value.at(it) }, geometry.categoryAt, vertical = true)
            }
            val floor = geometry.value.at(geometry.value.domain.first)
            val curve = if (props.curve == PMLineChartCurve.Step) PMChartCurve.Step else PMChartCurve.Monotone
            val joined = mutableListOf<List<Pair<Double, Double>?>>()
            val strokes = visible.map { entry ->
                val points = rows.mapIndexed { index, row ->
                    val value = row.measure(entry.key)
                    val at = positions.getOrNull(index)
                    if (value == null || at == null) null else at to geometry.value.at(value)
                }
                joined += points
                Stroke(
                    entry.key,
                    entry.paint,
                    if (props.variant == PMLineChartVariant.Area) PMChartPaths.area(points, floor, curve) else null,
                    PMChartPaths.line(points, curve),
                    if (props.markers == true) points.mapIndexedNotNull { index, point -> point?.let { Marker(index, it.first, it.second) } } else emptyList(),
                )
            }
            val layers = mapped?.let {
                PMChartAnnotations.layers(
                    it, upright = true, box.width, box.height, estimate,
                    PMChartAnnotations.Data(
                        boxes = strokes.flatMap { stroke -> stroke.markers.map { marker -> PMChartAnnotations.dot(marker.x, marker.y, PMChartGeometry.MARKER_RADIUS) } },
                        strokes = joined,
                        fills = if (props.variant == PMLineChartVariant.Area) joined.map { tops -> PMChartAnnotations.Fill(tops, tops.map { floor }) } else emptyList(),
                        curve = curve,
                    ),
                )
            }
            found = PMChartAnnotations.notes(props.annotations, props.baseline, mapped, layers, props.y?.format, text) { x, _ ->
                PMChartGeometry.nearestIndex(positions, x).takeIf { it >= 0 }
            }
            val last = rows.lastOrNull()
            val ends = if (last == null) {
                emptyList()
            } else {
                PMChartAnnotations.endLabelsClear(
                    PMChartCartesian.endLabels(rows, visible, { last.measure(it) }, { geometry.value.at(it) }, props.y?.format, text, estimate),
                    box.width,
                    layers?.ink,
                    estimate,
                )
            }
            val c = PMChartGeometry::crisp
            Plot(
                width = box.width,
                height = box.height,
                grid = geometry.valueTicks.map { PMChartRule(0.0, c(it.at, 1.0), box.width, c(it.at, 1.0)) },
                zeroRule = if (geometry.hasZero) PMChartRule(0.0, c(geometry.zero, 1.0), box.width, c(geometry.zero, 1.0)) else null,
                layers = layers,
                strokes = strokes,
                endLabels = ends.map { EndLabel(it.key, box.width, it.baseline, it.text) },
            )
        }
        notes = found
    }

    /**
     * Every shown series at a row, as the readout lists them, then the notes read there. The
     * composition's model is at a unit box, so it passes the notes of the model at the drawn box.
     */
    fun rows(
        index: Int,
        format: PMValueFormat?,
        text: PMChartFormat,
        noData: String,
        notes: List<PMChartAnnotations.Note> = this.notes,
    ): List<PMChartReadoutRow> =
        PMChartReadouts.rows(rows, index, visible, format, text, noData) + PMChartAnnotations.notesAt(notes, index)

    /** What a reader hears at a row (`lineChartReadout`'s announcement). */
    fun announcement(
        index: Int,
        format: PMValueFormat?,
        text: PMChartFormat,
        noData: String,
        notes: List<PMChartAnnotations.Note> = this.notes,
    ): String =
        PMChartReadouts.announcement(categories.getOrNull(index) ?: "", rows(index, format, text, noData, notes))

    /** Where the readout sits at a row, and its crosshair (`crosshairAt`). */
    fun anchor(index: Int): PMChartAnchor? {
        val drawn = plot ?: return null
        val along = positions.getOrNull(index) ?: 0.0
        return PMChartAnchor(along, drawn.height / 2, opensStart = along > drawn.width / 2)
    }

    fun crosshair(index: Int): PMChartRule? {
        val drawn = plot ?: return null
        val at = PMChartGeometry.crisp(positions.getOrNull(index) ?: 0.0)
        return PMChartRule(at, 0.0, at, drawn.height)
    }

    /** What `onSelect` receives at a row (`lineChartSelection`). */
    fun selection(index: Int?): PMChartRowSelection? =
        index?.let { at -> rows.getOrNull(at)?.let { PMChartRowSelection(index = at.toDouble(), datum = it) } }

    /** Each row's hit area: the plot's height, a hit target wide about its position. */
    fun hits(): List<PMChartRect?> {
        val drawn = plot ?: return emptyList()
        return positions.map { at ->
            at?.let {
                val (start, size) = PMChartGeometry.hitBox(it, 0.0)
                PMChartRect(start, 0.0, size, drawn.height)
            }
        }
    }
}

object PMLineChart : PMLineChartRendering {
    @Composable
    override fun Render(props: PMLineChartProps) = Chart(props)

    /** The chart, read at `reading`: the states fixture's way to show the crosshair and readout. */
    @Composable
    internal fun Chart(props: PMLineChartProps, reading: PMChartReading = PMChartReading(), hidden: Set<String> = emptySet()) {
        val theme = PM.theme
        val messages = props.messages ?: PMSpecDefault.chartRangeMessages
        val text = remember(props.locale, messages) { PMChartText(props.locale, messages) }
        var local by remember { mutableStateOf(reading) }
        var hiddenSeries by remember { mutableStateOf(hidden) }
        var brush by remember { mutableStateOf<PMChartBrushState?>(null) }
        // The x axis's words follow its ticks' step, not its size, so the composition reads them at a unit box.
        val model = PMLineChartModel(props, hiddenSeries, text, messages, PMChartUnitBox)
        val measured = rememberPMChartMeasured()
        val notes = measured.at?.takeIf { props.baseline != null || !props.annotations.isNullOrEmpty() }
            ?.let { (box, estimate) -> PMLineChartModel(props, hiddenSeries, text, messages, box, estimate).notes }
            .orEmpty()
        val count = props.data.size
        val group = model.syncGroup
        val synced = group?.let { PMChartSync.value(it) }
        val shown = if (group == null || synced == null && local.index == null) {
            local
        } else {
            PMChartReading(synced?.let { PMChartGeometry.nearestIndex(model.domainValues, it).takeIf { at -> at >= 0 } } ?: local.index)
        }
        val view = PMChartWalk.view(shown, count)
        val active = PMChartWalk.active(view, count)
        val style = PMChartTooltipStyle.of(props.tooltip)
        val format = props.y?.format
        val announcement = if (active) model.announcement(view.index ?: 0, format, text, messages.noData, notes) else ""
        val endLabel = theme.text.xs.textStyle.tabular(theme).copy(color = theme.colors.textSecondary.color)
        val identity = mapOf("variant" to (props.variant ?: PMLineChartVariant.Line).value)

        fun read(next: PMChartReading) {
            local = next
            if (group != null) {
                val value = next.index?.let { model.domainValues.getOrNull(it) }
                if (next.index == null) PMChartSync.publish(group, null) else if (value != null) PMChartSync.publish(group, value)
            }
        }

        fun commit(span: PMChartBrushState) {
            val onBrushEnd = props.onBrushEnd ?: return
            PMChartRange.values(model.rows, props.x.key, model.kind, model.domainValues, span.anchor, span.edge)?.let(onBrushEnd)
        }

        val gesture = remember {
            object : PMChartBrushGesture {
                override fun start(index: Int) {
                    brush = PMChartBrushState(index, index, committed = false)
                }

                override fun extend(index: Int) {
                    brush = brush?.copy(edge = index, committed = false)
                    read(PMChartReading(index))
                }

                override fun end() {
                    val span = brush ?: return
                    if (span.anchor == span.edge) {
                        brush = null
                    } else {
                        brush = span.copy(committed = true)
                        commit(span)
                    }
                }
            }
        }

        PMChartFrame(
            member = "LineChart",
            label = props.label,
            size = props.size ?: PMControlSize.Md,
            state = PMChartState.of(props.data.isEmpty(), props.loading),
            attributes = identity,
            empty = messages.empty,
            twin = model.twin,
            messages = messages,
            announcement = announcement.ifEmpty { null },
            legend = if (model.painted.size >= 2) {
                {
                    PMChartLegend(model.painted, PMChartKeyShape.Line, hidden = hiddenSeries) { key ->
                        hiddenSeries = if (key in hiddenSeries) hiddenSeries - key else hiddenSeries + key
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
            val entrance = rememberPMChartEntrance()
            PMChartPlot(
                label = props.label,
                spoken = if (active) announcement else model.summary,
                selectable = props.onSelect != null,
                reading = view,
                announcements = List(count) { model.announcement(it, format, text, messages.noData, notes) },
                xAxis = true,
                onKey = { key, shift ->
                    val span = brush
                    when {
                        key == PMChartKey.Escape && span != null -> {
                            brush = null
                            true
                        }
                        model.brushOn && shift && (key == PMChartKey.Next || key == PMChartKey.Previous) -> {
                            val next = PMChartRange.extend(span, view.index, count, key == PMChartKey.Next)
                            brush = next
                            read(PMChartReading(next.edge))
                            true
                        }
                        key == PMChartKey.Activate && span != null && !span.committed && span.anchor != span.edge -> {
                            brush = span.copy(committed = true)
                            commit(span)
                            true
                        }
                        key == PMChartKey.Activate -> false
                        else -> {
                            val next = PMChartWalk.key(view, key, count)
                            if (next != null) read(next)
                            next != null
                        }
                    }
                },
                onRead = { index -> read(PMChartReading(index)) },
                onActivate = {
                    val onSelect = props.onSelect
                    if (onSelect != null) model.selection(view.index)?.let(onSelect)
                },
                readout = if (style.visible) {
                    {
                        val index = view.index ?: 0
                        PMChartReadout(if (style.hideLabel) null else model.categories.getOrNull(index), model.rows(index, format, text, messages.noData, notes), style)
                    }
                } else {
                    null
                },
                brush = if (model.brushOn) gesture else null,
                onMeasured = measured::report,
            ) { box, estimate ->
                val measured = PMLineChartModel(props, hiddenSeries, text, messages, box, estimate)
                measured.plot?.let { Geometry(measured, it, view, brush, entrance, theme, endLabel) }
            }
        }
    }

    private class Geometry(
        val model: PMLineChartModel,
        val plot: PMLineChartModel.Plot,
        val reading: PMChartReading,
        val brush: PMChartBrushState?,
        val entrance: () -> Float,
        val theme: dev.polymorph.tokens.PMTheme,
        val endLabel: TextStyle,
    ) : PMChartPlotGeometry {
        override val yTicks = model.yTicks
        override val xTicks = model.xTicks
        override val hits: List<PMChartRect?> = model.hits()

        override fun indexAt(x: Double, y: Double): Int = PMChartGeometry.nearestIndex(model.positions, x)

        override fun anchor(index: Int): PMChartAnchor? = model.anchor(index)

        override fun DrawScope.marks(ink: PMChartInk) {
            for (rule in plot.grid) drawChartRule(rule, ink.grid)
            plot.zeroRule?.let { drawChartRule(it, ink.axis) }
            brush?.let { drawChartBrush(PMChartRange.span(model.positions, it), plot.height, ink) }
            drawChartWash(plot.layers, ink)
            drawChartInk(plot.layers, ink)
            val elapsed = entrance()
            plot.strokes.forEachIndexed { at, stroke ->
                val shown = theme.staggered(elapsed, at)
                val color = ink.color(stroke.paint)
                stroke.wash?.let { drawPath(it.toPath(this), color, alpha = PMRecipe.chartWash * shown) }
                drawChartLine(stroke.line, color, shown)
                for (marker in stroke.markers) {
                    drawChartMarker(marker.x, marker.y, color.copy(alpha = shown), ink, active = reading.index == marker.index)
                }
            }
            reading.index?.let { index -> model.crosshair(index)?.let { drawChartRule(it, ink.axis) } }
            for (end in plot.endLabels) drawChartLabel(end.text, end.x, end.y, ink, PMChartAnnotations.Anchor.End, style = endLabel)
        }
    }
}

/**
 * The brush's span (`ChartBrush`, `chart-brush.module.css`): the range between
 * its two rows washed in `selection.surface`, its edges hairlines of
 * `selection.border`, under the data.
 */
internal fun DrawScope.drawChartBrush(span: Pair<Double, Double>?, height: Double, ink: PMChartInk) {
    val (from, to) = span ?: return
    val near = min(from, to)
    val far = max(from, to)
    val theme = ink.theme
    drawRect(
        theme.colors.selectionSurface.resolve(ink.dark).color,
        topLeft = Offset(px(near), 0f),
        size = Size(px(far - near), px(height)),
    )
    val edge = theme.colors.selectionBorder.resolve(ink.dark).color
    val c = PMChartGeometry::crisp
    drawChartRule(PMChartRule(c(near, 1.0), 0.0, c(near, 1.0), height), edge)
    drawChartRule(PMChartRule(c(far, 1.0), 0.0, c(far, 1.0), height), edge)
}

/** LineChart's states, from the spec's States table, with the reading shown and a step curve. */
object LineChartStates : PMStates {
    override val member = "LineChart"

    private val days = List(30) { index ->
        val opened = listOf(28, 34, 31, 45, 39, 22, 18)[index % 7]
        val resolved = listOf(25, 30, 33, 41, 37, 20, 16)[index % 7]
        pmRow("day" to "2026-07-${(index + 1).toString().padStart(2, '0')}", "opened" to opened + index % 5, "resolved" to resolved + index % 4)
    }
    private val pair = listOf(PMChartSeries(key = "opened", label = "Opened"), PMChartSeries(key = "resolved", label = "Resolved"))
    private val backlog = days.mapIndexed { index, row -> pmRow("day" to row.text("day"), "backlog" to 120 + index * 3 - (index % 6) * 8) }
    private val withGap = days.mapIndexed { index, row -> if (index in 12..16) row + pmRow("resolved" to null) else row }
    private val months = listOf(
        pmRow("month" to "2026-03-01", "tickets" to 1840),
        pmRow("month" to "2026-04-01", "tickets" to 2110),
        pmRow("month" to "2026-05-01", "tickets" to 1975),
        pmRow("month" to "2026-06-01", "tickets" to 2260),
        pmRow("month" to "2026-07-01", "tickets" to 2405),
        pmRow("month" to "2026-08-01", "tickets" to 2190),
    )
    private val teams = listOf("Frontline", "Billing", "Technical", "Escalations").map { PMChartSeries(key = it, label = it) }
    private val teamRows = listOf("W27", "W28", "W29", "W30", "W31", "W32").mapIndexed { index, week ->
        pmRow("week" to week, "Frontline" to 46 - index * 2, "Billing" to 62 - index, "Technical" to 88 - index * 3, "Escalations" to 140 - index * 9)
    }
    private val response = teamRows.mapIndexed { index, row -> pmRow("week" to row.text("week"), "minutes" to 38 - index * 2) }
    private val eight = listOf("Email", "Chat", "Phone", "Social", "Portal", "API", "Partner", "Walk-in")
        .map { PMChartSeries(key = it.lowercase().filter(Char::isLetter), label = it) }
    private val eightRows = listOf("W29", "W30", "W31", "W32").mapIndexed { index, week ->
        pmRow("week" to week) + eight.mapIndexed { at, entry -> entry.key to PMChartValue.Number(40.0 - at * 4 + index * 2) }
    }
    private val refunds = listOf("W29", "W30", "W31", "W32").mapIndexed { index, week -> pmRow("week" to week, "refunds" to 1240 + index * 310) }
    private val day = PMChartXAxis(key = "day", scale = PMChartScaleKind.Time, label = "Day")
    private val week = PMChartXAxis(key = "week", label = "Week")
    private val relay = PMLineChartProps(data = days, label = "Tickets opened and resolved by day", series = pair, x = day)

    override val entries: List<PMStateEntry>
        get() = listOf(
            PMStateEntry("the Relay pair", expect = mapOf("size" to "md", "variant" to "line")) { PMLineChart.Render(relay) },
            PMStateEntry("single series area", expect = mapOf("variant" to "area")) {
                PMLineChart(
                    data = backlog,
                    label = "Open backlog by day",
                    series = listOf(PMChartSeries(key = "backlog", label = "Open backlog")),
                    variant = PMLineChartVariant.Area,
                    x = day,
                )
            },
            PMStateEntry("markers") {
                PMLineChart(data = days.take(10), label = "Opened and resolved, with points", markers = true, series = pair, x = day)
            },
            PMStateEntry("gap") { PMLineChart(data = withGap, label = "Opened and resolved, with a reporting gap", series = pair, x = day) },
            PMStateEntry("band-of-dates") {
                PMLineChart(
                    data = months,
                    label = "Tickets by month",
                    series = listOf(PMChartSeries(key = "tickets", label = "Tickets")),
                    x = PMChartXAxis(
                        key = "month",
                        label = "Month",
                        format = PMValueFormat(style = PMValueFormatStyle.Date, granularity = PMDateGranularity.Month),
                    ),
                )
            },
            PMStateEntry("emphasis") {
                PMLineChart(data = teamRows, emphasis = "Escalations", label = "Resolution time by team", series = teams, x = week)
            },
            PMStateEntry("baseline") {
                PMLineChart(
                    baseline = PMChartBaseline(value = 30.0, label = "SLA"),
                    data = response,
                    label = "First response against the SLA",
                    series = listOf(PMChartSeries(key = "minutes", label = "First response")),
                    x = week,
                )
            },
            PMStateEntry("max series") { PMLineChart(data = eightRows, label = "Volume by channel", series = eight, x = week) },
            PMStateEntry("status-toned") {
                PMLineChart(
                    data = teamRows,
                    label = "Frontline volume and error rate",
                    series = listOf(
                        PMChartSeries(key = "Frontline", label = "Frontline"),
                        PMChartSeries(key = "Escalations", label = "Error rate", tone = PMSeriesTone.Danger),
                    ),
                    x = week,
                )
            },
            PMStateEntry("y currency") {
                PMLineChart(
                    data = refunds,
                    label = "Weekly refunds",
                    series = listOf(PMChartSeries(key = "refunds", label = "Refunds")),
                    x = week,
                    y = PMChartYAxis(format = PMValueFormat(style = PMValueFormatStyle.Currency, currency = "USD", maximumFractionDigits = 0.0)),
                )
            },
            PMStateEntry("empty", expect = mapOf("state" to "empty")) {
                PMLineChart(data = emptyList(), label = "Tickets by day", series = pair, x = PMChartXAxis(key = "day", scale = PMChartScaleKind.Time))
            },
            PMStateEntry("loading", expect = mapOf("state" to "loading")) {
                PMLineChart(data = days, label = "Tickets by day", loading = true, series = pair, x = PMChartXAxis(key = "day", scale = PMChartScaleKind.Time))
            },
            PMStateEntry("tooltip off") {
                PMLineChart.Chart(
                    PMLineChartProps(
                        data = days,
                        label = "Tickets by day, print",
                        series = pair,
                        tooltip = PMChartTooltip.Off,
                        x = PMChartXAxis(key = "day", scale = PMChartScaleKind.Time),
                    ),
                    reading = PMChartReading(8),
                )
            },
            PMStateEntry("selectable") { PMLineChart(data = days, label = "Tickets opened and resolved by day", onSelect = {}, series = pair, x = day) },
            PMStateEntry("brushable") {
                PMLineChart(
                    data = days,
                    label = "Tickets opened by day",
                    onBrushEnd = {},
                    series = listOf(PMChartSeries(key = "opened", label = "Opened")),
                    x = day,
                )
            },
            PMStateEntry("reading a day") { PMLineChart.Chart(relay, reading = PMChartReading(12)) },
            PMStateEntry("a series hidden") { PMLineChart.Chart(relay, hidden = setOf("resolved")) },
            PMStateEntry("step curve with markers") {
                PMLineChart(
                    curve = PMLineChartCurve.Step,
                    data = days.take(10),
                    label = "Opened, as measured",
                    markers = true,
                    series = listOf(PMChartSeries(key = "opened", label = "Opened")),
                    x = day,
                )
            },
        )
}
