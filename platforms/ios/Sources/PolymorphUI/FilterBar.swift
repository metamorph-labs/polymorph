// FilterBar (`design/components/filter-bar.md`): the filter row of a records
// screen, and the vocabulary's toolbar. In order: the search, the filter
// controls, the clear button while something is filtered, and the result count
// at the row's end. The row wraps, one gap on both axes; narrower than 36rem
// each cluster takes a line of its own, because a search field, a filter and a
// count side by side in a phone's width are too narrow to use.
//
// The clear button fades in and out with the filtered state. The count is
// announced when it changes, as the web's polite live region announces it; the
// page announces nothing itself. Every string is in `messages`; a key the app
// leaves out is the spec's English default, looked up in the app's string
// catalog.
//
// With `fold`, the filters sit behind one control, an outline Button with the
// `filter` glyph, which opens them in Popover: a sheet on iPhone, anchored on
// iPad. `.narrow` folds while the bar
// is narrower than the same 36rem, measured from the bar's own width; `.always`
// folds at every width. The search, the clear button and the count stay in the
// row; folded and narrow, the search takes its own line and the rest share the
// next. The panel's open state belongs to the folded arrangement, so a bar that
// widens past the line closes it. While a bar that folds is wide, each filter
// in its row is a compact field of one width (`PMRecipe.filterBarFilterWidth`
// × `space.10`), or the width it needs when it cannot be that narrow, at the
// top of its line, so the labels of fields of different heights share a line.

import PolymorphTokens
import SwiftUI

public struct PMFilterBar: PMFilterBarRendering {
  @Environment(\.pmTheme) private var theme
  /// The bar's own width, once it has been laid out: what `.narrow` folds by.
  @State private var width: CGFloat?
  @State private var panelOpen = false
  private let props: PMFilterBarProps

  public init(props: PMFilterBarProps) {
    self.props = props
  }

  /// Whether the filters are behind the fold control now.
  private var folded: Bool {
    switch props.fold {
    case .always: true
    case .narrow: width.map { $0 < PMRecipe.filterBarNarrowBelow } ?? false
    case nil: false
    }
  }

  public var body: some View {
    let words = PMFilterBarWords(props.messages)
    let motion = theme.defaultMotion
    let count = props.resultCount.map { words.resultCount($0) }
    let folded = folded

    let space = theme.defaultDensity.space
    PMFilterBarLayout(
      gap: space.s3, folded: folded,
      compact: props.fold == nil ? nil : space.s10 * PMRecipe.filterBarFilterWidth
    ) {
      if let search = props.search {
        search
          .layoutValue(key: PMFilterBarSearch.self, value: true)
      }
      if folded {
        fold(words)
      } else if let children = props.children {
        children
      }
      if props.isFiltered {
        PMButton(
          props: PMButtonProps(
            label: words.clear, appearance: .ghostNeutral, size: .sm, icon: .clear,
            onClick: props.onClear)
        )
        .transition(.opacity)
        .layoutValue(key: PMFilterBarClear.self, value: true)
      }
      if let count {
        Text(count)
          .pmTextStyle(theme.text.sm)
          .foregroundStyle(theme.colors.textMuted.color)
          .onChange(of: count) { _, next in
            AccessibilityNotification.Announcement(next).post()
          }
          .layoutValue(key: PMFilterBarCount.self, value: true)
      }
    }
    .animation(
      motion.easing.standard.animation(duration: motion.duration.control), value: props.isFiltered
    )
    .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { next in
      width = next
      // The panel belongs to the folded arrangement: widening unmounts it, and
      // narrowing again must not show it open when nobody pressed anything.
      if props.fold == .narrow && next >= PMRecipe.filterBarNarrowBelow { panelOpen = false }
    }
    .accessibilityElement(children: .contain)
    .pmMember("FilterBar", attributes(folded: folded))
  }

  /// The fold control and its panel: one Button for every filter, opening
  /// them in Popover. The clear button beside it says that something is
  /// filtered.
  private func fold(_ words: PMFilterBarWords) -> some View {
    let space = theme.defaultDensity.space
    return PMPopover(
      props: PMPopoverProps(
        trigger: AnyView(
          PMButton(
            props: PMButtonProps(
              label: words.filters, appearance: .outlineNeutral, size: .sm, icon: .filter))),
        label: words.filters,
        open: panelOpen,
        onOpenChange: { panelOpen = $0 },
        presentation: .sheet,
        children: AnyView(
          VStack(alignment: .leading, spacing: space.s4) {
            props.children
          }
          .frame(maxWidth: .infinity, alignment: .leading))))
  }

  private func attributes(folded: Bool) -> [String: String] {
    var attributes: [String: String] = [:]
    if props.isFiltered { attributes["filtered"] = "true" }
    if folded { attributes["folded"] = "true" }
    return attributes
  }
}

/// FilterBar's words: each the app gave in `messages`, and the spec's default
/// for each it left out.
private struct PMFilterBarWords {
  let clear: String
  let resultCount: @MainActor (PMFilterResultCount) -> String
  let filters: String

  @MainActor init(_ messages: PMFilterBarMessages?) {
    clear = messages?.clear ?? PMStrings.clearFilters
    resultCount = messages?.resultCount ?? PMStrings.filterBarCount
    filters = messages?.filters ?? PMStrings.filters
  }
}

/// The search field, which keeps a line of its own while the bar is folded and
/// narrow.
private struct PMFilterBarSearch: LayoutValueKey {
  static let defaultValue = false
}

/// The result count, which the bar puts at the end of its line.
private struct PMFilterBarCount: LayoutValueKey {
  static let defaultValue = false
}

/// The clear button, which is not a filter.
private struct PMFilterBarClear: LayoutValueKey {
  static let defaultValue = false
}

/// The bar's row: an Inline that wraps, with the count pushed to the end of its
/// line; below 36rem every child takes a line of its own, except while folded,
/// when only the search does and the short clusters after it share a line.
private struct PMFilterBarLayout: Layout {
  let gap: CGFloat
  let folded: Bool
  /// The width of each filter in the row of a bar that folds, while it is wide; `nil` for a bar
  /// that never folds, whose filters keep their own widths.
  let compact: CGFloat?

  /// The width below which each cluster takes its own line, the recipe's
  /// 36rem. Geometry, not theme.
  private static let narrow = PMRecipe.filterBarNarrowBelow

  private func stacked(_ width: CGFloat) -> Bool { width < Self.narrow }

  func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
    let width = proposal.width.flatMap { $0.isFinite ? $0 : nil } ?? Self.narrow
    let rows = rows(subviews, width: width)
    let height = rows.map(\.height).reduce(0, +) + gap * CGFloat(max(0, rows.count - 1))
    return CGSize(width: width, height: height)
  }

  func placeSubviews(
    in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()
  ) {
    var y = bounds.minY
    for row in rows(subviews, width: bounds.width) {
      var x = bounds.minX
      for (index, extent) in row.items {
        let subview = subviews[index]
        if subview[PMFilterBarCount.self], folded || !stacked(bounds.width) {
          x = bounds.maxX - extent.width
        }
        let top = compactWidth(subview, bounds.width) == nil ? (row.height - extent.height) / 2 : 0
        subview.place(
          at: CGPoint(x: x, y: y + top), anchor: .topLeading, proposal: ProposedViewSize(extent))
        x += extent.width + gap
      }
      y += row.height + gap
    }
  }

  /// A filter's width in the row of a bar that folds, while it is wide: the compact width, or
  /// the least the filter takes when it cannot be that narrow, never wider than the row. `nil`
  /// for the search, the clear button and the count, and while the bar keeps filters' own widths.
  private func compactWidth(_ subview: LayoutSubview, _ width: CGFloat) -> CGFloat? {
    guard let compact, !folded, !stacked(width), !subview[PMFilterBarSearch.self],
      !subview[PMFilterBarClear.self], !subview[PMFilterBarCount.self]
    else { return nil }
    let least = subview.sizeThatFits(ProposedViewSize(width: 0, height: nil)).width
    return min(width, max(compact, least))
  }

  /// The lines: one child each when stacked, otherwise as many as fit.
  private func rows(
    _ subviews: Subviews, width: CGFloat
  ) -> [(items: [(Int, CGSize)], height: CGFloat)] {
    var rows: [(items: [(Int, CGSize)], height: CGFloat)] = []
    var line: [(Int, CGSize)] = []
    var used: CGFloat = 0
    for index in subviews.indices {
      // Folded and narrow, only the search takes a line of its own.
      let ownLine = stacked(width) && (!folded || subviews[index][PMFilterBarSearch.self])
      let extent: CGSize
      if ownLine {
        extent = subviews[index].sizeThatFits(ProposedViewSize(width: width, height: nil))
      } else if let compact = compactWidth(subviews[index], width) {
        let filter = subviews[index].sizeThatFits(ProposedViewSize(width: compact, height: nil))
        extent = CGSize(width: compact, height: filter.height)
      } else {
        let ideal = subviews[index].sizeThatFits(.unspecified)
        extent =
          ideal.width > width
          ? subviews[index].sizeThatFits(ProposedViewSize(width: width, height: nil)) : ideal
      }
      let needed = line.isEmpty ? extent.width : used + gap + extent.width
      let afterOwnLine =
        line.last.map { stacked(width) && (!folded || subviews[$0.0][PMFilterBarSearch.self]) }
        ?? false
      if !line.isEmpty && (ownLine || afterOwnLine || needed > width) {
        rows.append((line, line.map(\.1.height).max() ?? 0))
        line = [(index, extent)]
        used = extent.width
      } else {
        line.append((index, extent))
        used = needed
      }
    }
    if !line.isEmpty { rows.append((line, line.map(\.1.height).max() ?? 0)) }
    return rows
  }
}

/// FilterBar's states, from the spec's States table: unfiltered (no clear),
/// filtered (the clear button), a count with and without a total, and folded
/// while filtered and with nothing filtered.
public struct FilterBarStates: PMStates {
  public let member = "FilterBar"

  public init() {}

  private static let filters = ["Open", "High priority"]

  private func controls() -> PMContent {
    AnyView(
      ForEach(Self.filters, id: \.self) { filter in
        PMButton(props: PMButtonProps(label: filter, appearance: .outlineNeutral, size: .sm))
      })
  }

  public var entries: [PMStateEntry] {
    [
      PMStateEntry("unfiltered") {
        PMFilterBar(props: PMFilterBarProps(isFiltered: false, onClear: {}, children: controls()))
      },
      PMStateEntry("filtered", expect: ["filtered": "true"]) {
        PMFilterBar(props: PMFilterBarProps(isFiltered: true, onClear: {}, children: controls()))
      },
      PMStateEntry("with a count", expect: ["filtered": "true"]) {
        PMFilterBar(
          props: PMFilterBarProps(
            isFiltered: true, onClear: {}, resultCount: PMFilterResultCount(shown: 12, total: 48),
            children: controls()))
      },
      PMStateEntry("a count without a total") {
        PMFilterBar(
          props: PMFilterBarProps(
            isFiltered: false, onClear: {}, resultCount: PMFilterResultCount(shown: 25),
            children: controls()))
      },
      PMStateEntry(
        "folded while filtered — the clear button beside the fold control",
        expect: ["filtered": "true", "folded": "true"]
      ) {
        PMFilterBar(
          props: PMFilterBarProps(
            isFiltered: true, onClear: {}, resultCount: PMFilterResultCount(shown: 12, total: 48),
            fold: .always, children: controls()))
      },
      PMStateEntry("folded with nothing filtered", expect: ["folded": "true"]) {
        PMFilterBar(
          props: PMFilterBarProps(
            isFiltered: false, onClear: {}, fold: .always, children: controls()))
      },
    ]
  }
}
