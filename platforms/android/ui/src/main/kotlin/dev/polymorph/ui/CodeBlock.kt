// CodeBlock (`design/components/code-block.md`): code shown whole, in the mono
// face at `text.sm` on the subtle wash, inside a `border.subtle` hairline at
// `radius.md`, `space.4` inside. Whitespace is content, so the code is not
// wrapped unless the app asks: a block whose longest line is wider than its
// column scrolls sideways in itself, and the screen never does. While it
// overflows, the block is a region named by `label`, else by `title`, else
// "Code block", the web's named scroll region, which TalkBack scrolls with its
// own gestures. The code is selectable, the platform's own way to take part of
// it.
//
// `wrap` wraps long lines inside the block, breaking a word longer than the
// line, so nothing scrolls sideways. `maxLines` caps the block at that many of
// its lines plus its padding, and `fill` makes it as tall as its parent
// allows, two lines at least, its code never making it taller
// (`pmFillHeight`); past either bound the code scrolls down inside the block.
// The cap holds when both are given. `title` draws a header above the code,
// outside its scroll: the title, and, when `copyable`, a CopyButton that shows
// its words in place of the corner control. A copyable block bounded by
// `maxLines` or `fill` draws the header too, with the CopyButton alone, as the
// web's does, whose vertical scrollbar runs where the corner control sits.
//
// `copyable` on a block with no header adds the corner control: Button
// `ghost/neutral/sm`, icon-only `copy`, named by `copyLabel` ("Copy"), placed
// as Dialog's close is, with its drawn box `space.4` from the corner and its
// hit area reaching past it. The block reserves the control's width at the
// trailing end, so the longest line scrolls clear of it rather than under it.
// A press puts the code on the clipboard (`rememberPMCopy`), swaps the glyph
// to `confirm` with a fade over the control duration, says `copiedLabel`
// ("Copied") through a polite live region, and swaps back after 2000ms
// (`PMSpecDefault.copyFeedbackMs`); a second press restarts the time.
// `language` is not drawn: the code is in one colour, as a platform's own text
// views draw code (`packages/native/src/undrawn.ts`).

package dev.polymorph.ui

import androidx.compose.animation.core.Animatable
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.layout
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlin.math.floor
import kotlinx.coroutines.delay

object PMCodeBlock : PMCodeBlockRendering {
    @Composable
    override fun Render(props: PMCodeBlockProps) {
        val theme = PM.theme
        val density = theme.defaultDensity
        val space = density.spacing
        val strings = PMSpecDefault.strings
        val motion = theme.defaultMotion
        // The lines a cap allows: a whole number of at least one, or no cap.
        val lines = props.maxLines?.takeIf { it.isFinite() && it >= 1 }?.let { floor(it).toInt() }
        // `fill` holds unless a cap is given.
        val fills = lines == null && props.fill == true
        val bounded = lines != null || fills
        val wraps = props.wrap ?: false
        val title = props.title?.takeIf { it.isNotEmpty() }
        val copyable = props.copyable ?: false
        // The header: for a title, and for the copy control of a bounded block.
        val headed = title != null || (copyable && bounded)
        // The corner control: a copyable block with no header, whose control is in the header.
        val corner = copyable && !headed
        val shape = theme.rounded(theme.radius.md)
        val scroll = rememberScrollState()
        val down = rememberScrollState()
        // A scroll state's bound is unknown, and reads as the largest Int, until its scroller is
        // laid out, so only a state a scroller is attached to is read.
        val overflowing = (!wraps && scroll.maxValue > 0) || (bounded && down.maxValue > 0)
        val copy = rememberPMCopy()
        var copied by remember { mutableStateOf(false) }
        var presses by remember { mutableIntStateOf(0) }
        val fade = remember { Animatable(1f) }

        LaunchedEffect(presses) {
            if (presses == 0) return@LaunchedEffect
            fade.snapTo(0f)
            fade.animateTo(1f, motion.easing.standard.tween(motion.duration.control))
            delay(PMSpecDefault.copyFeedbackMs)
            copied = false
        }

        val attributes = buildMap {
            if (overflowing) put("overflowing", "true")
            if (corner) put("copyable", "true")
            if (wraps) put("wrap", "true")
            lines?.let { put("max-lines", it.toString()) }
            if (fills) put("fill", "true")
            if (copied) put("state", "copied")
        }
        val label = props.label ?: title ?: strings.codeBlock
        // The control's drawn box sits `space.4` from the corner; its hit
        // area reaches past it, as Dialog's close does.
        val inset = maxOf(0.dp, space.s4 - (density.hitTarget.dp - density.controlHeight.sm.dp) / 2)
        val reserve = if (corner) space.s4 + density.controlHeight.sm.dp else 0.dp
        // One line of the code, and the padding above and below it with the block's own border.
        val line = with(LocalDensity.current) { theme.text.sm.lineBox.sp.toDp() }
        val edges = PMGeometry.bothEdges(space.s4) + if (headed) 0.dp else PMGeometry.bothEdges(PMGeometry.hairline)
        val bound = when {
            lines != null -> Modifier.heightIn(max = line * lines + edges)
            fills -> Modifier.pmFillHeight(line + line + edges)
            else -> Modifier
        }
        val surface = if (!headed) {
            Modifier
                .clip(shape)
                .background(theme.colors.bgSubtle.color)
                .border(PMGeometry.hairline, theme.colors.borderSubtle.color, shape)
        } else {
            Modifier
        }

        // The root carries the member and, while the code overflows, its name: the frame when
        // there is a header, so the first member a reader meets is CodeBlock and not its copy
        // control, and the block itself otherwise.
        val root = Modifier
            .pmMember("CodeBlock", attributes)
            .semantics { if (overflowing) contentDescription = label }
        val block = @Composable {
            Box(
                Modifier
                    .then(if (headed) Modifier else root)
                    .fillMaxWidth()
                    .then(bound)
                    .then(surface),
            ) {
                SelectionContainer(
                    Modifier
                        .fillMaxWidth()
                        .then(if (wraps) Modifier else Modifier.horizontalScroll(scroll))
                        .then(if (bounded) Modifier.verticalScroll(down) else Modifier),
                ) {
                    Text(
                        text = props.children,
                        style = theme.text.sm.mono(theme).textStyle,
                        color = theme.colors.textPrimary.color,
                        softWrap = wraps,
                        modifier = Modifier.padding(start = space.s4, top = space.s4, bottom = space.s4, end = space.s4 + reserve),
                    )
                }
                if (corner) {
                    Box(Modifier.align(Alignment.TopEnd).padding(top = inset, end = inset).graphicsLayer { alpha = fade.value }) {
                        PMButton(
                            icon = if (copied) PMIconRole.Confirm else PMIconRole.Copy,
                            iconOnly = true,
                            label = props.copyLabel ?: strings.copy,
                            onClick = {
                                copy(props.children)
                                copied = true
                                presses += 1
                            },
                            size = PMControlSize.Sm,
                            appearance = PMButtonAppearance.GhostNeutral,
                        )
                    }
                    // The web's polite live region: the outcome, once per press.
                    PMAnnouncement(if (copied) props.copiedLabel ?: strings.copied else null)
                }
            }
        }

        if (!headed) {
            block()
        } else {
            // The frame draws the surface around the header and the code, so the header stays put
            // while the code scrolls under it.
            Column(
                root
                    .fillMaxWidth()
                    .clip(shape)
                    .background(theme.colors.bgSubtle.color)
                    .border(PMGeometry.hairline, theme.colors.borderSubtle.color, shape),
            ) {
                Row(
                    Modifier
                        .fillMaxWidth()
                        .heightIn(min = density.controlHeight.sm.dp + PMGeometry.bothEdges(space.s2))
                        .padding(start = space.s4, end = space.s2, top = space.s2, bottom = space.s2),
                    horizontalArrangement = Arrangement.spacedBy(space.s3, Alignment.End),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    // With no title the control still ends the row.
                    if (title != null) {
                        Text(
                            text = title,
                            style = theme.text.sm.label(theme).textStyle,
                            color = theme.colors.textSecondary.color,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.weight(1f),
                        )
                    }
                    if (copyable) {
                        // The header's control shows its words and announces the confirmation itself.
                        PMCopyButton(
                            copiedLabel = props.copiedLabel ?: strings.copied,
                            label = props.copyLabel ?: strings.copy,
                            showLabel = true,
                            size = PMCopyButtonSize.Sm,
                            value = props.children,
                        )
                    }
                }
                Box(Modifier.fillMaxWidth().height(PMGeometry.hairline).background(theme.colors.borderSubtle.color))
                block()
            }
        }
    }
}

/**
 * A filling block's height: as tall as its parent allows, `least` at least,
 * and never taller for its code, as on the web. A
 * parent that sets no height (a scrolling column) gives it `least`. In a
 * Grid's stretched row its intrinsic height is `least`, so the row takes its
 * height from a taller neighbour and the block fills it.
 */
private fun Modifier.pmFillHeight(least: Dp): Modifier = layout { measurable, constraints ->
    val shortest = least.roundToPx()
    val height = if (constraints.hasBoundedHeight) maxOf(constraints.maxHeight, shortest) else shortest
    val placeable = measurable.measure(constraints.copy(minHeight = height, maxHeight = height))
    layout(placeable.width, height) { placeable.placeRelative(0, 0) }
}

/**
 * CodeBlock's states, from the spec's States table: a command that fits, a
 * line wider than the column, the copy control, both, a wrapped paragraph, a
 * capped block, a block that fills its box, a titled one, and a bounded one
 * whose copy control is in its header.
 */
object CodeBlockStates : PMStates {
    override val member = "CodeBlock"

    /** Twelve short lines, more than any cap or box an entry gives them. */
    private val lines = (1..12).joinToString("\n") { "step $it: pnpm proof" }

    /** One paragraph of prose, longer than the canvas is wide. */
    private const val prompt = "You are helping me set up a new project with the polymorph CLI. Explain each command " +
        "before you run it, keep the theme the project already has, and stop to ask before you " +
        "change a file outside the app directory."

    /** A prompt of ten lines, more than the titled entry's cap of six. */
    private val setup = listOf(
        "Set up a new project with the polymorph CLI.",
        "1. Create the app with `polymorph init`.",
        "2. Choose the system and the palette.",
        "3. Add the members the first screen needs.",
        "4. Write the first screen as a spec.",
        "5. Validate it and fix what the rules report.",
        "6. Render it at a phone width and a desktop width.",
        "7. Read the layout faults beside the pictures.",
        "8. Fix them in the composition, not in CSS.",
        "Explain each step before you run it.",
    ).joinToString("\n")

    /** The box a filling block is given, in multiples of `space.10`: the web harness's. */
    private const val BOX = 3

    private const val wide = "polymorph add button dialog drawer command popover menu tabs tooltip toast alert card " +
        "accordion badge avatar separator kbd spinner progress stepper skeleton table data-table"

    override val entries: List<PMStateEntry>
        get() = listOf(
            PMStateEntry("command") { PMCodeBlock(children = "pnpm install\npnpm dev\npnpm proof") },
            PMStateEntry(
                "wide line — scrolls in itself, never the screen",
                expect = mapOf("overflowing" to "true", "label" to "Code block"),
            ) { PMCodeBlock(children = wide) },
            PMStateEntry("copyable — the corner control, named Copy", expect = mapOf("copyable" to "true", "contains" to "Button")) {
                PMCodeBlock(children = "pnpm add @polymorph/react-ui", copyable = true)
            },
            PMStateEntry(
                "copyable and wide — the line scrolls clear of the control",
                expect = mapOf("copyable" to "true", "overflowing" to "true", "label" to "Install"),
            ) { PMCodeBlock(children = wide, copyable = true, label = "Install") },
            PMStateEntry("wrapped — a long line wraps inside the block", expect = mapOf("wrap" to "true")) {
                PMCodeBlock(children = prompt, wrap = true)
            },
            PMStateEntry(
                "capped — scrolls down past four lines",
                expect = mapOf("max-lines" to "4", "overflowing" to "true", "label" to "Code block"),
            ) { PMCodeBlock(children = lines, maxLines = 4.0) },
            PMStateEntry("filling — fills the box it is given and scrolls", expect = mapOf("fill" to "true")) {
                Box(Modifier.fillMaxWidth().height(PM.theme.defaultDensity.spacing.s10 * BOX)) {
                    PMCodeBlock(children = lines, fill = true)
                }
            },
            PMStateEntry(
                "titled — the header with the title and the copy control",
                expect = mapOf("max-lines" to "6", "wrap" to "true", "label" to "Setup prompt"),
            ) { PMCodeBlock(children = setup, copyable = true, wrap = true, maxLines = 6.0, title = "Setup prompt") },
            PMStateEntry(
                "bounded and copyable — the copy control in a header",
                expect = mapOf("max-lines" to "4", "overflowing" to "true", "label" to "Code block"),
            ) { PMCodeBlock(children = lines, copyable = true, maxLines = 4.0) },
        )
}
