// Sparkline (`design/components/sparkline.md`): a small inline trend beside a
// number, in a Stat or a table cell, and not a chart: no axes, frame, legend,
// readout or twin, and no numbers of its own. The engine's geometry
// (`sparkline.ts`, ported here as `PMSparklineGeometry`) lays the values in a
// 100 by 25 view, 4 in from each edge, the lowest at the bottom and the
// highest at the top, a flat series in the middle, through d3's monotone-x
// curve, and puts a dot on the last value when it is not a gap. The view is
// scaled to the member's box, `icon.lg` tall at `sm` and `controlHeight.sm`
// at `md`, as wide as the view's own proportion makes it, four heights. The
// stroke is `chart.stroke` in `chart.other` whatever the scale, and the dot's
// radius is the engine's 3, scaled with the view, in `accent.bg`.
//
// Fewer than two values draw nothing, not even the member's node. Drawn, it
// is one image named by `label`, which says the direction, because it has no
// twin. It has no motion: it appears with the surface around it.

package dev.polymorph.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp

/** `sparklineGeometry`: the line and its end dot in the engine's 100 by 25 view; null for fewer than two values. */
internal object PMSparklineGeometry {
    const val VIEW_WIDTH = 100.0
    const val VIEW_HEIGHT = 25.0

    /** How far the line keeps from the view's edges (`INSET`). */
    private const val INSET = 4.0

    class Drawing(val path: PMChartPath, val end: Pair<Double, Double>?)

    fun of(data: List<Double>): Drawing? {
        val finite = data.filter { it.isFinite() }
        if (finite.size < 2) return null
        val low = finite.min()
        val high = finite.max()
        val span = (high - low).takeIf { it != 0.0 } ?: 1.0
        val step = (VIEW_WIDTH - INSET * 2) / (data.size - 1)
        val points = data.mapIndexed { index, value ->
            if (value.isFinite()) (INSET + index * step) to (INSET + (1 - (value - low) / span) * (VIEW_HEIGHT - INSET * 2)) else null
        }
        return Drawing(PMChartPaths.line(points), points.lastOrNull())
    }
}

object PMSparkline : PMSparklineRendering {
    @Composable
    override fun Render(props: PMSparklineProps) {
        val drawing = PMSparklineGeometry.of(props.data) ?: return
        val theme = PM.theme
        val size = props.size ?: PMSparklineSize.Sm
        val height = if (size == PMSparklineSize.Md) theme.defaultDensity.controlHeight.sm else theme.icon.lg.size
        val width = height * (PMSparklineGeometry.VIEW_WIDTH / PMSparklineGeometry.VIEW_HEIGHT).toFloat()
        val line = theme.chart.other.color
        val dot = theme.colors.accentBg.color
        Canvas(
            Modifier
                .pmMember("Sparkline", mapOf("size" to size.value))
                .semantics {
                    contentDescription = props.label
                    role = Role.Image
                }
                .width(width.dp)
                .height(height.dp),
        ) {
            // The view's units in px: the box's width over the view's.
            val scale = this.size.width / PMSparklineGeometry.VIEW_WIDTH.toFloat()
            drawPath(
                drawing.path.toPath(this, unit = scale),
                line,
                style = Stroke(PMRecipe.chartStroke.toPx(), cap = StrokeCap.Round, join = StrokeJoin.Round),
            )
            drawing.end?.let { (x, y) ->
                drawCircle(dot, PMRecipe.chartEndDot.value * scale, Offset((x * scale).toFloat(), (y * scale).toFloat()))
            }
        }
    }
}

/**
 * Sparkline's states, from the spec's States table. The empty and the single
 * point draw nothing, so they have no entry: the harness holds every entry to
 * a node that carries its member, and `ChartBehaviourTest` holds the two to
 * drawing none.
 */
object SparklineStates : PMStates {
    override val member = "Sparkline"

    private val downGood = listOf(42.0, 40.0, 41.0, 38.0, 35.0, 36.0, 33.0, 31.0, 32.0, 29.0, 27.0, 26.0)
    private val up = listOf(180.0, 195.0, 190.0, 210.0, 220.0, 216.0, 240.0, 251.0, 248.0, 262.0, 270.0, 284.0)
    private val flat = listOf(92.0, 91.0, 93.0, 92.0, 92.0, 94.0, 93.0, 92.0, 93.0, 93.0, 92.0, 93.0)

    override val entries: List<PMStateEntry>
        get() = listOf(
            PMStateEntry("down-good", expect = mapOf("size" to "sm", "label" to "First response, trending down")) {
                PMSparkline(data = downGood, label = "First response, trending down")
            },
            PMStateEntry("up", expect = mapOf("label" to "Weekly tickets, trending up")) {
                PMSparkline(data = up, label = "Weekly tickets, trending up")
            },
            PMStateEntry("flat with noise") { PMSparkline(data = flat, label = "CSAT, holding steady") },
            PMStateEntry("two points") { PMSparkline(data = listOf(12.0, 19.0), label = "Escalations, up") },
            PMStateEntry("md", expect = mapOf("size" to "md")) {
                PMSparkline(data = up, label = "Weekly tickets, trending up", size = PMSparklineSize.Md)
            },
        )
}
