// Card (`design/components/card.md`): a bounded surface that groups related
// content. No variants: depth is the pairing's axis, so the shadow comes from
// the theme (none on a flat system, where the hairline border does the work),
// and the border is drawn at every depth. Cards do not nest.
//
// The interactive card navigates only. With `href`, a pressable layer covers
// the surface: one element named by `label`, which `href` requires (the card
// throws without it, where the web's types do not compile), opening the URL
// through the composition's `LocalUriHandler`, so the app decides where it goes. Given
// `onNavigate`, a press calls it with `href` in place of opening it, as Link
// does (`link.md` §Routing): what the app's router throws reaches the app,
// while an `href` the handler cannot open does nothing. The card's own content
// stays readable node by node beside it, as the web keeps it out of the link's
// name. Pressing it, or a pointer over it, raises the shadow one step and
// strengthens the border, the web's hover; on a flat system the border is the
// whole change. Keyboard focus draws the focus ring around the card.
//
// `media` is a picture at the top, edge to edge: an Image, or a Carousel of
// them. It is drawn above the padded body and clipped to the surface's shape,
// so its top corners follow the card's radius. In a linked card the pressable
// layer covers the body and not the media, so the media's controls and a
// Carousel's swipe stay its own, and a tap on the media that no control in it
// takes opens the card. The focus ring is then drawn around the whole card.
//
// `title` is the card's one heading, before the content: the section-heading
// recipe Dashboard.Panel's title uses (`text.xs` uppercase in the secondary
// colour, `space.4` above the content), spoken as written and marked a
// heading. Android's semantics carry no level, so `headingLevel` (2 by
// default) is the member's `headingLevel` attribute; it never changes the look.
//
// A record (a card with `href`, or with `leading`, `description` or
// `trailing`) draws its title as a name, in Heading's `md` step, and its parts
// in a header row before the content, as List.Item draws its row: the mark, the
// name over its line in `text.sm` secondary, and the trailing part at the row's
// end. A linked card's pressable layer covers the row, as it covers the body.
// `size = Sm` gives the pane inset and `space.3` under the title or the row.
//
// `patch` is the instance patch, rung 3 of the exception ladder: a space step
// for the padding (`px` and `py` over `p`, as on Stack) and a radius step,
// each in place of the surface's own.

package dev.polymorph.ui

import androidx.compose.animation.animateColorAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.material3.Text
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.intl.LocaleList
import androidx.compose.ui.text.toUpperCase
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import dev.polymorph.tokens.PMTheme

object PMCard : PMCardRendering {
    @Composable
    override fun Render(props: PMCardProps) {
        val theme = PM.theme
        val patch = props.patch
        val corner = patch?.radius?.let { radius(theme, it) } ?: theme.radius.surface
        val shape = theme.rounded(corner)
        val link = props.href
        // The web's types refuse `href` without `label`; Kotlin cannot pair two optional
        // parameters, so the card refuses it here, as Compose refuses an argument out of its
        // range, rather than name its link by an address TalkBack would read out.
        require(link == null || props.label != null) {
            "PMCard: `href` needs `label`, the link's accessible name (card.md). Pass label = \"…\" with href = \"$link\"."
        }
        val uri = LocalUriHandler.current
        val interaction = remember { MutableInteractionSource() }
        val hovered by interaction.collectIsHoveredAsState()
        val pressed by interaction.collectIsPressedAsState()
        val focused by interaction.collectIsFocusedAsState()
        val raised = link != null && (hovered || pressed)
        val motion = theme.defaultMotion
        val space = theme.defaultDensity.spacing
        val size = props.size ?: PMCardSize.Md
        // The pane inset on a small card, the surface inset on any other.
        val inset = if (size == PMCardSize.Sm) theme.defaultDensity.inset.pane else theme.defaultDensity.inset.surface
        val spacing = PMSpacing(p = patch?.p, px = patch?.px, py = patch?.py)
        val border by animateColorAsState(
            (if (raised) theme.colors.borderDefault else theme.colors.borderSubtle).color,
            motion.easing.standard.tween(motion.duration.control),
            label = "border",
        )
        val attributes = spacing.attributes + buildMap {
            put("as", (props.`as` ?: PMCardAs.Div).value)
            put("size", size.value)
            if (link != null) put("interactive", "true")
            patch?.radius?.let { put("radius", it.value) }
            if (patch != null) put("patched", "true")
            if (props.title != null) put("headingLevel", (props.headingLevel ?: PMCardHeadingLevel.HeadingLevel2).value.toString())
            if (props.media != null) put("media", "true")
        }
        val horizontal = (spacing.px ?: spacing.p)?.let { space[it] } ?: inset.dp
        val vertical = (spacing.py ?: spacing.p)?.let { space[it] } ?: inset.dp

        val media = props.media
        val route = props.onNavigate
        val open = { href: String -> if (route != null) route(href) else uri.pmOpen(href) }

        Box(
            Modifier
                .pmMember("Card", attributes)
                .fillMaxWidth()
                .pmShadow(if (raised) theme.shadows.transient else theme.shadows.resting, shape)
                .background(theme.colors.bgSurface.color, shape)
                .pmInsetShadow(theme.shadows.insetTop, shape)
                .border(PMGeometry.hairline, border, shape)
                // With media the ring is the whole card's, because the cover is the body's.
                .then(if (media != null && link != null) Modifier.pmFocusRing(focused, corner.dp) else Modifier)
                .then(if (media != null) Modifier.clip(shape) else Modifier),
        ) {
            if (media == null) {
                Body(props, horizontal, vertical)
                if (link != null) Cover(props, link, interaction, focused, corner, ring = true, open = open)
            } else {
                Column(Modifier.fillMaxWidth()) {
                    Box(
                        Modifier
                            .fillMaxWidth()
                            // A tap that no control in the media takes opens the card.
                            .then(if (link != null) Modifier.pointerInput(link) { detectTapGestures(onTap = { open(link) }) } else Modifier),
                    ) { media() }
                    Box(Modifier.fillMaxWidth()) {
                        Body(props, horizontal, vertical)
                        if (link != null) Cover(props, link, interaction, focused, corner, ring = false, open = open)
                    }
                }
            }
        }
    }

    /**
     * The padded content: the title or the header row, when there is one, over
     * the children, with one step less room between them in a small card.
     * Several children are a column with no gap of their own, as block content
     * flows on the web; a Stack gives them one.
     */
    @Composable
    private fun Body(props: PMCardProps, horizontal: Dp, vertical: Dp) {
        val theme = PM.theme
        val space = theme.defaultDensity.spacing
        val headed = props.leading != null || props.description != null || props.trailing != null
        val title = props.title
        Column(Modifier.fillMaxWidth().padding(horizontal = horizontal, vertical = vertical)) {
            if (title == null && !headed) {
                props.children?.invoke()
            } else {
                val children = props.children
                Column(verticalArrangement = Arrangement.spacedBy(if (props.size == PMCardSize.Sm) space.s3 else space.s4)) {
                    if (headed) Header(props) else if (title != null) Title(props, title, record = props.href != null)
                    if (children != null) Column { children() }
                }
            }
        }
    }

    /**
     * A record's header row, as List.Item's: the mark, the name over its line,
     * and the trailing part at the row's end, centred on one another. The text
     * takes the width the two parts leave and wraps in it.
     */
    @Composable
    private fun Header(props: PMCardProps) {
        val theme = PM.theme
        val space = theme.defaultDensity.spacing
        Row(
            Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(space.s3),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            props.leading?.invoke()
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(space.s1)) {
                props.title?.let { Title(props, it, record = true) }
                props.description?.let { Text(it, style = theme.text.sm.textStyle, color = theme.colors.textSecondary.color) }
            }
            props.trailing?.invoke()
        }
    }

    /**
     * The title: a record's name in Heading's `md` step, or a section's
     * overline. A linked card or one with a header part is a record.
     */
    @Composable
    private fun Title(props: PMCardProps, title: String, record: Boolean) {
        val theme = PM.theme
        if (record) {
            Text(
                text = title,
                style = theme.text.md.heading(like = theme.text.xl).textStyle,
                color = theme.colors.textPrimary.color,
                modifier = Modifier.semantics { heading() },
            )
        } else {
            // The uppercase is drawn only: the title is spoken as written.
            Text(
                text = title.toUpperCase(LocaleList.current),
                style = theme.text.xs.textStyle,
                color = theme.colors.textSecondary.color,
                modifier = Modifier.semantics {
                    contentDescription = title
                    heading()
                },
            )
        }
    }

    /** The pressable layer over what it covers: one node named by `label`. */
    @Composable
    private fun BoxScope.Cover(
        props: PMCardProps,
        link: String,
        interaction: MutableInteractionSource,
        focused: Boolean,
        corner: Float,
        ring: Boolean,
        open: (String) -> Unit,
    ) {
        val name = props.label.orEmpty()
        Box(
            Modifier
                .matchParentSize()
                .clickable(interactionSource = interaction, indication = null) { open(link) }
                .clearAndSetSemantics {
                    contentDescription = name
                    onClick { open(link); true }
                }
                .then(if (ring) Modifier.pmFocusRing(focused, corner.dp) else Modifier),
        )
    }

    /** A radius step's length. */
    private fun radius(theme: PMTheme, step: PMRadiusStep): Float = when (step) {
        PMRadiusStep.None -> theme.radius.none
        PMRadiusStep.Sm -> theme.radius.sm
        PMRadiusStep.Md -> theme.radius.md
        PMRadiusStep.Lg -> theme.radius.lg
        PMRadiusStep.Pill -> theme.radius.pill
    }
}

/** Card's states, from the spec's States table. */
object CardStates : PMStates {
    override val member = "Card"

    private const val title = "Billing"
    private const val body = "Invoices, payment methods and the plan this workspace is on."
    private const val href = "https://example.com/settings/billing"
    private const val label = "Open billing settings"

    /** The media's picture. The harness provides no image loader, so each is Image's named fallback. */
    private const val picture = "https://example.com/harbour.png"

    /** The content without its own heading, for a titled card, which has one. */
    @Composable
    private fun Prose() {
        PMText(size = PMTextSize.Sm, tone = PMTextTone.Secondary) { Text(body) }
    }

    /** The media's picture: edge to edge at 16:9, cropped to fill. */
    @Composable
    private fun Photograph(alt: String) {
        PMImage(alt = alt, aspectRatio = 16.0 / 9.0, fit = PMImageFit.Cover, src = picture)
    }

    /** Three photographs in a Carousel, the media of a linked card. */
    @Composable
    private fun Photographs() {
        PMCarousel(
            label = "Photographs",
            nextLabel = "Next photograph",
            previousLabel = "Previous photograph",
            slides = listOf(
                Triple("harbour", "Harbour", "A harbour at dusk"),
                Triple("ridge", "Ridge", "A pine ridge at noon"),
                Triple("cliffs", "Cliffs", "Red cliffs at sunset"),
            ).map { (id, name, alt) -> PMCarouselSlide(id = id, label = name, content = { Photograph(alt) }) },
        )
    }

    @Composable
    private fun Content() {
        PMStack(gap = PMSpaceStep.S2) {
            PMHeading(children = title, level = PMHeadingLevel.Level3)
            PMText(size = PMTextSize.Sm, tone = PMTextTone.Secondary) { Text(body) }
        }
    }

    override val entries: List<PMStateEntry>
        get() = listOf(
            PMStateEntry("default", expect = mapOf("as" to "div")) { PMCard { Content() } },
            PMStateEntry("patched padding", expect = mapOf("p" to "4", "patched" to "true")) {
                PMCard(patch = PMCardPatch(p = PMSpaceStep.S4)) { Content() }
            },
            PMStateEntry("patched radius", expect = mapOf("radius" to "sm", "patched" to "true")) {
                PMCard(patch = PMCardPatch(radius = PMRadiusStep.Sm)) { Content() }
            },
            PMStateEntry("as section", expect = mapOf("as" to "section")) {
                PMCard(`as` = PMCardAs.Section) { Content() }
            },
            PMStateEntry("titled", expect = mapOf("as" to "div", "headingLevel" to "2")) {
                PMCard(title = title) { Prose() }
            },
            PMStateEntry("titled section, level 3", expect = mapOf("as" to "section", "headingLevel" to "3")) {
                PMCard(`as` = PMCardAs.Section, headingLevel = PMCardHeadingLevel.HeadingLevel3, title = title) { Prose() }
            },
            PMStateEntry("linked", expect = mapOf("as" to "div", "interactive" to "true")) {
                PMCard(href = href, label = label) { Content() }
            },
            PMStateEntry("with media", expect = mapOf("as" to "div", "media" to "true")) {
                PMCard(title = title, media = { Photograph("A harbour at dusk") }) { Prose() }
            },
            PMStateEntry("a Carousel in a linked card's media", expect = mapOf("as" to "div", "interactive" to "true", "media" to "true")) {
                PMCard(href = href, label = label, media = { Photographs() }) { Content() }
            },
            PMStateEntry("small", expect = mapOf("size" to "sm")) {
                PMCard(size = PMCardSize.Sm) { Content() }
            },
            PMStateEntry("a record", expect = mapOf("size" to "md")) {
                PMCard(
                    title = person,
                    description = role,
                    leading = { PMAvatar(name = person) },
                    trailing = { PMBadge(children = "Available", tone = PMBadgeTone.Success) },
                ) { PMMeter(label = "Load", value = 6.0, max = 8.0, valueText = "6 of 8 issues") }
            },
            PMStateEntry("a linked record under a picture", expect = mapOf("interactive" to "true", "media" to "true", "size" to "sm")) {
                PMCard(
                    title = "Harbour",
                    description = "24 photographs",
                    trailing = { PMBadge(children = "Shared") },
                    size = PMCardSize.Sm,
                    href = href,
                    label = "Open the album Harbour",
                    media = { Photograph("A harbour at dusk") },
                )
            },
        )

    private const val person = "Priya Raman"
    private const val role = "Design lead, Platform"
}
