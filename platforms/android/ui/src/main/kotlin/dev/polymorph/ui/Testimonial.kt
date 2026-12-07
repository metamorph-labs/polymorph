// Testimonial (`design/components/testimonial.md`): one customer's words and
// who said them, on a public page. Content, not a surface, as Stat is: a
// column `space-4` apart, start-aligned, of the rating, the quote and the
// caption. Each part is drawn only when its prop is given.
//
// The rating is Rating's shown form at `sm`: one image named by `ratingLabel`
// ("Rating: 5 out of 5"), its numerals Rating's. The quote is the lede's step
// (`text.lg` in the body face, as Hero's lede) in `text.primary`, between
// quotation marks. Compose's common text library has no locale's quotation
// marks, so they are two of the app's strings (`quotationOpen`,
// `quotationClose`), which an app translates with its other words, where the
// web and SwiftUI read the language's own. The caption is a row `space-3` apart,
// centred on its lines: Avatar at `md` without a label, hidden beside the
// name, and only with `src`, because initials would repeat the name; then the
// name in `text.sm` `text.primary` over the role in `text.sm`
// `text.secondary`. With `href` the name is a standalone Link, which opens it
// through the URI handler or hands it to `onNavigate`. A long word breaks
// rather than being cut off, as Compose's text does, and a right-to-left
// layout puts the picture at the right of the name.
//
// TalkBack reads the parts in the order they are drawn: the rating's
// sentence, the quote, then the name and the role. The member holds no
// control of its own; a linked name is Link's.

package dev.polymorph.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier

object PMTestimonial : PMTestimonialRendering {
    @Composable
    override fun Render(props: PMTestimonialProps) {
        val theme = PM.theme
        val colors = theme.colors
        val space = theme.defaultDensity.spacing
        val strings = PMSpecDefault.strings
        val ratingLabel = props.ratingLabel ?: strings.testimonialRatingLabel

        Column(
            Modifier.pmMember("Testimonial").fillMaxWidth(),
            verticalArrangement = Arrangement.spacedBy(space.s4),
            horizontalAlignment = Alignment.Start,
        ) {
            props.rating?.let { rating ->
                PMRating(
                    // Rating's sentence is the whole of `ratingLabel`, so this name is never read.
                    label = props.name,
                    value = rating,
                    readOnly = true,
                    size = PMControlSize.Sm,
                    messages = PMRatingMessages(
                        mark = { _, numeral -> numeral },
                        shown = { _, value, max -> ratingLabel(value, max) },
                    ),
                )
            }
            Text(
                text = PMSpecDefault.strings.quotationOpen + props.quote + PMSpecDefault.strings.quotationClose,
                style = theme.text.lg.inBodyFace(theme).textStyle,
                color = colors.textPrimary.color,
                modifier = Modifier.fillMaxWidth(),
            )
            Row(
                horizontalArrangement = Arrangement.spacedBy(space.s3),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                props.src?.let { PMAvatar(name = props.name, src = it, size = PMControlSize.Md) }
                Column(Modifier.weight(1f)) {
                    val href = props.href
                    if (href != null) {
                        PMLink(
                            children = props.name,
                            href = href,
                            onNavigate = props.onNavigate,
                            variant = PMLinkVariant.Standalone,
                        )
                    } else {
                        Text(text = props.name, style = theme.text.sm.textStyle, color = colors.textPrimary.color)
                    }
                    props.role?.let {
                        Text(text = it, style = theme.text.sm.textStyle, color = colors.textSecondary.color)
                    }
                }
            }
        }
    }
}

/**
 * Testimonial's states, from the spec's States table. The picture is a URL the harness has no
 * loader for, so Avatar draws its initials, as it does while a picture loads.
 */
object TestimonialStates : PMStates {
    override val member = "Testimonial"

    private const val quote =
        "We moved our whole product onto it in a week, and nobody has argued about a margin since."
    private const val longQuote =
        "Before, every team had its own idea of what a button was, and every review turned into an " +
            "argument about spacing. Now the argument is over before it starts, our designers spend " +
            "their time on the problems our customers actually have, and the product finally looks " +
            "like one product from the sign-in page to the last settings screen."
    private const val name = "Ada Okonkwo"
    private const val role = "Head of design, Relay"
    private const val picture = "https://example.com/avatars/ada.png"

    override val entries: List<PMStateEntry>
        get() = listOf(
            PMStateEntry("a quote with its author") {
                PMTestimonial(quote = quote, name = name, role = role, src = picture)
            },
            PMStateEntry("with a rating", expect = mapOf("contains" to "Rating")) {
                PMTestimonial(quote = quote, name = name, role = role, src = picture, rating = 5.0)
            },
            PMStateEntry("linked to its source", expect = mapOf("contains" to "Link")) {
                PMTestimonial(quote = quote, name = name, role = role, href = "https://example.com/case-studies/relay")
            },
            PMStateEntry("the name alone — no picture, role, rating or link") {
                PMTestimonial(quote = quote, name = name)
            },
            PMStateEntry("long copy", expect = mapOf("contains" to "Rating")) {
                PMTestimonial(
                    quote = longQuote,
                    name = "Maximiliana Oyelaran-Featherstonehaugh",
                    role = "Vice president of product design and research, Northwind Logistics International",
                    src = picture,
                    rating = 4.5,
                )
            },
        )
}
