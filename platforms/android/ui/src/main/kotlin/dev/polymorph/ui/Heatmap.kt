// Heatmap (`design/components/heatmap.md`): magnitude over a grid, drawn on
// Compose's canvas from the engine's model (`heatmap.ts` and `grid.ts`,
// ported here as `PMHeatmapModel`): the x values as columns and the y values
// as rows in first-seen order, the cells 2dp apart with rounded corners, each
// painted by its value's step: one of the seven sequential steps over the
// extent (`binOf`), or, when any value is below zero, a diverging arm of a
// range symmetric about zero, the mid for exactly zero (`signedBinOf`). A
// missing cell shows the surface, and a null value is absent, never a zero.
// Column labels are thinned to fit and anchored at the plot's ends; row
// labels sit in the y gutter, thinned to a line each. The scale legend under
// the plot is the seven steps between the extent's ends, or the three arms a
// side about the mid, over the range's ends and zero. The grid has no
// entrance: cells appear with the frame.
//
// The reading is a cell: Left and Right walk the columns, Up and Down the
// rows, from the first row. A touch reads the cell under the finger, a hole
// included, and a tap on the cell already read calls `onSelect` with its x,
// its y and its value; an absent cell reports nothing. The cell read is
// ringed in `bg.surface` inside a hairline of `chart.axis`. Each cell is a
// TalkBack node over its hit area.

package dev.polymorph.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.semantics.hideFromAccessibility
import androidx.compose.ui.semantics.semantics
import kotlin.math.max
import kotlin.math.min

/** What Heatmap draws from its props: the engine's `heatmapModel` over its `gridGeometry`. */
internal class PMHeatmapModel(
    props: PMHeatmapProps,
    text: PMChartFormat,
    messages: PMChartMessages,
    box: PMChartBox?,
    estimate: Double = PMChartGeometry.ESTIMATED_TEXT,
) {
    /** A cell (`GridCell`): its place in the grid and the plot, its value, and its step or arm. */
    class Cell(
        val column: Int,
        val row: Int,
        val x: Double,
        val y: Double,
        val width: Double,
        val height: Double,
        val value: Double?,
        val step: Int?,
        val arm: Int?,
    ) {
        /** The cell's paint (`cellPaint`): its arm, its sequential step, or none for an absent cell. */
        val paint: PMChartPaint?
            get() = when {
                arm != null -> if (arm == 0) PMChartPaint.Mid else PMChartPaint.Arm(arm > 0, min(PMChartScales.DIVERGING_ARMS, kotlin.math.abs(arm)))
                step != null -> PMChartPaint.Sequential(step)
                else -> null
            }
    }

    class Plot(val width: Double, val height: Double, val cells: List<Cell>, val hits: List<PMChartRect>)

    val rows: List<PMChartRow> = props.data
    val columns: List<String> = PMChartScales.bandDomain(rows, props.x.key)
    val bands: List<String> = PMChartScales.bandDomain(rows, props.y.key)
    val extent: Pair<Double, Double> = PMChartScales.valueExtent(rows, props.value.key)
    val signed = extent.first < 0
    val amplitude = if (signed) PMChartScales.signedAmplitude(extent) else 0.0
    val columnLabels: List<String> = columns.map { text.value(PMChartValue.Text(it), props.x.format) }
    val summary: String
    val twin: PMChartTwin
    val yTicks: List<PMChartAxisTick>
    val xTicks: List<PMChartAxisTick>
    val plot: Plot?

    /** The scale legend's ends and zero, as the value's format prints them. */
    val bounds: Triple<String, String, String> = Triple(
        text.number(if (signed) -amplitude else extent.first, props.value.format),
        text.number(0.0, props.value.format),
        text.number(if (signed) amplitude else extent.second, props.value.format),
    )

    /** Every cell's value, row by row: the first row for a pair, a gap null. */
    private val measured: Map<Pair<String, String>, Double?> = buildMap {
        for (row in rows) {
            val at = (row[props.x.key]?.written ?: "") to (row[props.y.key]?.written ?: "")
            if (!containsKey(at)) put(at, row.measure(props.value.key))
        }
    }

    init {
        val drawable = box != null && box.width > 0 && box.height > 0 && columns.isNotEmpty() && bands.isNotEmpty()
        summary = PMChartReadouts.spoken(
            messages.heatmapSummary(
                PMHeatmapSummaryFacts(
                    label = props.label,
                    grid = if (drawable) PMHeatmapGrid(rows = bands.size.toDouble(), columns = columns.size.toDouble()) else null,
                ),
            ),
            messages,
            props.onSelect != null,
        )
        val cells = cellsAt(box)
        twin = PMChartTwin(
            listOf(PMChartTwinColumn(props.y.label ?: PMChartReadouts.columnName(props.y.key))) + columnLabels.map { PMChartTwinColumn(it, numeric = true) },
            if (box == null || !drawable) {
                emptyList()
            } else {
                bands.mapIndexed { row, band ->
                    listOf(band) + columns.indices.map { column -> cells[row * columns.size + column].value?.let { text.number(it, props.value.format) } ?: "" }
                }
            },
        )
        if (box == null || !drawable) {
            yTicks = emptyList()
            xTicks = emptyList()
            plot = null
        } else {
            val cellWidth = cells.first().width
            val cellHeight = cells.first().height
            val widest = columnLabels.maxOf { PMChartGeometry.textWidth(it, estimate) }
            val columnsKept = PMChartScales.thin(columns, PMChartGeometry.labelCapacity(box.width, widest, PMChartGeometry.LABEL_GAP)).toSet()
            val rowsKept = PMChartScales.thin(bands, PMChartGeometry.labelCapacity(box.height + GAP, estimate * PMChartGeometry.ROW_LABEL_LINE, 0.0)).toSet()
            xTicks = PMChartCartesian.anchorAtEnds(
                columns.indices.filter { columns[it] in columnsKept }.map {
                    PMChartAxisTick(columns[it], it * (cellWidth + GAP) + cellWidth / 2, columnLabels[it])
                },
                box.width, estimate, PMChartGeometry.LABEL_GAP,
            )
            yTicks = bands.indices.filter { bands[it] in rowsKept }.map {
                PMChartAxisTick(bands[it], it * (cellHeight + GAP) + cellHeight / 2, bands[it])
            }
            plot = Plot(
                box.width, box.height, cells,
                cells.map { cell ->
                    val width = max(cell.width + GAP, PMChartGeometry.HIT_TARGET_MIN)
                    val height = max(cell.height + GAP, PMChartGeometry.HIT_TARGET_MIN)
                    PMChartRect(cell.x + cell.width / 2 - width / 2, cell.y + cell.height / 2 - height / 2, width, height)
                },
            )
        }
    }

    /** Every cell at a box, row by row (`gridGeometry`'s cells); none before a box. */
    private fun cellsAt(box: PMChartBox?): List<Cell> {
        if (box == null || box.width <= 0 || box.height <= 0 || columns.isEmpty() || bands.isEmpty()) return emptyList()
        val cellWidth = cellSize(box.width, columns.size)
        val cellHeight = cellSize(box.height, bands.size)
        return bands.flatMapIndexed { row, band ->
            columns.mapIndexed { at, column ->
                val value = measured[column to band]
                val bin = if (signed || value == null) null else PMChartScales.binOf(value, extent, SEQUENTIAL_STEPS)
                Cell(
                    at, row, at * (cellWidth + GAP), row * (cellHeight + GAP), cellWidth, cellHeight, value,
                    bin?.let { it + 1 },
                    if (signed && value != null) PMChartScales.signedBinOf(value, amplitude) else null,
                )
            }
        }
    }

    private fun cellSize(length: Double, count: Int): Double = if (count <= 0) 0.0 else max(0.0, (length - GAP * (count - 1)) / count)

    /** Whether any cell is measured, so the scale legend has something to key. */
    val legend: Boolean get() = rows.isNotEmpty() && measured.values.any { it != null }

    /** The cell at a reading: `index` the column, `series` the row. */
    fun cell(index: Int, series: Int): Cell? {
        val drawn = plot ?: return null
        if (index !in columns.indices || series !in bands.indices) return null
        return drawn.cells[series * columns.size + index]
    }

    /** The readout's one row at a cell (`heatmapReadout`). */
    fun row(index: Int, series: Int, format: PMValueFormat?, text: PMChartFormat, noData: String): PMChartReadoutRow? {
        val read = cell(index, series) ?: return null
        val shown = read.value?.let { text.number(it, format) } ?: noData
        return PMChartReadoutRow(PMChartMath.pairKey(columns[index], bands[series]), bands[series], shown, read.paint ?: PMChartPaint.Other)
    }

    /** What a reader hears at a cell: "Tue, 08–12: 51". */
    fun announcement(index: Int, series: Int, format: PMValueFormat?, text: PMChartFormat, noData: String): String {
        val read = cell(index, series) ?: return ""
        val shown = read.value?.let { text.number(it, format) } ?: noData
        return "${columnLabels[index]}, ${bands[series]}: $shown"
    }

    fun anchor(index: Int, series: Int): PMChartAnchor? {
        val drawn = plot ?: return null
        val read = cell(index, series) ?: return null
        val centre = read.x + read.width / 2
        return PMChartAnchor(centre, read.y + read.height / 2, opensStart = centre > drawn.width / 2)
    }

    /** The cell under a point, a hole included; -1 outside the grid. */
    fun indexAt(x: Double, y: Double): Int {
        val drawn = plot ?: return -1
        val first = drawn.cells.firstOrNull() ?: return -1
        val column = kotlin.math.floor(x / (first.width + GAP)).toInt()
        val row = kotlin.math.floor(y / (first.height + GAP)).toInt()
        if (column !in columns.indices || row !in bands.indices) return -1
        return row * columns.size + column
    }

    /** What `onSelect` receives at a cell (`heatmapSelection`); null for an absent one. */
    fun selection(index: Int?, series: Int?): PMHeatmapSelection? {
        val read = index?.let { cell(it, series ?: 0) } ?: return null
        val value = read.value ?: return null
        return PMHeatmapSelection(x = PMChartValue.Text(columns[read.column]), y = PMChartValue.Text(bands[read.row]), value = value)
    }

    companion object {
        /** The surface gap between cells (`CELL_GAP_PX`), the marks' gap. */
        val GAP: Double = PMChartGeometry.MARK_GAP
    }
}

object PMHeatmap : PMHeatmapRendering {
    @Composable
    override fun Render(props: PMHeatmapProps) = Chart(props)

    @Composable
    internal fun Chart(props: PMHeatmapProps, reading: PMChartReading = PMChartReading(series = 0)) {
        val messages = props.messages ?: PMSpecDefault.chartGridMessages
        val text = remember(props.locale, messages) { PMChartText(props.locale, messages) }
        var shown by remember { mutableStateOf(reading) }
        // The grid's words do not depend on its size, so the composition reads them at a unit box.
        val model = PMHeatmapModel(props, text, messages, PMChartUnitBox)
        val columns = model.columns.size
        val bands = model.bands.size
        val view = PMChartWalk.view(shown, columns, bands)
        val active = PMChartWalk.active(view, columns)
        val series = view.series ?: 0
        val style = PMChartTooltipStyle.of(props.tooltip)
        val format = props.value.format
        val empty = props.data.isEmpty()
        val announcement = if (active) model.announcement(view.index ?: 0, series, format, text, messages.noData) else ""
        val flat = view.index?.let { series * columns + it }

        PMChartFrame(
            member = "Heatmap",
            label = props.label,
            size = props.size ?: PMControlSize.Md,
            state = PMChartState.of(empty, props.loading),
            attributes = emptyMap(),
            empty = messages.empty,
            twin = model.twin,
            messages = messages,
            announcement = announcement.ifEmpty { null },
            legend = if (model.legend) {
                { ScaleLegend(model.signed, model.bounds) }
            } else {
                null
            },
        ) {
            if (empty) {
                PMChartSkeleton()
                return@PMChartFrame
            }
            PMChartPlot(
                label = props.label,
                spoken = if (active) announcement else model.summary,
                selectable = props.onSelect != null,
                reading = PMChartReading(flat),
                announcements = List(columns * bands) { model.announcement(it % columns, it / columns, format, text, messages.noData) },
                xAxis = true,
                onKey = { key, _ ->
                    val next = PMChartWalk.key(view, key, columns, bands, walkSeries = true, seriesStart = 0)
                    if (next != null) shown = next
                    next != null
                },
                onRead = { hit -> shown = if (hit == null || columns == 0) PMChartReading(series = 0) else PMChartReading(hit % columns, hit / columns) },
                onActivate = {
                    val onSelect = props.onSelect
                    if (onSelect != null) model.selection(view.index, view.series)?.let(onSelect)
                },
                readout = if (style.visible) {
                    {
                        val index = view.index ?: 0
                        model.row(index, series, format, text, messages.noData)?.let {
                            PMChartReadout(if (style.hideLabel) null else model.columnLabels.getOrNull(index), listOf(it), style)
                        }
                    }
                } else {
                    null
                },
            ) { box, estimate ->
                val measured = PMHeatmapModel(props, text, messages, box, estimate)
                measured.plot?.let { Geometry(measured, it, view) }
            }
        }
    }

    private class Geometry(
        val model: PMHeatmapModel,
        val plot: PMHeatmapModel.Plot,
        val reading: PMChartReading,
    ) : PMChartPlotGeometry {
        override val yTicks = model.yTicks
        override val xTicks = model.xTicks
        override val hits: List<PMChartRect?> = plot.hits

        override fun indexAt(x: Double, y: Double): Int = model.indexAt(x, y)

        override fun anchor(index: Int): PMChartAnchor? {
            val columns = model.columns.size
            return if (columns == 0) null else model.anchor(index % columns, index / columns)
        }

        override fun DrawScope.marks(ink: PMChartInk) {
            val radius = px(PMChartGeometry.BAR_END_RADIUS)
            for (cell in plot.cells) {
                val paint = cell.paint ?: continue
                drawRoundRect(
                    ink.color(paint),
                    topLeft = Offset(px(cell.x), px(cell.y)),
                    size = Size(px(cell.width), px(cell.height)),
                    cornerRadius = CornerRadius(radius, radius),
                )
            }
            val read = reading.index?.let { model.cell(it, reading.series ?: 0) } ?: return
            if (read.paint == null) return
            val ring = PMRecipe.chartRing.toPx()
            val hairline = PMRecipe.chartHairline.toPx()
            val topLeft = Offset(px(read.x), px(read.y))
            val size = Size(px(read.width), px(read.height))
            drawRoundRect(ink.surface, topLeft, size, CornerRadius(radius, radius), style = Stroke(ring))
            drawRoundRect(
                ink.axis,
                Offset(topLeft.x - hairline / 2, topLeft.y - hairline / 2),
                Size(size.width + hairline, size.height + hairline),
                CornerRadius(radius, radius),
                style = Stroke(hairline),
            )
        }
    }

    /**
     * The scale legend (`chart-scale-legend.module.css`): the seven sequential
     * steps between the extent's ends, or the three arms a side about the
     * mid, as one band over the range's ends and zero. Each step is
     * `space.4` by `space.3` in `radius.sm`, the steps the cells' gap apart;
     * the bounds are `text.xs` in `text.muted` with tabular figures. The
     * swatches say nothing; the bounds are read as text.
     */
    @Composable
    private fun ScaleLegend(signed: Boolean, bounds: Triple<String, String, String>) {
        val theme = PM.theme
        val space = theme.defaultDensity.spacing
        val style = theme.text.xs.textStyle.tabular(theme)
        val muted = theme.colors.textMuted.color
        val steps = if (signed) {
            (PMChartScales.DIVERGING_ARMS downTo 1).map { PMChartPaint.Arm(false, it) } + PMChartPaint.Mid +
                (1..PMChartScales.DIVERGING_ARMS).map { PMChartPaint.Arm(true, it) }
        } else {
            (1..SEQUENTIAL_STEPS).map { PMChartPaint.Sequential(it) }
        }
        val band: @Composable () -> Unit = {
            Row(Modifier.semantics { hideFromAccessibility() }, horizontalArrangement = Arrangement.spacedBy(PMRecipe.chartGap)) {
                for (step in steps) {
                    Box(Modifier.size(width = space.s4, height = space.s3).background(step.dynamic(theme).color, theme.rounded(theme.radius.sm)))
                }
            }
        }
        if (signed) {
            Column(Modifier.width(IntrinsicSize.Max)) {
                band()
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(bounds.first, style = style, color = muted)
                    Text(bounds.second, style = style, color = muted)
                    Text(bounds.third, style = style, color = muted)
                }
            }
        } else {
            Row(horizontalArrangement = Arrangement.spacedBy(space.s2), verticalAlignment = Alignment.CenterVertically) {
                Text(bounds.first, style = style, color = muted)
                band()
                Text(bounds.third, style = style, color = muted)
            }
        }
    }
}

/** Heatmap's states, from the spec's States table, with a cell read. */
object HeatmapStates : PMStates {
    override val member = "Heatmap"

    private val days = listOf("Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun")
    private val bands = listOf("00–04", "04–08", "08–12", "12–16", "16–20", "20–24")
    private val volume = mapOf(
        "Mon" to listOf(1, 6, 34, 38, 21, 4),
        "Tue" to listOf(2, 8, 51, 58, 26, 5),
        "Wed" to listOf(1, 7, 49, 55, 24, 6),
        "Thu" to listOf(2, 9, 46, 52, 23, 4),
        "Fri" to listOf(1, 5, 31, 29, 17, 3),
        "Sat" to listOf(0, 2, 9, 11, 7, 2),
        "Sun" to listOf(0, 1, 6, 8, 5, 1),
    )
    private val week = days.flatMap { day -> bands.mapIndexed { index, band -> pmRow("band" to band, "day" to day, "tickets" to volume.getValue(day)[index]) } }
    private val atScale = week.map { row -> row + pmRow("tickets" to (row.measure("tickets") ?: 0.0) * 214) }
    private val live = setOf("Wed" to "08–12", "Wed" to "12–16", "Thu" to "12–16", "Fri" to "08–12")
    private val sparse = week.map { row -> if ((row.text("day") to row.text("band")) in live) row else row + pmRow("tickets" to null) }
    private val channels = listOf("Email", "Chat", "Phone", "Social")
    private val fortnight = channels.flatMapIndexed { row, channel ->
        List(14) { index ->
            val weekend = index % 7 == 5 || index % 7 == 6
            val base = listOf(64, 38, 21, 9)[row]
            pmRow(
                "date" to "2026-07-${(index + 1).toString().padStart(2, '0')}",
                "channel" to channel,
                "tickets" to PMChartMath.jsRound(base * (if (weekend) 0.3 else 1.0) * (1 + ((index * 7) % 5) / 12.0)),
            )
        }
    }
    private val shifts = listOf("Morning", "Midday", "Evening", "Night")
    private val deltas = mapOf(
        "Mon" to listOf(-6, -2, 1, 2),
        "Tue" to listOf(-4, 3, 5, 1),
        "Wed" to listOf(-1, 8, 0, -2),
        "Thu" to listOf(2, 6, 4, -3),
        "Fri" to listOf(-5, -3, 2, 3),
    )
    private val staffing = deltas.keys.flatMap { day -> shifts.mapIndexed { index, shift -> pmRow("shift" to shift, "day" to day, "delta" to deltas.getValue(day)[index]) } }
    private val hour = PMChartXAxis(key = "band", label = "Hour")
    private val day = PMHeatmapYAxis(key = "day", label = "Day")
    private val tickets = PMHeatmapValue(key = "tickets")
    private val support = PMHeatmapProps(data = week, label = "Ticket volume by weekday and hour", value = tickets, x = hour, y = day)

    override val entries: List<PMStateEntry>
        get() = listOf(
            PMStateEntry("the support week", expect = mapOf("size" to "md")) { PMHeatmap.Render(support) },
            PMStateEntry("compact format") {
                PMHeatmap(
                    data = atScale,
                    label = "Session volume by weekday and hour",
                    value = PMHeatmapValue(key = "tickets", format = PMValueFormat(style = PMValueFormatStyle.Compact)),
                    x = hour,
                    y = day,
                )
            },
            PMStateEntry("sparse") { PMHeatmap(data = sparse, label = "Ticket volume in the first fortnight", value = tickets, x = hour, y = day) },
            PMStateEntry("time-labeled x") {
                PMHeatmap(
                    data = fortnight,
                    label = "Ticket volume by channel and date",
                    value = tickets,
                    x = PMChartXAxis(key = "date", label = "Date", format = PMValueFormat(style = PMValueFormatStyle.Date, granularity = PMDateGranularity.Day)),
                    y = PMHeatmapYAxis(key = "channel", label = "Channel"),
                )
            },
            PMStateEntry("empty", expect = mapOf("state" to "empty")) {
                PMHeatmap(data = emptyList(), label = "Ticket volume by weekday and hour", value = tickets, x = PMChartXAxis(key = "band"), y = PMHeatmapYAxis(key = "day"))
            },
            PMStateEntry("loading", expect = mapOf("state" to "loading")) {
                PMHeatmap(data = week, label = "Ticket volume by weekday and hour", loading = true, value = tickets, x = PMChartXAxis(key = "band"), y = PMHeatmapYAxis(key = "day"))
            },
            PMStateEntry("tooltip off") {
                PMHeatmap.Chart(
                    PMHeatmapProps(data = week, label = "Ticket volume by weekday and hour, print", tooltip = PMChartTooltip.Off, value = tickets, x = PMChartXAxis(key = "band"), y = PMHeatmapYAxis(key = "day")),
                    reading = PMChartReading(2, 1),
                )
            },
            PMStateEntry("diverging") {
                PMHeatmap(
                    data = staffing,
                    label = "Staffing delta vs plan by weekday and shift",
                    value = PMHeatmapValue(key = "delta"),
                    x = PMChartXAxis(key = "shift", label = "Shift"),
                    y = day,
                )
            },
            PMStateEntry("selectable") { PMHeatmap(data = week, label = "Ticket volume by weekday and hour", onSelect = {}, value = tickets, x = hour, y = day) },
            PMStateEntry("reading a cell") { PMHeatmap.Chart(support, reading = PMChartReading(3, 2)) },
        )
}
