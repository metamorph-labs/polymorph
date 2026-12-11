// Hero (`design/components/hero.md`): the block that opens an introducing
// page, where a working screen has PageHeader. A page has one of the two,
// never both: the title is the page's one top-level heading. No size, tone or
// background: a quieter Hero is a PageHeader.
//
// A column `space.5` apart, with `space.8` above it and `space.7` below,
// because a display block brings its own room: the title in the display
// family's `display.lg`, in `text.primary`; the lede at `text.lg` in the body
// face, secondary; the actions, the app's Buttons, in a wrapping Inline
// `space.3` apart.
// `center` centres the text and the actions. In a Hero narrower than the
// recipe's breakpoint (26rem), as on a phone, the title takes the whole
// `display.md` step instead: the Hero's own width decides, not the window's,
// because a Hero in a narrow column needs the smaller step on any device. A
// word wider than the line breaks rather than being cut off, as Compose's text
// does.
//
// `media` is the page's picture, one Image or VideoPlayer (`hero.md`, "The
// media"). On a phone it sits under the actions, as wide as the Hero,
// `space.7` below them. Where the Hero is offered at least 48rem (a tablet, a
// desktop window) and opens at the start, the text and the picture take equal
// halves `space.8` apart, the picture at the end side and the text centred
// against its height; the title then measures its half, as the web's text part
// is its own container. A centred Hero keeps the picture under its text at
// every width. The slot draws no padding, border, corner or fill of its own,
// and TalkBack reaches the picture after the actions, the text being one
// traversal group read before it.
//
// The title is a heading. No motion: a hero stands still.

package dev.polymorph.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.traversalIndex
import androidx.compose.ui.text.style.TextAlign

object PMHero : PMHeroRendering {
    @Composable
    override fun Render(props: PMHeroProps) {
        val theme = PM.theme
        val space = theme.defaultDensity.spacing
        val align = props.align ?: PMHeroAlign.Start
        val centred = align == PMHeroAlign.Center
        val media = props.media
        val attributes = buildMap {
            put("align", align.value)
            if (media != null) put("media", "true")
        }

        BoxWithConstraints(
            Modifier
                .pmMember("Hero", attributes)
                .then(if (media != null) Modifier.semantics { isTraversalGroup = true } else Modifier)
                .fillMaxWidth()
                .padding(top = space.s8, bottom = space.s7),
        ) {
            val narrow = maxWidth < PMRecipe.heroNarrowBelow
            when {
                media == null -> Words(props, centred, narrow, grouped = false)
                !centred && maxWidth >= PMRecipe.heroMediaBesideFrom -> Row(
                    Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(space.s8),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    // The title measures its half, as the web's text part is its own container.
                    BoxWithConstraints(Modifier.weight(1f).semantics { traversalIndex = 0f }) {
                        Words(props, centred, narrow = maxWidth < PMRecipe.heroNarrowBelow, grouped = true)
                    }
                    Box(Modifier.weight(1f).semantics { traversalIndex = 1f }) { media() }
                }
                else -> Column(Modifier.fillMaxWidth()) {
                    Words(props, centred, narrow, grouped = true)
                    Box(Modifier.fillMaxWidth().padding(top = space.s7)) { media() }
                }
            }
        }
    }

    /**
     * The title, the lede and the actions, `space.5` apart, centred under
     * `center`; the title takes `display.md` where `narrow`. `grouped` makes
     * them one traversal group, so TalkBack reads the three before a picture
     * beside them.
     */
    @Composable
    private fun Words(props: PMHeroProps, centred: Boolean, narrow: Boolean, grouped: Boolean) {
        val theme = PM.theme
        val textAlign = if (centred) TextAlign.Center else TextAlign.Start
        Column(
            Modifier.fillMaxWidth().then(if (grouped) Modifier.semantics { isTraversalGroup = true } else Modifier),
            verticalArrangement = Arrangement.spacedBy(theme.defaultDensity.spacing.s5),
            horizontalAlignment = if (centred) Alignment.CenterHorizontally else Alignment.Start,
        ) {
            Text(
                text = props.title,
                style = (if (narrow) theme.display.md else theme.display.lg).textStyle,
                color = theme.colors.textPrimary.color,
                textAlign = textAlign,
                modifier = Modifier.fillMaxWidth().semantics { heading() },
            )
            props.lede?.let {
                // A lede is a paragraph, so it keeps the body face at `text.lg`'s size.
                Text(
                    text = it,
                    style = theme.text.lg.inBodyFace(theme).textStyle,
                    color = theme.colors.textSecondary.color,
                    textAlign = textAlign,
                    modifier = Modifier.fillMaxWidth(),
                )
            }
            props.actions?.let { actions ->
                PMInline(
                    gap = PMSpaceStep.S3,
                    justify = if (centred) PMInlineJustify.Center else PMInlineJustify.Start,
                    wrap = true,
                ) { actions() }
            }
        }
    }
}

/**
 * Hero's states, from the spec's States table, and the wide title: a Hero at
 * least 26rem wide, laid out at a tablet's width and scaled to the canvas. The
 * entries with media draw a picture through `PMFixturePictures`: under the
 * actions at the canvas's phone width, and beside the text in a Hero laid out
 * at 48rem, where a centred Hero still keeps it under its text.
 */
object HeroStates : PMStates {
    override val member = "Hero"

    private const val title = "One vocabulary. Any number of faces."
    private const val lede = "Every design decision is made exactly once, referenced everywhere, verified by law, and " +
        "safely changeable — by people and by agents."
    private const val browse = "Browse components"
    private const val brief = "Read the brief"

    override val entries: List<PMStateEntry>
        get() = listOf(
            PMStateEntry("opening moment", expect = mapOf("align" to "start", "contains" to "Button")) {
                PMHero(actions = { PMButton(label = browse) }, lede = lede, title = title)
            },
            PMStateEntry("centered", expect = mapOf("align" to "center")) {
                PMHero(
                    actions = {
                        PMButton(label = browse)
                        PMButton(label = brief, appearance = PMButtonAppearance.GhostNeutral)
                    },
                    align = PMHeroAlign.Center,
                    lede = lede,
                    title = title,
                )
            },
            PMStateEntry("title alone", expect = mapOf("align" to "start")) { PMHero(title = title) },
            PMStateEntry("a wide Hero — display.lg", expect = mapOf("align" to "start")) {
                PMFixtureWidth(PMGeometry.compactWidth) {
                    PMHero(actions = { PMButton(label = browse) }, lede = lede, title = title)
                }
            },
            PMStateEntry(
                "with media — under the actions on a phone",
                expect = mapOf("align" to "start", "media" to "true", "contains" to "Button,Image"),
            ) {
                PMFixturePictures {
                    PMHero(actions = { PMButton(label = browse) }, lede = lede, media = { Picture(WIDE) }, title = title)
                }
            },
            PMStateEntry(
                "with media — beside the text from a 48rem Hero",
                expect = mapOf("align" to "start", "media" to "true", "contains" to "Button,Image"),
            ) {
                PMFixtureWidth(PMRecipe.heroMediaBesideFrom) {
                    PMFixturePictures {
                        PMHero(actions = { PMButton(label = browse) }, lede = lede, media = { Picture(FOUR_BY_THREE) }, title = title)
                    }
                }
            },
            PMStateEntry(
                "centered, with media — under the actions at every width",
                expect = mapOf("align" to "center", "media" to "true", "contains" to "Image"),
            ) {
                PMFixtureWidth(PMRecipe.heroMediaBesideFrom) {
                    PMFixturePictures {
                        PMHero(
                            actions = { PMButton(label = browse) },
                            align = PMHeroAlign.Center,
                            lede = lede,
                            media = { Picture(WIDE) },
                            title = title,
                        )
                    }
                }
            },
        )

    private const val picture = "https://example.com/workbench.png"
    private const val alt = "The workbench, with a Button's states side by side"
    private const val WIDE = 16.0 / 9.0
    private const val FOUR_BY_THREE = 4.0 / 3.0

    /** The page's picture at `ratio`, cropped to fill. */
    @Composable
    private fun Picture(ratio: Double) {
        PMImage(alt = alt, aspectRatio = ratio, fit = PMImageFit.Cover, src = picture)
    }
}
