// CodeBlock (`design/components/code-block.md`): code shown whole, in the mono
// face at `text.sm` on the subtle wash, inside a `border.subtle` hairline at
// `radius.md`. Whitespace is content, so the code is not wrapped unless the
// app asks: a block whose longest line is wider than its column scrolls
// sideways in itself, and the screen never does. A block that fits draws no
// scroll view, as the web's block is a tab stop only while it overflows; the
// overflowing form is a labelled container, the web's named `region`. The code
// is selectable, the platform's own way to take part of it.
//
// `wrap` wraps long lines inside the block, breaking a word longer than the
// line, so nothing scrolls sideways. `maxLines` caps the block at that many of
// its lines plus its padding, and `fill` makes it as tall as it is offered,
// two lines at least, its code never making it taller; past either bound the
// code scrolls down inside the block (`PMCodeBlockBound`). The cap holds when
// both are given. `title` draws a header above the code, outside its scroll:
// the title, and, when `copyable`, a CopyButton that shows its words in place
// of the corner control. A copyable block bounded by `maxLines` or `fill`
// draws the header too, with the CopyButton alone, because its scroll
// indicator runs down the trailing edge where the corner control sits. The
// region is named by `label`, else by the title.
//
// `copyable` on a block with no header adds the corner control: Button
// `ghost/neutral/sm`, icon-only `copy`, named by `copyLabel`, placed as
// Dialog's close is, with its drawn box `space-4` from the corner. The block
// reserves its width at the trailing end, so the longest line scrolls clear of
// the control rather than under it. A press puts the code on the pasteboard,
// swaps the glyph to `confirm` for 2000ms (the fade at the control duration)
// and announces `copiedLabel` politely, the string catalog's "Copied" when the
// app passes none. `language` is not drawn: the code is in one colour, as a
// platform's own text views draw code (`packages/native/src/undrawn.ts`).

import PolymorphTokens
import SwiftUI

public struct PMCodeBlock: PMCodeBlockRendering {
  @Environment(\.pmTheme) private var theme
  @Environment(\.pmPageScrolls) private var scrolls
  /// How much Dynamic Type grows body text: 1 at the default size. The code's
  /// line box grows by it, so a cap of lines stays a cap of lines.
  @ScaledMetric(relativeTo: .body) private var textScale: CGFloat = 1
  @State private var copied = false
  /// Counts the presses, so a second press restarts the confirmation's time.
  @State private var presses = 0
  /// Whether a headed block's code overflows, which its form reports up to
  /// the frame that carries the member.
  @State private var headedOverflow = false
  private let props: PMCodeBlockProps

  public init(props: PMCodeBlockProps) {
    self.props = props
  }

  /// The lines a cap allows: a whole number of at least one, or no cap.
  private var lines: Int? {
    guard let maxLines = props.maxLines, maxLines.isFinite, maxLines >= 1 else { return nil }
    return Int(maxLines.rounded(.down))
  }

  /// Whether the block fills the height it is offered: `fill`, unless a cap is given.
  private var fills: Bool { lines == nil && props.fill == true }

  private var wraps: Bool { props.wrap ?? false }

  /// The header's title, when there is one to draw.
  private var title: String? {
    guard let title = props.title, !title.isEmpty else { return nil }
    return title
  }

  /// Whether the block draws its header: for a title, and for the copy control
  /// of a bounded block, whose scroll indicator runs under the corner.
  private var headed: Bool {
    title != nil || ((props.copyable ?? false) && (lines != nil || fills))
  }

  /// The corner control: a copyable block with no header, whose control is in the header.
  private var corner: Bool { (props.copyable ?? false) && !headed }

  public var body: some View {
    Group {
      if headed {
        framed(title)
      } else {
        block(surface: true)
      }
    }
    .task(id: presses) {
      guard presses > 0 else { return }
      try? await Task.sleep(for: .milliseconds(Int(PMSpecDefault.copyFeedbackMs)))
      if !Task.isCancelled { copied = false }
    }
  }

  /// The headed block: the header and the code in one frame, which draws the
  /// surface, so the header stays put while the code scrolls under it.
  private func framed(_ title: String?) -> some View {
    let shape = RoundedRectangle(cornerRadius: theme.radius.md)
    let inner = max(0, theme.radius.md - PMGeometry.hairline)
    return VStack(spacing: 0) {
      header(title)
      Rectangle().fill(theme.colors.borderSubtle.color).frame(height: PMGeometry.hairline)
      block(surface: false)
        .clipShape(
          UnevenRoundedRectangle(bottomLeadingRadius: inner, bottomTrailingRadius: inner))
    }
    .background(theme.colors.bgSubtle.color, in: shape)
    .overlay { shape.strokeBorder(theme.colors.borderSubtle.color, lineWidth: PMGeometry.hairline) }
    .onPreferenceChange(PMCodeOverflowKey.self) { headedOverflow = $0 }
    // The frame is the root, so the first member a reader meets is CodeBlock
    // and not the header's copy control.
    .modifier(PMCodeIdentity(label: label(headedOverflow), attributes: attributes(headedOverflow)))
  }

  /// The header: the title at the start in the label register, and, when
  /// `copyable`, the copy control at the end as a CopyButton that shows its
  /// words and announces the confirmation itself. With no title the control
  /// still ends the row.
  private func header(_ title: String?) -> some View {
    let density = theme.defaultDensity
    let space = density.space
    return HStack(spacing: space.s3) {
      if let title {
        Text(title)
          .pmTextStyle(theme.text.sm.label(in: theme))
          .foregroundStyle(theme.colors.textSecondary.color)
          .lineLimit(1)
          .truncationMode(.tail)
          .frame(maxWidth: .infinity, alignment: .leading)
      } else {
        Spacer(minLength: 0)
      }
      if props.copyable ?? false {
        PMCopyButton(
          props: PMCopyButtonProps(
            value: props.children, label: props.copyLabel ?? PMStrings.copy,
            copiedLabel: confirmation, size: .sm, showLabel: true))
      }
    }
    .padding(.vertical, space.s2)
    .padding(.leading, space.s4)
    .padding(.trailing, space.s2)
    .frame(minHeight: density.controlHeight.sm + space.s2 + space.s2)
  }

  /// The code in its forms: the first whose code fits; else the one that
  /// scrolls. A bounded block holds them in its bound.
  @ViewBuilder
  private func block(surface: Bool) -> some View {
    let space = theme.defaultDensity.space
    let line = theme.text.sm.size * theme.text.sm.lineHeight * textScale
    // The padding above and below the code, and the block's own border when it draws one.
    let edges = space.s4 + space.s4 + (surface ? PMGeometry.hairline + PMGeometry.hairline : 0)
    if lines != nil || fills {
      PMCodeBlockBound(
        cap: lines.map { CGFloat($0) * line + edges }, floor: fills ? line + line + edges : nil
      ) {
        forms(surface: surface, bounded: true)
      }
    } else {
      forms(surface: surface, bounded: false)
    }
  }

  /// Wrapped and unbounded, nothing overflows. Otherwise the fitting form when
  /// the code fits the axes it can overflow, else the scrolling one.
  @ViewBuilder
  private func forms(surface: Bool, bounded: Bool) -> some View {
    if wraps && !bounded {
      chrome(overflowing: false, surface: surface) { code }
    } else {
      let axes: Axis.Set = wraps ? .vertical : bounded ? [.horizontal, .vertical] : .horizontal
      ViewThatFits(in: axes) {
        chrome(overflowing: false, surface: surface) { code }
        chrome(overflowing: true, surface: surface) {
          if scrolls {
            ScrollView(axes) { code }
          } else if bounded {
            // The rendering harness draws no scroll view's content: the block
            // shows the code's start, clipped at its bound.
            PMScrollAtRest { code }.frame(maxHeight: .infinity, alignment: .topLeading).clipped()
          } else {
            // The rendering harness draws no scroll view's content: the
            // overflowing block shows its start, clipped at the column's edge.
            PMScrollAtRest { code }.clipped()
          }
        }
      }
    }
  }

  /// The code as written, at its own width or wrapped to the column, inside
  /// the block's padding and the copy control's reserve.
  private var code: some View {
    let space = theme.defaultDensity.space
    let reserve = corner ? space.s4 + theme.defaultDensity.controlHeight.sm : 0
    let text = Text(props.children)
      .pmTextStyle(theme.text.sm.set(in: theme.fonts.mono))
      .foregroundStyle(theme.colors.textPrimary.color)
    return Group {
      if wraps {
        text.fixedSize(horizontal: false, vertical: true)
          .frame(maxWidth: .infinity, alignment: .leading)
      } else {
        text.fixedSize()
      }
    }
    .textSelection(.enabled)
    .padding(space.s4)
    .padding(.trailing, reserve)
  }

  /// The block's surface, its copy control and its identity around `content`.
  /// A headed block's frame draws the surface, so its block draws none.
  private func chrome(
    overflowing: Bool, surface: Bool, @ViewBuilder content: () -> some View
  ) -> some View {
    let density = theme.defaultDensity
    // The control's drawn box sits `space-4` from the corner; its hit area
    // reaches past it, as Dialog's close does.
    let inset = max(0, density.space.s4 - (density.hitTarget - density.controlHeight.sm) / 2)

    return content()
      .frame(
        maxWidth: .infinity, maxHeight: fills ? .infinity : nil,
        alignment: fills ? .topLeading : .leading
      )
      .modifier(PMCodeSurface(drawn: surface))
      .overlay(alignment: .topTrailing) {
        if corner {
          PMButton(
            props: PMButtonProps(
              label: props.copyLabel ?? PMStrings.copy, appearance: .ghostNeutral, size: .sm,
              icon: copied ? .confirm : .copy, iconOnly: true, onClick: copy)
          )
          .id(copied)
          .transition(.opacity)
          .animation(
            theme.defaultMotion.easing.standard.animation(
              duration: theme.defaultMotion.duration.control),
            value: copied
          )
          .padding(inset)
        }
      }
      .modifier(
        PMCodeIdentity(
          label: label(overflowing), attributes: attributes(overflowing), drawn: surface)
      )
      .preference(key: PMCodeOverflowKey.self, value: overflowing)
  }

  /// The overflowing block is a region a reader moves through, and a region
  /// is always named: by `label`, else by the title the reader sees above it.
  private func label(_ overflowing: Bool) -> String? {
    overflowing ? props.label ?? title ?? PMStrings.codeBlock : nil
  }

  private func attributes(_ overflowing: Bool) -> [String: String] {
    var attributes: [String: String] = [:]
    if overflowing { attributes["overflowing"] = "true" }
    if corner { attributes["copyable"] = "true" }
    if wraps { attributes["wrap"] = "true" }
    if let lines { attributes["max-lines"] = String(lines) }
    if fills { attributes["fill"] = "true" }
    if copied && corner { attributes["state"] = "copied" }
    return attributes
  }

  /// What a press announces: the app's words from `copiedLabel`, or the
  /// string catalog's.
  var confirmation: String { props.copiedLabel ?? PMStrings.copied }

  private func copy() {
    PMClipboard.copy(props.children)
    copied = true
    presses += 1
    // The web's polite live region: the outcome, once.
    AccessibilityNotification.Announcement(confirmation).post()
  }
}

/// The member's identity and, while its code overflows, its name: on the
/// block when it draws its own surface, and on the header's frame otherwise.
private struct PMCodeIdentity: ViewModifier {
  let label: String?
  let attributes: [String: String]
  var drawn = true

  @ViewBuilder
  func body(content: Content) -> some View {
    if drawn {
      content
        .accessibilityElement(children: .contain)
        .modifier(PMOptionalLabel(label: label))
        .pmMember("CodeBlock", attributes)
    } else {
      content
    }
  }
}

/// Whether a headed block's code overflows: the form the block draws reports
/// it to the frame.
private struct PMCodeOverflowKey: PreferenceKey {
  static let defaultValue = false

  static func reduce(value: inout Bool, nextValue: () -> Bool) {
    value = value || nextValue()
  }
}

/// The block's own surface: the subtle wash inside a hairline at `radius.md`.
/// A titled block's frame draws it instead.
private struct PMCodeSurface: ViewModifier {
  @Environment(\.pmTheme) private var theme
  let drawn: Bool

  func body(content: Content) -> some View {
    let shape = RoundedRectangle(cornerRadius: theme.radius.md)
    if drawn {
      content
        .background(theme.colors.bgSubtle.color, in: shape)
        .clipShape(shape)
        .overlay { shape.strokeBorder(theme.colors.borderSubtle.color, lineWidth: 1) }
    } else {
      content
    }
  }
}

/// The height a bounded CodeBlock takes. Capped, it is as tall as its code, up
/// to `cap`. Filling, it is as tall as it is offered, `floor` at least, and its
/// code never makes it taller, as on the web: in a
/// Grid's row it takes the row's height, which a taller neighbour sets.
private struct PMCodeBlockBound: Layout {
  let cap: CGFloat?
  let floor: CGFloat?

  private func height(_ proposal: ProposedViewSize, _ subview: LayoutSubview) -> CGFloat {
    if let cap {
      let natural = subview.sizeThatFits(ProposedViewSize(width: proposal.width, height: cap))
      return min(natural.height, cap)
    }
    let least = floor ?? 0
    guard let offered = proposal.height, offered.isFinite else { return least }
    return max(offered, least)
  }

  func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
    guard let subview = subviews.first else { return .zero }
    let offered = proposal.width.flatMap { $0.isFinite ? $0 : nil }
    let width =
      offered ?? subview.sizeThatFits(ProposedViewSize(width: nil, height: nil)).width
    return CGSize(width: width, height: height(proposal, subview))
  }

  func placeSubviews(
    in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()
  ) {
    subviews.first?.place(
      at: bounds.origin, anchor: .topLeading, proposal: ProposedViewSize(bounds.size))
  }
}

/// CodeBlock's states, from the spec's States table: a command that fits, a
/// line wider than the column, the copy control, a wrapped paragraph, a capped
/// block, a block that fills its box, a titled one, and a bounded one whose
/// copy control is in its header. A scroll view is turned
/// off, as a page's is, because the harness draws no scroll view's content: an
/// overflowing block shows the code's start, clipped.
public struct CodeBlockStates: PMStates {
  public let member = "CodeBlock"

  public init() {}

  /// Twelve short lines, more than any cap or box an entry gives them.
  private static let lines = (1...12).map { "step \($0): pnpm proof" }.joined(separator: "\n")

  /// One paragraph of prose, longer than the canvas is wide.
  private static let prompt =
    "You are helping me set up a new project with the polymorph CLI. Explain each command "
    + "before you run it, keep the theme the project already has, and stop to ask before you "
    + "change a file outside the app directory."

  /// A prompt of ten lines, more than the titled entry's cap of six.
  private static let setup = [
    "Set up a new project with the polymorph CLI.",
    "1. Create the app with `polymorph init`.",
    "2. Choose the system and the palette.",
    "3. Add the members the first screen needs.",
    "4. Write the first screen as a spec.",
    "5. Validate it and fix what the rules report.",
    "6. Render it at a phone width and a desktop width.",
    "7. Read the layout faults beside the pictures.",
    "8. Fix them in the composition, not in CSS.",
    "Explain each step before you run it.",
  ].joined(separator: "\n")

  private static let wide =
    "polymorph add button dialog drawer command popover menu tabs tooltip toast alert card "
    + "accordion badge avatar separator kbd spinner progress stepper skeleton table data-table"

  public var entries: [PMStateEntry] {
    [
      PMStateEntry("command") {
        PMCodeBlock(props: PMCodeBlockProps(children: "pnpm install\npnpm dev\npnpm proof"))
      },
      PMStateEntry(
        "wide line — scrolls in itself, never the screen",
        expect: ["overflowing": "true", "label": "Code block"]
      ) {
        PMCodeBlock(props: PMCodeBlockProps(children: Self.wide))
      },
      PMStateEntry("copyable — the corner control, named Copy", expect: ["copyable": "true"]) {
        PMCodeBlock(props: PMCodeBlockProps(copyable: true, children: "pnpm add @polymorph/react-ui"))
      },
      PMStateEntry(
        "copyable and wide — the line scrolls clear of the control",
        expect: ["copyable": "true", "overflowing": "true", "label": "Install"]
      ) {
        PMCodeBlock(
          props: PMCodeBlockProps(label: "Install", copyable: true, children: Self.wide))
      },
      PMStateEntry("wrapped — a long line wraps inside the block", expect: ["wrap": "true"]) {
        PMCodeBlock(props: PMCodeBlockProps(wrap: true, children: Self.prompt))
      },
      PMStateEntry(
        "capped — scrolls down past four lines",
        expect: ["max-lines": "4", "overflowing": "true", "label": "Code block"]
      ) {
        PMCodeBlock(props: PMCodeBlockProps(maxLines: 4, children: Self.lines))
      },
      PMStateEntry("filling — fills the box it is given and scrolls", expect: ["fill": "true"]) {
        CodeBlockBox { PMCodeBlock(props: PMCodeBlockProps(fill: true, children: Self.lines)) }
      },
      PMStateEntry(
        "titled — the header with the title and the copy control",
        expect: ["max-lines": "6", "wrap": "true", "label": "Setup prompt"]
      ) {
        PMCodeBlock(
          props: PMCodeBlockProps(
            copyable: true, wrap: true, maxLines: 6, title: "Setup prompt",
            children: Self.setup))
      },
      PMStateEntry(
        "bounded and copyable — the copy control in a header, clear of the scroll indicator",
        expect: ["max-lines": "4", "overflowing": "true", "label": "Code block"]
      ) {
        PMCodeBlock(props: PMCodeBlockProps(copyable: true, maxLines: 4, children: Self.lines))
      },
    ]
  }
}

/// A box of a set height, `space-10` × 3, as the web fixture's harness is, for
/// the block that fills it.
private struct CodeBlockBox<Content: View>: View {
  @Environment(\.pmTheme) private var theme
  @ViewBuilder let content: () -> Content

  var body: some View {
    content().frame(height: theme.defaultDensity.space.s10 * PMFixtureSpan.code)
  }
}
