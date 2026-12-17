// Grid (`design/components/grid.md`): equal tracks for card fields, stat rows
// and form pairs. `columns` is a ceiling, not a guarantee: the width the Grid is
// offered decides how many it draws (all of them from 44rem, half rounded up
// from 28rem, one below), never the device, because a Grid in a sheet and a
// Grid on a page differ in width at the same moment. A custom `Layout` reads
// the offered width directly, which the web's container query approximates
// with twelve tracks and spans. Children fill tracks in order; every cell in a
// row is offered the track's width, so content never overflows its track.
//
// `minColumns` is the floor: the fewest columns the Grid draws however narrow
// it is, held at `columns` at most, so a grid of thumbnails stays two or three
// across on a phone and its cells grow narrower (`grid.md`, The floor). Below
// 28rem it draws the floor, from 28rem the larger of half the ceiling and the
// floor, from 44rem the ceiling. The floor holds at every text size, because
// it is the author's count of tiles. The root carries `min-columns` when the
// floor in use is two or more.
//
// A Bespoke zone that is the Grid's own child is one cell, as on the web: the
// Grid tells its children they are its cells (`pmGridCell`), and the zone draws
// its contents as one view. Elsewhere a zone's contents are its parent's views,
// so in a Grid each of them would take a track of its own.
//
// `patch` is the instance patch, as on Stack.

import PolymorphTokens
import SwiftUI

public struct PMGrid: PMGridRendering {
  @Environment(\.pmTheme) private var theme
  private let props: PMGridProps

  public init(props: PMGridProps) {
    self.props = props
  }

  public var body: some View {
    let space = theme.defaultDensity.space
    let columns = props.columns ?? .columns2
    // The floor in use: `minColumns`, never above the ceiling.
    let floor = min(props.minColumns?.rawValue ?? 1, columns.rawValue)
    let align = props.align ?? .stretch
    let spacing = PMSpacing(gap: props.gap, p: props.p, px: props.px, py: props.py, patch: props.patch)
    var attributes = spacing.attributes
    attributes["align"] = align.rawValue
    attributes["as"] = (props.as ?? .div).rawValue
    attributes["columns"] = String(columns.rawValue)
    if floor >= 2 { attributes["min-columns"] = String(floor) }

    return PMGridLayout(
      ceiling: columns.rawValue, gap: space[spacing.gap ?? .s0], align: align, floor: floor
    ) {
      props.children
    }
    // A Bespoke zone among the children is one cell, as on the web (`pmGridCell`).
    .environment(\.pmGridCell, true)
    .padding(.horizontal, space[spacing.horizontal])
    .padding(.vertical, space[spacing.vertical])
    .accessibilityElement(children: .contain)
    .pmMember("Grid", attributes)
  }
}

/// Equal tracks in rows. The row gap equals the column gap.
struct PMGridLayout: Layout {
  let ceiling: Int
  let gap: CGFloat
  let align: PMGridAlign
  /// The fewest columns it draws below the widest band, never more than the
  /// ceiling: Grid's `minColumns`, one by default, and two for Dashboard's
  /// stat row (`dashboard.md`).
  var floor = 1

  /// The breakpoints the recipe writes, in points: geometry, not theme.
  private static let wide = PMRecipe.gridWideFrom
  private static let middle = PMRecipe.gridMiddleFrom

  /// How many columns a width draws: the ceiling, half of it rounded up, or one,
  /// and never fewer than `floor` (capped at the ceiling).
  static func columns(ceiling: Int, width: CGFloat, floor: Int = 1) -> Int {
    if width >= wide { return ceiling }
    let least = Swift.min(floor, ceiling)
    if width >= middle { return Swift.max(least, (ceiling + 1) / 2) }
    return Swift.max(least, 1)
  }

  private func tracks(_ width: CGFloat?, _ subviews: Subviews) -> (count: Int, width: CGFloat) {
    guard let width else {
      let widest = subviews.map { $0.sizeThatFits(.unspecified).width }.max() ?? 0
      return (ceiling, widest)
    }
    let count = Self.columns(ceiling: ceiling, width: width, floor: floor)
    return (count, max(0, (width - gap * CGFloat(count - 1)) / CGFloat(count)))
  }

  private func rows(_ subviews: Subviews, count: Int, track: CGFloat) -> [[CGSize]] {
    let offer = ProposedViewSize(width: track, height: nil)
    let sizes = subviews.map { $0.sizeThatFits(offer) }
    return stride(from: 0, to: sizes.count, by: count).map {
      Array(sizes[$0..<min($0 + count, sizes.count)])
    }
  }

  func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
    let offered = proposal.width.flatMap { $0.isFinite ? $0 : nil }
    let (count, track) = tracks(offered, subviews)
    let rows = rows(subviews, count: count, track: track)
    let height =
      rows.map { $0.map(\.height).max() ?? 0 }.reduce(0, +)
      + gap * CGFloat(max(0, rows.count - 1))
    return CGSize(
      width: offered ?? (track * CGFloat(count) + gap * CGFloat(count - 1)), height: height)
  }

  func placeSubviews(
    in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()
  ) {
    let (count, track) = tracks(bounds.width, subviews)
    var y = bounds.minY
    for (row, sizes) in rows(subviews, count: count, track: track).enumerated() {
      let height = sizes.map(\.height).max() ?? 0
      for (column, size) in sizes.enumerated() {
        let x = bounds.minX + CGFloat(column) * (track + gap)
        let top: CGFloat
        switch align {
        case .stretch, .start: top = y
        case .center: top = y + (height - size.height) / 2
        case .end: top = y + height - size.height
        }
        subviews[row * count + column].place(
          at: CGPoint(x: x, y: top), anchor: .topLeading,
          proposal: ProposedViewSize(width: track, height: align == .stretch ? height : size.height))
      }
      y += height + gap
    }
  }
}

/// Grid's states, from the spec's States table. The harness's canvas is
/// narrower than 28rem, so its renders draw one column; each entry draws its
/// ceiling at a width that admits it, scaled to fit, so the ladder shows.
public struct GridStates: PMStates {
  public let member = "Grid"

  public init() {}

  private static let samples = ["Open", "Waiting", "Closed", "Merged", "Spam", "Archived"]

  private func cards(_ count: Int) -> PMContent {
    AnyView(
      ForEach(Self.samples.prefix(count), id: \.self) { sample in
        PMCard(
          props: PMCardProps(children: AnyView(PMBadge(props: PMBadgeProps(children: sample)))))
      })
  }

  /// Numbered tiles, whose content fits a third of a phone's width, as the
  /// cells a floor is for hold theirs (`grid.md`, The floor).
  private func tiles(_ count: Int) -> PMContent {
    AnyView(
      ForEach(1...count, id: \.self) { number in
        PMCard(
          props: PMCardProps(
            children: AnyView(
              PMBadge(props: PMBadgeProps(variant: .outline, children: String(number))))))
      })
  }

  /// Twelve narrow cells, so each fits a twelfth of the width.
  private func numbers() -> PMContent {
    AnyView(
      ForEach(1...12, id: \.self) { number in
        PMBadge(props: PMBadgeProps(variant: .outline, children: String(number)))
      })
  }

  public var entries: [PMStateEntry] {
    let columns: [PMGridColumns] = [.columns2, .columns3, .columns4]
    let ladder = columns.map { count in
      PMStateEntry("\(count.rawValue) columns", expect: ["columns": String(count.rawValue)]) {
        GridAtWidth { PMGrid(props: PMGridProps(columns: count, gap: .s3, children: cards(6))) }
      }
    }
    return ladder + [
      PMStateEntry("gapped", expect: ["gap": "5", "columns": "3"]) {
        GridAtWidth {
          PMGrid(props: PMGridProps(columns: .columns3, gap: .s5, children: cards(6)))
        }
      },
      PMStateEntry("patched", expect: ["gap": "2", "patched": "true"]) {
        GridAtWidth {
          PMGrid(
            props: PMGridProps(
              columns: .columns3, gap: .s5, patch: PMLayoutPatch(gap: .s2), children: cards(6)))
        }
      },
      PMStateEntry("twelve columns", expect: ["columns": "12"]) {
        GridAtWidth {
          PMGrid(props: PMGridProps(columns: .columns12, gap: .s1, children: numbers()))
        }
      },
      // The floors are drawn at the canvas's width, a phone's, where the ladder
      // alone draws one column.
      PMStateEntry(
        "a floor of two — two across on a phone, the fifth cell in its track",
        expect: ["columns": "4", "min-columns": "2"]
      ) {
        PMGrid(
          props: PMGridProps(columns: .columns4, minColumns: .minColumns2, gap: .s3, children: tiles(5)))
      },
      PMStateEntry(
        "a floor of three — three across on a phone", expect: ["columns": "6", "min-columns": "3"]
      ) {
        PMGrid(
          props: PMGridProps(columns: .columns6, minColumns: .minColumns3, gap: .s2, children: tiles(6)))
      },
    ]
  }
}

/// A fixture frame: the Grid laid out at the wide breakpoint and scaled down
/// to the space it is given, so every column of the ceiling draws.
private struct GridAtWidth<Content: View>: View {
  @ViewBuilder let content: () -> Content

  var body: some View {
    GeometryReader { proxy in
      let width = PMGridLayout.wideWidth
      content()
        .frame(width: width)
        .scaleEffect(proxy.size.width / width, anchor: .topLeading)
    }
  }
}

extension PMGridLayout {
  /// The narrowest width that draws every column: the fixture lays a Grid out
  /// at it.
  static var wideWidth: CGFloat { wide }
}
