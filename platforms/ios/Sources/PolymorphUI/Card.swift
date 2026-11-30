// Card (`design/components/card.md`): a bounded surface that groups related
// content. No variants: depth is the pairing's axis, so the shadow comes from
// the theme (`none` on a flat system, where the hairline border does the
// work), and the border is drawn at every depth. Cards do not nest.
//
// The interactive card navigates only. With `href`, a pressable layer covers
// the surface: one element named by `label` with the link trait, opening the
// URL through the environment's `openURL`, so the app decides where it goes.
// Given `onNavigate`, a press calls it with `href` in place of opening it, as
// Link does (`link.md` §Routing), so an app's router takes the card. The
// card's own content stays readable element by element beside it, as the web
// keeps it out of the link's name. Pressing it raises the shadow one step and
// strengthens the border, the web's hover; on a flat system the border is the
// whole change.
//
// `media` is a picture at the top, edge to edge: an Image, or a Carousel of
// them. It is drawn above the padded body and clipped to the surface's shape,
// so its top corners follow the card's radius. In a linked card the pressable
// layer covers the body and not the media, so the media's controls and a
// Carousel's swipe stay its own, and a tap on the media that no control in it
// takes opens the card, as List's trailing box hands its taps to the row.
//
// `title` is the card's one heading, before the content: the section-heading
// recipe Dashboard.Panel's title uses (`text.xs` uppercase in the secondary
// colour, `space.4` above the content), spoken as written, a header at
// `headingLevel` (2 by default) for VoiceOver's headings rotor. The level
// changes the outline, never the look.
//
// `patch` is the instance patch, rung 3 of the exception ladder: a space step
// for the padding (`px` and `py` over `p`, as on Stack) and a radius step,
// each in place of the surface's own.

import PolymorphTokens
import SwiftUI

public struct PMCard: PMCardRendering {
  @Environment(\.pmTheme) private var theme
  @Environment(\.openURL) private var openURL
  @State private var pressed = false
  private let props: PMCardProps

  public init(props: PMCardProps) {
    self.props = props
  }

  public var body: some View {
    let patch = props.patch
    let shape = RoundedRectangle(
      cornerRadius: patch?.radius.map { radius($0) } ?? theme.radius.surface)
    let link = props.href.flatMap(URL.init(string:))
    let interactive = link != nil
    let raised = interactive && pressed
    let motion = theme.defaultMotion
    let space = theme.defaultDensity.space
    let inset = theme.defaultDensity.inset.surface
    let spacing = PMSpacing(p: patch?.p, px: patch?.px, py: patch?.py)
    var attributes = spacing.attributes
    attributes["as"] = (props.as ?? .div).rawValue
    if interactive { attributes["interactive"] = "true" }
    if let radius = patch?.radius { attributes["radius"] = radius.rawValue }
    if patch != nil { attributes["patched"] = "true" }
    if props.title != nil {
      attributes["headingLevel"] = String((props.headingLevel ?? .headingLevel2).rawValue)
    }
    let horizontal = (spacing.px ?? spacing.p).map { space[$0] } ?? inset
    let vertical = (spacing.py ?? spacing.p).map { space[$0] } ?? inset
    if props.media != nil { attributes["media"] = "true" }

    return surface(horizontal: horizontal, vertical: vertical, link: link, shape: shape)
      .background(theme.colors.bgSurface.color, in: shape)
      .modifier(PMCardClip(shape: props.media == nil ? nil : shape))
      .overlay {
        shape.strokeBorder(
          (raised ? theme.colors.borderDefault : theme.colors.borderSubtle).color, lineWidth: 1)
      }
      .pmInsetShadow(theme.insetTop, in: shape)
      .pmShadow(raised ? theme.shadows.transient : theme.shadows.resting)
      .animation(
        motion.easing.standard.animation(duration: motion.duration.control), value: raised
      )
      .accessibilityElement(children: .contain)
      .pmMember("Card", attributes)
  }

  /// The padded content under the pressable layer, with the media above it
  /// when there is one.
  @ViewBuilder
  private func surface(
    horizontal: CGFloat, vertical: CGFloat, link: URL?, shape: RoundedRectangle
  ) -> some View {
    let body = content
      .frame(maxWidth: .infinity, alignment: .topLeading)
      .padding(.horizontal, horizontal)
      .padding(.vertical, vertical)
      .overlay { cover(link, shape: shape) }
    if let media = props.media {
      VStack(alignment: .leading, spacing: 0) {
        media
          .frame(maxWidth: .infinity)
          .modifier(PMCardMediaPress(press: link.map { link in { open(link) } }))
        body
      }
    } else {
      body
    }
  }

  /// The pressable layer: one element named by `label`, with the link trait.
  /// It covers the surface, or the body under the media.
  @ViewBuilder
  private func cover(_ link: URL?, shape: RoundedRectangle) -> some View {
    if let link {
      Button {
        open(link)
      } label: {
        if props.media == nil {
          shape.fill(.clear).contentShape(shape)
        } else {
          Rectangle().fill(.clear).contentShape(.rect)
        }
      }
      .buttonStyle(PMCardPress(pressed: $pressed))
      .accessibilityLabel(Text(props.label ?? props.href ?? ""))
      .accessibilityRemoveTraits(.isButton)
      .accessibilityAddTraits(.isLink)
    }
  }

  /// The app's router when it passed one, else the environment's link opener.
  private func open(_ link: URL) {
    if let onNavigate = props.onNavigate, let href = props.href {
      onNavigate(href)
    } else {
      openURL(link)
    }
  }
}

extension PMCard {
  /// The children, under the title when there is one.
  @ViewBuilder private var content: some View {
    if let title = props.title {
      VStack(alignment: .leading, spacing: theme.defaultDensity.space.s4) {
        // The uppercase is drawn only: the title is spoken as written.
        Text(title)
          .textCase(.uppercase)
          .pmTextStyle(theme.text.xs)
          .foregroundStyle(theme.colors.textSecondary.color)
          .fixedSize(horizontal: false, vertical: true)
          .accessibilityLabel(Text(title))
          .accessibilityAddTraits(.isHeader)
          .accessibilityHeading(heading(props.headingLevel ?? .headingLevel2))
        props.children
      }
    } else {
      props.children ?? AnyView(EmptyView())
    }
  }

  /// The heading level VoiceOver reads for the title.
  private func heading(_ level: PMCardHeadingLevel) -> AccessibilityHeadingLevel {
    switch level {
    case .headingLevel2: .h2
    case .headingLevel3: .h3
    case .headingLevel4: .h4
    }
  }

  /// A radius step's length.
  private func radius(_ step: PMRadiusStep) -> CGFloat {
    switch step {
    case .none: theme.radius.none
    case .sm: theme.radius.sm
    case .md: theme.radius.md
    case .lg: theme.radius.lg
    case .pill: theme.radius.pill
    }
  }
}

/// With media, the surface clips what it holds to its shape, so the media's
/// top corners follow the card's radius. Without, nothing is clipped.
private struct PMCardClip: ViewModifier {
  let shape: RoundedRectangle?

  func body(content: Content) -> some View {
    if let shape {
      content.clipShape(shape)
    } else {
      content
    }
  }
}

/// The media's share of a linked card's press: a tap that no control in the
/// media takes opens the card. Without a link, the media takes no tap.
private struct PMCardMediaPress: ViewModifier {
  let press: (@MainActor () -> Void)?

  func body(content: Content) -> some View {
    if let press {
      content
        .contentShape(.rect)
        .onTapGesture { press() }
    } else {
      content
    }
  }
}

/// Reports the covering button's pressed state to the card, which draws it on
/// the whole surface rather than on the transparent layer.
private struct PMCardPress: ButtonStyle {
  @Binding var pressed: Bool

  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .onChange(of: configuration.isPressed) { _, isPressed in pressed = isPressed }
  }
}

/// Card's states, from the spec's States table.
public struct CardStates: PMStates {
  public let member = "Card"

  public init() {}

  private static let title = "Billing"
  private static let body = "Invoices, payment methods and the plan this workspace is on."
  private static let href = "https://example.com/settings/billing"
  private static let label = "Open billing settings"

  /// A 160 by 100 picture as a data URL, Image's fixture's, so no entry waits on the network.
  private static let picture =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAKAAAABkCAIAAACO1KzYAAAAsklEQVR42u3RQQ0AAAjEsHOE"
    + "D6zg/48NQppMwZrq0eNiAWABFmABFmABFmDAAizAAizAAizAgAVYgAVYgAVYgAUYsAALsAALsAALMGABFmABFmABFmDA"
    + "AizAAizAAizAAgxYgAVYgAVYgAUYsAALsAALsAALMGAXAAuwAAuwAAuwAAMWYAEWYAEWYAEGLMACLMACLMACLMCABViA"
    + "BViABViAAQuwAAuwAAuwAAMWYAHWvRZDr606XF3XhAAAAABJRU5ErkJggg=="

  /// The media's picture: edge to edge at 16:9, cropped to fill.
  private static func photograph(_ alt: String) -> PMContent {
    AnyView(
      PMImage(props: PMImageProps(src: picture, alt: alt, aspectRatio: 16.0 / 9.0, fit: .cover)))
  }

  /// Three photographs in a Carousel, the media of a linked card.
  private static func photographs() -> PMContent {
    AnyView(
      PMCarousel(
        props: PMCarouselProps(
          slides: [
            ("harbour", "Harbour", "A harbour at dusk"), ("ridge", "Ridge", "A pine ridge at noon"),
            ("cliffs", "Cliffs", "Red cliffs at sunset"),
          ].map { id, label, alt in
            PMCarouselSlide(id: id, label: label, content: photograph(alt))
          },
          label: "Photographs",
          previousLabel: "Previous photograph",
          nextLabel: "Next photograph")))
  }

  /// The content without its own heading, for a titled card, which has one.
  private func prose() -> PMContent {
    AnyView(
      PMText(props: PMTextProps(size: .sm, tone: .secondary, children: AnyView(Text(Self.body)))))
  }

  private func content() -> PMContent {
    AnyView(
      PMStack(
        props: PMStackProps(
          gap: .s2,
          children: AnyView(
            Group {
              PMHeading(props: PMHeadingProps(level: .level3, children: Self.title))
              PMText(
                props: PMTextProps(size: .sm, tone: .secondary, children: AnyView(Text(Self.body))))
            }))))
  }

  public var entries: [PMStateEntry] {
    [
      PMStateEntry("default", expect: ["as": "div"]) {
        PMCard(props: PMCardProps(children: content()))
      },
      PMStateEntry("patched padding", expect: ["p": "4", "patched": "true"]) {
        PMCard(props: PMCardProps(patch: PMCardPatch(p: .s4), children: content()))
      },
      PMStateEntry("patched radius", expect: ["radius": "sm", "patched": "true"]) {
        PMCard(props: PMCardProps(patch: PMCardPatch(radius: .sm), children: content()))
      },
      PMStateEntry("as section", expect: ["as": "section"]) {
        PMCard(props: PMCardProps(as: .section, children: content()))
      },
      PMStateEntry("titled", expect: ["as": "div", "headingLevel": "2"]) {
        PMCard(props: PMCardProps(title: Self.title, children: prose()))
      },
      PMStateEntry("titled section, level 3", expect: ["as": "section", "headingLevel": "3"]) {
        PMCard(
          props: PMCardProps(
            title: Self.title, headingLevel: .headingLevel3, as: .section, children: prose()))
      },
      PMStateEntry("linked", expect: ["as": "div", "interactive": "true"]) {
        PMCard(props: PMCardProps(href: Self.href, label: Self.label, children: content()))
      },
      PMStateEntry("with media", expect: ["as": "div", "media": "true"]) {
        PMCard(
          props: PMCardProps(
            title: Self.title, media: Self.photograph("A harbour at dusk"), children: prose()))
      },
      PMStateEntry(
        "a Carousel in a linked card's media",
        expect: ["as": "div", "interactive": "true", "media": "true"]
      ) {
        PMCard(
          props: PMCardProps(
            href: Self.href, label: Self.label, media: Self.photographs(), children: content()))
      },
    ]
  }
}
