// SegmentedControl (`design/components/segmented-control.md`): a joined row
// of segments that always holds one value, the control a toolbar or a filter
// row sets data with. The track is the size's control height on `bg.subtle` at
// the control radius, taller when a larger font scale makes its labels taller,
// as Material's segmented buttons grow, and the segments divide it equally, the
// widest label setting their width. A segment is its icon and its label at the size's type
// step, padding and gap, at the system's label weight (`theme.labelWeight`), in `text.secondary`, `text.primary` under the
// pointer; the chosen one is a raised chip, `bg.raised` with the control
// shadow and `radius.sm`, inset half `space-2` on every side, its text
// `text.primary`. `bg.raised` is `bg.surface` in light mode and a step lighter
// in dark, where a shadow does not show on a dark track. Offered less width
// than that, a segment's side padding gives way down to `space-3`, a long
// label's column keeps its least width and the short ones share the rest; where
// even that does not fit, the track pans sideways, so no label is cut. A
// column is never narrower than the hit target. The chip is the selection's second channel, so no accent is
// needed. A disabled segment is `text.disabled`; a chosen disabled one keeps
// its chip, without the shadow, so its place stays legible. The chip slides
// from the segment it left to the one chosen (`segmentedcontrol.chip`: the
// surface duration, standard easing), drawn under the segments; the chosen
// text changes at once, and the pointer's text change eases. A press is a
// ripple in the chip's colour, inside the chip's inset, as Android draws one.
// Each segment is the track's full height, so its touch area is too, and the
// control's hit area is the hit target. Keyboard focus draws the focus ring
// around the segment.
//
// It always holds a value: without `value` or `defaultValue` the first option
// is chosen. `value` with `onChange` is the controlled pair. The semantics are
// those of Material's segmented buttons: the root is a selectable group named
// by `label`, and each segment a radio button named by its label, selected
// while chosen, disabled when it or the group is. The arrow keys move focus
// and Enter or Space chooses, as on Android's radio buttons; the web's arrows
// also choose. In a right-to-left layout the first option is at the right.
// There is no `lg`: a form-scale choice is a RadioGroup. `name` has no Compose
// counterpart.

package dev.polymorph.ui

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.withFrameNanos
import androidx.compose.foundation.rememberScrollState
import androidx.compose.ui.layout.layout
import androidx.compose.ui.unit.Dp
import kotlin.math.floor
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.selection.selectable
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.dp
import dev.polymorph.tokens.PMShadow
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

object PMSegmentedControl : PMSegmentedControlRendering {
    @Composable
    override fun Render(props: PMSegmentedControlProps) {
        val theme = PM.theme
        val size = if (props.size == PMSegmentedControlSize.Sm) PMControlSize.Sm else PMControlSize.Md
        val metrics = PMControlMetrics(size, theme)
        var own by remember { mutableStateOf(props.defaultValue ?: props.options.firstOrNull()?.value) }
        val current = props.value ?: own
        val disabled = (props.disabled ?: false) || !LocalPMEnabled.current
        val chosen = props.options.indexOfFirst { it.value == current }
        val motion = theme.defaultMotion
        val place by animateFloatAsState(
            chosen.toFloat(),
            motion.easing.standard.tween(motion.duration.surface),
            label = "chip",
        )
        val attributes = buildMap {
            put("size", size.value)
            current?.let { put("checked", it) }
            if (disabled) put("disabled", "true")
        }

        val track = theme.rounded(theme.radius.control)
        // The pan clips the segments at the track's sides only, so the chip's shadow keeps
        // its depth below them.
        val viewport = remember { IntArray(1) { Constraints.Infinity } }
        // Each column's start and end, from the last layout, so the pan can show the chosen one.
        val columns = remember { mutableListOf<IntRange>() }
        val pan = rememberScrollState()
        // On a track that pans, the chosen segment is panned into view when it is chosen and
        // when the track is first drawn. Only the track moves: a page around it keeps its place.
        LaunchedEffect(chosen) {
            withFrameNanos { }
            val column = columns.getOrNull(chosen) ?: return@LaunchedEffect
            val shown = viewport[0].coerceAtMost(columns.last().last)
            val target = when {
                column.first < pan.value -> column.first
                column.last > pan.value + shown -> column.last - shown
                else -> pan.value
            }
            pan.scrollTo(target)
        }
        Segments(
            Modifier
                .pmMember("SegmentedControl", attributes)
                .pmChoiceGroup(name = props.label, error = null, single = true)
                .pmHitTarget()
                // The size's control height at least, and taller when the label's text is: a
                // larger font scale grows the track as Material's segmented buttons grow.
                .heightIn(min = metrics.height)
                .background(theme.colors.bgSubtle.color, track)
                // The width the track is offered, read before the pan takes the bound away.
                .layout { measurable, constraints ->
                    viewport[0] = if (constraints.hasBoundedWidth) constraints.maxWidth else Constraints.Infinity
                    val placeable = measurable.measure(constraints)
                    layout(placeable.width, placeable.height) { placeable.place(0, 0) }
                }
                .horizontalScroll(pan),
            viewport = { viewport[0] },
            columns = columns,
            give = (metrics.padding - theme.defaultDensity.spacing.s3) * 2,
            least = theme.defaultDensity.hitTarget.dp,
            place = { place },
            chip = {
                if (chosen >= 0) Chip(disabled || props.options[chosen].disabled == true)
            },
        ) {
            for (option in props.options) {
                key(option.value) {
                    Segment(option, option.value == current, disabled || option.disabled == true, size, metrics) {
                        if (option.value != current) {
                            own = option.value
                            props.onChange?.invoke(option.value)
                        }
                    }
                }
            }
        }
    }

    /**
     * The chosen segment's chip, half a `space-2` inside the segment on every
     * side, without the shadow when the segment is disabled.
     */
    @Composable
    private fun Chip(disabled: Boolean) {
        val theme = PM.theme
        val shape = theme.rounded(theme.radius.sm)
        Box(
            Modifier
                .padding(theme.defaultDensity.spacing.s2 / 2)
                .pmShadow(if (disabled) PMShadow(emptyList()) else theme.shadows.control, shape)
                .background(theme.colors.bgRaised.color, shape),
        )
    }

    /**
     * The track's columns, as the recipe lays them out. With room, each is as
     * wide as the widest segment wants at the size's padding, and they are
     * equal. Offered less (`viewport`), the side padding gives way: a column
     * is never narrower than its own segment at the least padding, which is
     * the size's padding less `give`, so a long label's column keeps that
     * width and the other columns share what is left equally. Where even the
     * least widths do not fit, each column is its least width and the track
     * pans. No column is narrower than `least`, the hit target. The track is
     * as tall as the size's control height, or the tallest segment's content
     * when its text is taller. The chip is under the segments at `place`
     * columns from the start, between two columns' places and widths while
     * it slides.
     */
    @Composable
    private fun Segments(
        modifier: Modifier,
        viewport: () -> Int,
        columns: MutableList<IntRange>,
        give: Dp,
        least: Dp,
        place: () -> Float,
        chip: @Composable () -> Unit,
        content: @Composable () -> Unit,
    ) {
        Layout(listOf(chip, content), modifier) { (chips, measurables), constraints ->
            val floor = least.roundToPx()
            val spare = give.roundToPx()
            val leasts = measurables.map { max(floor, it.maxIntrinsicWidth(Constraints.Infinity)) }
            val widths = PMSegmentColumns.widths(leasts, (leasts.maxOrNull() ?: 0) + spare, viewport())
            // A parent that asks what width the track wants offers no height to fill, so the
            // track is the tallest segment's content, never less than the size's height.
            val tallest = measurables.indices.maxOfOrNull { measurables[it].minIntrinsicHeight(widths[it]) } ?: 0
            val height = max(constraints.minHeight, tallest).coerceAtMost(constraints.maxHeight)
            val placeables = measurables.indices.map { measurables[it].measure(Constraints.fixed(widths[it], height)) }
            val starts = widths.runningFold(0) { x, width -> x + width }
            columns.clear()
            widths.indices.mapTo(columns) { starts[it]..starts[it + 1] }
            layout(starts.last(), height) {
                if (widths.isNotEmpty()) {
                    val at = place().coerceIn(0f, (widths.size - 1).toFloat())
                    val from = floor(at).toInt()
                    val to = min(from + 1, widths.size - 1)
                    val t = at - from
                    val x = starts[from] + (starts[to] - starts[from]) * t
                    val width = widths[from] + (widths[to] - widths[from]) * t
                    chips.forEach { it.measure(Constraints.fixed(width.roundToInt(), height)).placeRelative(x.roundToInt(), 0) }
                }
                placeables.forEachIndexed { index, placeable -> placeable.placeRelative(starts[index], 0) }
            }
        }
    }

    /** One segment: the chip under the chosen one, the icon and the label. */
    @Composable
    private fun Segment(
        option: PMSegmentedControlOption,
        checked: Boolean,
        disabled: Boolean,
        size: PMControlSize,
        metrics: PMControlMetrics,
        choose: () -> Unit,
    ) {
        val theme = PM.theme
        val colors = theme.colors
        val motion = theme.defaultMotion
        val interaction = remember { MutableInteractionSource() }
        val hovered by interaction.collectIsHoveredAsState()
        val focused by interaction.collectIsFocusedAsState()
        // The pointer's text change eases; the chosen segment's text changes at once.
        val pointed by animateColorAsState(
            (if (hovered) colors.textPrimary else colors.textSecondary).color,
            motion.easing.standard.tween(motion.duration.control),
            label = "text",
        )
        val text = when {
            disabled -> colors.textDisabled.color
            checked -> colors.textPrimary.color
            else -> pointed
        }
        // The press sits where the chip does, half a `space-2` inside the segment.
        val inset = theme.defaultDensity.spacing.s2 / 2
        val chip = theme.rounded(theme.radius.sm)

        Box(
            Modifier
                // Before the clearing semantics, which drop what the modifiers
                // after them add: the selection gives the segment its role, its
                // selected state, its action and its disabled state.
                .selectable(
                    selected = checked,
                    interactionSource = interaction,
                    indication = null,
                    enabled = !disabled,
                    role = Role.RadioButton,
                    onClick = choose,
                )
                .clearAndSetSemantics { contentDescription = option.label }
                .pmFocusRing(focused && !disabled, theme.radius.sm.dp),
            contentAlignment = Alignment.Center,
        ) {
            if (!checked && !disabled) {
                PMPressLayer(interaction, colors.bgRaised.color, Modifier.matchParentSize().padding(inset).clip(chip))
            }
            // The least side padding; the track adds the rest of the size's padding
            // as the column's spare width when it has room.
            Row(
                Modifier.padding(horizontal = theme.defaultDensity.spacing.s3),
                horizontalArrangement = Arrangement.spacedBy(metrics.gap),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                option.icon?.let { PMIconView(it, size, tint = text) }
                Text(
                    text = option.label,
                    style = metrics.label.textStyle,
                    color = text,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
    }
}

/** The widths of SegmentedControl's columns, apart from Compose so a test reads them. */
internal object PMSegmentColumns {
    /**
     * Each column's width: all of them `natural` when that many fit
     * `viewport`; else each at least its own `leasts` entry, the columns
     * above an equal share keeping their least and the rest sharing what is
     * left; else each its least, wider than the viewport, which pans.
     */
    fun widths(leasts: List<Int>, natural: Int, viewport: Int): List<Int> {
        val count = leasts.size
        if (count == 0) return emptyList()
        if (viewport == Constraints.Infinity || natural.toLong() * count <= viewport) return List(count) { natural }
        if (leasts.sum() >= viewport) return leasts
        val kept = BooleanArray(count)
        while (true) {
            val rest = viewport - leasts.indices.filter { kept[it] }.sumOf { leasts[it] }
            val sharing = count - kept.count { it }
            val share = rest / sharing
            val more = leasts.indices.filter { !kept[it] && leasts[it] > share }
            if (more.isEmpty()) {
                var left = rest - share * sharing
                return leasts.indices.map { index ->
                    when {
                        kept[index] -> leasts[index]
                        left > 0 -> { left -= 1; share + 1 }
                        else -> share
                    }
                }
            }
            more.forEach { kept[it] = true }
        }
    }
}

/** SegmentedControl's states, from the spec's States table. */
object SegmentedControlStates : PMStates {
    override val member = "SegmentedControl"

    private val scope = listOf(
        PMSegmentedControlOption(value = "open", label = "Open"),
        PMSegmentedControlOption(value = "pending", label = "Pending"),
        PMSegmentedControlOption(value = "closed", label = "Closed"),
    )

    private val appearance = listOf(
        PMSegmentedControlOption(value = "light", label = "Light", icon = PMIconRole.ModeLight),
        PMSegmentedControlOption(value = "dark", label = "Dark", icon = PMIconRole.ModeDark),
        PMSegmentedControlOption(value = "system", label = "System", icon = PMIconRole.ModeSystem),
    )

    private val closedLater = scope.map { if (it.value == "closed") it.copy(disabled = true) else it }

    override val entries: List<PMStateEntry>
        get() = listOf(
            PMStateEntry(
                "three options — the first chosen, never empty",
                expect = mapOf("checked" to "open", "size" to "md", "label" to "Queue"),
            ) { PMSegmentedControl(label = "Queue", options = scope) },
            PMStateEntry("with icons", expect = mapOf("checked" to "dark", "label" to "Appearance")) {
                PMSegmentedControl(defaultValue = "dark", label = "Appearance", options = appearance)
            },
            PMStateEntry("disabled option", expect = mapOf("checked" to "open")) {
                PMSegmentedControl(label = "Queue", options = closedLater)
            },
            PMStateEntry("sm", expect = mapOf("size" to "sm", "checked" to "open")) {
                PMSegmentedControl(label = "Queue", options = scope, size = PMSegmentedControlSize.Sm)
            },
            PMStateEntry("controlled — the value follows the prop", expect = mapOf("checked" to "pending")) {
                PMSegmentedControl(label = "Queue", onChange = {}, options = scope, value = "pending")
            },
            PMStateEntry(
                "the whole group disabled — the chosen chip stays, without its shadow",
                expect = mapOf("disabled" to "true", "checked" to "pending"),
            ) { PMSegmentedControl(defaultValue = "pending", disabled = true, label = "Queue", options = scope) },
        )
}
