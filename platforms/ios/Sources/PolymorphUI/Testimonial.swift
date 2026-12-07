// Testimonial (`design/components/testimonial.md`): one customer's words and
// who said them, on a public page. Content, not a surface, as Stat is: a
// column `space-4` apart, start-aligned, of the rating, the quote and the
// caption. Each part is drawn only when its prop is given.
//
// The rating is Rating's shown form at `sm`: one image named by `ratingLabel`
// ("Rating: 5 out of 5"), its numerals Rating's. The quote is the lede's step
// (`text.lg` in the body face, as Hero's lede) in `text.primary`, between the
// quotation marks of the environment's locale, so the member writes none a
// language would change. The caption is a row `space-3` apart, centred on its
// lines: Avatar at `md` without a label, hidden beside the name, and only with
// `src`, because initials would repeat the name; then the name in `text.sm`
// `text.primary` over the role in `text.sm` `text.secondary`. With `href` the
// name is a standalone Link, which opens it or hands it to `onNavigate`. A
// long word breaks rather than being cut off, as SwiftUI's text does.
//
// VoiceOver reads the parts in the order they are drawn: the rating's
// sentence, the quote, then the name and the role. The member holds no
// control of its own; a linked name is Link's.

import PolymorphTokens
import SwiftUI

public struct PMTestimonial: PMTestimonialRendering {
  @Environment(\.pmTheme) private var theme
  @Environment(\.locale) private var locale
  private let props: PMTestimonialProps

  public init(props: PMTestimonialProps) {
    self.props = props
  }

  public var body: some View {
    let space = theme.defaultDensity.space
    let colors = theme.colors
    VStack(alignment: .leading, spacing: space.s4) {
      if let rating = props.rating {
        PMRating(
          props: PMRatingProps(
            // Rating's sentence is the whole of `ratingLabel`, so this name is never read.
            label: props.name, value: rating, readOnly: true, size: .sm,
            messages: PMRatingMessages(
              mark: { _, numeral in numeral },
              shown: { _, value, max in
                props.ratingLabel?(value, max)
                  ?? PMStrings.testimonialRatingLabel(value: value, max: max)
              })))
      }
      Text(quoted)
        .pmTextStyle(theme.text.lg.set(in: theme.fonts.body))
        .foregroundStyle(colors.textPrimary.color)
        .fixedSize(horizontal: false, vertical: true)
        .frame(maxWidth: .infinity, alignment: .leading)
      caption
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    .accessibilityElement(children: .contain)
    .pmMember("Testimonial")
  }

  /// The quote between the locale's own quotation marks.
  private var quoted: String {
    let open = locale.quotationBeginDelimiter ?? "“"
    let close = locale.quotationEndDelimiter ?? "”"
    return "\(open)\(props.quote)\(close)"
  }

  private var caption: some View {
    let space = theme.defaultDensity.space
    let colors = theme.colors
    return HStack(alignment: .center, spacing: space.s3) {
      if let src = props.src {
        PMAvatar(props: PMAvatarProps(name: props.name, src: src, size: .md))
      }
      VStack(alignment: .leading, spacing: 0) {
        if let href = props.href {
          PMLink(
            props: PMLinkProps(
              href: href, onNavigate: props.onNavigate, variant: .standalone,
              children: props.name))
        } else {
          Text(props.name)
            .pmTextStyle(theme.text.sm)
            .foregroundStyle(colors.textPrimary.color)
            .fixedSize(horizontal: false, vertical: true)
        }
        if let role = props.role {
          Text(role)
            .pmTextStyle(theme.text.sm)
            .foregroundStyle(colors.textSecondary.color)
            .fixedSize(horizontal: false, vertical: true)
        }
      }
      .frame(maxWidth: .infinity, alignment: .leading)
    }
  }
}

/// Testimonial's states, from the spec's States table. The picture is a URL
/// the harness does not load, so Avatar draws its initials, as it does while
/// a picture loads.
public struct TestimonialStates: PMStates {
  public let member = "Testimonial"

  public init() {}

  private static let quote =
    "We moved our whole product onto it in a week, and nobody has argued about a margin since."
  private static let longQuote =
    "Before, every team had its own idea of what a button was, and every review turned into an "
    + "argument about spacing. Now the argument is over before it starts, our designers spend "
    + "their time on the problems our customers actually have, and the product finally looks "
    + "like one product from the sign-in page to the last settings screen."
  private static let name = "Ada Okonkwo"
  private static let role = "Head of design, Relay"
  private static let picture = "https://example.com/avatars/ada.png"

  public var entries: [PMStateEntry] {
    [
      PMStateEntry("a quote with its author") {
        PMTestimonial(
          props: PMTestimonialProps(
            quote: Self.quote, name: Self.name, role: Self.role, src: Self.picture))
      },
      PMStateEntry("with a rating", expect: ["contains": "Rating[readonly=true]"]) {
        PMTestimonial(
          props: PMTestimonialProps(
            quote: Self.quote, name: Self.name, role: Self.role, src: Self.picture, rating: 5))
      },
      PMStateEntry("linked to its source", expect: ["contains": "Link"]) {
        PMTestimonial(
          props: PMTestimonialProps(
            quote: Self.quote, name: Self.name, role: Self.role,
            href: "https://example.com/case-studies/relay"))
      },
      PMStateEntry("the name alone — no picture, role, rating or link") {
        PMTestimonial(props: PMTestimonialProps(quote: Self.quote, name: Self.name))
      },
      PMStateEntry("long copy", expect: ["contains": "Rating[readonly=true]"]) {
        PMTestimonial(
          props: PMTestimonialProps(
            quote: Self.longQuote, name: "Maximiliana Oyelaran-Featherstonehaugh",
            role:
              "Vice president of product design and research, Northwind Logistics International",
            src: Self.picture, rating: 4.5))
      },
    ]
  }
}
