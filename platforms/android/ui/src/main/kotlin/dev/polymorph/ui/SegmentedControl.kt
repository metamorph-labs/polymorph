// SegmentedControl (`design/components/segmented-control.md`): a joined row
// of segments that always holds one value, the control a toolbar or a filter
// row sets data with. The track is the size's control height on `bg.subtle` at
// the control radius, taller when a larger font scale makes its labels taller,
// as Material's segmented buttons grow, and the segments divide it equally, the
// widest label setting their width. A segment is its icon and its label at the size's type
// step, padding and gap, in `text.secondary`, `text.primary` under the
// pointer; the chosen one is a raised chip, `bg.surface` with the control
// shadow and `radius.sm`, inset half `space-2` on every side, its text
// `text.primary`. The chip is the selection's second channel, so no accent is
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

        Segments(
            Modifier
                .pmMember("SegmentedControl", attributes)
                .pmChoiceGroup(name = props.label, error = null, single = true)
                .pmHitTarget()
                // The size's control height at least, and taller when the label's text is: a
                // larger font scale grows the track as Material's segmented buttons grow.
                .heightIn(min = metrics.height)
                .background(theme.colors.bgSubtle.color, theme.rounded(theme.radius.control)),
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
                .background(theme.colors.bgSurface.color, shape),
        )
    }

    /**
     * The track's equal columns: each as wide as the widest segment wants, or
     * an equal share of the width offered when that is less, and as tall as
     * the track: the size's control height, or the tallest segment's content
     * when its text is taller. The chip is one column wide, under the
     * segments, at `place` columns from the start.
     */
    @Composable
    private fun Segments(
        modifier: Modifier,
        place: () -> Float,
        chip: @Composable () -> Unit,
        content: @Composable () -> Unit,
    ) {
        Layout(listOf(chip, content), modifier) { (chips, measurables), constraints ->
            val count = measurables.size
            val widest = measurables.maxOfOrNull { it.maxIntrinsicWidth(Constraints.Infinity) } ?: 0
            val each = if (constraints.hasBoundedWidth && count > 0) min(widest, constraints.maxWidth / count) else widest
            // A parent that asks what width the track wants offers no height to fill, so the
            // track is the tallest segment's content, never less than the size's height.
            val tallest = measurables.maxOfOrNull { it.minIntrinsicHeight(each) } ?: 0
            val height = max(constraints.minHeight, tallest).coerceAtMost(constraints.maxHeight)
            val placeables = measurables.map { it.measure(Constraints.fixed(each, height)) }
            val chipPlaceables = chips.map { it.measure(Constraints.fixed(each, height)) }
            layout(each * count, height) {
                chipPlaceables.forEach { it.placeRelative((place() * each).roundToInt(), 0) }
                placeables.forEachIndexed { index, placeable -> placeable.placeRelative(index * each, 0) }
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
                PMPressLayer(interaction, colors.bgSurface.color, Modifier.matchParentSize().padding(inset).clip(chip))
            }
            Row(
                Modifier.padding(horizontal = metrics.padding),
                horizontalArrangement = Arrangement.spacedBy(metrics.gap),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                option.icon?.let { PMIconView(it, size, tint = text) }
                Text(
                    text = option.label,
                    style = metrics.text.textStyle,
                    color = text,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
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
