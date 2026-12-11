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
// `center` centres the text and the actions. In a Hero narrower than 26rem, as
// on a phone, the title takes the whole `display.md` step instead: the Hero's
// own width decides, not the screen's, because a Hero in a narrow column needs
// the smaller step on any device. A word wider than the line breaks rather
// than being cut off, as SwiftUI's text does.
//
// `media`, the page's picture (an Image or a VideoPlayer), is under the
// actions, as wide as the Hero, `space.7` below them, at every phone width.
// Where the Hero is offered at least 48rem and opens at the start, as on an
// iPad, the picture is beside the text on the trailing side: the two take
// equal halves, `space.8` apart, and the text is centred against the
// picture's height. The Hero's own width decides, as a Grid's does, and the
// title takes the step its half has room for. A centred Hero always stacks.
// The media part adds no padding, border, corner or fill: the Image or the
// VideoPlayer draws its own. VoiceOver reads the picture after the actions.
//
// The title has the header trait at level 1. No motion: a hero stands still.

import PolymorphTokens
import SwiftUI

public struct PMHero: PMHeroRendering {
  @Environment(\.pmTheme) private var theme
  private let props: PMHeroProps

  public init(props: PMHeroProps) {
    self.props = props
  }

  public var body: some View {
    let space = theme.defaultDensity.space
    let align = props.align ?? .start
    let centred = align == .center

    Group {
      if let media = props.media {
        PMHeroMediaLayout(beside: !centred, besideGap: space.s8, underGap: space.s7) {
          // The text before the picture, wherever the picture is drawn.
          text(centred: centred)
            .accessibilityElement(children: .contain)
            .accessibilitySortPriority(1)
          media
            .frame(maxWidth: .infinity)
        }
      } else {
        text(centred: centred)
      }
    }
    .padding(.top, space.s8)
    .padding(.bottom, space.s7)
    .accessibilityElement(children: .contain)
    .pmMember("Hero", attributes(align))
  }

  /// `align`, and `media` when the Hero has a picture.
  private func attributes(_ align: PMHeroAlign) -> [String: String] {
    var attributes = ["align": align.rawValue]
    if props.media != nil { attributes["media"] = "true" }
    return attributes
  }

  /// The title, the lede and the actions, `space.5` apart.
  private func text(centred: Bool) -> some View {
    let space = theme.defaultDensity.space
    let edge: Alignment = centred ? .center : .leading
    let narrow = PMRecipe.heroNarrowBelow

    return VStack(alignment: centred ? .center : .leading, spacing: space.s5) {
      // The display step for the Hero's width: `display.lg` from 26rem up,
      // `display.md` below. The wide candidate asks for exactly 26rem, so it
      // fits only when the Hero is at least that wide, then takes the width.
      ViewThatFits(in: .horizontal) {
        title(theme.display.lg)
          .frame(minWidth: narrow, idealWidth: narrow, maxWidth: .infinity, alignment: edge)
        title(theme.display.md)
          .frame(maxWidth: .infinity, alignment: edge)
      }
      if let lede = props.lede {
        // A lede is a paragraph, so it keeps the body face at `text.lg`'s size.
        Text(lede)
          .pmTextStyle(theme.text.lg.set(in: theme.fonts.body))
          .foregroundStyle(theme.colors.textSecondary.color)
          .fixedSize(horizontal: false, vertical: true)
          .frame(maxWidth: .infinity, alignment: edge)
      }
      if let actions = props.actions {
        PMInline(
          props: PMInlineProps(
            gap: .s3, justify: centred ? .center : .start, wrap: true, children: actions))
      }
    }
    .multilineTextAlignment(centred ? .center : .leading)
    .frame(maxWidth: .infinity, alignment: edge)
  }

  private func title(_ step: PMTextStyle) -> some View {
    Text(props.title)
      .pmTextStyle(step)
      .foregroundStyle(theme.colors.textPrimary.color)
      .fixedSize(horizontal: false, vertical: true)
      .accessibilityAddTraits(.isHeader)
      .accessibilityHeading(.h1)
  }
}

/// The text and the media of a Hero with media: side by side in equal halves,
/// `besideGap` apart and centred on each other, where `beside` holds and the
/// Hero is offered at least 48rem; otherwise the text over the media,
/// `underGap` apart, each as wide as the Hero.
struct PMHeroMediaLayout: Layout {
  let beside: Bool
  let besideGap: CGFloat
  let underGap: CGFloat

  /// Whether the two stand side by side at `width`.
  func sideBySide(_ width: CGFloat?) -> Bool {
    guard beside, let width else { return false }
    return width >= PMRecipe.heroMediaBesideFrom
  }

  func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
    let offered = proposal.width.flatMap { $0.isFinite ? $0 : nil }
    let sizes: [CGSize]
    if sideBySide(offered), let width = offered {
      let half = ProposedViewSize(width: max(0, (width - besideGap) / 2), height: nil)
      sizes = subviews.map { $0.sizeThatFits(half) }
      return CGSize(width: width, height: sizes.map(\.height).max() ?? 0)
    }
    sizes = subviews.map { $0.sizeThatFits(ProposedViewSize(width: offered, height: nil)) }
    let height =
      sizes.map(\.height).reduce(0, +) + underGap * CGFloat(max(0, sizes.count - 1))
    return CGSize(width: offered ?? (sizes.map(\.width).max() ?? 0), height: height)
  }

  func placeSubviews(
    in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()
  ) {
    if sideBySide(bounds.width) {
      let half = max(0, (bounds.width - besideGap) / 2)
      let offer = ProposedViewSize(width: half, height: nil)
      for (index, subview) in subviews.enumerated() {
        let height = subview.sizeThatFits(offer).height
        // The halves are the leading and the trailing one in the layout's direction.
        subview.place(
          at: CGPoint(
            x: bounds.minX + CGFloat(index) * (half + besideGap),
            y: bounds.midY - height / 2),
          anchor: .topLeading, proposal: offer)
      }
      return
    }
    let offer = ProposedViewSize(width: bounds.width, height: nil)
    var y = bounds.minY
    for subview in subviews {
      let height = subview.sizeThatFits(offer).height
      subview.place(at: CGPoint(x: bounds.minX, y: y), anchor: .topLeading, proposal: offer)
      y += height + underGap
    }
  }
}

/// Hero's states, from the spec's States table, and the wide title: a Hero at
/// least 26rem wide, laid out at an iPad's width and scaled to the canvas.
public struct HeroStates: PMStates {
  public let member = "Hero"

  public init() {}

  private static let title = "One vocabulary. Any number of faces."
  private static let lede =
    "Every design decision is made exactly once, referenced everywhere, verified by law, and "
    + "safely changeable — by people and by agents."
  private static let browse = "Browse components"
  private static let brief = "Read the brief"


  private static var primary: PMContent {
    AnyView(PMButton(props: PMButtonProps(label: browse)))
  }

  private static var both: PMContent {
    AnyView(
      Group {
        PMButton(props: PMButtonProps(label: browse))
        PMButton(props: PMButtonProps(label: brief, appearance: .ghostNeutral))
      })
  }

  public var entries: [PMStateEntry] {
    [
      PMStateEntry("opening moment", expect: ["align": "start"]) {
        PMHero(props: PMHeroProps(title: Self.title, lede: Self.lede, actions: Self.primary))
      },
      PMStateEntry("centered", expect: ["align": "center"]) {
        PMHero(
          props: PMHeroProps(
            title: Self.title, lede: Self.lede, actions: Self.both, align: .center))
      },
      PMStateEntry("title alone", expect: ["align": "start"]) {
        PMHero(props: PMHeroProps(title: Self.title))
      },
      PMStateEntry("a wide Hero — display.lg", expect: ["align": "start"]) {
        PMHero(props: PMHeroProps(title: Self.title, lede: Self.lede, actions: Self.primary))
          .pmFixtureWidth(PMFixtureWindow.narrowIPad)
      },
      PMStateEntry(
        "with media — under the actions on a phone",
        expect: ["align": "start", "media": "true", "contains": "Image"]
      ) {
        PMHero(
          props: PMHeroProps(
            title: Self.title, lede: Self.lede, actions: Self.primary,
            media: Self.picture(ratio: 4.0 / 3.0)))
      },
      PMStateEntry(
        "with media — beside the text in a Hero of 48rem or more",
        expect: ["align": "start", "media": "true", "contains": "Image"]
      ) {
        PMHero(
          props: PMHeroProps(
            title: Self.title, lede: Self.lede, actions: Self.primary,
            media: Self.picture(ratio: 4.0 / 3.0))
        )
        .pmFixtureWidth(PMFixtureWindow.landscapeIPad)
      },
      PMStateEntry(
        "centered, with media — under the actions at every width",
        expect: ["align": "center", "media": "true", "contains": "Image"]
      ) {
        PMHero(
          props: PMHeroProps(
            title: Self.title, lede: Self.lede, actions: Self.both, align: .center,
            media: Self.picture(ratio: 16.0 / 9.0)))
      },
    ]
  }

  /// A 160 by 100 picture as a data URL, Image's fixture's, so no entry waits on the network.
  private static let photograph =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAKAAAABkCAIAAACO1KzYAAAAsklEQVR42u3RQQ0AAAjEsHOE"
    + "D6zg/48NQppMwZrq0eNiAWABFmABFmABFmDAAizAAizAAizAgAVYgAVYgAVYgAUYsAALsAALsAALMGABFmABFmABFmDA"
    + "AizAAizAAizAAgxYgAVYgAVYgAUYsAALsAALsAALMGAXAAuwAAuwAAuwAAMWYAEWYAEWYAEGLMACLMACLMACLMCABViA"
    + "BViABViAAQuwAAuwAAuwAAMWYAHWvRZDr606XF3XhAAAAABJRU5ErkJggg=="

  /// The page's picture at `ratio`, cropped to fill.
  private static func picture(ratio: Double) -> PMContent {
    AnyView(
      PMImage(
        props: PMImageProps(
          src: photograph, alt: "The workbench showing one screen in three themes",
          aspectRatio: ratio, fit: .cover)))
  }
}
