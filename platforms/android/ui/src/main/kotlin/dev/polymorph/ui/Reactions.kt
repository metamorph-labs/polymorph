// Reactions (`design/components/reactions.md`): the reactions under a message
// or a comment. A wrapping row of toggle chips, one pill per emoji with how
// many reacted, the reader's own pressed, and at its end the add Button, which
// opens an EmojiPicker in a Popover: a bottom sheet on a phone, anchored on a
// wider window. The app keeps the counts: a press on a pill calls `onToggle`
// with its emoji, and a choice in the picker closes it and calls `onToggle`
// unless the reader already reacted with that emoji, so the picker adds and
// never takes away. A reaction whose count is not above zero is not drawn, and
// only the first of two with one emoji is.
//
// A pill is the recipe's: the emoji at `text.md` and its count in `text.sm`
// with tabular figures, `space-2` apart, `space-3` across, the small control
// height tall, on `bg.subtle` in `text.secondary` at `radius.pill`. The
// reader's own takes `accent.subtle`, `accent.text` and an `accent.bg`
// hairline, so it differs by an edge as well as by colour. Under a system that
// fills a chip that is on solid (`theme.chipOn`), the reader's own is
// `accent.bg` with its count in `accent.contrast`, a hairline of
// `accent.contrast` inside its `accent.bg` edge, `accent.bg.hover` under a
// pointer and a ripple of `accent.bg.active`; a disabled one keeps the wash.
// Under a pointer a
// pill draws a `border.strong` hairline, or a reacted one deepens to
// `accent.subtle.hover`; a press is a ripple of `accent.subtle.active`; each
// colour change takes the control duration. A disabled pill's count is
// `text.disabled` and its emoji grey at `PMRecipe.reactionsEmojiDisabledOpacity`,
// a reacted one keeping its edge. Each pill and the add Button take the hit
// target's height in the row, so the lines of a wrapped row are a hit target
// apart and the pills `space-2` apart along a line. Keyboard focus draws the
// focus ring inside the pill's edge.
//
// The row is a group named by `label`. A pill is a button with a toggleable
// state, on where the reader reacted, named by `messages.reaction` ("3 people
// reacted with 👍, including you"); a press first commits the field being
// edited (`PMEditing`), as Button's does. Touch has no hover, so who reacted
// (`messages.names`, "Ana, Ben, and 3 others") shows in Material's plain
// tooltip, which a long press on the pill opens, as a pointer over it does.
// The pill takes the long press itself: the tooltip's own anchor would publish
// a second node over the pill with an action and no name. Without `onToggle`
// the row is shown: each pill is an image named by its sentence, there is no
// add Button, and a row with nothing to show draws nothing. `disabled`
// disables every pill and the add Button, and a disabled pill opens no
// tooltip.

package dev.polymorph.ui

import androidx.compose.animation.animateColorAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.hoverable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.PlainTooltip
import androidx.compose.material3.Text
import androidx.compose.material3.TooltipAnchorPosition
import androidx.compose.material3.TooltipBox
import androidx.compose.material3.TooltipDefaults
import androidx.compose.material3.rememberTooltipState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.ColorMatrix
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.drawOutline
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.inset
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.toggleableState
import androidx.compose.ui.state.ToggleableState
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.launch

object PMReactions : PMReactionsRendering {
    @Composable
    override fun Render(props: PMReactionsProps) {
        val theme = PM.theme
        val strings = PMSpecDefault.strings
        val interactive = props.onToggle != null
        val disabled = props.disabled ?: false
        val messages = props.messages
        val pills = pills(
            props.reactions,
            reaction = messages?.reaction ?: { emoji, count, reacted ->
                when {
                    reacted && count == 1.0 -> strings.reactionsYou(emoji)
                    reacted -> strings.reactionsIncludingYou(count, emoji)
                    else -> strings.reactionsPeople(count, emoji)
                }
            },
            names = messages?.names ?: { names, count ->
                val others = count - names.size
                listed(if (others > 0) names + strings.reactionsOthers(others) else names, strings)
            },
        )
        if (pills.isEmpty() && !interactive) return
        var open by remember { mutableStateOf(false) }
        val attributes = buildMap {
            put("pills", "${pills.size}")
            pills.firstOrNull { it.reacted }?.let { put("reacted", it.emoji) }
            if (!interactive) put("readonly", "true")
            if (disabled) put("disabled", "true")
        }

        FlowRow(
            Modifier
                .pmMember("Reactions", attributes)
                .semantics {
                    contentDescription = props.label
                    isTraversalGroup = true
                },
            horizontalArrangement = Arrangement.spacedBy(theme.defaultDensity.spacing.s2),
            itemVerticalAlignment = Alignment.CenterVertically,
        ) {
            for (pill in pills) {
                if (interactive) {
                    Pressable(pill, disabled) {
                        PMEditing.commit()
                        props.onToggle(pill.emoji)
                    }
                } else {
                    Pill(
                        pill,
                        disabled = false,
                        hovered = false,
                        modifier = Modifier
                            .clearAndSetSemantics {
                                contentDescription = pill.name
                                role = Role.Image
                            }
                            .pmHitTarget(),
                    )
                }
            }
            if (interactive) {
                val name = messages?.add ?: strings.reactionsAdd
                val picker = messages?.let { words ->
                    PMEmojiPickerMessages(
                        categories = words.categories,
                        smileys = words.smileys,
                        people = words.people,
                        animals = words.animals,
                        food = words.food,
                        travel = words.travel,
                        activities = words.activities,
                        objects = words.objects,
                        symbols = words.symbols,
                    )
                }
                PMPopover(
                    label = name,
                    open = open,
                    onOpenChange = { open = it },
                    trigger = {
                        PMButton(
                            label = name,
                            appearance = PMButtonAppearance.GhostNeutral,
                            size = PMControlSize.Sm,
                            icon = PMIconRole.Add,
                            iconOnly = true,
                            disabled = disabled,
                            expanded = open,
                        )
                    },
                ) {
                    PMEmojiPicker(
                        label = name,
                        messages = picker,
                        onSelect = { emoji ->
                            open = false
                            val reacted = props.reactions.any { it.emoji == emoji && it.reacted == true && it.count > 0 }
                            if (!reacted) props.onToggle(emoji)
                        },
                    )
                }
            }
        }
    }

    /** A pill that takes a press: a toggle, with who reacted in a tooltip a long press opens. */
    @OptIn(ExperimentalMaterial3Api::class)
    @Composable
    private fun Pressable(pill: PMReactionsPill, disabled: Boolean, press: () -> Unit) {
        val interaction = remember { MutableInteractionSource() }
        val hovered by interaction.collectIsHoveredAsState()
        val focused by interaction.collectIsFocusedAsState()
        val tip = pill.tip?.takeUnless { disabled }
        if (tip == null) {
            Pill(pill, disabled, hovered && !disabled, pressTarget(pill, interaction, disabled, press, null), interaction, focused)
        } else {
            PMMaterialTheme {
                val tooltip = rememberTooltipState()
                val scope = rememberCoroutineScope()
                LaunchedEffect(hovered) { if (hovered) tooltip.show() else tooltip.dismiss() }
                TooltipBox(
                    positionProvider = TooltipDefaults.rememberTooltipPositionProvider(TooltipAnchorPosition.Above),
                    tooltip = { PlainTooltip { Text(tip) } },
                    state = tooltip,
                    enableUserInput = false,
                ) {
                    val target = pressTarget(pill, interaction, disabled, press) { scope.launch { tooltip.show() } }
                    Pill(pill, disabled, hovered, target, interaction, focused)
                }
            }
        }
    }

    /**
     * A pressable pill's node: its press and its long press, its name, its
     * role and its state, over the hit target.
     */
    @Composable
    private fun pressTarget(
        pill: PMReactionsPill,
        interaction: MutableInteractionSource,
        disabled: Boolean,
        press: () -> Unit,
        long: (() -> Unit)?,
    ): Modifier = Modifier
        // Before the clearing semantics: the click gives the pill its
        // actions and its disabled state.
        .combinedClickable(
            interactionSource = interaction,
            indication = null,
            enabled = !disabled,
            onLongClick = long,
            onClick = press,
        )
        .hoverable(interaction, enabled = !disabled)
        .clearAndSetSemantics {
            contentDescription = pill.name
            role = Role.Button
            toggleableState = ToggleableState(pill.reacted)
        }
        .pmHitTarget()

    /** A pill's drawing: the emoji and its count on the fill of its state. */
    @Composable
    private fun Pill(
        pill: PMReactionsPill,
        disabled: Boolean,
        hovered: Boolean,
        modifier: Modifier,
        interaction: MutableInteractionSource? = null,
        focused: Boolean = false,
    ) {
        val theme = PM.theme
        val colors = theme.colors
        val space = theme.defaultDensity.spacing
        val motion = theme.defaultMotion
        val spec = motion.easing.standard.tween<Color>(motion.duration.control)
        val shape = theme.rounded(theme.radius.pill)
        // The reader's own reaction under a system that fills a chip that is on solid
        // (`theme.chipOn`): the accent and its own hover and press steps. A disabled one
        // keeps the wash.
        val solid = pill.reacted && !disabled && theme.chipOn == "solid"
        val fill by animateColorAsState(
            when {
                solid && hovered -> colors.accentBgHover
                solid -> colors.accentBg
                pill.reacted && hovered -> colors.accentSubtleHover
                pill.reacted -> colors.accentSubtle
                else -> colors.bgSubtle
            }.color,
            spec,
            label = "fill",
        )
        val edge by animateColorAsState(
            when {
                pill.reacted -> colors.accentBg.color
                hovered -> colors.borderStrong.color
                else -> Color.Transparent
            },
            spec,
            label = "edge",
        )
        val text = when {
            disabled -> colors.textDisabled
            solid -> colors.accentContrast
            pill.reacted -> colors.accentText
            else -> colors.textSecondary
        }.color
        Box(modifier, contentAlignment = Alignment.Center) {
            Box(
                Modifier
                    .pmFocusRing(focused, theme.radius.pill.dp, stateBorder = pill.reacted)
                    .clip(shape)
                    .background(fill)
                    .border(PMGeometry.hairline, edge, shape)
                    .then(if (solid) Modifier.innerEdge(colors.accentContrast.color, shape) else Modifier)
                    .heightIn(min = theme.defaultDensity.controlHeight.sm.dp),
                contentAlignment = Alignment.Center,
            ) {
                if (interaction != null && !disabled) {
                    PMPressLayer(
                        interaction,
                        (if (solid) colors.accentBgActive else colors.accentSubtleActive).color,
                        Modifier.matchParentSize(),
                    )
                }
                Row(
                    Modifier.padding(horizontal = space.s3),
                    horizontalArrangement = Arrangement.spacedBy(space.s2),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = pill.emoji,
                        style = theme.text.md.textStyle,
                        maxLines = 1,
                        modifier = Modifier.graphicsLayer {
                            alpha = if (disabled) PMRecipe.reactionsEmojiDisabledOpacity else 1f
                            colorFilter = if (disabled) grey else null
                        },
                    )
                    Text(text = figure(pill.count), style = theme.text.sm.textStyle.tabular(theme), color = text, maxLines = 1)
                }
            }
        }
    }

    /**
     * A hairline of `color` just inside the pill's own hairline edge, as the
     * recipe's inset shadow draws it: on the solid fill the accent edge does not
     * show, so the reader's own pill keeps an edge the others do not have.
     */
    private fun Modifier.innerEdge(color: Color, shape: Shape): Modifier = drawBehind {
        val line = PMGeometry.hairline.toPx()
        // The stroke is centred on its path, so the path lies half a line in past the edge's hairline.
        inset(line + line / 2) {
            drawOutline(shape.createOutline(size, layoutDirection, this), color, style = Stroke(line))
        }
    }

    /** The desaturation of a disabled pill's emoji. */
    private val grey = ColorFilter.colorMatrix(ColorMatrix().apply { setToSaturation(0f) })

    /** A count as the web writes it: Western digits with no grouping, and no point when it is whole. */
    internal fun figure(count: Double): String = if (count % 1.0 == 0.0) count.toLong().toString() else count.toString()

    /** "A", "A and B", "A, B, and C": the names in the spec's English list. */
    private fun listed(items: List<String>, strings: PMStrings): String = when (items.size) {
        0 -> ""
        1 -> items[0]
        2 -> strings.reactionsNamesPair(items[0], items[1])
        else -> strings.reactionsNamesList(items.dropLast(1).joinToString(", "), items.last())
    }

    /** The pills drawn, in the app's order, with their names and tips. */
    private fun pills(
        reactions: List<PMReaction>,
        reaction: (String, Double, Boolean) -> String,
        names: (List<String>, Double) -> String,
    ): List<PMReactionsPill> {
        val seen = mutableSetOf<String>()
        return reactions.mapNotNull { given ->
            if (given.count <= 0.0 || !seen.add(given.emoji)) return@mapNotNull null
            val reacted = given.reacted == true
            PMReactionsPill(
                emoji = given.emoji,
                count = given.count,
                reacted = reacted,
                name = reaction(given.emoji, given.count, reacted),
                tip = given.names?.takeIf { it.isNotEmpty() }?.let { names(it, given.count) },
            )
        }
    }
}

/** A reaction as the row draws it: its name, and who reacted when the app gave names. */
internal data class PMReactionsPill(
    val emoji: String,
    val count: Double,
    val reacted: Boolean,
    val name: String,
    val tip: String?,
)

/**
 * Reactions' states, from the spec's States table. The root carries how many
 * pills it draws, the first the reader reacted with, and whether it is shown
 * only or disabled. The open picker is not an entry, because no prop opens it.
 * The read-only row with no reactions, which renders nothing, is not here
 * either: the harness holds every entry to a node that carries its member and
 * to a drawing, and `BehaviourTest` holds that row to drawing nothing.
 */
object ReactionsStates : PMStates {
    override val member = "Reactions"

    /** Three reactions, the first the reader's own. */
    private val message = listOf(
        PMReaction(emoji = "👍", count = 3.0, reacted = true),
        PMReaction(emoji = "🎉", count = 1.0),
        PMReaction(emoji = "👀", count = 2.0),
    )

    /** The same, with who reacted. */
    private val named = listOf(
        PMReaction(emoji = "👍", count = 3.0, reacted = true, names = listOf("You", "Ana Ruiz", "Ben Okafor")),
        PMReaction(emoji = "🎉", count = 7.0, names = listOf("Ana Ruiz", "Chen Wei")),
    )

    /** Many reactions, with counts of one to four digits, which wrap at a phone's width. */
    private val many = listOf(
        PMReaction(emoji = "👍", count = 1204.0, reacted = true),
        PMReaction(emoji = "❤️", count = 128.0),
        PMReaction(emoji = "😂", count = 42.0),
        PMReaction(emoji = "🎉", count = 12.0, reacted = true),
        PMReaction(emoji = "😮", count = 9.0),
        PMReaction(emoji = "😢", count = 3.0),
        PMReaction(emoji = "🙏", count = 2.0),
        PMReaction(emoji = "👀", count = 1.0),
        PMReaction(emoji = "🚀", count = 1.0),
        PMReaction(emoji = "💯", count = 1.0),
    )

    /** German words, with the picker's. */
    private val german = PMReactionsMessages(
        categories = "Emoji-Kategorien",
        smileys = "Smileys und Emotionen",
        people = "Menschen und Körper",
        animals = "Tiere und Natur",
        food = "Essen und Trinken",
        travel = "Reisen und Orte",
        activities = "Aktivitäten",
        objects = "Objekte",
        symbols = "Symbole und Flaggen",
        reaction = { emoji, count, reacted ->
            val people = if (count == 1.0) "Person hat" else "Personen haben"
            val whole = PMReactions.figure(count)
            if (reacted) "$whole $people mit $emoji reagiert, auch du" else "$whole $people mit $emoji reagiert"
        },
        names = { names, count ->
            val others = count - names.size
            val listed = names.joinToString(", ")
            if (others > 0) "$listed und ${PMReactions.figure(others)} weitere" else listed
        },
        add = "Reaktion hinzufügen",
    )

    override val entries: List<PMStateEntry>
        get() = listOf(
            PMStateEntry(
                "a message's reactions — the first the reader's own",
                expect = mapOf("label" to "Reactions", "pills" to "3", "reacted" to "👍", "readonly" to ""),
            ) {
                PMReactions(label = "Reactions", reactions = message, onToggle = {})
            },
            PMStateEntry("who reacted — names in a tip", expect = mapOf("pills" to "2")) {
                PMReactions(label = "Reactions", reactions = named, onToggle = {})
            },
            PMStateEntry("many — the row wraps", expect = mapOf("pills" to "10")) {
                PMReactions(label = "Reactions", reactions = many, onToggle = {})
            },
            PMStateEntry("none yet — the add button alone", expect = mapOf("pills" to "0", "contains" to "Popover,Button")) {
                PMReactions(label = "Reactions", reactions = emptyList(), onToggle = {})
            },
            PMStateEntry("read-only — shown, with no way to react", expect = mapOf("readonly" to "true", "pills" to "3")) {
                PMReactions(label = "Reactions", reactions = message)
            },
            PMStateEntry("disabled", expect = mapOf("disabled" to "true")) {
                PMReactions(label = "Reactions", reactions = message, onToggle = {}, disabled = true)
            },
            PMStateEntry("under a comment", expect = mapOf("pills" to "3")) {
                // The row as a comment's body holds it: the thread's own root
                // would be the entry's first member.
                PMReactions(label = "Reactions", reactions = message, onToggle = {})
            },
            PMStateEntry("messages — the words in German", expect = mapOf("label" to "Reaktionen", "pills" to "3")) {
                PMReactions(label = "Reaktionen", reactions = message, onToggle = {}, messages = german)
            },
        )
}
