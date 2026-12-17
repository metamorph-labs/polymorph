// Bespoke (rung 4 of the exception ladder, `docs/rules.md`): a declared zone
// for what the vocabulary does not cover. On the web it is a `display:
// contents` wrapper that carries its `reason`, draws nothing and lets every
// token cascade in. Here it is its children as they are, under the same theme,
// and draws nothing of its own: the zone is a declaration, and the work inside
// it still reads the theme and keeps every accessibility law.
//
// A zone that is a Grid's own child is the Grid's cell (`grid.md`), as on the
// web, where the zone is a block box there: it draws its contents in one
// column, at the leading edge of the cell, so the Grid places it as one view.
// Elsewhere several views in the zone are its parent's views, as the web's
// `display: contents` makes them.
//
// `reason` is for a reviewer reading the inventory, not for a person using the
// screen, so it is not spoken. The member's identifier carries no attributes,
// because an identifier's values hold no spaces and a reason is a sentence.

import PolymorphTokens
import SwiftUI

public struct PMBespoke: PMBespokeRendering {
  @Environment(\.pmGridCell) private var gridCell
  private let props: PMBespokeProps

  public init(props: PMBespokeProps) {
    self.props = props
  }

  public var body: some View {
    Group {
      if let children = props.children {
        if gridCell {
          VStack(alignment: .leading, spacing: 0) { children }
            .frame(maxWidth: .infinity, alignment: .leading)
        } else {
          children
        }
      }
    }
    .accessibilityElement(children: .contain)
    .pmMember("Bespoke")
  }
}

/// Bespoke's states: a zone around work the vocabulary has no member for,
/// drawn from the theme's tokens.
public struct BespokeStates: PMStates {
  public let member = "Bespoke"

  public init() {}

  private static let reason =
    "Promo illustration: overlapping discs the vocabulary has no shape primitive for."

  public var entries: [PMStateEntry] {
    [
      PMStateEntry("a zone with its reason", expect: ["contains": "Badge"]) {
        PMBespoke(props: PMBespokeProps(reason: Self.reason, children: PMContent(BespokeSample())))
      }
    ]
  }
}

/// Overlapping discs in the accent roles, beside a Badge the zone composes.
private struct BespokeSample: View {
  @Environment(\.pmTheme) private var theme

  var body: some View {
    let side = theme.defaultDensity.space.s10
    // The second disc covers half the first.
    let overlap = side / 2
    HStack(spacing: theme.defaultDensity.space.s4) {
      ZStack(alignment: .leading) {
        Circle().fill(theme.colors.accentSubtle.color).frame(width: side, height: side)
        Circle().fill(theme.colors.accentBg.color).frame(width: side, height: side)
          .offset(x: overlap)
      }
      .frame(width: side + overlap, alignment: .leading)
      .accessibilityHidden(true)
      PMBadge(props: PMBadgeProps(tone: .accent, children: "New"))
    }
  }
}
