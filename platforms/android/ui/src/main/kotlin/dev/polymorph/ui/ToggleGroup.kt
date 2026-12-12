// ToggleGroup (`design/components/toggle-group.md`): a row of chips, any
// number of which may be on at once, applied at once: filter chips over a
// list, the days a schedule repeats on. Each chip is a filter chip as Material
// has it: a checkbox to TalkBack, named by its label, checked while it is on,
// with its click as the toggle. The chips wrap onto further lines in a flow
// row, `space-3` apart both ways; a chip is never wider than the row, and a
// label longer than that ends in an ellipsis.
//
// A chip is the control height of `sm` or `md`, at the control radius, with a
// hairline of `border.field` on no fill and its label in `text.primary` at the
// size's type step and the system's label weight (`theme.labelWeight`). The
// pointer over a chip that is off washes it in
// `bg.subtle` behind `border.strong`; a chip that is on is `accent.subtle`
// behind `accent.bg`, with the `confirm` check in `accent.text` in its glyph
// lane, in place of the option's icon, so on is never colour alone. Under a
// system that fills a chip that is on solid (`theme.chipOn`), it is `accent.bg`
// behind `accent.bg`, its label and check in `accent.contrast`, as a solid
// Button is drawn; the check stays. A chip
// with no glyph pads half the lane on each side, so it is the same width on and
// off and the row never reflows when a chip is pressed, where Material's chip
// grows by its check. A disabled chip is `text.disabled` inside
// `border.subtle`; one that is on keeps its check in `text.disabled` on
// `bg.subtle`. The check fades in over the control duration each time it is
// drawn and goes at once. A press on a chip that is off is a ripple of
// `bg.subtle` from the touch point, and every press takes the press feedback;
// keyboard focus draws the focus ring inside the chip's edge.
//
// `value` with `onChange` is the controlled pair; without it the group keeps
// its own, from `defaultValue`. `onChange` reports the values that are on in
// the options' order, and none is an answer. Each chip is its own focus stop,
// as the spec's tab stops are; the group is named by `label`. Each chip
// reserves the hit target in the layout, as Button does. `name` has no Compose
// counterpart.

package dev.polymorph.ui

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.ExitTransition
import androidx.compose.animation.core.MutableTransitionState
import androidx.compose.animation.fadeIn
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.selection.toggleable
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.toggleableState
import androidx.compose.ui.state.ToggleableState
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp

object PMToggleGroup : PMToggleGroupRendering {
    @Composable
    override fun Render(props: PMToggleGroupProps) {
        val space = PM.theme.defaultDensity.spacing
        val size = if (props.size == PMToggleGroupSize.Sm) PMControlSize.Sm else PMControlSize.Md
        val values = props.options.map { it.value }
        var own by remember { mutableStateOf(props.defaultValue ?: emptyList()) }
        val current = PMChoices.ordered(values, props.value ?: own)
        val disabled = (props.disabled ?: false) || !LocalPMEnabled.current
        val attributes = buildMap {
            put("size", size.value)
            put("on", current.joinToString(","))
            if (disabled) put("disabled", "true")
        }

        FlowRow(
            Modifier
                .pmMember("ToggleGroup", attributes)
                .pmChoiceGroup(name = props.label, error = null, single = false),
            horizontalArrangement = Arrangement.spacedBy(space.s3),
            verticalArrangement = Arrangement.spacedBy(space.s3),
            itemVerticalAlignment = Alignment.CenterVertically,
        ) {
            for (option in props.options) {
                key(option.value) {
                    Chip(option, option.value in current, disabled || option.disabled == true, size) { on ->
                        val updated = PMChoices.toggled(values, current, option.value, on)
                        own = updated
                        props.onChange?.invoke(updated)
                    }
                }
            }
        }
    }

    /** One chip: its box by state, the glyph lane, and the label on one line. */
    @Composable
    private fun Chip(
        option: PMToggleGroupOption,
        on: Boolean,
        disabled: Boolean,
        size: PMControlSize,
        toggle: (Boolean) -> Unit,
    ) {
        val theme = PM.theme
        val colors = theme.colors
        val metrics = PMControlMetrics(size, theme)
        val interaction = remember { MutableInteractionSource() }
        val hovered by interaction.collectIsHoveredAsState()
        val pressed by interaction.collectIsPressedAsState()
        val focused by interaction.collectIsFocusedAsState()
        val shape = theme.rounded(theme.radius.control)
        // A chip that is on, filled with the accent under a system that fills it solid
        // (`theme.chipOn`). A disabled chip keeps the disabled rules.
        val solid = on && !disabled && theme.chipOn == "solid"
        val fill = when {
            disabled -> if (on) colors.bgSubtle else null
            on -> if (solid) colors.accentBg else colors.accentSubtle
            hovered -> colors.bgSubtle
            else -> null
        }
        val border = when {
            disabled -> colors.borderSubtle
            on -> colors.accentBg
            hovered || pressed -> colors.borderStrong
            else -> colors.borderField
        }
        val text = when {
            disabled -> colors.textDisabled
            solid -> colors.accentContrast
            else -> colors.textPrimary
        }.color
        // The check: the accent's text colour, or its contrast colour on a solid chip.
        val check = when {
            disabled -> colors.textDisabled
            solid -> colors.accentContrast
            else -> colors.accentText
        }.color
        val glyph = if (on) PMIconRole.Confirm else option.icon
        val icon = when (size) {
            PMControlSize.Sm -> theme.icon.sm.size
            PMControlSize.Md -> theme.icon.md.size
            PMControlSize.Lg -> theme.icon.lg.size
        }.dp
        // Half the glyph lane, on each side of a chip that draws no glyph.
        val halfLane = (icon + metrics.gap) / 2
        val attributes = buildMap {
            put("part", "toggle")
            put("state", if (on) "on" else "off")
            if (disabled) put("disabled", "true")
        }

        Box(
            Modifier
                .pmMember("ToggleGroup", attributes)
                // Before the clearing semantics, which drop what the modifiers after them add:
                // the toggle gives the chip its click and its disabled state.
                .toggleable(
                    value = on,
                    interactionSource = interaction,
                    indication = null,
                    enabled = !disabled,
                    role = Role.Checkbox,
                    onValueChange = toggle,
                )
                .clearAndSetSemantics {
                    contentDescription = option.label
                    role = Role.Checkbox
                    toggleableState = ToggleableState(on)
                }
                .pmHitTarget()
                .pmPressFeedback(pressed && !disabled)
                .pmFocusRing(focused && !disabled, theme.radius.control.dp)
                .clip(shape)
                .background(fill?.color ?: Color.Transparent)
                .border(PMGeometry.hairline, border.color, shape)
                .heightIn(min = metrics.height),
            contentAlignment = Alignment.Center,
        ) {
            if (!disabled && !on) PMPressLayer(interaction, colors.bgSubtle.color, Modifier.matchParentSize())
            Row(
                Modifier.padding(horizontal = metrics.padding + if (glyph == null) halfLane else 0.dp),
                horizontalArrangement = Arrangement.spacedBy(metrics.gap),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                if (on) {
                    Check(size, check)
                } else if (glyph != null) {
                    PMIconView(glyph, size, tint = text)
                }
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

    /** The on state's check, which fades in each time it is drawn and goes at once. */
    @Composable
    private fun Check(size: PMControlSize, tint: Color) {
        val motion = PM.theme.defaultMotion
        val shown = remember { MutableTransitionState(false).apply { targetState = true } }
        AnimatedVisibility(
            visibleState = shown,
            enter = fadeIn(motion.easing.enter.tween(motion.duration.control)),
            exit = ExitTransition.None,
        ) {
            PMIconView(PMIconRole.Confirm, size, tint = tint)
        }
    }
}

/** ToggleGroup's states, from the spec's States table. */
object ToggleGroupStates : PMStates {
    override val member = "ToggleGroup"

    private const val filter = "Filter tickets"

    private val tickets = listOf(
        PMToggleGroupOption(value = "open", label = "Open"),
        PMToggleGroupOption(value = "mine", label = "Mine"),
        PMToggleGroupOption(value = "overdue", label = "Overdue"),
    )

    private val channels = listOf(
        PMToggleGroupOption(value = "email", label = "Email", icon = PMIconRole.Mail),
        PMToggleGroupOption(value = "comments", label = "Comments", icon = PMIconRole.Comment),
        PMToggleGroupOption(value = "push", label = "Push", icon = PMIconRole.Notification),
    )

    private val days = listOf(
        PMToggleGroupOption(value = "mon", label = "Mon"),
        PMToggleGroupOption(value = "tue", label = "Tue"),
        PMToggleGroupOption(value = "wed", label = "Wed"),
        PMToggleGroupOption(value = "thu", label = "Thu"),
        PMToggleGroupOption(value = "fri", label = "Fri"),
        PMToggleGroupOption(value = "sat", label = "Sat"),
        PMToggleGroupOption(value = "sun", label = "Sun"),
    )

    private val long = listOf(
        PMToggleGroupOption(
            value = "awaiting",
            label = "Awaiting a reply from the customer for longer than the agreed response time",
        ),
        PMToggleGroupOption(value = "open", label = "Open"),
    )

    private val overdueOff = listOf(
        tickets[0],
        tickets[1],
        PMToggleGroupOption(value = "overdue", label = "Overdue", disabled = true),
    )

    override val entries: List<PMStateEntry>
        get() = listOf(
            PMStateEntry(
                "none pressed — no filter is an answer",
                expect = mapOf(
                    "size" to "md",
                    "on" to "",
                    "label" to filter,
                    "contains" to "ToggleGroup[part=toggle state=off]",
                ),
            ) { PMToggleGroup(label = filter, options = tickets) },
            PMStateEntry(
                "two pressed",
                expect = mapOf("on" to "open,overdue", "contains" to "ToggleGroup[part=toggle state=on]"),
            ) { PMToggleGroup(defaultValue = listOf("overdue", "open"), label = filter, options = tickets) },
            PMStateEntry("with icons — the check takes the icon’s place", expect = mapOf("on" to "comments")) {
                PMToggleGroup(defaultValue = listOf("comments"), label = "Notify by", options = channels)
            },
            PMStateEntry("days of the week — the chips wrap", expect = mapOf("on" to "mon,tue,wed,thu,fri")) {
                PMToggleGroup(defaultValue = listOf("mon", "tue", "wed", "thu", "fri"), label = "Repeat on", options = days)
            },
            PMStateEntry("a long label ends in an ellipsis", expect = mapOf("on" to "")) {
                PMToggleGroup(label = filter, options = long)
            },
            PMStateEntry(
                "one option disabled",
                expect = mapOf("contains" to "ToggleGroup[part=toggle state=off disabled=true]"),
            ) { PMToggleGroup(label = filter, options = overdueOff) },
            PMStateEntry(
                "disabled",
                expect = mapOf(
                    "disabled" to "true",
                    "on" to "open",
                    "contains" to "ToggleGroup[part=toggle state=on disabled=true]",
                ),
            ) { PMToggleGroup(defaultValue = listOf("open"), disabled = true, label = filter, options = tickets) },
            PMStateEntry("sm", expect = mapOf("size" to "sm")) {
                PMToggleGroup(defaultValue = listOf("mine"), label = filter, options = tickets, size = PMToggleGroupSize.Sm)
            },
            PMStateEntry("controlled — the pressed chips follow the prop", expect = mapOf("on" to "mine")) {
                PMToggleGroup(label = filter, onChange = {}, options = tickets, value = listOf("mine"))
            },
        )
}
