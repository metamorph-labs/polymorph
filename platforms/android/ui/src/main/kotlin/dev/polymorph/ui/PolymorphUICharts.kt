// The chart members' shared parts (`docs/charts.md`), drawn with Compose's
// own layout and canvas: the colours a mark takes from the pairing's chart
// roles, the frame with its three states, the legend, the readout, the table
// twin, and the plot every cartesian member draws in, with its axes, its
// reading position, its keys, its touch and what it gives TalkBack. The
// numbers are the engine's, from `PolymorphUIChartMath.kt`; the words come
// through `PMChartText` (`PolymorphUIChartText.kt`).
//
// The frame (`chart-frame.module.css`) is chromeless, because a Card or a
// Dashboard panel is the surface: the plot region at the size's height, which
// holds the x axis, so a chart never scrolls; the legend below it; the twin's
// toggle at the end. It fades in over the surface duration on the enter
// easing; a refetch shows the previous frame at half opacity; a first load is
// a quiet block of the skeleton's fill; no data is the member's sentence,
// centred, in `text.sm` and `text.muted`. Every animation reads the pairing's
// temperament, and Compose honours the system's animation scale, so with
// animations off a chart draws its last frame at once.
//
// The plot region is a y gutter as wide as its widest tick label beside the
// plot, `space.2` apart, over an x axis one line of `text.xs` and a `space.1`
// tall (`chart-axis.module.css`). In a right-to-left layout the gutter is at
// the right, as the web's grid puts it, and the marks keep their physical
// places, as the web's are laid out in pixels. Tick text is `text.xs` in
// `text.muted` with tabular figures; a y label sits beside its tick, centred
// on it, at the gutter's edge nearest the plot; an x label is centred under
// its tick, or anchored at the plot's end it would cross.
//
// The plot is one focus stop, as on the web: named by the chart's label, its
// state description the reading where the reader is, or the summary sentence
// with nothing read. A hardware keyboard's arrows walk it, Home and End jump,
// Up and Down walk the series, Enter and Space call `onSelect`, Escape clears
// it; a touch reads the position under the finger, as a pointer's hover does
// on the web, and a tap on the position already read calls `onSelect`. A touch
// that a scrolling parent takes is the page's scroll, not a reading: the
// reading returns to what it was before the touch, as a pressed control lets
// go of its press when the page scrolls under it. With
// `onSelect`, TalkBack's double tap activates the reading. Each reading
// position is a node of its own inside the plot, over its hit area, named by
// what the reading says there, so TalkBack reaches every datum by swiping or
// by touch. The reading is announced in a polite live region as it moves.

package dev.polymorph.ui

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.tween
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.focusable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.selection.toggleable
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.RoundRect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.RectangleShape
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.isShiftPressed
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.PointerEventType
import androidx.compose.ui.input.pointer.PointerType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.IntrinsicMeasurable
import androidx.compose.ui.layout.IntrinsicMeasureScope
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasurePolicy
import androidx.compose.ui.layout.MeasureResult
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.sp
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.hideFromAccessibility
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.TextMeasurer
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import dev.polymorph.tokens.PMTheme
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/* Paint -------------------------------------------------------------------- */

/** A chart role as the pairing holds it. */
internal fun PMChartPaint.dynamic(theme: PMTheme): dev.polymorph.tokens.PMDynamicColor {
    val chart = theme.chart
    return when (this) {
        is PMChartPaint.Slot -> when (slot) {
            PMChartSlot.Slot1 -> chart.chart1
            PMChartSlot.Slot2 -> chart.chart2
            PMChartSlot.Slot3 -> chart.chart3
            PMChartSlot.Slot4 -> chart.chart4
            PMChartSlot.Slot5 -> chart.chart5
            PMChartSlot.Slot6 -> chart.chart6
            PMChartSlot.Slot7 -> chart.chart7
            PMChartSlot.Slot8 -> chart.chart8
        }
        is PMChartPaint.Tone -> when (tone) {
            PMSeriesTone.Success -> theme.colors.successSolid
            PMSeriesTone.Danger -> theme.colors.dangerSolid
            PMSeriesTone.Warning -> theme.colors.warningSolid
            PMSeriesTone.Info -> theme.colors.infoSolid
        }
        PMChartPaint.Other -> chart.other
        is PMChartPaint.Arm -> when (step.coerceIn(1, PMChartScales.DIVERGING_ARMS)) {
            1 -> if (positive) chart.pos1 else chart.neg1
            2 -> if (positive) chart.pos2 else chart.neg2
            else -> if (positive) chart.pos3 else chart.neg3
        }
        PMChartPaint.Mid -> chart.mid
        is PMChartPaint.Sequential -> when (step.coerceIn(1, SEQUENTIAL_STEPS)) {
            1 -> chart.seq1
            2 -> chart.seq2
            3 -> chart.seq3
            4 -> chart.seq4
            5 -> chart.seq5
            6 -> chart.seq6
            else -> chart.seq7
        }
        PMChartPaint.Axis -> chart.axis
    }
}

/**
 * A chart row written as pairs, as a states fixture writes its data: text, a
 * number, or null for a gap.
 */
internal fun pmRow(vararg cells: Pair<String, Any?>): PMChartRow = cells.associate { (key, value) ->
    key to when (value) {
        null -> null
        is PMChartValue -> value
        is Number -> PMChartValue.Number(value.toDouble())
        else -> PMChartValue.Text(value.toString())
    }
}

/** The sequential scale's steps, `chart.seq.1` to `chart.seq.7`. */
internal const val SEQUENTIAL_STEPS = 7

/** The colours, type and text measurer a plot draws with, resolved in the composition. */
internal class PMChartInk(
    val theme: PMTheme,
    val dark: Boolean,
    val measurer: TextMeasurer,
    /** Tick text: `text.xs`, `text.muted`, tabular figures. */
    val tick: TextStyle,
) {
    fun color(paint: PMChartPaint): Color = paint.dynamic(theme).resolve(dark).color
    val grid: Color get() = theme.chart.grid.resolve(dark).color
    val axis: Color get() = theme.chart.axis.resolve(dark).color
    val other: Color get() = theme.chart.other.resolve(dark).color
    val surface: Color get() = theme.colors.bgSurface.resolve(dark).color
}

@Composable
internal fun rememberPMChartInk(): PMChartInk {
    val theme = PM.theme
    val dark = PM.dark
    val measurer = rememberTextMeasurer()
    val tick = theme.text.xs.textStyle.tabular(theme).copy(color = theme.colors.textMuted.color)
    return remember(theme, dark, measurer, tick) { PMChartInk(theme, dark, measurer, tick) }
}

/* Measures ----------------------------------------------------------------- */

internal object PMChartMetrics {
    /**
     * The frame's height (`chart-frame.module.css`): `space.10` steps and one
     * `space.8`, `space.7` or `space.8` more, which density scales.
     */
    fun height(size: PMControlSize, space: PMSpace): Dp = when (size) {
        PMControlSize.Sm -> space.s10 * PMRecipe.chartHeightSm + space.s8
        PMControlSize.Md -> space.s10 * PMRecipe.chartHeightMd + space.s7
        PMControlSize.Lg -> space.s10 * PMRecipe.chartHeightLg + space.s8
    }
}

/** What the frame shows (`chartState`): loading wins over empty. */
internal enum class PMChartState(val value: String) {
    Ready("ready"),
    Loading("loading"),
    Empty("empty"),
    ;

    companion object {
        fun of(empty: Boolean, loading: Boolean?): PMChartState =
            if (loading == true) Loading else if (empty) Empty else Ready
    }
}

/** How the readout is drawn (`ChartTooltipConfig`): on with dots by default; off removes the visual layer only. */
internal data class PMChartTooltipStyle(val visible: Boolean, val line: Boolean, val hideLabel: Boolean) {
    companion object {
        fun of(tooltip: PMChartTooltip?): PMChartTooltipStyle = when (tooltip) {
            PMChartTooltip.Off -> PMChartTooltipStyle(visible = false, line = false, hideLabel = false)
            is PMChartTooltip.Config -> {
                val config: PMChartTooltipConfig = tooltip.value
                PMChartTooltipStyle(true, config.indicator == PMTooltipIndicator.Line, config.hideLabel == true)
            }
            null -> PMChartTooltipStyle(visible = true, line = false, hideLabel = false)
        }
    }
}

/* The frame ---------------------------------------------------------------- */

/**
 * The frame every chart member but Sparkline draws: the plot region at the
 * size's height, the legend, the twin. The root carries the member's identity,
 * its size and, while not ready, its state.
 */
@Composable
internal fun PMChartFrame(
    member: String,
    label: String,
    size: PMControlSize,
    state: PMChartState,
    attributes: Map<String, String>,
    empty: String,
    twin: PMChartTwin,
    messages: PMChartMessages,
    announcement: String?,
    legend: (@Composable () -> Unit)? = null,
    rows: Int = 0,
    plot: @Composable () -> Unit,
) {
    val theme = PM.theme
    val space = theme.defaultDensity.spacing
    // A horizontal chart's frame follows its rows: the size's height at least, and past it a
    // row per category (`--pm-chart-height-row`, a `text.xs` line and `space.4`) and the x
    // axis's band, so every bar keeps a line for its name.
    val tall = with(LocalDensity.current) {
        val line = theme.text.xs.lineBox.sp.toDp()
        maxOf(PMChartMetrics.height(size, space), (line + space.s4) * rows + line + space.s1)
    }
    val motion = theme.defaultMotion
    val enter = remember { Animatable(0f) }
    LaunchedEffect(Unit) { enter.animateTo(1f, motion.easing.enter.tween(motion.duration.surface)) }
    val refetch by animateFloatAsState(
        if (state == PMChartState.Loading) PMRecipe.chartRefetch else 1f,
        motion.easing.enter.tween(motion.duration.surface),
        label = "refetch",
    )
    val identity = attributes + mapOf("size" to size.value) +
        (if (state == PMChartState.Ready) emptyMap() else mapOf("state" to state.value))
    Column(
        Modifier
            .pmMember(member, identity)
            .fillMaxWidth()
            .graphicsLayer { alpha = enter.value },
        verticalArrangement = Arrangement.spacedBy(space.s4),
    ) {
        Box(Modifier.fillMaxWidth().height(tall)) {
            when (state) {
                PMChartState.Empty -> Text(
                    text = empty,
                    style = theme.text.sm.textStyle,
                    color = theme.colors.textMuted.color,
                    textAlign = TextAlign.Center,
                    modifier = Modifier.align(Alignment.Center).fillMaxWidth(),
                )
                PMChartState.Loading, PMChartState.Ready -> Box(Modifier.fillMaxSize().graphicsLayer { alpha = refetch }) {
                    plot()
                }
            }
            PMAnnouncement(announcement)
        }
        PMChartTwinView(label, twin, messages, legend)
    }
}

/**
 * The quiet first load: a block the plot's size in the skeleton's fill, as the
 * frame holds the layout until the marks arrive. It says nothing; the frame's
 * state is on its root.
 */
@Composable
internal fun PMChartSkeleton() {
    val theme = PM.theme
    Box(
        Modifier
            .fillMaxSize()
            .semantics { hideFromAccessibility() }
            .background(theme.colors.bgSubtle.color, theme.rounded(theme.radius.md)),
    )
}

/* The legend --------------------------------------------------------------- */

/** How a legend key matches its mark: a square for a fill, a short line for a stroke. */
internal enum class PMChartKeyShape { Rect, Line }

/**
 * The legend (`chart-legend.module.css`), derived, never a prop: two or more
 * series get one, below the plot, in `text.sm`, `text.secondary`, the keys
 * `space.5` apart and the lines `space.3`. With `onToggle`, each key shows and
 * hides its series, as a filter chip does: a checkbox named by the series,
 * checked while it shows, a hit target tall. A hidden key is hollow, a ring in
 * `chart.other` with its label muted, so its state is shape, not colour alone.
 */
@Composable
internal fun PMChartLegend(
    series: List<PMChartResolved>,
    shape: PMChartKeyShape,
    lineKeys: Set<String> = emptySet(),
    hidden: Set<String> = emptySet(),
    onToggle: ((String) -> Unit)? = null,
) {
    val theme = PM.theme
    val space = theme.defaultDensity.spacing
    FlowRow(
        Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(space.s5),
        verticalArrangement = Arrangement.spacedBy(if (onToggle == null) space.s3 else space.s0),
    ) {
        for (entry in series) {
            val shown = entry.key !in hidden
            val keyShape = if (entry.key in lineKeys) PMChartKeyShape.Line else shape
            if (onToggle != null) {
                Box(
                    Modifier
                        .toggleable(value = shown, role = Role.Checkbox, onValueChange = { onToggle(entry.key) })
                        .pmHitTarget(),
                    contentAlignment = Alignment.CenterStart,
                ) {
                    LegendKey(entry, keyShape, shown)
                }
            } else {
                LegendKey(entry, keyShape, shown = true)
            }
        }
    }
}

@Composable
private fun LegendKey(entry: PMChartResolved, shape: PMChartKeyShape, shown: Boolean) {
    val theme = PM.theme
    val space = theme.defaultDensity.spacing
    val paint = entry.paint.dynamic(theme).color
    val other = theme.chart.other.color
    Row(horizontalArrangement = Arrangement.spacedBy(space.s2), verticalAlignment = Alignment.CenterVertically) {
        val swatch = when (shape) {
            PMChartKeyShape.Rect -> Modifier.size(space.s3)
            PMChartKeyShape.Line -> Modifier.width(space.s4).height(PMRecipe.chartStroke)
        }
        val radius = if (shape == PMChartKeyShape.Rect) theme.radius.sm else theme.radius.pill
        Box(
            swatch
                .semantics { hideFromAccessibility() }
                .background(if (shown) paint else Color.Transparent, theme.rounded(radius))
                .then(if (shown) Modifier else Modifier.border(PMRecipe.chartHairline, other, theme.rounded(radius))),
        )
        entry.icon?.let { role ->
            CompositionLocalProvider(LocalContentColor provides theme.colors.textMuted.color) {
                PMIconView(role, size = PMControlSize.Sm)
            }
        }
        Text(
            text = entry.label,
            style = theme.text.sm.textStyle,
            color = if (shown) theme.colors.textSecondary.color else theme.colors.textMuted.color,
        )
    }
}

/* The readout -------------------------------------------------------------- */

/**
 * The readout at the reading position (`chart-tooltip.module.css`): inside
 * the plot, never an overlay, and hidden from accessibility, because the
 * plot's state description and the live region say the same. The header
 * names the position in `text.xs`, `text.secondary`; each row leads with its
 * key, then its value in `text.primary` with tabular figures, then its series
 * in `text.secondary`, in `text.sm`. It sits on `bg.overlay` with a hairline
 * of `border.default`, `radius.md` and the transient shadow, padded `space.3`.
 */
@Composable
internal fun PMChartReadout(header: String?, rows: List<PMChartReadoutRow>, style: PMChartTooltipStyle) {
    val theme = PM.theme
    val space = theme.defaultDensity.spacing
    val shape = theme.rounded(theme.radius.md)
    Column(
        Modifier
            .clearAndSetSemantics {}
            .pmShadow(theme.shadows.transient, shape)
            .background(theme.colors.bgOverlay.color, shape)
            .border(PMRecipe.chartHairline, theme.colors.borderDefault.color, shape)
            .padding(space.s3),
        verticalArrangement = Arrangement.spacedBy(space.s2),
    ) {
        if (header != null && !style.hideLabel) {
            Text(text = header, style = theme.text.xs.textStyle, color = theme.colors.textSecondary.color)
        }
        Column(verticalArrangement = Arrangement.spacedBy(space.s1)) {
            for (row in rows) {
                Row(horizontalArrangement = Arrangement.spacedBy(space.s2), verticalAlignment = Alignment.CenterVertically) {
                    val key = if (style.line) {
                        Modifier.width(space.s3).height(PMRecipe.chartStroke)
                    } else {
                        Modifier.size(space.s2)
                    }
                    Box(
                        key.background(
                            row.paint.dynamic(theme).color,
                            if (style.line) RectangleShape else theme.rounded(theme.radius.pill),
                        ),
                    )
                    Text(text = row.value, style = theme.text.sm.textStyle.tabular(theme), color = theme.colors.textPrimary.color)
                    Text(text = row.label, style = theme.text.sm.textStyle, color = theme.colors.textSecondary.color)
                }
            }
        }
    }
}

/** Where a readout sits: beside a point in the plot, opening toward the point's start or end. */
internal data class PMChartAnchor(val x: Double, val y: Double, val opensStart: Boolean)

/* The twin ----------------------------------------------------------------- */

/**
 * The table twin (`chart-twin.module.css`): mandatory anatomy. A ghost
 * icon-only `table` button at the frame's end shows and hides a `Table` of
 * every value, so nothing is reachable only by touch or sight. The chart owns
 * whether it is open, because that is the reader's choice. An absent value
 * shows an em dash, never a blank.
 *
 * The button stands at the end of the legend's first line, and the legend
 * takes the rest of the line. Each is a hit target tall, so on lines of their
 * own the two targets and the gap between them left a band with nothing in it
 * under the legend.
 */
@Composable
private fun PMChartTwinView(label: String, twin: PMChartTwin, messages: PMChartMessages, legend: (@Composable () -> Unit)?) {
    val theme = PM.theme
    var open by remember { mutableStateOf(false) }
    Column(
        Modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(theme.defaultDensity.spacing.s3),
    ) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(theme.defaultDensity.spacing.s3)) {
            // A legend a line tall is centred on the button's line.
            Box(Modifier.weight(1f).heightIn(min = theme.defaultDensity.hitTarget.dp), contentAlignment = Alignment.CenterStart) {
                legend?.invoke()
            }
            PMButton(
                appearance = PMButtonAppearance.GhostNeutral,
                expanded = open,
                icon = PMIconRole.Table,
                iconOnly = true,
                label = if (open) messages.hideTable(label) else messages.showTable(label),
                onClick = { open = !open },
                size = PMControlSize.Sm,
            )
        }
        if (open) {
            Box(Modifier.fillMaxWidth()) {
                PMTable(caption = messages.tableLabel(label), label = messages.tableLabel(label)) {
                    PMTableHead {
                        PMTableRow {
                            for (column in twin.columns) PMTableHeader(numeric = column.numeric) { Text(column.label) }
                        }
                    }
                    PMTableBody {
                        for (row in twin.rows) {
                            PMTableRow {
                                row.forEachIndexed { at, cell ->
                                    PMTableCell(numeric = twin.columns.getOrNull(at)?.numeric == true) {
                                        Text(cell.ifEmpty { EM_DASH })
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

/** What stands for an absent value in the twin. */
private const val EM_DASH = "—"

/* The plot ----------------------------------------------------------------- */

/** A rectangle in a plot's dp. */
internal data class PMChartRect(val x: Double, val y: Double, val width: Double, val height: Double)

/** A box of text laid out over a plot: `width` wide and centred on `x`, `y`, in the plot's dp. */
internal data class PMChartOverlayBox(val x: Double, val y: Double, val width: Double)

/**
 * What a cartesian member's plot is at one measured box: its axes' ticks,
 * each reading position's hit area, where the readout sits, which position a
 * touch is on, and how its marks are drawn.
 */
internal interface PMChartPlotGeometry {
    val yTicks: List<PMChartAxisTick>
    val xTicks: List<PMChartAxisTick>

    /** Each reading position's hit area, in the plot's dp, or null for a position with none. */
    val hits: List<PMChartRect?>

    /** The reading position a touch at `x`, `y` in the plot's dp is on, or -1. */
    fun indexAt(x: Double, y: Double): Int

    /** Where the readout sits at `index`, or null for none. */
    fun anchor(index: Int): PMChartAnchor?

    /** Where the plot's overlay is laid out, or null for none. */
    val overlay: PMChartOverlayBox? get() = null

    /** Draws the marks in the plot's dp: a gridline, a mark, a rule, an annotation. */
    fun DrawScope.marks(ink: PMChartInk)
}

/**
 * The brush (`brush.ts`) as a touch draws it, on a member with `onBrushEnd`
 * over a continuous x: a long press starts it at the position under the
 * finger, a drag extends it to the position under the finger, and lifting the
 * finger commits it. The member holds the span and draws it.
 */
internal interface PMChartBrushGesture {
    fun start(index: Int)
    fun extend(index: Int)
    fun end()
}

/**
 * The registry `syncId` links sibling charts through (`sync.ts`): one reading
 * per group, the x-domain value and never a row index, so a daily and a
 * weekly chart share a reading. Each chart maps it to its own nearest row;
 * Escape clears the whole group.
 */
internal object PMChartSync {
    private val values = mutableStateMapOf<String, Double>()

    fun value(group: String): Double? = values[group]

    fun publish(group: String, value: Double?) {
        if (value == null) values.remove(group) else values[group] = value
    }
}

/**
 * The plot's box and the estimate it was last measured at, null before its
 * first measure. A member reads its annotation notes at it, because which
 * label has a clear place depends on the drawn size.
 */
internal class PMChartMeasured {
    var at by mutableStateOf<Pair<PMChartBox, Double>?>(null)
        private set

    fun report(box: PMChartBox, estimate: Double) {
        val next = box to estimate
        if (at != next) at = next
    }
}

@Composable
internal fun rememberPMChartMeasured(): PMChartMeasured = remember { PMChartMeasured() }

/** The plot last measured, which its drawing, its touch and its keys read. */
private class PMChartPlotHolder {
    var geometry: PMChartPlotGeometry? = null
    var originX = 0f
    var originY = 0f
    var gutterX = 0f
    var gutter = 0f
    var plotWidth = 0f
    var plotHeight = 0f
}

/**
 * A cartesian member's plot region (`ChartFrame`'s `region`): the y gutter,
 * the plot and the x axis, the reading's nodes over the plot, and the
 * readout. `geometry` is the member's model at a box in dp, with the engine's
 * estimate of a word's type size, which follows the font scale. `overlay` is
 * text laid out over the marks and under the readout, in the geometry's
 * `overlay` box (DonutChart's centre). `onMeasured` receives the plot's box
 * and the estimate after each measure, for what the composition reads at the
 * drawn size (the notes of annotations whose label has no clear place).
 */
@Composable
internal fun PMChartPlot(
    label: String,
    spoken: String,
    selectable: Boolean,
    reading: PMChartReading,
    announcements: List<String>,
    xAxis: Boolean,
    onKey: (PMChartKey, Boolean) -> Boolean,
    onRead: (Int?) -> Unit,
    onActivate: () -> Unit,
    readout: (@Composable () -> Unit)?,
    brush: PMChartBrushGesture? = null,
    overlay: (@Composable () -> Unit)? = null,
    onMeasured: ((PMChartBox, Double) -> Unit)? = null,
    geometry: (PMChartBox, Double) -> PMChartPlotGeometry?,
) {
    val theme = PM.theme
    val space = theme.defaultDensity.spacing
    val ink = rememberPMChartInk()
    val holder = remember { PMChartPlotHolder() }
    val estimate = PMChartGeometry.ESTIMATED_TEXT * LocalDensity.current.fontScale
    var focused by remember { mutableStateOf(false) }
    val interactive = announcements.isNotEmpty()
    val current = reading.index
    // The touch's loop outlives a composition, so it reads the reading and the
    // member's callbacks as they are now.
    val now by rememberUpdatedState(current)
    val read by rememberUpdatedState(onRead)
    val activate by rememberUpdatedState(onActivate)
    val brushing by rememberUpdatedState(brush)

    val tipped = readout != null && current != null
    val policy = run {
        object : MeasurePolicy {
            override fun MeasureScope.measure(measurables: List<Measurable>, constraints: Constraints): MeasureResult {
                val width = if (constraints.hasBoundedWidth) constraints.maxWidth else constraints.minWidth
                val height = if (constraints.hasBoundedHeight) constraints.maxHeight else constraints.minHeight
                val gap = space.s2.toPx()
                val row = if (xAxis) ink.measurer.measure("0", ink.tick).size.height + space.s1.toPx() else 0f
                val provisional = geometry(PMChartBox(max(0f, width - gap).toDp().value.toDouble(), max(0f, height - row).toDp().value.toDouble()), estimate)
                val gutter = provisional?.yTicks?.maxOfOrNull { ink.measurer.measure(it.label, ink.tick).size.width }?.toFloat() ?: 0f
                // A y label is centred on its tick, so one on a tick at the plot's top reaches half
                // a line above it: the plot starts that far down, inside the frame, where the web's
                // label overflows the frame and a parent here would cut it.
                val half = ink.measurer.measure("0", ink.tick).size.height / 2f
                val top = provisional?.yTicks?.filter { it.label.isNotEmpty() }
                    ?.minOfOrNull { (it.at * density).toFloat() }?.let { max(0f, half - it) } ?: 0f
                val plotHeight = max(0f, height - row - top)
                val plotWidth = max(0f, width - gutter - gap)
                val plotBox = PMChartBox(plotWidth.toDp().value.toDouble(), plotHeight.toDp().value.toDouble())
                val found = geometry(plotBox, estimate)
                onMeasured?.invoke(plotBox, estimate)
                val rtl = layoutDirection == LayoutDirection.Rtl
                holder.geometry = found
                holder.gutter = gutter
                holder.plotWidth = plotWidth
                holder.plotHeight = plotHeight
                holder.originX = if (rtl) 0f else gutter + gap
                holder.originY = top
                holder.gutterX = if (rtl) plotWidth + gap else 0f
                val nodes = measurables.size - (if (tipped) 1 else 0) - (if (overlay != null) 1 else 0)
                val placed = (0 until nodes).map { index ->
                    val hit = found?.hits?.getOrNull(index)
                    if (hit == null) {
                        measurables[index].measure(Constraints.fixed(0, 0)) to IntOffset(0, 0)
                    } else {
                        val w = max(1, (hit.width * density).roundToInt())
                        val h = max(1, (hit.height * density).roundToInt())
                        measurables[index].measure(Constraints.fixed(w, h)) to
                            IntOffset((holder.originX + hit.x * density).roundToInt(), (holder.originY + hit.y * density).roundToInt())
                    }
                }
                // The overlay at its box's width, centred on its point; nothing where the geometry has no box.
                val over = if (overlay == null) {
                    null
                } else {
                    val box = found?.overlay
                    val side = box?.let { max(0, (it.width * density).roundToInt()) } ?: 0
                    val placeable = measurables[nodes].measure(Constraints(minWidth = side, maxWidth = side, maxHeight = max(0, height)))
                    placeable to IntOffset(
                        ((box?.let { holder.originX + it.x.toFloat() * density } ?: 0f) - placeable.width / 2f).roundToInt(),
                        ((box?.let { holder.originY + it.y.toFloat() * density } ?: 0f) - placeable.height / 2f).roundToInt(),
                    )
                }
                val tip = if (tipped) {
                    val anchor = found?.anchor(current)
                    val placeable = measurables.last().measure(Constraints(maxWidth = max(0, width), maxHeight = max(0, height)))
                    anchor?.let {
                        val x = holder.originX + it.x.toFloat() * density
                        val y = holder.originY + it.y.toFloat() * density
                        val offset = space.s3.toPx()
                        val left = if (it.opensStart) x - offset - placeable.width else x + offset
                        val top = y - placeable.height / 2f
                        placeable to IntOffset(
                            left.coerceIn(0f, max(0f, (width - placeable.width).toFloat())).roundToInt(),
                            top.coerceIn(0f, max(0f, (height - placeable.height).toFloat())).roundToInt(),
                        )
                    }
                } else {
                    null
                }
                return layout(width, height) {
                    for ((placeable, at) in placed) placeable.place(at.x, at.y)
                    over?.let { (placeable, at) -> placeable.place(at.x, at.y) }
                    tip?.let { (placeable, at) -> placeable.place(at.x, at.y) }
                }
            }

            override fun IntrinsicMeasureScope.minIntrinsicWidth(measurables: List<IntrinsicMeasurable>, height: Int): Int = 0
            override fun IntrinsicMeasureScope.maxIntrinsicWidth(measurables: List<IntrinsicMeasurable>, height: Int): Int = 0
            override fun IntrinsicMeasureScope.minIntrinsicHeight(measurables: List<IntrinsicMeasurable>, width: Int): Int = 0
            override fun IntrinsicMeasureScope.maxIntrinsicHeight(measurables: List<IntrinsicMeasurable>, width: Int): Int = 0
        }
    }

    Layout(
        content = {
            announcements.forEach { said ->
                Box(Modifier.semantics { contentDescription = said })
            }
            if (overlay != null) Box { overlay() }
            if (readout != null && tipped) Box { readout() }
        },
        modifier = Modifier
            .fillMaxSize()
            .pmFocusRing(focused, theme.radius.md.dp)
            .semantics {
                contentDescription = label
                stateDescription = spoken
                role = Role.Image
                if (selectable && interactive) {
                    onClick {
                        onActivate()
                        true
                    }
                }
            }
            .onFocusChanged { focused = it.isFocused }
            .focusable(interactive)
            .onKeyEvent { event ->
                if (event.type != KeyEventType.KeyDown || !interactive) return@onKeyEvent false
                val shift = event.isShiftPressed
                when (event.key) {
                    Key.DirectionRight -> onKey(PMChartKey.Next, shift)
                    Key.DirectionLeft -> onKey(PMChartKey.Previous, shift)
                    Key.DirectionUp -> onKey(PMChartKey.Up, shift)
                    Key.DirectionDown -> onKey(PMChartKey.Down, shift)
                    Key.MoveHome -> onKey(PMChartKey.First, shift)
                    Key.MoveEnd -> onKey(PMChartKey.Last, shift)
                    Key.Escape -> onKey(PMChartKey.Escape, shift)
                    Key.Enter, Key.NumPadEnter, Key.Spacebar -> when {
                        onKey(PMChartKey.Activate, shift) -> true
                        selectable -> {
                            onActivate()
                            true
                        }
                        else -> false
                    }
                    else -> false
                }
            }
            .pointerInput(interactive, selectable, brush != null) {
                if (!interactive) return@pointerInput
                awaitPointerEventScope {
                    var before: Int? = null
                    var pressedIndex: Int? = null
                    var moved = false
                    var down: Offset? = null
                    var pressedAt = 0L
                    var dragging = false
                    // The touch a scrolling parent took: it reads nothing until it lifts.
                    var scrolled = false
                    while (true) {
                        val event = awaitPointerEvent()
                        val change = event.changes.firstOrNull() ?: continue
                        val plot = holder.geometry ?: continue
                        val at = plot.indexAt(
                            ((change.position.x - holder.originX) / density).toDouble(),
                            ((change.position.y - holder.originY) / density).toDouble(),
                        ).takeIf { it >= 0 }
                        when (event.type) {
                            PointerEventType.Press -> {
                                before = now
                                pressedIndex = at
                                moved = false
                                dragging = false
                                scrolled = false
                                down = change.position
                                pressedAt = change.uptimeMillis
                                read(at)
                            }
                            PointerEventType.Move -> {
                                val start = down
                                val travelled = start != null && (change.position - start).getDistance() > viewConfiguration.touchSlop
                                val held = change.uptimeMillis - pressedAt >= viewConfiguration.longPressTimeoutMillis
                                if (change.pressed && brushing != null && !dragging && !moved && held && travelled && at != null) {
                                    dragging = true
                                    brushing?.start(pressedIndex ?: at)
                                }
                                if (change.pressed && travelled) moved = true
                                if (dragging) {
                                    change.consume()
                                    at?.let { brushing?.extend(it) }
                                } else if (!scrolled && (change.pressed || change.type == PointerType.Mouse)) {
                                    read(at)
                                    // The parents have this move after the plot: one that scrolls takes it.
                                    if (change.pressed && awaitPointerEvent(PointerEventPass.Final).changes.any { it.isConsumed }) {
                                        scrolled = true
                                        read(before)
                                    }
                                }
                            }
                            PointerEventType.Release -> {
                                if (dragging) {
                                    brushing?.end()
                                } else if (!moved && !scrolled && selectable && at != null && before == at) {
                                    activate()
                                }
                                dragging = false
                                down = null
                            }
                            PointerEventType.Exit -> if (change.type == PointerType.Mouse) read(null)
                        }
                    }
                }
            }
            .drawBehind {
                val plot = holder.geometry ?: return@drawBehind
                drawAxes(plot, ink, holder, space.s1.toPx(), layoutDirection == LayoutDirection.Rtl)
                translate(holder.originX, holder.originY) { with(plot) { marks(ink) } }
            },
        measurePolicy = policy,
    )
}

/** The y labels in the gutter and the x labels under the plot. */
private fun DrawScope.drawAxes(plot: PMChartPlotGeometry, ink: PMChartInk, holder: PMChartPlotHolder, below: Float, rtl: Boolean) {
    for (tick in plot.yTicks) {
        if (tick.label.isEmpty()) continue
        val text = ink.measurer.measure(tick.label, ink.tick)
        val x = if (rtl) holder.gutterX else holder.gutterX + holder.gutter - text.size.width
        val y = holder.originY + (tick.at * density).toFloat() - text.size.height / 2f
        drawText(text, topLeft = Offset(x, y))
    }
    for (tick in plot.xTicks) {
        if (tick.label.isEmpty()) continue
        val text = ink.measurer.measure(tick.label, ink.tick)
        val at = holder.originX + (tick.at * density).toFloat()
        val x = when (tick.align) {
            PMChartAlign.Start -> at
            PMChartAlign.End -> at - text.size.width
            null -> at - text.size.width / 2f
        }
        drawText(text, topLeft = Offset(x, holder.originY + holder.plotHeight + below))
    }
}

/* Drawing ------------------------------------------------------------------ */

/** A plot's dp in the canvas's px. */
internal fun DrawScope.px(value: Double): Float = (value * density).toFloat()

/** A hairline rule (`chart.grid`, `chart.axis`): solid, or dashed 4 on 4 off as a reference line is. */
internal fun DrawScope.drawChartRule(rule: PMChartRule, color: Color, dashed: Boolean = false) {
    val dash = PMRecipe.chartDash.toPx()
    drawLine(
        color,
        Offset(px(rule.x1), px(rule.y1)),
        Offset(px(rule.x2), px(rule.y2)),
        strokeWidth = PMRecipe.chartHairline.toPx(),
        pathEffect = if (dashed) PathEffect.dashPathEffect(floatArrayOf(dash, dash)) else null,
    )
}

/** A bar (`barPath`): square at the baseline, its data end rounded by its radius. */
internal fun DrawScope.drawChartBar(bar: PMChartBarShape, color: Color, alpha: Float = 1f) {
    val r = px(bar.drawnRadius)
    val rect = Rect(px(bar.x), px(bar.y), px(bar.x + max(0.0, bar.width)), px(bar.y + max(0.0, bar.height)))
    if (rect.width <= 0f || rect.height <= 0f) return
    val round = CornerRadius(r, r)
    val shape = when (bar.end) {
        PMBarEnd.Top -> RoundRect(rect, topLeft = round, topRight = round)
        PMBarEnd.Bottom -> RoundRect(rect, bottomLeft = round, bottomRight = round)
        PMBarEnd.Right -> RoundRect(rect, topRight = round, bottomRight = round)
        PMBarEnd.Left -> RoundRect(rect, topLeft = round, bottomLeft = round)
    }
    drawPath(Path().apply { addRoundRect(shape) }, color, alpha = alpha)
}

/** A chart path in the canvas: its commands in px about `origin`, `unit` px to each of its units (a dp by default). */
internal fun PMChartPath.toPath(scope: DrawScope, origin: Offset = Offset.Zero, unit: Float = scope.density): Path {
    val path = Path()
    val d = unit
    fun x(v: Double) = origin.x + (v * d).toFloat()
    fun y(v: Double) = origin.y + (v * d).toFloat()
    var open = false
    for (op in ops) when (op) {
        is PMChartPath.Op.Move -> {
            path.moveTo(x(op.x), y(op.y))
            open = true
        }
        is PMChartPath.Op.Line -> path.lineTo(x(op.x), y(op.y))
        is PMChartPath.Op.Cubic -> path.cubicTo(x(op.x1), y(op.y1), x(op.x2), y(op.y2), x(op.x), y(op.y))
        is PMChartPath.Op.Arc -> {
            val r = (op.r * d).toFloat()
            if (r <= 0f) continue
            val bounds = Rect(x(op.cx) - r, y(op.cy) - r, x(op.cx) + r, y(op.cy) + r)
            var sweep = if (op.ccw) op.a0 - op.a1 else op.a1 - op.a0
            if (sweep < 0) sweep = sweep % (PI * 2) + PI * 2
            val start = degreesOf(op.a0)
            val turn = if (op.ccw) -1 else 1
            val degrees = degreesOf(sweep) * turn
            if (abs(degrees) >= FULL_TURN - ARC_EPSILON) {
                // A whole ring is two halves, as d3-path writes it.
                path.arcTo(bounds, start, FULL_TURN / 2 * turn, !open)
                path.arcTo(bounds, start + FULL_TURN / 2 * turn, FULL_TURN / 2 * turn, false)
            } else {
                path.arcTo(bounds, start, degrees, !open)
            }
            open = true
        }
        PMChartPath.Op.Close -> {
            path.close()
            open = false
        }
    }
    return path
}

/** Radians as the degrees Compose's `arcTo` takes. */
private fun degreesOf(radians: Double): Float = (radians * FULL_TURN / (PI * 2)).toFloat()

private const val FULL_TURN = 360f
private const val ARC_EPSILON = 0.001f

/** A line in its series' paint: `chart.stroke` by default (a ring's hairline for RadarChart), round joins and caps. */
internal fun DrawScope.drawChartLine(path: PMChartPath, color: Color, alpha: Float = 1f, stroke: Dp = PMRecipe.chartStroke) {
    if (path.isEmpty) return
    drawPath(
        path.toPath(this),
        color,
        alpha = alpha,
        style = Stroke(stroke.toPx(), cap = StrokeCap.Round, join = StrokeJoin.Round),
    )
}

/**
 * A marker (`line-chart.md`): a dot of `chart.marker`'s radius in its paint,
 * inside a ring of `bg.surface`, which thickens while the marker is read.
 */
internal fun DrawScope.drawChartMarker(x: Double, y: Double, color: Color, ink: PMChartInk, active: Boolean = false, radius: Double = PMChartGeometry.MARKER_RADIUS) {
    val ring = if (active) PMRecipe.chartRingActive.toPx() else PMRecipe.chartRing.toPx()
    val center = Offset(px(x), px(y))
    val r = px(radius)
    // The ring is a stroke on the dot's edge, as the web's SVG draws it.
    drawCircle(color, r, center)
    drawCircle(ink.surface, r, center, style = Stroke(ring))
}

/** A label drawn at its baseline, with its end, its middle or its start at `x`. */
internal fun DrawScope.drawChartLabel(text: String, x: Double, baseline: Double, ink: PMChartInk, anchor: PMChartAnnotations.Anchor, style: TextStyle = ink.tick) {
    if (text.isEmpty()) return
    val layout = ink.measurer.measure(text, style)
    val left = when (anchor) {
        PMChartAnnotations.Anchor.End -> px(x) - layout.size.width
        PMChartAnnotations.Anchor.Middle -> px(x) - layout.size.width / 2f
        PMChartAnnotations.Anchor.Start -> px(x)
    }
    drawText(layout, topLeft = Offset(left, px(baseline) - layout.firstBaseline))
}

/** The annotation layer's washes (`chart-annotations.module.css`): `chart.other` at its band wash. */
internal fun DrawScope.drawChartWash(layers: PMChartAnnotations.Layers?, ink: PMChartInk) {
    for (wash in layers?.wash.orEmpty()) {
        drawRect(
            ink.other,
            topLeft = Offset(px(wash.x), px(wash.y)),
            size = Size(px(wash.width), px(wash.height)),
            alpha = PMRecipe.chartBandWash,
        )
    }
}

/**
 * The annotation layer's ink: a line is a dashed hairline in `chart.axis`, a
 * band's edges solid hairlines, a point a marker in `chart.axis`, each label
 * `text.xs` in `text.muted` where the engine found it a clear place.
 */
internal fun DrawScope.drawChartInk(layers: PMChartAnnotations.Layers?, ink: PMChartInk) {
    val drawn = layers?.ink ?: return
    for ((from, to) in drawn.spans) {
        drawChartRule(from, ink.axis)
        drawChartRule(to, ink.axis)
    }
    for (rule in drawn.rules) drawChartRule(rule, ink.axis, dashed = true)
    for ((x, y) in drawn.marks) drawChartMarker(x, y, ink.axis, ink)
    for (label in drawn.labels) drawChartLabel(label.text, label.x, label.y, ink, label.anchor)
}

/** The opacity the marks not read ease to while a position is read (`chartLift`), over the control duration. */
@Composable
internal fun rememberPMChartLift(reading: Boolean): Float {
    val motion = PM.theme.defaultMotion
    val lift by animateFloatAsState(
        if (reading) PMRecipe.chartLift else 1f,
        motion.easing.standard.tween(motion.duration.control),
        label = "lift",
    )
    return lift
}

/**
 * The marks' entrance (`chart.marks`): the milliseconds since the chart first
 * drew, up to the surface duration and the longest stagger.
 */
@Composable
internal fun rememberPMChartEntrance(steps: Int = STAGGER_BANDS): () -> Float {
    val motion = PM.theme.defaultMotion
    val span = motion.duration.surface + steps * motion.stagger.step
    val elapsed = remember { Animatable(0f) }
    LaunchedEffect(span) { elapsed.animateTo(span.toFloat(), tween(span, easing = LinearEasing)) }
    return { if (span <= 0) Float.MAX_VALUE else elapsed.value }
}

/**
 * A band's entrance, 0 to 1 on the enter easing, `stagger.step` later a band
 * for the first `steps` bands, as the recipes delay the second, third and every
 * later band (three steps for bars, five for a donut's segments).
 */
internal fun PMTheme.staggered(elapsed: Float, index: Int, steps: Int = STAGGER_BANDS): Float {
    val motion = defaultMotion
    val total = motion.duration.surface.toFloat()
    if (total <= 0f) return 1f
    val delay = (min(index, steps) * motion.stagger.step).toFloat()
    return motion.easing.enter.easing.transform(((elapsed - delay) / total).coerceIn(0f, 1f))
}

/** The bands the recipe staggers before every later one shares the third's delay. */
private const val STAGGER_BANDS = 3
