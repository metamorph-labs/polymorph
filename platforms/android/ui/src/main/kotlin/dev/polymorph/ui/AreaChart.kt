// AreaChart (`design/components/area-chart.md`): part-to-whole change over
// time, drawn on Compose's canvas from the engine's model (`area-chart.ts`,
// ported here as `PMAreaChartModel`): the series stacked from zero in the
// order given, or normalised to 100% at each x (`percent`), each band washed
// in its paint at the wash's opacity under a 2dp edge on its top. A gap leaves
// a hole in its band; a value below zero is absent from the bands and present
// in the twin, because a stack cannot carry it. The value axis always starts
// at zero, and a percent stack's reads in percent unless the app formats it.
// A baseline over a percent stack is not drawn. The legend toggles a series
// and the stack refits; the twin always holds every series, with each
// series' share beside its value in a percent stack. The bands fade in a
// stagger step apart, bottom first.
//
// The reading is LineChart's: a crosshair at the nearest x in `chart.axis`,
// a readout of every shown series, a touch, the arrows, `onSelect`, the brush
// on a `time` x, and `syncId` (`LineChart.kt`, `PMChartRange`).

package dev.polymorph.ui

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.graphics.drawscope.DrawScope

/** What AreaChart draws, from its props and the series the legend hides: the engine's `areaChartModel`. */
internal class PMAreaChartModel(
    props: PMAreaChartProps,
    hidden: Set<String>,
    text: PMChartFormat,
    messages: PMChartMessages,
    box: PMChartBox?,
    estimate: Double = PMChartGeometry.ESTIMATED_TEXT,
) {
    class Band(val key: String, val paint: PMChartPaint, val fill: PMChartPath, val edge: PMChartPath)
    class Plot(val width: Double, val height: Double, val grid: List<PMChartRule>, val layers: PMChartAnnotations.Layers?, val bands: List<Band>)

    val rows: List<PMChartRow> = props.data
    val painted: List<PMChartResolved> = PMChartSeriesMath.emphasised(PMChartSeriesMath.resolve(props.series), props.emphasis)
    val visible: List<PMChartResolved> = painted.filter { it.key !in hidden }
    val percent = props.variant == PMAreaChartVariant.Percent
    val kind: PMChartScaleKind = props.x.scale ?: PMChartScales.infer(rows, props.x.key)
    val continuous = kind == PMChartScaleKind.Time
    val brushOn = props.onBrushEnd != null && continuous
    val syncGroup: String? = props.syncId?.takeIf { continuous }
    val domainValues: List<Double?> = PMChartRange.domainValues(rows, props.x.key, kind, continuous)
    val segments: List<List<PMChartSeriesMath.Segment>>
    val categories: List<String>
    val positions: List<Double?>
    val summary: String = PMChartReadouts.summary(messages, props.label, painted, rows.size, props.onSelect != null, measure = props.y?.label)
    val twin: PMChartTwin
    val yTicks: List<PMChartAxisTick>
    val xTicks: List<PMChartAxisTick>
    val plot: Plot?

    /** What the readout says for each annotation whose label has no clear place (`annotationNotes`). */
    val notes: List<PMChartAnnotations.Note>

    init {
        var found: List<PMChartAnnotations.Note> = emptyList()
        val keys = visible.map { it.key }
        val allKeys = painted.map { it.key }
        val negative = rows.any { row -> allKeys.any { (row.measure(it) ?: 0.0) < 0 } }
        val stackable = if (negative) {
            rows.map { row -> row.mapValues { (key, cell) -> if (key in allKeys && (row.measure(key) ?: 0.0) < 0) null else cell } }
        } else {
            rows
        }
        val mode = if (percent) PMChartSeriesMath.StackMode.Percent else PMChartSeriesMath.StackMode.Stacked
        segments = PMChartSeriesMath.stack(stackable, keys, mode)
        val tops = if (percent) {
            listOf(0.0, 1.0)
        } else {
            (if (keys.isNotEmpty()) segments else PMChartSeriesMath.stack(stackable, allKeys)).flatten().map { it.to }
        }
        // The value axis is measured from zero whatever its domain says; the engine warns in development.
        val y = props.y.let { axis ->
            val anchored = if (axis?.domain == PMChartYAxisDomain.Auto) axis.copy(domain = PMChartYAxisDomain.Zero) else axis
            if (percent) (anchored ?: PMChartYAxis()).copy(format = anchored?.format ?: PERCENT) else anchored
        }
        val geometry = PMChartCartesian.geometry(
            rows, props.x, kind, y, keys, text, box, zero = true, override = tops, estimate = estimate,
        )
        categories = PMChartCartesian.categories(rows, props.x, kind, text, geometry?.categoryStep ?: 0.0)
        positions = geometry?.positions.orEmpty()
        val axes = geometry != null && rows.isNotEmpty()
        yTicks = if (axes) geometry.valueTicks else emptyList()
        xTicks = if (axes) geometry.categoryTicks else emptyList()
        plot = if (geometry == null || box == null) null else {
            val target = if (percent) null else props.baseline
            val mapped = if (rows.isEmpty() || (target == null && props.annotations.isNullOrEmpty())) {
                null
            } else {
                PMChartAnnotations.map(props.annotations, target, { geometry.value.at(it) }, geometry.categoryAt, vertical = true)
            }
            // What the bands cover, which an annotation's label keeps clear of.
            val fills = mutableListOf<PMChartAnnotations.Fill>()
            val bands = visible.mapIndexed { at, entry ->
                val layer = segments.getOrNull(at).orEmpty()
                val band = rows.indices.map { index ->
                    val segment = layer.getOrNull(index)
                    val position = positions.getOrNull(index)
                    if (segment == null || !segment.present || position == null) {
                        null
                    } else {
                        Triple(position, geometry.value.at(segment.to), geometry.value.at(segment.from))
                    }
                }
                val edge = band.map { point -> point?.let { it.first to it.second } }
                fills += PMChartAnnotations.Fill(edge, band.map { it?.third ?: 0.0 })
                Band(entry.key, entry.paint, bandPath(band), PMChartPaths.line(edge))
            }
            val layers = mapped?.let {
                PMChartAnnotations.layers(
                    it, upright = true, box.width, box.height, estimate,
                    PMChartAnnotations.Data(fills = fills, curve = PMChartCurve.Monotone),
                )
            }
            found = PMChartAnnotations.notes(props.annotations, target, mapped, layers, props.y?.format, text) { x, _ ->
                PMChartGeometry.nearestIndex(positions, x).takeIf { it >= 0 }
            }
            val c = PMChartGeometry::crisp
            Plot(box.width, box.height, geometry.valueTicks.map { PMChartRule(0.0, c(it.at, 1.0), box.width, c(it.at, 1.0)) }, layers, bands)
        }
        twin = PMChartTwin(
            PMChartReadouts.twinColumns(props.x, painted),
            rows.mapIndexed { index, row ->
                listOf(categories.getOrNull(index) ?: "") + painted.map { entry ->
                    val raw = row.measure(entry.key) ?: return@map ""
                    val at = visible.indexOfFirst { it.key == entry.key }
                    if (percent && at != -1) cell(props, text, index, entry.key, at) else text.number(raw, props.y?.format)
                }
            },
        )
        notes = found
    }

    /** A series' value at a row as the readout and the twin print it, with its share in a percent stack (`cellOf`). */
    fun cell(props: PMAreaChartProps, text: PMChartFormat, index: Int, key: String, at: Int): String {
        val raw = rows.getOrNull(index)?.measure(key) ?: return ""
        val value = text.number(raw, props.y?.format)
        if (!percent) return value
        val segment = segments.getOrNull(at)?.getOrNull(index)
        val share = if (segment == null) 0.0 else segment.to - segment.from
        return "$value · ${text.number(share, PERCENT)}"
    }

    /**
     * Every shown series at a row, as the readout lists them (`areaChartReadout`), then the notes
     * read there. The composition's model is at a unit box, so it passes the notes of the model at
     * the drawn box.
     */
    fun rows(
        props: PMAreaChartProps,
        text: PMChartFormat,
        index: Int,
        noData: String,
        notes: List<PMChartAnnotations.Note> = this.notes,
    ): List<PMChartReadoutRow> =
        visible.mapIndexed { at, entry ->
            val cell = cell(props, text, index, entry.key, at)
            PMChartReadoutRow(entry.key, entry.label, cell.ifEmpty { noData }, entry.paint)
        } + PMChartAnnotations.notesAt(notes, index)

    fun announcement(
        props: PMAreaChartProps,
        text: PMChartFormat,
        index: Int,
        noData: String,
        notes: List<PMChartAnnotations.Note> = this.notes,
    ): String =
        PMChartReadouts.announcement(categories.getOrNull(index) ?: "", rows(props, text, index, noData, notes))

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

    fun selection(index: Int?): PMChartRowSelection? =
        index?.let { at -> rows.getOrNull(at)?.let { PMChartRowSelection(index = at.toDouble(), datum = it) } }

    fun hits(): List<PMChartRect?> {
        val drawn = plot ?: return emptyList()
        return positions.map { at -> at?.let { PMChartGeometry.hitBox(it, 0.0).let { (start, size) -> PMChartRect(start, 0.0, size, drawn.height) } } }
    }

    companion object {
        /** A percent stack's default format, and a share's in the readout (`PERCENT`). */
        val PERCENT = PMValueFormat(style = PMValueFormatStyle.Percent)

        /**
         * A band's fill (`bandPath`): each run between gaps as its top line,
         * then its floor back, joined and closed.
         */
        fun bandPath(band: List<Triple<Double, Double, Double>?>): PMChartPath {
            val path = PMChartPath()
            val runs = mutableListOf<MutableList<Triple<Double, Double, Double>>>()
            var current: MutableList<Triple<Double, Double, Double>>? = null
            for (point in band) {
                if (point == null) {
                    current = null
                    continue
                }
                val run = current ?: mutableListOf<Triple<Double, Double, Double>>().also {
                    current = it
                    runs += it
                }
                run += point
            }
            for (run in runs) {
                val top = PMChartPaths.line(run.map { it.first to it.second })
                if (top.isEmpty) continue
                path.ops += top.ops
                val back = PMChartPaths.line(run.reversed().map { it.first to it.third })
                back.ops.forEachIndexed { index, op ->
                    path.ops += if (index == 0 && op is PMChartPath.Op.Move) PMChartPath.Op.Line(op.x, op.y) else op
                }
                path.close()
            }
            return path
        }
    }
}

object PMAreaChart : PMAreaChartRendering {
    @Composable
    override fun Render(props: PMAreaChartProps) = Chart(props)

    @Composable
    internal fun Chart(props: PMAreaChartProps, reading: PMChartReading = PMChartReading(), hidden: Set<String> = emptySet()) {
        val theme = PM.theme
        val messages = props.messages ?: PMSpecDefault.chartRangeMessages
        val text = remember(props.locale, messages) { PMChartText(props.locale, messages) }
        var local by remember { mutableStateOf(reading) }
        var hiddenSeries by remember { mutableStateOf(hidden) }
        var brush by remember { mutableStateOf<PMChartBrushState?>(null) }
        // The x axis's words follow its ticks' step, not its size, so the composition reads them at a unit box.
        val model = PMAreaChartModel(props, hiddenSeries, text, messages, PMChartUnitBox)
        val measured = rememberPMChartMeasured()
        val notes = measured.at?.takeIf { props.baseline != null || !props.annotations.isNullOrEmpty() }
            ?.let { (box, estimate) -> PMAreaChartModel(props, hiddenSeries, text, messages, box, estimate).notes }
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
        val announcement = if (active) model.announcement(props, text, view.index ?: 0, messages.noData, notes) else ""
        val identity = mapOf("variant" to (props.variant ?: PMAreaChartVariant.Stacked).value)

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
            member = "AreaChart",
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
                    PMChartLegend(model.painted, PMChartKeyShape.Rect, hidden = hiddenSeries) { key ->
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
                announcements = List(count) { model.announcement(props, text, it, messages.noData, notes) },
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
                        PMChartReadout(if (style.hideLabel) null else model.categories.getOrNull(index), model.rows(props, text, index, messages.noData, notes), style)
                    }
                } else {
                    null
                },
                brush = if (model.brushOn) gesture else null,
                onMeasured = measured::report,
            ) { box, estimate ->
                val measured = PMAreaChartModel(props, hiddenSeries, text, messages, box, estimate)
                measured.plot?.let { Geometry(measured, it, view, brush, entrance, theme) }
            }
        }
    }

    private class Geometry(
        val model: PMAreaChartModel,
        val plot: PMAreaChartModel.Plot,
        val reading: PMChartReading,
        val brush: PMChartBrushState?,
        val entrance: () -> Float,
        val theme: dev.polymorph.tokens.PMTheme,
    ) : PMChartPlotGeometry {
        override val yTicks = model.yTicks
        override val xTicks = model.xTicks
        override val hits: List<PMChartRect?> = model.hits()

        override fun indexAt(x: Double, y: Double): Int = PMChartGeometry.nearestIndex(model.positions, x)

        override fun anchor(index: Int): PMChartAnchor? = model.anchor(index)

        override fun DrawScope.marks(ink: PMChartInk) {
            for (rule in plot.grid) drawChartRule(rule, ink.grid)
            brush?.let { drawChartBrush(PMChartRange.span(model.positions, it), plot.height, ink) }
            drawChartWash(plot.layers, ink)
            drawChartInk(plot.layers, ink)
            val elapsed = entrance()
            plot.bands.forEachIndexed { at, band ->
                val shown = theme.staggered(elapsed, at)
                val color = ink.color(band.paint)
                drawPath(band.fill.toPath(this), color, alpha = PMRecipe.chartWash * shown)
                drawChartLine(band.edge, color, shown)
            }
            reading.index?.let { index -> model.crosshair(index)?.let { drawChartRule(it, ink.axis) } }
        }
    }
}

/** AreaChart's states, from the spec's States table, with the reading shown and a series hidden. */
object AreaChartStates : PMStates {
    override val member = "AreaChart"

    private val weeks = listOf("W25", "W26", "W27", "W28", "W29", "W30", "W31", "W32")
    private val priority = listOf(
        PMChartSeries(key = "urgent", label = "Urgent"),
        PMChartSeries(key = "high", label = "High"),
        PMChartSeries(key = "normal", label = "Normal"),
    )
    private val backlog = weeks.mapIndexed { index, week ->
        pmRow("week" to week, "urgent" to 12 + (index % 3) * 4, "high" to 34 + index * 2, "normal" to 68 - index * 3 + (index % 4) * 6)
    }
    private val channels = listOf(
        PMChartSeries(key = "email", label = "Email"),
        PMChartSeries(key = "chat", label = "Chat"),
        PMChartSeries(key = "phone", label = "Phone"),
    )
    private val withHole = weeks.mapIndexed { index, week ->
        pmRow("week" to week, "email" to 210 + index * 8, "chat" to if (index == 3 || index == 4) null else 96 + index * 5, "phone" to 41 + (index % 3) * 6)
    }
    private val eight = listOf("Email", "Chat", "Phone", "Social", "Portal", "API", "Partner", "Walk-in")
        .map { PMChartSeries(key = it.lowercase().filter(Char::isLetter), label = it) }
    private val eightRows = weeks.mapIndexed { index, week ->
        pmRow("week" to week) + eight.mapIndexed { at, entry -> entry.key to PMChartValue.Number(34.0 - at * 3 + (index % 4) * 2) }
    }
    private val days = List(30) { index ->
        pmRow(
            "day" to "2026-07-${(index + 1).toString().padStart(2, '0')}",
            "urgent" to 8 + (index % 5) * 2,
            "high" to 22 + (index % 7) * 3,
            "normal" to 44 - (index % 6) * 4,
        )
    }
    private val week = PMChartXAxis(key = "week", label = "Week")
    private val composition = PMAreaChartProps(data = backlog, label = "Open backlog by priority", series = priority, x = week)

    override val entries: List<PMStateEntry>
        get() = listOf(
            PMStateEntry("backlog composition", expect = mapOf("size" to "md", "variant" to "stacked")) { PMAreaChart.Render(composition) },
            PMStateEntry("percent", expect = mapOf("variant" to "percent")) {
                PMAreaChart(data = backlog, label = "Share of open backlog by priority", series = priority, variant = PMAreaChartVariant.Percent, x = week)
            },
            PMStateEntry("absent band") { PMAreaChart(data = withHole, label = "Ticket volume by channel", series = channels, x = week) },
            PMStateEntry("emphasis") {
                PMAreaChart(data = backlog, emphasis = "urgent", label = "Open backlog, urgent emphasised", series = priority, x = week)
            },
            PMStateEntry("max series") { PMAreaChart(data = eightRows, label = "Volume by channel", series = eight, x = week) },
            PMStateEntry("baseline") {
                PMAreaChart(
                    baseline = PMChartBaseline(value = 120.0, label = "Capacity"),
                    data = backlog,
                    label = "Open backlog against capacity",
                    series = priority,
                    x = week,
                )
            },
            PMStateEntry("time scale") {
                PMAreaChart(data = days, label = "Open backlog by day", series = priority, x = PMChartXAxis(key = "day", scale = PMChartScaleKind.Time, label = "Day"))
            },
            PMStateEntry("empty", expect = mapOf("state" to "empty")) {
                PMAreaChart(data = emptyList(), label = "Open backlog", series = priority, x = PMChartXAxis(key = "week"))
            },
            PMStateEntry("loading", expect = mapOf("state" to "loading")) {
                PMAreaChart(data = backlog, label = "Open backlog", loading = true, series = priority, x = PMChartXAxis(key = "week"))
            },
            PMStateEntry("tooltip off") {
                PMAreaChart.Chart(
                    PMAreaChartProps(data = backlog, label = "Open backlog, print", series = priority, tooltip = PMChartTooltip.Off, x = PMChartXAxis(key = "week")),
                    reading = PMChartReading(3),
                )
            },
            PMStateEntry("selectable") { PMAreaChart(data = backlog, label = "Open backlog by priority", onSelect = {}, series = priority, x = week) },
            PMStateEntry("brushable") {
                PMAreaChart(
                    data = days,
                    label = "Open backlog by day",
                    onBrushEnd = {},
                    series = priority,
                    x = PMChartXAxis(key = "day", scale = PMChartScaleKind.Time, label = "Day"),
                )
            },
            PMStateEntry("reading a week") { PMAreaChart.Chart(composition, reading = PMChartReading(4)) },
            PMStateEntry("a series hidden") { PMAreaChart.Chart(composition, hidden = setOf("high")) },
        )
}
