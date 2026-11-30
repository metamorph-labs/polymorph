// Treemap (`design/components/treemap.md`): the parts of a whole, drawn on
// Compose's canvas from the engine's model (`treemap.ts`, ported here as
// `PMTreemapModel`): every item a rectangle whose area is its share, tiled by
// the squarified layout (Bruls, Huizing and van Wijk), largest first, in two
// levels: an item with children is a group whose children tile its
// rectangle, an item deeper than two levels is summed into its ancestor at
// the second. Tiles are 2dp apart and groups 4dp, the least paint 1dp, the
// corners rounded; with groups, each group takes a slot of the wheel and the
// legend names them, else every tile is `chart.1`. An item with no positive
// value takes no area; the twin lists it and the summary counts it. A label
// and its value sit on a plate of `bg.surface` at a tile's top inline corner
// where both fit, `text.xs`, the label in `text.primary` and the value in
// `text.secondary` with tabular figures. In a right-to-left layout the plot
// mirrors, as the web's does. The tiles fade in a stagger step apart; with a
// reading, the others ease to the lift.
//
// The reading walks the tiles in reading order, by group, largest first; a
// touch reads the tile under the finger, its target grown to the least hit
// area, and a tap on the tile already read calls `onSelect` with the item,
// the value it draws and its share. Each tile is a TalkBack node over its
// target, named by its group, its item, its value and its share.

package dev.polymorph.ui

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/** What Treemap draws from its props: the engine's `treemapModel`. */
internal class PMTreemapModel(
    props: PMTreemapProps,
    text: PMChartFormat,
    messages: PMChartMessages,
    box: PMChartBox?,
    estimate: Double = PMChartGeometry.ESTIMATED_TEXT,
) {
    /**
     * An item that takes area, in reading order (`TreemapLeaf`). Its `id` is
     * unique in the chart: the item's key, after its group's for an item in a
     * group.
     */
    class Leaf(val id: String, val key: String, val label: String, val value: Double, val group: String?, val fill: PMChartPaint)
    class Plate(val label: String, val value: String, val x: Double, val y: Double, val width: Double)
    class Tile(val index: Int, val rect: PMChartRect, val paint: PMChartRect, val hit: PMChartRect, val fill: PMChartPaint, val plate: Plate?)
    class Plot(val width: Double, val height: Double, val tiles: List<Tile>)

    val items: List<PMTreemapItem> = props.items
    val grouped: Boolean = items.any(::hasChildren)
    private val resolution = PMChartSeriesMath.resolve(
        if (grouped) items.map { PMChartSeries(key = it.key, label = it.label) } else listOf(PMChartSeries(key = ITEMS_KEY, label = props.label)),
    )
    val painted: List<PMChartResolved> = if (grouped) resolution else emptyList()
    private val single: PMChartPaint = resolution.firstOrNull()?.paint ?: PMChartPaint.Other
    val leaves: List<Leaf>
    val total: Double
    val plot: Plot?
    val summary: String
    val twin: PMChartTwin

    init {
        fun fillOf(top: Int): PMChartPaint = if (grouped) painted.getOrNull(top)?.paint ?: single else single
        val tops = items.map(::drawn)
        val topOrder = largestFirst(tops).filter { tops[it] > 0 }
        val found = mutableListOf<Leaf>()
        val members = mutableMapOf<Int, List<PMTreemapItem>>()
        for (index in topOrder) {
            val top = items[index]
            if (!hasChildren(top)) {
                found += Leaf(top.key, top.key, top.label, drawn(top), null, fillOf(index))
                continue
            }
            val children = top.children.orEmpty()
            val order = largestFirst(children.map(::drawn)).filter { drawn(children[it]) > 0 }
            members[index] = order.map { children[it] }
            for (at in order) {
                val child = children[at]
                found += Leaf(top.key + GROUP_SEPARATOR + child.key, child.key, child.label, drawn(child), top.label, fillOf(index))
            }
        }
        leaves = found
        total = leaves.sumOf { it.value }
        plot = if (box == null || box.width <= 0 || box.height <= 0) null else {
            val whole = PMChartRect(0.0, 0.0, box.width, box.height)
            val groupRects = squarify(topOrder.map { tops[it] }, whole)
            val tiles = mutableListOf<Tile>()
            topOrder.forEachIndexed { at, index ->
                val rect = groupRects[at]
                val inner = members[index]
                val placed = if (inner == null) {
                    listOf(Triple(items[index], rect, null as PMChartRect?))
                } else {
                    squarify(inner.map(::drawn), rect).mapIndexed { slot, child -> Triple(inner[slot], child, rect) }
                }
                for ((item, tile, group) in placed) {
                    val leaf = leaves[tiles.size]
                    val paint = inset(tile, if (grouped) group ?: tile else null)
                    tiles += Tile(tiles.size, tile, paint, target(tile, box), leaf.fill, plate(paint, item.label, text.number(leaf.value, props.format), estimate))
                }
            }
            Plot(box.width, box.height, tiles)
        }
        val rows = items.flatMap { item ->
            if (grouped && hasChildren(item)) {
                item.children.orEmpty().map { child -> listOf(item.label, child.label, valueText(child, props.format, text), shareText(drawn(child), text)) }
            } else {
                listOf((if (grouped) listOf(item.label) else emptyList()) + listOf(item.label, valueText(item, props.format, text), shareText(drawn(item), text)))
            }
        }
        summary = PMChartReadouts.spoken(
            messages.treemapSummary(
                PMTreemapSummaryFacts(
                    label = props.label,
                    items = rows.size.toDouble(),
                    groups = if (grouped) items.size.toDouble() else 0.0,
                    absent = (rows.size - leaves.size).toDouble(),
                ),
            ),
            messages,
            props.onSelect != null,
        )
        twin = PMChartTwin(
            (if (grouped) listOf(PMChartTwinColumn(messages.groupColumn)) else emptyList()) + listOf(
                PMChartTwinColumn(messages.itemColumn),
                PMChartTwinColumn(messages.valueColumn, numeric = true),
                PMChartTwinColumn(messages.shareColumn, numeric = true),
            ),
            rows,
        )
    }

    private fun valueText(item: PMTreemapItem, format: PMValueFormat?, text: PMChartFormat): String =
        text.number(if (hasChildren(item)) drawn(item) else item.value, format)

    private fun shareText(value: Double, text: PMChartFormat): String =
        if (total > 0 && takesArea(value)) text.number(value / total, SHARE) else ""

    /** The readout's one row at a tile (`treemapReadout`): its value and its share, "180 · 28.3%". */
    fun row(index: Int, format: PMValueFormat?, text: PMChartFormat): PMChartReadoutRow? {
        val leaf = leaves.getOrNull(index) ?: return null
        val share = text.number(if (total > 0) leaf.value / total else 0.0, SHARE)
        return PMChartReadoutRow(leaf.id, leaf.label, "${text.number(leaf.value, format)} · $share", leaf.fill)
    }

    /** What a reader hears at a tile: "Support, Email: 180, 28.3%". */
    fun announcement(index: Int, format: PMValueFormat?, text: PMChartFormat): String {
        val leaf = leaves.getOrNull(index) ?: return ""
        val share = text.number(if (total > 0) leaf.value / total else 0.0, SHARE)
        return "${leaf.group?.let { "$it, " } ?: ""}${leaf.label}: ${text.number(leaf.value, format)}, $share"
    }

    fun anchor(index: Int): PMChartAnchor? {
        val drawn = plot ?: return null
        val tile = drawn.tiles.getOrNull(index) ?: return null
        val x = tile.rect.x + tile.rect.width / 2
        val y = min(drawn.height - READOUT_MARGIN, max(READOUT_MARGIN, tile.rect.y + tile.rect.height / 2))
        return PMChartAnchor(x, y, opensStart = x > drawn.width / 2)
    }

    /** The tile under a point: the one whose rectangle holds it, else the last whose target does; -1 for none. */
    fun indexAt(x: Double, y: Double): Int {
        val tiles = plot?.tiles ?: return -1
        val inside = { r: PMChartRect -> x >= r.x && x <= r.x + r.width && y >= r.y && y <= r.y + r.height }
        return tiles.indexOfFirst { inside(it.rect) }.takeIf { it >= 0 } ?: tiles.indexOfLast { inside(it.hit) }
    }

    /** What `onSelect` receives at a tile (`treemapSelection`). */
    fun selection(index: Int?): PMDonutSelection? {
        val leaf = index?.let { leaves.getOrNull(it) } ?: return null
        return PMDonutSelection(key = leaf.key, label = leaf.label, value = leaf.value, share = if (total > 0) leaf.value / total else 0.0)
    }

    companion object {
        /** A share of the whole, to one decimal place (`SHARE`). */
        val SHARE = PMValueFormat(style = PMValueFormatStyle.Percent, maximumFractionDigits = 1.0)

        /** The engine's numbers (`treemap.ts`), each the recipe's where `PMRecipe` holds it. */
        val GROUP_GAP: Double = PMRecipe.treemapGroupGap.value.toDouble()
        val MIN_PAINT: Double = PMRecipe.treemapMinPaint.value.toDouble()
        val PLATE_INSET: Double = PMRecipe.treemapPlateInset.value.toDouble()
        const val PLATE_PAD_X = 4.0
        val PLATE_PAD_Y: Double = PMRecipe.treemapPlatePadding.value.toDouble()
        val READOUT_MARGIN: Double = PMRecipe.treemapReadoutMargin.value.toDouble()
        private const val ITEMS_KEY = "items"

        /** What joins a group's key and its item's in the item's `id`. */
        private const val GROUP_SEPARATOR = "/"

        /** An edge within a hundredth of a dp of its group's is on it, as the engine reads it. */
        private const val NEAR = 0.01

        fun takesArea(value: Double): Boolean = value.isFinite() && value > 0

        fun hasChildren(item: PMTreemapItem): Boolean = !item.children.isNullOrEmpty()

        /** The value an item draws: its own for a leaf, its children's sum at any depth (`drawnValue`). */
        fun drawn(item: PMTreemapItem): Double {
            val children = item.children
            if (children.isNullOrEmpty()) return if (takesArea(item.value)) item.value else 0.0
            return children.sumOf(::drawn)
        }

        /** The positions of `values` from largest to smallest; equal values keep their order (`largestFirst`). */
        fun largestFirst(values: List<Double>): List<Int> = values.indices.sortedWith(compareByDescending<Int> { values[it] }.thenBy { it })

        private fun worst(areas: List<Double>, from: Int, to: Int, side: Double): Double {
            var sum = 0.0
            for (index in from until to) sum += areas[index]
            val side2 = side * side
            val sum2 = sum * sum
            return max(side2 * areas[from] / sum2, sum2 / (side2 * areas[to - 1]))
        }

        /** `squarify`: one rectangle per value, in order, tiling `box` with no gap and no overlap. */
        fun squarify(values: List<Double>, box: PMChartRect): List<PMChartRect> {
            if (values.isEmpty()) return emptyList()
            val total = values.sum()
            if (!(total > 0) || box.width <= 0 || box.height <= 0) return values.map { PMChartRect(box.x, box.y, 0.0, 0.0) }
            val scale = box.width * box.height / total
            val areas = values.map { it * scale }
            val out = mutableListOf<PMChartRect>()
            var x = box.x
            var y = box.y
            var width = box.width
            var height = box.height
            var start = 0
            while (start < areas.size) {
                val side = min(width, height)
                var end = start + 1
                while (end < areas.size && worst(areas, start, end + 1, side) <= worst(areas, start, end, side)) end += 1
                var rowArea = 0.0
                for (index in start until end) rowArea += areas[index]
                val last = end == areas.size
                if (width >= height) {
                    val thickness = if (last) width else rowArea / height
                    var at = y
                    for (index in start until end) {
                        val length = if (index == end - 1) y + height - at else areas[index] / thickness
                        out += PMChartRect(x, at, thickness, length)
                        at += length
                    }
                    x += thickness
                    width -= thickness
                } else {
                    val thickness = if (last) height else rowArea / width
                    var at = x
                    for (index in start until end) {
                        val length = if (index == end - 1) x + width - at else areas[index] / thickness
                        out += PMChartRect(at, y, length, thickness)
                        at += length
                    }
                    y += thickness
                    height -= thickness
                }
                start = end
            }
            return out
        }

        /** A rectangle less its gap (`inset`): half the items' gap each side, half the groups' on a group's edge. */
        fun inset(rect: PMChartRect, group: PMChartRect?): PMChartRect {
            val near = { a: Double, b: Double -> abs(a - b) < NEAR }
            val edge = { onGroupEdge: Boolean -> if (group != null && onGroupEdge) GROUP_GAP / 2 else PMChartGeometry.MARK_GAP / 2 }
            val left = edge(group != null && near(rect.x, group.x))
            val top = edge(group != null && near(rect.y, group.y))
            val right = edge(group != null && near(rect.x + rect.width, group.x + group.width))
            val bottom = edge(group != null && near(rect.y + rect.height, group.y + group.height))
            fun fit(start: Double, size: Double, before: Double, after: Double): Pair<Double, Double> {
                val inner = size - before - after
                return if (inner >= MIN_PAINT) (start + before) to inner else (start + (size - MIN_PAINT) / 2) to MIN_PAINT
            }
            val (x, width) = fit(rect.x, rect.width, left, right)
            val (y, height) = fit(rect.y, rect.height, top, bottom)
            return PMChartRect(x, y, width, height)
        }

        /** The rectangle grown to the least hit area each way, kept inside the plot (`target`). */
        fun target(rect: PMChartRect, plot: PMChartBox): PMChartRect {
            fun grow(start: Double, size: Double, limit: Double): Pair<Double, Double> {
                val grown = min(limit, max(size, PMChartGeometry.HIT_TARGET_MIN))
                return min(limit - grown, max(0.0, start - (grown - size) / 2)) to grown
            }
            val (x, width) = grow(rect.x, rect.width, plot.width)
            val (y, height) = grow(rect.y, rect.height, plot.height)
            return PMChartRect(x, y, width, height)
        }

        /** The plate for a painted tile (`plateFor`), or null when the label and the value do not both fit. */
        fun plate(paint: PMChartRect, label: String, value: String, estimate: Double): Plate? {
            val room = paint.width - PLATE_INSET * 2
            val needs = max(PMChartGeometry.textWidth(label, estimate), PMChartGeometry.textWidth(value, estimate)) + PLATE_PAD_X * 2
            val tall = estimate * PMRecipe.chartLineEstimate * 2 + PLATE_PAD_Y * 2
            if (room < needs || paint.height - PLATE_INSET * 2 < tall) return null
            return Plate(label, value, paint.x + PLATE_INSET, paint.y + PLATE_INSET, room)
        }
    }
}

object PMTreemap : PMTreemapRendering {
    @Composable
    override fun Render(props: PMTreemapProps) = Chart(props)

    @Composable
    internal fun Chart(props: PMTreemapProps, reading: PMChartReading = PMChartReading()) {
        val theme = PM.theme
        val messages = props.messages ?: PMSpecDefault.chartMessages
        val text = remember(props.locale, messages) { PMChartText(props.locale, messages) }
        var shown by remember { mutableStateOf(reading) }
        val model = PMTreemapModel(props, text, messages, null)
        val count = model.leaves.size
        val view = PMChartWalk.view(shown, count)
        val active = PMChartWalk.active(view, count)
        val style = PMChartTooltipStyle.of(props.tooltip)
        val announcement = if (active) model.announcement(view.index ?: 0, props.format, text) else ""
        val rtl = LocalLayoutDirection.current == LayoutDirection.Rtl
        val xs = theme.text.xs.textStyle
        val words = PlateStyle(
            xs.copy(color = theme.colors.textPrimary.color),
            xs.tabular(theme).copy(color = theme.colors.textSecondary.color),
            theme.colors.bgSurface.color,
            theme.defaultDensity.spacing.s1,
        )

        PMChartFrame(
            member = "Treemap",
            label = props.label,
            size = props.size ?: PMControlSize.Md,
            state = PMChartState.of(props.items.isEmpty(), props.loading),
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
            if (props.items.isEmpty()) {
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
                announcements = List(count) { model.announcement(it, props.format, text) },
                xAxis = false,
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
                        val header = if (style.hideLabel) null else model.leaves.getOrNull(index)?.group
                        model.row(index, props.format, text)?.let { PMChartReadout(header, listOf(it), style) }
                    }
                } else {
                    null
                },
            ) { box, estimate ->
                val measured = PMTreemapModel(props, text, messages, box, estimate)
                measured.plot?.let { Geometry(measured, it, view, lift, entrance, theme, rtl, words) }
            }
        }
    }

    /** A plate's two lines, its fill and its padding across. */
    private class PlateStyle(val label: TextStyle, val value: TextStyle, val fill: androidx.compose.ui.graphics.Color, val padding: Dp)

    private class Geometry(
        val model: PMTreemapModel,
        val plot: PMTreemapModel.Plot,
        val reading: PMChartReading,
        val lift: Float,
        val entrance: () -> Float,
        val theme: dev.polymorph.tokens.PMTheme,
        val rtl: Boolean,
        val words: PlateStyle,
    ) : PMChartPlotGeometry {
        override val yTicks: List<PMChartAxisTick> = emptyList()
        override val xTicks: List<PMChartAxisTick> = emptyList()
        override val hits: List<PMChartRect?> = plot.tiles.map { mirrored(it.hit) }

        /** A rectangle as drawn: mirrored in a right-to-left layout. */
        private fun mirrored(r: PMChartRect): PMChartRect = if (rtl) r.copy(x = plot.width - r.x - r.width) else r

        override fun indexAt(x: Double, y: Double): Int = model.indexAt(if (rtl) plot.width - x else x, y)

        override fun anchor(index: Int): PMChartAnchor? =
            model.anchor(index)?.let { if (rtl) PMChartAnchor(plot.width - it.x, it.y, !it.opensStart) else it }

        override fun DrawScope.marks(ink: PMChartInk) {
            val elapsed = entrance()
            val radius = px(PMChartGeometry.BAR_END_RADIUS)
            for (tile in plot.tiles) {
                val paint = mirrored(tile.paint)
                val faded = theme.staggered(elapsed, tile.index)
                val alpha = faded * (if (reading.index == null || reading.index == tile.index) 1f else lift)
                val corner = min(radius, min(px(paint.width), px(paint.height)) / 2)
                drawRoundRect(ink.color(tile.fill), Offset(px(paint.x), px(paint.y)), Size(px(paint.width), px(paint.height)), CornerRadius(corner, corner), alpha = alpha)
            }
            for (tile in plot.tiles) {
                val plate = tile.plate ?: continue
                val padX = words.padding.toPx()
                val padY = PMRecipe.treemapPlatePadding.toPx()
                val room = max(0, (px(plate.width) - padX * 2).roundToInt())
                val label = ink.measurer.measure(plate.label, words.label, overflow = TextOverflow.Ellipsis, maxLines = 1, constraints = Constraints(maxWidth = room))
                val value = ink.measurer.measure(plate.value, words.value, overflow = TextOverflow.Ellipsis, maxLines = 1, constraints = Constraints(maxWidth = room))
                val width = max(label.size.width, value.size.width) + padX * 2
                val height = label.size.height + value.size.height + padY * 2
                val left = if (rtl) px(plot.width - plate.x) - width else px(plate.x)
                val top = px(plate.y)
                val small = px(theme.radius.sm.toDouble())
                drawRoundRect(words.fill, Offset(left, top), Size(width, height), CornerRadius(small, small))
                drawText(label, topLeft = Offset(left + padX, top + padY))
                drawText(value, topLeft = Offset(left + padX, top + padY + label.size.height))
            }
        }
    }
}

/** Treemap's states, from the spec's States table, with a tile read. */
object TreemapStates : PMStates {
    override val member = "Treemap"

    private val storage = listOf(
        PMTreemapItem(key = "attachments", label = "Attachments", value = 420.0),
        PMTreemapItem(key = "images", label = "Inline images", value = 260.0),
        PMTreemapItem(key = "exports", label = "Exports", value = 180.0),
        PMTreemapItem(key = "audit", label = "Audit log", value = 90.0),
        PMTreemapItem(key = "avatars", label = "Avatars", value = 50.0),
    )
    private val teams = listOf(
        PMTreemapItem(
            key = "support", label = "Support", value = 340.0,
            children = listOf(
                PMTreemapItem(key = "support-email", label = "Email", value = 180.0),
                PMTreemapItem(key = "support-chat", label = "Chat", value = 120.0),
                PMTreemapItem(key = "support-phone", label = "Phone", value = 40.0),
            ),
        ),
        PMTreemapItem(
            key = "technical", label = "Technical", value = 140.0,
            children = listOf(
                PMTreemapItem(key = "technical-email", label = "Email", value = 70.0),
                PMTreemapItem(key = "technical-chat", label = "Chat", value = 50.0),
                PMTreemapItem(key = "technical-phone", label = "Phone", value = 20.0),
            ),
        ),
        PMTreemapItem(
            key = "billing", label = "Billing", value = 120.0,
            children = listOf(
                PMTreemapItem(key = "billing-email", label = "Email", value = 90.0),
                PMTreemapItem(key = "billing-chat", label = "Chat", value = 30.0),
            ),
        ),
        PMTreemapItem(key = "partners", label = "Partners", value = 35.0),
    )
    private val skewed = listOf(PMTreemapItem(key = "main", label = "Main workspace", value = 96_000.0)) +
        List(40) { PMTreemapItem(key = "sandbox-${it + 1}", label = "Sandbox ${it + 1}", value = 20.0 + it * 3) }
    private val kinds = PMTreemapProps(items = storage, label = "Storage by kind, in gigabytes")

    override val entries: List<PMStateEntry>
        get() = listOf(
            PMStateEntry("storage", expect = mapOf("size" to "md")) { PMTreemap.Render(kinds) },
            PMStateEntry("two levels") { PMTreemap(items = teams, label = "Open tickets by team and channel") },
            PMStateEntry("one item") { PMTreemap(items = storage.take(1), label = "Storage by kind, in gigabytes") },
            PMStateEntry("all zero") {
                PMTreemap(
                    items = listOf(PMTreemapItem(key = "email", label = "Email", value = 0.0), PMTreemapItem(key = "chat", label = "Chat", value = 0.0)),
                    label = "Escalations by channel",
                )
            },
            PMStateEntry("one huge, many tiny") { PMTreemap(items = skewed, label = "Storage by workspace, in megabytes") },
            PMStateEntry("long labels") {
                PMTreemap(
                    items = listOf(
                        PMTreemapItem(key = "archive", label = "Archived exports from the previous storage provider, kept for audit", value = 300.0),
                        PMTreemapItem(key = "current", label = "Current exports", value = 200.0),
                        PMTreemapItem(key = "scheduled", label = "Scheduled reports waiting for delivery to the finance team", value = 60.0),
                    ),
                    label = "Exports",
                )
            },
            PMStateEntry("absent items") {
                PMTreemap(
                    items = storage.take(3) + listOf(
                        PMTreemapItem(key = "trash", label = "Trash", value = 0.0),
                        PMTreemapItem(key = "credit", label = "Storage credit", value = -40.0),
                    ),
                    label = "Storage by kind, in gigabytes",
                )
            },
            PMStateEntry("three levels") {
                PMTreemap(
                    items = listOf(
                        PMTreemapItem(
                            key = "engineering", label = "Engineering", value = 90.0,
                            children = listOf(
                                PMTreemapItem(
                                    key = "platform", label = "Platform", value = 60.0,
                                    children = listOf(
                                        PMTreemapItem(key = "databases", label = "Databases", value = 35.0),
                                        PMTreemapItem(key = "network", label = "Network", value = 25.0),
                                    ),
                                ),
                                PMTreemapItem(key = "apps", label = "Apps", value = 30.0),
                            ),
                        ),
                        PMTreemapItem(key = "design", label = "Design", value = 40.0),
                    ),
                    label = "Seats by team",
                )
            },
            PMStateEntry("format") {
                PMTreemap(
                    format = PMValueFormat(style = PMValueFormatStyle.Currency, currency = "USD", maximumFractionDigits = 0.0),
                    items = listOf(
                        PMTreemapItem(key = "compute", label = "Compute", value = 48_200.0),
                        PMTreemapItem(key = "storage", label = "Storage", value = 21_400.0),
                        PMTreemapItem(key = "egress", label = "Egress", value = 9600.0),
                        PMTreemapItem(key = "support", label = "Support", value = 4100.0),
                    ),
                    label = "Spend by line",
                )
            },
            PMStateEntry("small", expect = mapOf("size" to "sm")) { PMTreemap(items = teams, label = "Open tickets by team and channel", size = PMControlSize.Sm) },
            PMStateEntry("empty", expect = mapOf("state" to "empty")) { PMTreemap(items = emptyList(), label = "Storage by kind, in gigabytes") },
            PMStateEntry("loading", expect = mapOf("state" to "loading")) { PMTreemap(items = storage, label = "Storage by kind, in gigabytes", loading = true) },
            PMStateEntry("tooltip off") {
                PMTreemap.Chart(PMTreemapProps(items = storage, label = "Storage by kind, in gigabytes, print", tooltip = PMChartTooltip.Off), reading = PMChartReading(1))
            },
            PMStateEntry("selectable") { PMTreemap(items = storage, label = "Storage by kind, in gigabytes", onSelect = {}) },
            PMStateEntry("reading a tile") { PMTreemap.Chart(PMTreemapProps(items = teams, label = "Open tickets by team and channel"), reading = PMChartReading(2)) },
        )
}
