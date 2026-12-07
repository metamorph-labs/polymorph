// EmojiPicker (`design/components/emoji-picker.md`): a grid of emoji in
// categories, for answering with one. Android's framework has no emoji picker,
// and AndroidX's EmojiPickerView cannot show a caller's own categories, so the
// picker is a LazyVerticalGrid of the table under a row of category tabs, in
// the sheet or the Popover its caller presents. It holds no value: a press on
// an emoji calls `onSelect` with the character, and closes nothing.
//
// Without `categories` it offers the engine's built-in table, generated into
// `Emoji.kt`, in eight categories named by `messages` (`PMStrings` by
// default); with them, the caller's, each named by its `label`, its tab
// showing its first emoji, an emoji listed twice drawn once. A category with
// no emoji is left out; with one left there is no row of tabs, and with none
// the picker draws nothing.
//
// A tab and an emoji are drawn as the recipe's `control-height-sm` square, the
// glyph at `text.md` on a tab and `text.lg` in the grid, at `radius.sm`: the
// shown tab on `selection.bg` inside a `selection.border` hairline, `accent.subtle`
// under a pointer, and a press on an emoji a ripple of `accent.subtle.active`,
// each colour change over the control duration. Each takes the hit target
// square around its drawn square, so the cells are a hit target apart. The
// grid is `PMRecipe.emojiPickerColumns` cells wide where its width holds that
// many hit targets, and as many as it holds where it does not, because eight
// 48dp cells are wider than a phone's sheet; the row of tabs scrolls sideways,
// as Android's scrollable tab row does. The grid shows
// `PMRecipe.emojiPickerRows` rows and scrolls past them, the cut row saying it
// scrolls; a category change shows the next grid at once, from its top. The
// glyphs keep their size at every font scale, as icons do; the heading grows
// with it.
//
// The root is a group named by `label`. The row of tabs is a selectable group
// named by `messages.categories`, each tab with the platform's tab role, named
// by its category and selected while shown. The shown category's name is the
// grid's heading. Each emoji is a button named by its character, which
// TalkBack reads by the emoji's name in the reader's language. Keyboard focus
// draws the focus ring inside the square's edge, and the arrows move it
// between the tabs and between the cells, as Android's focus search does.

package dev.polymorph.ui

import androidx.compose.animation.animateColorAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.grid.rememberLazyGridState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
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
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import dev.polymorph.tokens.PMTextStyle
import kotlin.math.ceil
import kotlin.math.min

object PMEmojiPicker : PMEmojiPickerRendering {
    @Composable
    override fun Render(props: PMEmojiPickerProps) {
        val theme = PM.theme
        val space = theme.defaultDensity.spacing
        val words = props.messages ?: PMSpecDefault.strings.emojiPickerMessages
        val categories = categories(props.categories, words)
        var shown by remember { mutableStateOf<String?>(null) }
        val current = categories.firstOrNull { it.id == shown } ?: categories.firstOrNull() ?: return
        val pitch = maxOf(theme.defaultDensity.controlHeight.sm, theme.defaultDensity.hitTarget).dp

        // The picker is as wide as its grid, which holds `PMRecipe.emojiPickerColumns`
        // hit targets to a row, or as many as the width holds. The tabs and their rule
        // take that width and scroll sideways within it.
        BoxWithConstraints {
            val fits = if (maxWidth == Dp.Infinity) PMRecipe.emojiPickerColumns else (maxWidth / pitch).toInt()
            val across = fits.coerceIn(1, PMRecipe.emojiPickerColumns)
            Column(
                Modifier
                    .width(pitch * across)
                    .pmMember("EmojiPicker", mapOf("category" to current.id, "categories" to "${categories.size}"))
                    .semantics {
                        contentDescription = props.label
                        isTraversalGroup = true
                    },
                verticalArrangement = Arrangement.spacedBy(space.s2),
            ) {
                if (categories.size > 1) Tabs(categories, current, words.categories) { shown = it }
                Column(verticalArrangement = Arrangement.spacedBy(space.s1)) {
                    Text(
                        text = current.label,
                        style = theme.text.xs.textStyle,
                        color = theme.colors.textMuted.color,
                        modifier = Modifier.padding(horizontal = space.s2).semantics { heading() },
                    )
                    // A category change shows its grid from the top.
                    key(current.id) { Grid(current.emojis, across, pitch, props.onSelect) }
                }
            }
        }
    }

    /** The row of tabs over its rule, scrolling sideways where it does not fit. */
    @Composable
    private fun Tabs(categories: List<PMEmojiPickerCategory>, current: PMEmojiPickerCategory, name: String, show: (String) -> Unit) {
        val theme = PM.theme
        val rule = theme.colors.borderSubtle.color
        Row(
            Modifier
                .fillMaxWidth()
                .semantics { contentDescription = name }
                // The rule under the row, the picker's width.
                .drawBehind {
                    val width = PMGeometry.hairline.toPx()
                    drawLine(rule, Offset(0f, size.height - width / 2), Offset(size.width, size.height - width / 2), strokeWidth = width)
                }
                .padding(bottom = theme.defaultDensity.spacing.s2)
                .horizontalScroll(rememberScrollState())
                .selectableGroup(),
        ) {
            for (category in categories) {
                val selected = category.id == current.id
                Cell(
                    glyph = category.glyph,
                    style = theme.text.md,
                    selected = selected,
                    modifier = { interaction ->
                        // Before the clearing semantics: the selection gives the
                        // tab its role, its selected state and its action.
                        Modifier
                            .selectable(
                                selected = selected,
                                interactionSource = interaction,
                                indication = null,
                                role = Role.Tab,
                                onClick = { show(category.id) },
                            )
                            .clearAndSetSemantics {
                                contentDescription = category.label
                                role = Role.Tab
                                this.selected = selected
                            }
                    },
                )
            }
        }
    }

    /**
     * The emoji, `across` to a row, each in a `pitch` square, scrolling past
     * `PMRecipe.emojiPickerRows` rows.
     */
    @Composable
    private fun Grid(emojis: List<String>, across: Int, pitch: Dp, onSelect: ((String) -> Unit)?) {
        val theme = PM.theme
        val rows = ceil(emojis.size.toFloat() / across)
        LazyVerticalGrid(
            columns = GridCells.Fixed(across),
            state = rememberLazyGridState(),
            modifier = Modifier.width(pitch * across).height(pitch * min(rows, PMRecipe.emojiPickerRows)),
        ) {
            items(emojis, key = { it }) { emoji ->
                Cell(
                    glyph = emoji,
                    style = theme.text.lg,
                    selected = null,
                    modifier = { interaction ->
                        Modifier.clickable(
                            interactionSource = interaction,
                            indication = null,
                            role = Role.Button,
                            onClick = { onSelect?.invoke(emoji) },
                        )
                    },
                )
            }
        }
    }

    /**
     * A tab (`selected` true or false) or an emoji (`selected` null): the
     * recipe's square in the hit target square, the glyph at `style`'s size in
     * dp, so it keeps its size at every font scale.
     */
    @Composable
    private fun Cell(glyph: String, style: PMTextStyle, selected: Boolean?, modifier: (MutableInteractionSource) -> Modifier) {
        val theme = PM.theme
        val colors = theme.colors
        val motion = theme.defaultMotion
        val interaction = remember { MutableInteractionSource() }
        val hovered by interaction.collectIsHoveredAsState()
        val focused by interaction.collectIsFocusedAsState()
        val shape = theme.rounded(theme.radius.sm)
        val wash by animateColorAsState(
            when {
                selected == true -> if (hovered) colors.selectionBgHover.color else colors.selectionBg.color
                hovered -> colors.accentSubtle.color
                else -> Color.Transparent
            },
            motion.easing.standard.tween(motion.duration.control),
            label = "wash",
        )
        val size = with(LocalDensity.current) { style.size.dp.toSp() }
        Box(
            Modifier
                .then(modifier(interaction))
                .pmHitTarget(),
            contentAlignment = Alignment.Center,
        ) {
            Box(
                Modifier
                    .size(theme.defaultDensity.controlHeight.sm.dp)
                    .pmFocusRing(focused, theme.radius.sm.dp, stateBorder = selected == true)
                    .clip(shape)
                    .background(wash)
                    .border(PMGeometry.hairline, if (selected == true) colors.selectionBorder.color else Color.Transparent, shape),
                contentAlignment = Alignment.Center,
            ) {
                if (selected == null) PMPressLayer(interaction, colors.accentSubtleActive.color, Modifier.matchParentSize())
                Text(text = glyph, style = TextStyle(fontSize = size, lineHeight = size), color = colors.textPrimary.color)
            }
        }
    }

    /**
     * The categories shown: the caller's, or the built-in table named by
     * `words`; an emoji listed twice in one category is drawn once, and a
     * category with no emoji is left out.
     */
    internal fun categories(given: List<PMEmojiCategory>?, words: PMEmojiPickerMessages): List<PMEmojiPickerCategory> {
        if (given == null) {
            val names = mapOf(
                "smileys" to words.smileys,
                "people" to words.people,
                "animals" to words.animals,
                "food" to words.food,
                "travel" to words.travel,
                "activities" to words.activities,
                "objects" to words.objects,
                "symbols" to words.symbols,
            )
            return PMEmojiTable.map { (id, glyph, emojis) ->
                PMEmojiPickerCategory(id, names[id] ?: id, glyph, emojis)
            }
        }
        return given.mapNotNull { category ->
            val emojis = category.emojis.distinct()
            emojis.firstOrNull()?.let { glyph -> PMEmojiPickerCategory(category.id, category.label, glyph, emojis) }
        }
    }
}

/** A category as the picker draws it: its tab shows `glyph`. */
internal data class PMEmojiPickerCategory(val id: String, val label: String, val glyph: String, val emojis: List<String>)

/**
 * EmojiPicker's states, from the spec's States table. The root carries the
 * category shown and how many there are. The empty entry, which renders
 * nothing, is not here: the harness holds every entry to a node that carries
 * its member and to a drawing, and `BehaviourTest` holds a picker with no
 * emoji to drawing nothing.
 */
object EmojiPickerStates : PMStates {
    override val member = "EmojiPicker"

    /** A product's short list: one group, so no row of categories. */
    private val quick = listOf(
        PMEmojiCategory(id = "quick", label = "Quick reactions", emojis = listOf("👍", "❤️", "😂", "🎉", "😮", "😢", "🙏", "👀")),
    )

    /** A product's own groups. */
    private val groups = listOf(
        PMEmojiCategory(id = "status", label = "Status", emojis = listOf("✅", "🚧", "⏳", "❌", "🔥", "🚀")),
        PMEmojiCategory(id = "feelings", label = "Feelings", emojis = listOf("👍", "👎", "❤️", "😂", "😮", "😢", "🙏", "👀", "💯")),
    )

    /** German words. */
    private val german = PMEmojiPickerMessages(
        categories = "Emoji-Kategorien",
        smileys = "Smileys und Emotionen",
        people = "Menschen und Körper",
        animals = "Tiere und Natur",
        food = "Essen und Trinken",
        travel = "Reisen und Orte",
        activities = "Aktivitäten",
        objects = "Objekte",
        symbols = "Symbole und Flaggen",
    )

    override val entries: List<PMStateEntry>
        get() = listOf(
            PMStateEntry(
                "every emoji — the built-in table in eight categories",
                expect = mapOf("label" to "Choose an emoji", "categories" to "8", "category" to "smileys"),
            ) {
                PMEmojiPicker(label = "Choose an emoji", onSelect = {})
            },
            PMStateEntry("a product's short list — one group, no categories", expect = mapOf("categories" to "1", "category" to "quick")) {
                PMEmojiPicker(label = "Choose a reaction", onSelect = {}, categories = quick)
            },
            PMStateEntry("a product's own groups", expect = mapOf("categories" to "2", "category" to "status")) {
                PMEmojiPicker(label = "Choose a status", onSelect = {}, categories = groups)
            },
            PMStateEntry("messages — the words in German", expect = mapOf("label" to "Emoji auswählen", "categories" to "8")) {
                PMEmojiPicker(label = "Emoji auswählen", onSelect = {}, messages = german)
            },
        )
}
