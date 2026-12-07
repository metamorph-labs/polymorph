// FeatureGrid (`design/components/feature-grid.md`): a grid of short points
// that says what a product offers, under a public page's Hero. Each point is
// an icon, a title and a sentence or two; a title with an `href` opens a page
// about the point.
//
// The columns are Grid's ladder on the grid's own width: `columns` across
// from 44rem, half of them rounded up from 28rem, one below, so a grid on an
// iPhone draws one column and on an iPad its count. A feature alone on the
// last row keeps its track. Each feature is two rows of the grid, the mark and
// then the title over its description, so the titles of one row start on one
// line when a feature in it has no mark; a row in which no feature has a mark
// has no mark row. The tracks are `space.6` apart and the rows `space.7`;
// narrower than 30rem, `space.5` and `space.6`.
//
// The mark is the icon at `lg` on a `space.8` tile of the accent's subtle
// fill, `radius.md`, `space.4` above the title, and hidden from VoiceOver: the
// title says what the point is. The title is `text.lg` in `text.primary` at
// every heading level, and the description `text.md` in `text.secondary`,
// `space.2` under it. A long word breaks rather than widening its track.
//
// A title is a heading at `headingLevel`, so VoiceOver's headings rotor moves
// through the features. A linked title is a SwiftUI `Link` inside it, in
// Link's `standalone` colour at the title's step, underlined under the pointer
// and while pressed, opened through the environment's `openURL` or handed to
// `onNavigate` (`link.md` §Routing). An empty grid draws nothing: a section
// with no points is the page's to leave out. Nothing moves.

import PolymorphTokens
import SwiftUI

public struct PMFeatureGrid: PMFeatureGridRendering {
  @Environment(\.pmTheme) private var theme
  private let props: PMFeatureGridProps

  public init(props: PMFeatureGridProps) {
    self.props = props
  }

  public var body: some View {
    let columns = props.columns ?? .columns3
    let level = props.headingLevel ?? .headingLevel2
    let space = theme.defaultDensity.space

    if !props.features.isEmpty {
      FeatureGridLayout(
        ceiling: columns.rawValue, gap: space.s6, rowGap: space.s7, narrowGap: space.s5,
        narrowRowGap: space.s6
      ) {
        ForEach(props.features, id: \.id) { feature in
          FeatureGridMark(icon: feature.icon)
          FeatureGridCopy(feature: feature, level: level, onNavigate: props.onNavigate)
        }
      }
      .accessibilityElement(children: .contain)
      .pmMember("FeatureGrid", ["columns": String(columns.rawValue)])
    }
  }
}

/// The mark: the icon on the accent's subtle tile, with the room under it as
/// its own margin. No icon is no mark, which takes no room.
private struct FeatureGridMark: View {
  @Environment(\.pmTheme) private var theme
  let icon: PMIconRole?

  var body: some View {
    if let icon {
      let space = theme.defaultDensity.space
      PMIconView(icon, size: .lg)
        .foregroundStyle(theme.colors.accentText.color)
        .frame(width: space.s8, height: space.s8)
        .background(
          theme.colors.accentSubtle.color, in: RoundedRectangle(cornerRadius: theme.radius.md)
        )
        .padding(.bottom, space.s4)
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityHidden(true)
    } else {
      Color.clear.frame(width: 0, height: 0)
    }
  }
}

/// The title over its description.
private struct FeatureGridCopy: View {
  @Environment(\.pmTheme) private var theme
  let feature: PMFeatureGridItem
  let level: PMFeatureGridHeadingLevel
  let onNavigate: (@MainActor (String) -> Void)?

  var body: some View {
    VStack(alignment: .leading, spacing: theme.defaultDensity.space.s2) {
      title
        .accessibilityAddTraits(.isHeader)
        .accessibilityHeading(heading)
      Text(feature.description)
        .pmTextStyle(theme.text.md)
        .foregroundStyle(theme.colors.textSecondary.color)
        .fixedSize(horizontal: false, vertical: true)
    }
    .multilineTextAlignment(.leading)
    .frame(maxWidth: .infinity, alignment: .leading)
  }

  @ViewBuilder private var title: some View {
    let words = Text(feature.title)
      .pmTextStyle(theme.text.lg)
      .fixedSize(horizontal: false, vertical: true)
    if let href = feature.href, let url = URL(string: href) {
      Link(destination: url) { words }
        .buttonStyle(FeatureGridLinkStyle())
        .pmRoutes(href, to: onNavigate)
        .pmMember("FeatureGrid", ["part": "link"])
    } else {
      words.foregroundStyle(theme.colors.textPrimary.color)
    }
  }

  /// The level VoiceOver's headings rotor lists the title at.
  private var heading: AccessibilityHeadingLevel {
    switch level {
    case .headingLevel2: .h2
    case .headingLevel3: .h3
    case .headingLevel4: .h4
    }
  }
}

/// A linked title: Link's `standalone` colour, the accent's text, underlined
/// under the pointer and while pressed. Its hit area is the hit target around
/// the words and takes no room, so a linked title sits as close to its
/// description as a read one.
private struct FeatureGridLinkStyle: ButtonStyle {
  func makeBody(configuration: Configuration) -> some View {
    FeatureGridLinkFace(pressed: configuration.isPressed) { configuration.label }
  }
}

private struct FeatureGridLinkFace<Label: View>: View {
  @Environment(\.pmTheme) private var theme
  @State private var hovering = false
  let pressed: Bool
  @ViewBuilder let label: () -> Label

  var body: some View {
    let accent = theme.colors.accentText.color
    label()
      .foregroundStyle(accent)
      .underline(hovering || pressed, color: accent)
      .onHover { hovering = $0 }
      .pmHitRegion()
  }
}

/// The features in rows of the columns the width admits, each feature two
/// subviews in order, its mark and its copy. A row's marks share one row, as
/// tall as its tallest mark, so the titles of a row start on one line, and a
/// row without marks has none.
private struct FeatureGridLayout: Layout {
  let ceiling: Int
  let gap: CGFloat
  let rowGap: CGFloat
  /// The gaps narrower than 30rem.
  let narrowGap: CGFloat
  let narrowRowGap: CGFloat

  private struct Plan {
    let count: Int
    let track: CGFloat
    let gap: CGFloat
    let rowGap: CGFloat
    /// Per row, its marks' height and its copies' height.
    let rows: [(marks: CGFloat, copy: CGFloat)]

    var height: CGFloat {
      rows.reduce(0) { $0 + $1.marks + $1.copy } + rowGap * CGFloat(max(0, rows.count - 1))
    }
  }

  private func plan(_ width: CGFloat?, _ subviews: Subviews) -> Plan {
    let features = subviews.count / 2
    let natural = { (index: Int) in subviews[index].sizeThatFits(.unspecified).width }
    let measured = width ?? (0..<subviews.count).map(natural).max() ?? 0
    let narrow = measured < PMRecipe.featureGridNarrowBelow
    let gap = narrow ? narrowGap : self.gap
    let rowGap = narrow ? narrowRowGap : self.rowGap
    let count = width.map { PMGridLayout.columns(ceiling: ceiling, width: $0) } ?? 1
    let track = max(0, (measured - gap * CGFloat(count - 1)) / CGFloat(count))
    let offer = ProposedViewSize(width: track, height: nil)
    let rows = stride(from: 0, to: features, by: count).map { first in
      let row = first..<min(first + count, features)
      return (
        marks: row.map { subviews[$0 * 2].sizeThatFits(offer).height }.max() ?? 0,
        copy: row.map { subviews[$0 * 2 + 1].sizeThatFits(offer).height }.max() ?? 0
      )
    }
    return Plan(count: count, track: track, gap: gap, rowGap: rowGap, rows: rows)
  }

  func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
    let width = proposal.width.flatMap { $0.isFinite ? $0 : nil }
    let plan = plan(width, subviews)
    return CGSize(width: width ?? plan.track, height: plan.height)
  }

  func placeSubviews(
    in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()
  ) {
    let plan = plan(bounds.width, subviews)
    let offer = ProposedViewSize(width: plan.track, height: nil)
    var y = bounds.minY
    for (index, row) in plan.rows.enumerated() {
      for column in 0..<plan.count {
        let feature = index * plan.count + column
        guard feature * 2 + 1 < subviews.count else { break }
        let x = bounds.minX + CGFloat(column) * (plan.track + plan.gap)
        subviews[feature * 2].place(at: CGPoint(x: x, y: y), anchor: .topLeading, proposal: offer)
        subviews[feature * 2 + 1].place(
          at: CGPoint(x: x, y: y + row.marks), anchor: .topLeading, proposal: offer)
      }
      y += row.marks + row.copy + plan.rowGap
    }
  }
}

/// FeatureGrid's states, from the spec's States table. The harness's canvas
/// is narrower than 28rem, where a grid draws one column, so the entries that
/// show a count across lay the grid out at an iPad's width, scaled to fit.
public struct FeatureGridStates: PMStates {
  public let member = "FeatureGrid"

  public init() {}

  private static let features = [
    PMFeatureGridItem(
      id: "accessible", title: "Accessible",
      description: "Every component works from the keyboard and a screen reader.", icon: .visible),
    PMFeatureGridItem(
      id: "languages", title: "Any language",
      description: "Every word can be replaced, and layouts flip for right-to-left languages.",
      icon: .comment),
    PMFeatureGridItem(
      id: "responsive", title: "Responsive",
      description: "Components fit the space they are given, from a phone to a wide screen.",
      icon: .device),
    PMFeatureGridItem(
      id: "themes", title: "Light and dark",
      description: "Every look comes in light and dark, and can follow the device.",
      icon: .modeDark),
    PMFeatureGridItem(
      id: "no-build", title: "No build needed",
      description: "A plain HTML page can use the components from a script tag.", icon: .code),
    PMFeatureGridItem(
      id: "bundles", title: "Small bundles",
      description: "What a product ships is measured against budgets.", icon: .download),
  ]

  /// The same features with no icons.
  private static var plain: [PMFeatureGridItem] {
    features.map { PMFeatureGridItem(id: $0.id, title: $0.title, description: $0.description) }
  }

  /// The first three features, the first and the last with a page of their own.
  private static var linked: [PMFeatureGridItem] {
    features.prefix(3).enumerated().map { at, feature in
      var next = feature
      if at != 1 { next.href = "#\(feature.id)" }
      return next
    }
  }

  /// A long title, an unbroken word and a long description beside short ones, and one mark missing.
  private static let long = [
    PMFeatureGridItem(
      id: "long",
      title: "Internationalisation, localisation and right-to-left layouts in every component",
      description:
        "Every word a component shows can be replaced with yours, every number and date is "
        + "written in the reader’s own convention, and every layout flips for Arabic, Hebrew and "
        + "Persian without a line of code from you.",
      icon: .comment),
    PMFeatureGridItem(
      id: "unbroken", title: "Supercalifragilisticexpialidociously",
      description: "A word longer than its column breaks rather than widening it."),
    PMFeatureGridItem(
      id: "short", title: "Typed", description: "A wrong value shows as you write it.",
      icon: .codeBlock),
  ]

  public var entries: [PMStateEntry] {
    let wide = PMFixtureWindow.twoRegionIPad
    return [
      PMStateEntry("three across — six features with marks", expect: ["columns": "3"]) {
        PMFeatureGrid(props: PMFeatureGridProps(features: Self.features))
          .pmFixtureWidth(wide)
      },
      PMStateEntry("two across", expect: ["columns": "2"]) {
        PMFeatureGrid(
          props: PMFeatureGridProps(features: Array(Self.features.prefix(4)), columns: .columns2)
        )
        .pmFixtureWidth(wide)
      },
      PMStateEntry("four across", expect: ["columns": "4"]) {
        PMFeatureGrid(props: PMFeatureGridProps(features: Self.features, columns: .columns4))
          .pmFixtureWidth(wide)
      },
      PMStateEntry("no marks — no row is drawn for them", expect: ["columns": "3"]) {
        PMFeatureGrid(props: PMFeatureGridProps(features: Self.plain))
          .pmFixtureWidth(wide)
      },
      PMStateEntry(
        "features that link — a read one between them",
        expect: ["columns": "3", "contains": "FeatureGrid[part=link]"]
      ) {
        PMFeatureGrid(props: PMFeatureGridProps(features: Self.linked))
      },
      PMStateEntry("long copy and a missing mark", expect: ["columns": "3"]) {
        PMFeatureGrid(props: PMFeatureGridProps(features: Self.long))
          .pmFixtureWidth(wide)
      },
      PMStateEntry("titles at level 3", expect: ["columns": "3"]) {
        PMFeatureGrid(
          props: PMFeatureGridProps(
            features: Array(Self.features.prefix(3)), headingLevel: .headingLevel3))
      },
      PMStateEntry(
        "empty — the page leaves the section out", expect: ["hidden": "true", "renders": "nothing"]
      ) {
        PMFeatureGrid(props: PMFeatureGridProps(features: []))
      },
    ]
  }
}
