// Toolbar (`design/components/toolbar.md`): a labelled row of commands that
// act on one thing on the screen, as an app bar's actions draw on Android.
// Each command is Button's ghost cell at the toolbar's size, `ghost/danger`
// for a command that destroys something; a command with an icon draws its icon
// alone and is named by its label, and a command with `pressed` latches, its
// toggle state on while it is pressed, as Button's toggle does. A separator is
// a seat `space-2` wide on each side of a vertical hairline of `border.subtle`,
// the icon's height, between two groups.
//
// The row never wraps and never widens its container. It shows the commands
// that fit, in order, and the rest go into the overflow menu at its end behind
// Button's icon-only `overflow`, named by `overflowLabel` ("More"): Menu's
// dropdown anchored at the button's end edge, as an app bar's overflow drops
// down at every width. The row measures its commands as it lays them out, so
// a person never sees a command it cannot hold, and a narrower window or a
// larger font measures again. The cut never leaves a separator at the end of
// the row, and the menu starts with no separator. In the menu a command is an
// entry with its icon and its tone, a toggle a checkbox entry checked while it
// is pressed, and a separator Menu's separator; a press runs the command's
// `onSelect` in both places. A command past the cut is not placed and is
// silent to accessibility, so TalkBack reads it once, in the menu.
//
// The row is one group named by `label`, and each command its own focus stop,
// as an app bar's actions are; the web's one tab stop with arrow keys is the
// browser's toolbar pattern, which Android's toolbars have not. Each command
// reserves the hit target, as Button does. In a right-to-left layout the row
// starts at the right and the overflow is at its left.

package dev.polymorph.ui

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.IntrinsicMeasurable
import androidx.compose.ui.layout.IntrinsicMeasureScope
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasurePolicy
import androidx.compose.ui.layout.MeasureResult
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

object PMToolbar : PMToolbarRendering {
    @Composable
    override fun Render(props: PMToolbarProps) {
        val theme = PM.theme
        val space = theme.defaultDensity.spacing
        val size = if (props.size == PMToolbarSize.Sm) PMControlSize.Sm else PMControlSize.Md
        val icon = when (size) {
            PMControlSize.Sm -> theme.icon.sm.size
            PMControlSize.Md -> theme.icon.md.size
            PMControlSize.Lg -> theme.icon.lg.size
        }.dp
        val items = props.items
        // How many items the row holds, which its measure decides; the rest are in the menu.
        var kept by remember(items.size) { mutableIntStateOf(items.size) }
        val rest = items.drop(kept)
        val entries = entries(rest)
        val attributes = buildMap {
            put("size", size.value)
            if (rest.any { it is PMToolbarItem.Item }) put("more", "true")
        }

        Layout(
            content = {
                items.forEachIndexed { index, item ->
                    // A seat past the cut is not placed, and silent, so nothing is read twice.
                    val seat = if (index < kept) Modifier else Modifier.clearAndSetSemantics {}
                    when (item) {
                        is PMToolbarItem.Item -> key(item.value.id) {
                            val command = item.value
                            Box(seat) {
                                PMButton(
                                    label = command.label,
                                    appearance = if (command.tone == PMToolbarCommandTone.Danger) {
                                        PMButtonAppearance.GhostDanger
                                    } else {
                                        PMButtonAppearance.GhostNeutral
                                    },
                                    size = size,
                                    icon = command.icon,
                                    iconOnly = command.icon != null,
                                    disabled = command.disabled,
                                    onClick = command.onSelect,
                                    pressed = command.pressed,
                                )
                            }
                        }
                        PMToolbarItem.Separator -> Box(seat.padding(horizontal = space.s2)) {
                            PMRule(theme.colors.borderSubtle, Modifier.height(icon), vertical = true)
                        }
                    }
                }
                Box(if (entries.isEmpty()) Modifier.clearAndSetSemantics {} else Modifier) {
                    PMMenu(
                        trigger = {
                            PMButton(
                                label = props.overflowLabel ?: PMSpecDefault.strings.toolbarMore,
                                appearance = PMButtonAppearance.GhostNeutral,
                                size = size,
                                icon = PMIconRole.Overflow,
                                iconOnly = true,
                            )
                        },
                        items = entries,
                        align = PMMenuAlign.End,
                        presentation = PMMenuPresentation.Popover,
                    )
                }
            },
            modifier = Modifier
                .pmMember("Toolbar", attributes)
                .semantics {
                    contentDescription = props.label
                    isTraversalGroup = true
                },
            measurePolicy = remember(items) {
                Fit(items.map { it is PMToolbarItem.Item }, space.s1) { kept = it }
            },
        )
    }

    /**
     * The items past the cut as Menu's entries, in order, without a separator
     * first: a command with its icon and tone, a toggle as a checkbox entry.
     */
    private fun entries(items: List<PMToolbarItem>): List<PMMenuEntry> = items.map { item ->
        when (item) {
            PMToolbarItem.Separator -> PMMenuEntry.Separator
            is PMToolbarItem.Item -> {
                val command = item.value
                val pressed = command.pressed
                if (pressed != null) {
                    PMMenuEntry.Checkbox(
                        PMMenuCheckboxEntry(
                            label = command.label,
                            checked = pressed,
                            onCheckedChange = { command.onSelect() },
                            disabled = command.disabled,
                        ),
                    )
                } else {
                    PMMenuEntry.Item(
                        PMMenuItemEntry(
                            label = command.label,
                            icon = command.icon,
                            tone = if (command.tone == PMToolbarCommandTone.Danger) {
                                PMMenuItemEntryTone.Danger
                            } else {
                                PMMenuItemEntryTone.Neutral
                            },
                            disabled = command.disabled,
                            onSelect = command.onSelect,
                        ),
                    )
                }
            }
        }
    }.dropWhile { it == PMMenuEntry.Separator }

    /**
     * The row's measure: every seat at its own width, `gap` apart. When they
     * all fit, every one is placed; otherwise the most that fit before the
     * more control, less a separator that would end the row, then the more
     * control. `commands` says which seats are commands. The count kept is
     * reported to `cut` from the measure, never from an intrinsic query.
     */
    private class Fit(
        private val commands: List<Boolean>,
        private val gap: Dp,
        private val cut: (Int) -> Unit,
    ) : MeasurePolicy {
        override fun MeasureScope.measure(measurables: List<Measurable>, constraints: Constraints): MeasureResult {
            val loose = Constraints(maxHeight = constraints.maxHeight)
            val seats = measurables.dropLast(1).map { it.measure(loose) }
            val more = measurables.last().measure(loose)
            val between = gap.roundToPx()
            val all = seats.sumOf { it.width } + between * (seats.size - 1).coerceAtLeast(0)
            val kept = if (!constraints.hasBoundedWidth || all <= constraints.maxWidth) {
                seats.size
            } else {
                var used = more.width
                var count = 0
                while (count < seats.size && used + between + seats[count].width <= constraints.maxWidth) {
                    used += between + seats[count].width
                    count++
                }
                count
            }
            cut(kept)
            // A separator never ends the row.
            var shown = kept
            while (shown > 0 && !commands[shown - 1]) shown--
            val placed = seats.take(shown) + if (kept < seats.size) listOf(more) else emptyList()
            val width = (placed.sumOf { it.width } + between * (placed.size - 1).coerceAtLeast(0))
                .coerceIn(constraints.minWidth, constraints.maxWidth)
            val height = (placed.maxOfOrNull { it.height } ?: 0).coerceIn(constraints.minHeight, constraints.maxHeight)
            return layout(width, height) {
                var x = 0
                for (placeable in placed) {
                    placeable.placeRelative(x, (height - placeable.height) / 2)
                    x += placeable.width + between
                }
            }
        }

        /** Every seat in a row: the width the row wants when nothing is cut. */
        override fun IntrinsicMeasureScope.maxIntrinsicWidth(measurables: List<IntrinsicMeasurable>, height: Int): Int {
            val seats = measurables.dropLast(1)
            return seats.sumOf { it.maxIntrinsicWidth(height) } + gap.roundToPx() * (seats.size - 1).coerceAtLeast(0)
        }

        /** The more control alone: the narrowest the row draws. */
        override fun IntrinsicMeasureScope.minIntrinsicWidth(measurables: List<IntrinsicMeasurable>, height: Int): Int =
            measurables.last().minIntrinsicWidth(height)

        override fun IntrinsicMeasureScope.minIntrinsicHeight(measurables: List<IntrinsicMeasurable>, width: Int): Int =
            measurables.maxOfOrNull { it.minIntrinsicHeight(Constraints.Infinity) } ?: 0

        override fun IntrinsicMeasureScope.maxIntrinsicHeight(measurables: List<IntrinsicMeasurable>, width: Int): Int =
            measurables.maxOfOrNull { it.maxIntrinsicHeight(Constraints.Infinity) } ?: 0
    }
}

/**
 * Toolbar's states, from the spec's States table. Each command reserves the
 * hit target, so the ten formatting commands are wider than a phone: the
 * overflowing entry is that row on the canvas, a phone's width, and the
 * toggles and `sm` are drawn in a tablet's width, where they fit.
 */
object ToolbarStates : PMStates {
    override val member = "Toolbar"

    private val commands = listOf(
        PMToolbarItem.Item(PMToolbarCommand(id = "reply", label = "Reply", onSelect = {})),
        PMToolbarItem.Item(PMToolbarCommand(id = "assign", label = "Assign", onSelect = {})),
        PMToolbarItem.Separator,
        PMToolbarItem.Item(PMToolbarCommand(id = "archive", label = "Archive", icon = PMIconRole.Archive, onSelect = {})),
        PMToolbarItem.Item(PMToolbarCommand(id = "pin", label = "Pin", icon = PMIconRole.Pinned, onSelect = {})),
        PMToolbarItem.Item(
            PMToolbarCommand(id = "delete", label = "Delete", icon = PMIconRole.Delete, tone = PMToolbarCommandTone.Danger, onSelect = {}),
        ),
    )

    private val toggles = listOf(
        PMToolbarItem.Item(PMToolbarCommand(id = "bold", label = "Bold", icon = PMIconRole.Bold, pressed = true, onSelect = {})),
        PMToolbarItem.Item(PMToolbarCommand(id = "italic", label = "Italic", icon = PMIconRole.Italic, pressed = false, onSelect = {})),
        PMToolbarItem.Item(
            PMToolbarCommand(id = "strike", label = "Strikethrough", icon = PMIconRole.Strikethrough, pressed = false, onSelect = {}),
        ),
        PMToolbarItem.Separator,
        PMToolbarItem.Item(
            PMToolbarCommand(id = "bullets", label = "Bulleted list", icon = PMIconRole.ListBulleted, pressed = false, onSelect = {}),
        ),
        PMToolbarItem.Item(
            PMToolbarCommand(id = "numbers", label = "Numbered list", icon = PMIconRole.ListNumbered, pressed = false, onSelect = {}),
        ),
        PMToolbarItem.Item(PMToolbarCommand(id = "quote", label = "Quote", icon = PMIconRole.Quote, pressed = false, onSelect = {})),
        PMToolbarItem.Separator,
        PMToolbarItem.Item(PMToolbarCommand(id = "link", label = "Link", icon = PMIconRole.Link, onSelect = {})),
        PMToolbarItem.Item(PMToolbarCommand(id = "comment", label = "Comment", icon = PMIconRole.Comment, onSelect = {})),
    )

    private val history = listOf(
        PMToolbarItem.Item(PMToolbarCommand(id = "undo", label = "Undo", icon = PMIconRole.Undo, disabled = true, onSelect = {})),
        PMToolbarItem.Item(PMToolbarCommand(id = "redo", label = "Redo", icon = PMIconRole.Redo, onSelect = {})),
        PMToolbarItem.Separator,
        PMToolbarItem.Item(PMToolbarCommand(id = "bold", label = "Bold", icon = PMIconRole.Bold, pressed = false, onSelect = {})),
        PMToolbarItem.Item(PMToolbarCommand(id = "italic", label = "Italic", icon = PMIconRole.Italic, pressed = false, onSelect = {})),
    )

    override val entries: List<PMStateEntry>
        get() = listOf(
            PMStateEntry(
                "commands — words and icons, a separator between two groups",
                expect = mapOf(
                    "size" to "md",
                    "more" to "",
                    "label" to "Message",
                    "contains" to "Button[variant=ghost tone=danger icon-only=true]",
                ),
            ) { PMToolbar(items = commands, label = "Message") },
            PMStateEntry(
                "toggles — pressed and not pressed",
                expect = mapOf("label" to "Formatting", "more" to "", "contains" to "Button[state=on],Button[state=off]"),
            ) { PMFixtureWidth(PMGeometry.compactWidth) { PMToolbar(items = toggles, label = "Formatting") } },
            PMStateEntry("a disabled command — passed over", expect = mapOf("contains" to "Button[disabled=true]")) {
                PMToolbar(items = history, label = "Formatting")
            },
            PMStateEntry("sm", expect = mapOf("size" to "sm", "more" to "")) {
                PMFixtureWidth(PMGeometry.compactWidth) { PMToolbar(items = toggles, label = "Formatting", size = PMToolbarSize.Sm) }
            },
            PMStateEntry(
                "overflowing — the commands that do not fit are in the more menu",
                expect = mapOf("more" to "true", "contains" to "Menu[state=closed align=end]"),
            ) { PMToolbar(items = toggles, label = "Formatting") },
        )
}
