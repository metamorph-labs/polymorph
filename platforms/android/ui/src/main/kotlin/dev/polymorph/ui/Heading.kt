// Heading (`design/components/heading.md`): a section heading at level 2, 3 or
// 4. Never level 1: PageHeader owns the page's title, so the type cannot ask for
// another. Level 2 is `text.xl`, level 3 `text.lg`; level 4 is `text.md` at the
// `text.xl` weight, because below `text.lg` the sizes are body sizes and weight
// marks the level, and in `text.xl`'s face, so every level is in the heading
// slot's face. No margins: the Stack around it owns the rhythm. `size` draws the
// step of the level it names, whatever the level: the level is the heading's
// place in the outline, and the size is what fits where it is drawn.
//
// On Android a heading is the `heading` semantics, so TalkBack's headings
// navigation stops at it. Android's semantics carry no level, so the level is
// the step and the member's `level` attribute.

package dev.polymorph.ui

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import dev.polymorph.tokens.PMTextStyle
import dev.polymorph.tokens.PMTheme

object PMHeading : PMHeadingRendering {
    @Composable
    override fun Render(props: PMHeadingProps) {
        val theme = PM.theme
        val level = props.level ?: PMHeadingLevel.Level2
        val size = props.size
        val attributes = buildMap {
            put("level", level.value.toString())
            if (size != null) put("size", size.value)
        }
        Text(
            text = props.children,
            style = style(theme, size?.let(::levelOf) ?: level).textStyle,
            color = theme.colors.textPrimary.color,
            modifier = Modifier
                .pmMember("Heading", attributes)
                .semantics { heading() },
        )
    }

    /** The level whose step a size names: `xl` is level 2's, `lg` level 3's, `md` level 4's. */
    internal fun levelOf(size: PMHeadingSize): PMHeadingLevel = when (size) {
        PMHeadingSize.Xl -> PMHeadingLevel.Level2
        PMHeadingSize.Lg -> PMHeadingLevel.Level3
        PMHeadingSize.Md -> PMHeadingLevel.Level4
    }

    /** The step a level is drawn at, which RichTextContent's heading with a highlight draws its own text at. */
    internal fun style(theme: PMTheme, level: PMHeadingLevel): PMTextStyle = when (level) {
        PMHeadingLevel.Level2 -> theme.text.xl
        PMHeadingLevel.Level3 -> theme.text.lg
        PMHeadingLevel.Level4 -> theme.text.md.heading(like = theme.text.xl)
    }
}

/** Heading's states, from the spec's States table: one entry per level. */
object HeadingStates : PMStates {
    override val member = "Heading"

    private const val section = "Members"
    private const val subsection = "Invited"
    private const val subSubsection = "By email"

    override val entries: List<PMStateEntry>
        get() = listOf(
            PMStateEntry("section heading", expect = mapOf("level" to "2", "label" to section)) {
                PMHeading(children = section)
            },
            PMStateEntry("subsection", expect = mapOf("level" to "3", "label" to subsection)) {
                PMHeading(children = subsection, level = PMHeadingLevel.Level3)
            },
            PMStateEntry("sub-subsection", expect = mapOf("level" to "4", "label" to subSubsection)) {
                PMHeading(children = subSubsection, level = PMHeadingLevel.Level4)
            },
            PMStateEntry(
                "a size apart from the level",
                expect = mapOf("level" to "2", "size" to "md", "label" to section),
            ) {
                PMHeading(children = section, size = PMHeadingSize.Md)
            },
        )
}
