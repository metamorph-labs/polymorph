// List (`design/components/list.md`): a column of items of one kind, each
// read, followed or picked. `PMList` is the column, named by `label`, around
// its `PMList.Item`s, the web's `List.Item`. It is not Table: an item is read
// as one thing, and a table compares fields down its columns.
//
// The column has no gap. Each item inside a List draws a `border.subtle`
// hairline above it; the column lifts its items by one rule's thickness under
// its clip, so the first item's rule is hidden and the surface the List sits
// in is the outer boundary. An item on its own draws none.
//
// An item is a row, centred, `space.3` apart: the `leading` mark, then the
// text column, which takes the free width (the `title` in `text.sm`
// `text.primary`, then the `description` in `text.xs` `text.secondary`,
// `space.1` under it, both wrapping and never clipped), then `meta` in
// `text.xs` `text.secondary` on one line, then `trailing`. It is `space.3`
// and `space.4` inside and at least the large control height tall. The
// leading mark, the meta and the trailing part never shrink. The text asks
// for `space.10 × 2`, never more than three fifths of the row; where the row
// cannot hold that beside the leading mark and the meta, the meta goes to a
// line of its own at the row's end (`list.md`, A row wraps). The trailing
// part stays beside the row, outside the element that takes its press.
//
// One element takes an interactive item's press, and it covers the row up to
// the trailing part: with an `href`, a SwiftUI `Link`, opened through the
// environment's `openURL`, or handed to `onNavigate` in place of opening it
// (`link.md` §Routing), with `onSelect` run first, as the web runs it beside
// the click; with `onSelect` alone, a Button. VoiceOver reads the item as that
// one element, the link or the button, its title, description and meta in
// order. An interactive item is at least the hit target tall. An item with
// neither is one element of text.
//
// The trailing part is outside that element, so a control there keeps its own
// name and takes its own press. Its box is as tall as the row and takes a
// touch that no control in it takes with a tap gesture that runs what the
// row's press runs, as a table cell's accessory label is part of the cell: a
// press on a trailing mark that is not a control (a Badge) is a press on the
// row. A Button in the box takes its own press before its parent's gesture.
// The gesture adds no element and no action: a mark stays the text VoiceOver
// reads after the row. A disabled control takes no press, so a press on one
// falls to the row, as it does in the platform's own rows, where the web's
// trailing box keeps it; a busy Button stays enabled and keeps its press.
//
// A press on the link or the button, or a pointer over an interactive item,
// washes the whole row in `bg.subtle`, over the control duration. The current item, an interactive
// one with `current`, is filled with the selected surface, the fill the
// contrast law holds every text role on, so its text keeps its colours; a
// press or a pointer over it takes the selected surface's hover step. The
// current item's link or button has the selected trait, which is what Button
// reports for the web's `aria-current`. An item that is only read is never
// filled: nothing would say to VoiceOver what the fill says. The row does not
// scale on a press, and nothing slides between items.
//
// The List is one container named by `label`, whose items VoiceOver finds one
// by one. iOS has no list role or item count for a view that is not a
// scrolling `List`, so the name is what tells one list from another. Each
// item's link, button or text carries the List's identity with `part=item`,
// and `interactive`, `current` and `actions` where they hold.
//
// A row's actions (`list.md`, Actions on a row) are the platform's own swipe
// actions, which SwiftUI draws only on a row of its `List`. When an item has
// an action, the List draws its items in a SwiftUI `List` in the plain style:
// no row insets, no separator of the list's own, no vertical content margin
// and no least row height, so each row, one with actions or not, is the item
// as the column draws it; a swipe moves the row's rule with its content, as it
// moves the platform's own separator with its row. A SwiftUI `List` does not
// size to its rows, so each row reports its height and the `List` takes their
// sum, as Board's columns do. From iOS 18 each item marks whether it has an
// action with a container value, which the List reads from its subviews
// before it draws them (`Group(subviews:)`), so each item is drawn once, in
// the column or in the `List`. Before iOS 18 the items report it through a
// preference (`PMListActionsKey`) once laid out in the column, and the column
// stays laid out under the `List`, hidden from sight, from touches and from
// VoiceOver (`hidden()`), to give it its size, so there each item is drawn
// twice. The `List` does not scroll, so a List with actions sits in the
// screen's scroll view as one without does, and a vertical drag on it scrolls
// the screen. The rendering harness draws no scroll view's content, so where
// scroll views are off (`pmPageScrolls`) the column is drawn.
//
// Each edge's swipe holds its first three enabled actions, the first at the
// row's edge, each a button with its label and its icon as the platform lays
// them out. iOS draws a swipe action's label white whatever its style says,
// so each fill holds white text in both modes. `danger` has the `danger.solid`
// fill, which the theme pairs with white (`danger.contrast`), and no role: a
// destructive role in a swipe removes the row from the list at once, whatever
// the app's data says, and the row is to stay until the app's data drops it.
// `neutral` takes the fill the theme holds white text on in each mode:
// `bg.inverse`, the web's neutral fill, whose `text.inverse` is white, in
// light mode; in dark mode, where `bg.inverse` is near white, `neutral.subtle`,
// on which Badge's soft neutral holds `text.secondary`, and so the brighter
// near-white text of dark mode. The platform's own action fill is a pale grey
// in light mode, under white. No full swipe runs an action. The edges follow
// the layout direction, so right to left they mirror. VoiceOver offers each
// swipe action among the row's actions. A long press, a secondary click and the
// keyboard's menu key open the row's context menu, which lists every action,
// leading then trailing, a disabled one disabled and a `danger` one with the
// destructive role, which draws it red: it is the path without a gesture. iOS
// draws no `more` control, as the platform's own rows have none, so
// `actionsLabel` is not drawn. A press on an action commits the field being
// edited first (`PMEditing`).

import PolymorphTokens
import SwiftUI

public struct PMList: PMListRendering {
  @Environment(\.pmTheme) private var theme
  @Environment(\.pmPageScrolls) private var scrolls
  /// Whether an item has an action, as the items report it after they are
  /// laid out, before iOS 18.
  @State private var actions = false
  /// Each row's height in the platform's list, by its subview's identity.
  @State private var heights: [AnyHashable: CGFloat] = [:]
  private let props: PMListProps

  public init(props: PMListProps) {
    self.props = props
  }

  public var body: some View {
    Group {
      if #available(iOS 18, macOS 15, *) {
        // The items say whether they have an action before they are drawn, so
        // each is drawn once, in the column or in the platform's list.
        Group(subviews: props.children) { items in
          if scrolls && items.contains(where: { $0.containerValues.pmListActions }) {
            platformList(items)
          } else {
            VStack(alignment: .leading, spacing: 0) {
              items
            }
          }
        }
      } else {
        measuredByColumn
      }
    }
    .environment(\.pmListRuled, true)
    // One rule's thickness up, under the clip, so the first item's rule is hidden.
    .padding(.top, -PMRule.thickness)
    .frame(maxWidth: .infinity, alignment: .leading)
    .clipped()
    .accessibilityElement(children: .contain)
    .accessibilityLabel(Text(props.label))
    .pmMember("List")
  }

  /// The platform's list of `items`, as tall as its rows: each row reports its
  /// height, and a row not yet laid out counts as an interactive item's least
  /// height, as Board's columns count their cards.
  @available(iOS 18, macOS 15, *)
  private func platformList(_ items: SubviewsCollection) -> some View {
    let density = theme.defaultDensity
    let least = max(density.controlHeight.lg, density.hitTarget)
    let total = items.reduce(0) { $0 + (heights[AnyHashable($1.id)] ?? least) }
    return List {
      ForEach(items) { item in
        item.pmReportsRowHeight { heights[AnyHashable(item.id)] = $0 }
      }
    }
    .listStyle(.plain)
    .scrollContentBackground(.hidden)
    .scrollDisabled(true)
    .environment(\.defaultMinListRowHeight, 0)
    .contentMargins(.vertical, 0, for: .scrollContent)
    .frame(height: total)
  }

  /// Before iOS 18, which reads no container value, the items report whether
  /// they have an action once laid out in the column, and the column stays
  /// laid out under the platform's list to give it its size, so each item is
  /// drawn twice.
  private var measuredByColumn: some View {
    let column = VStack(alignment: .leading, spacing: 0) {
      props.children
    }
    return Group {
      if actions && scrolls {
        // Under the platform's list the column only gives it its size: hidden,
        // it draws nothing, takes no touch and is out of the accessibility
        // tree, which a hidden state set after the first layout does not
        // reliably take out on iOS.
        column
          .hidden()
          .overlay {
            List {
              props.children
            }
            .listStyle(.plain)
            .scrollContentBackground(.hidden)
            .scrollDisabled(true)
            .environment(\.defaultMinListRowHeight, 0)
            .contentMargins(.vertical, 0, for: .scrollContent)
          }
      } else {
        column
      }
    }
    .onPreferenceChange(PMListActionsKey.self) { actions = $0 }
  }
}

@available(iOS 18, macOS 15, *)
private struct PMListActionsValue: ContainerValueKey {
  static let defaultValue = false
}

@available(iOS 18, macOS 15, *)
extension ContainerValues {
  /// Whether a List item has an action, read by the List before the item is drawn.
  fileprivate var pmListActions: Bool {
    get { self[PMListActionsValue.self] }
    set { self[PMListActionsValue.self] = newValue }
  }
}

/// A List item's mark that it has an action: a container value the List reads
/// from iOS 18, and a preference the List reads once the item is laid out
/// before it.
private struct PMListActionsMark: ViewModifier {
  let actions: Bool

  func body(content: Content) -> some View {
    if #available(iOS 18, macOS 15, *) {
      content.containerValue(\.pmListActions, actions)
    } else {
      content.preference(key: PMListActionsKey.self, value: actions)
    }
  }
}

/// Whether an item of a List has an action, so the List draws the platform's
/// list, whose rows take swipe actions.
struct PMListActionsKey: PreferenceKey {
  static let defaultValue = false

  static func reduce(value: inout Bool, nextValue: () -> Bool) {
    value = value || nextValue()
  }
}

extension PMList {
  /// One item: read, followed or picked.
  public struct Item: View {
    @Environment(\.pmTheme) private var theme
    @Environment(\.pmListRuled) private var ruled
    @Environment(\.openURL) private var openURL
    @State private var pressed = false
    @State private var hovering = false
    private let props: PMListItemProps

    public init(props: PMListItemProps) {
      self.props = props
    }

    /// Where the item goes, when its `href` is a URL a link can open.
    private var destination: URL? {
      props.href.flatMap { URL(string: $0) }
    }

    private var interactive: Bool {
      destination != nil || props.onSelect != nil
    }

    public var body: some View {
      let colors = theme.colors
      let motion = theme.defaultMotion
      let current = (props.current ?? false) && interactive
      let active = interactive && (pressed || hovering)
      let fill =
        current
        ? (active ? colors.selectionSurfaceHover : colors.selectionSurface).color
        : (active ? colors.bgSubtle.color : .clear)

      HStack(spacing: 0) {
        target(current: current)
          .pmMember("List", attributes(current: current))
        if let trailing = props.trailing {
          trailing
            .fixedSize()
            .environment(\.pmIconBesideText, true)
            .padding(.trailing, theme.defaultDensity.space.s4)
            .frame(maxHeight: .infinity)
            .modifier(PMListTrailingPress(press: rowPress))
        }
      }
      // As tall as its tallest part, so the target and the trailing box both
      // take the row's height.
      .fixedSize(horizontal: false, vertical: true)
      .frame(maxWidth: .infinity, alignment: .leading)
      .background(fill)
      .animation(motion.easing.standard.animation(duration: motion.duration.control), value: active)
      .overlay(alignment: .top) {
        if ruled {
          PMRule(colors.borderSubtle)
        }
      }
      .onHover { hovering = $0 }
      .modifier(
        PMListItemActions(
          leading: props.leadingActions ?? [], trailing: props.trailingActions ?? []))
      // A row of the platform's list, one with actions or not, is the item as
      // the column draws it: no insets, separator or fill of the list's own.
      .listRowInsets(EdgeInsets())
      .listRowSeparator(.hidden)
      .listRowBackground(Color.clear)
      .modifier(PMListActionsMark(actions: hasActions))
    }

    /// Whether the row has an action at either edge, disabled or not.
    private var hasActions: Bool {
      !(props.leadingActions ?? []).isEmpty || !(props.trailingActions ?? []).isEmpty
    }

    /// The element that takes the row's press: a link for an `href`, a button
    /// for `onSelect` alone, or the text when the item is only read.
    @ViewBuilder
    private func target(current: Bool) -> some View {
      if let href = props.href, let url = destination {
        Link(destination: url) { content }
          .buttonStyle(PMListItemPress(pressed: $pressed))
          .modifier(PMSelectsFirst(onSelect: props.onSelect))
          .pmRoutes(href, to: props.onNavigate)
          .accessibilityAddTraits(current ? .isSelected : [])
      } else if let onSelect = props.onSelect {
        Button(action: onSelect) { content }
          .buttonStyle(PMListItemPress(pressed: $pressed))
          .accessibilityAddTraits(current ? .isSelected : [])
      } else {
        content
          .accessibilityElement(children: .combine)
      }
    }

    private var rowPress: (@MainActor () -> Void)? {
      Self.rowPress(props, openURL: openURL)
    }

    /// What the row's press runs, for a touch in the trailing part that no
    /// control there takes: `onSelect`, then the route or `openURL` for an
    /// `href` that is a URL, as the link runs them; `onSelect` alone for a
    /// button; nothing for an item that is only read.
    static func rowPress(
      _ props: PMListItemProps, openURL: OpenURLAction
    ) -> (@MainActor () -> Void)? {
      guard let href = props.href, let url = URL(string: href) else { return props.onSelect }
      let select = props.onSelect
      let route = props.onNavigate
      return {
        select?()
        if let route { route(href) } else { openURL(url) }
      }
    }

    /// The leading mark, the text column and the meta, inside the row's
    /// padding up to the trailing part, which keeps the gap after the meta.
    private var content: some View {
      let density = theme.defaultDensity
      let space = density.space
      let colors = theme.colors
      let least = interactive ? max(density.controlHeight.lg, density.hitTarget) : density.controlHeight.lg

      return PMListItemRow(gap: space.s3, measure: space.s10 * PMRecipe.listItemTextMeasure) {
        if let leading = props.leading {
          leading.fixedSize()
            .environment(\.pmIconBesideText, true)
            .layoutValue(key: PMListItemPart.self, value: .leading)
        }
        VStack(alignment: .leading, spacing: space.s1) {
          Text(props.title)
            .pmTextStyle(theme.text.sm)
            .foregroundStyle(colors.textPrimary.color)
          if let description = props.description {
            Text(description)
              .pmTextStyle(theme.text.xs)
              .foregroundStyle(colors.textSecondary.color)
          }
        }
        .multilineTextAlignment(.leading)
        .fixedSize(horizontal: false, vertical: true)
        if let meta = props.meta {
          Text(meta)
            .pmTextStyle(theme.text.xs)
            .foregroundStyle(colors.textSecondary.color)
            .lineLimit(1)
            .layoutValue(key: PMListItemPart.self, value: .meta)
        }
      }
      .padding(.vertical, space.s3)
      .padding(.leading, space.s4)
      .padding(.trailing, props.trailing == nil ? space.s4 : space.s3)
      .frame(maxWidth: .infinity, minHeight: least, maxHeight: .infinity, alignment: .leading)
      .contentShape(.rect)
    }

    private func attributes(current: Bool) -> [String: String] {
      var found = ["part": "item"]
      if interactive { found["interactive"] = "true" }
      if current { found["current"] = "true" }
      if hasActions { found["actions"] = "true" }
      return found
    }
  }
}

/// A row's actions (`list.md`, Actions on a row): the platform's swipe actions
/// at each edge, which take effect in a SwiftUI `List`'s row, and the row's
/// context menu of every action. A row without actions is left as it is.
struct PMListItemActions: ViewModifier {
  @Environment(\.pmTheme) private var theme
  @Environment(\.pmBrandIcons) private var brandIcons
  @Environment(\.colorScheme) private var scheme
  let leading: [PMListItemAction]
  let trailing: [PMListItemAction]

  /// The most actions an edge's swipe holds: what a phone's row holds beside a finger.
  static let most = 3

  /// The actions an edge's swipe holds: its first enabled ones, the first at the
  /// row's edge. A disabled action is in the context menu only.
  static func swiped(_ actions: [PMListItemAction]) -> [PMListItemAction] {
    Array(actions.filter { $0.disabled != true }.prefix(most))
  }

  /// The context menu's actions: every one, leading then trailing.
  static func listed(leading: [PMListItemAction], trailing: [PMListItemAction])
    -> [PMListItemAction]
  {
    leading + trailing
  }

  func body(content: Content) -> some View {
    let listed = Self.listed(leading: leading, trailing: trailing)
    if listed.isEmpty {
      content
    } else {
      content
        .modifier(PMListSwipe(edge: .leading, actions: Self.swiped(leading), button: swiped))
        .modifier(PMListSwipe(edge: .trailing, actions: Self.swiped(trailing), button: swiped))
        .contextMenu {
          ForEach(Array(listed.enumerated()), id: \.offset) { _, action in
            button(action, role: action.tone == .danger ? .destructive : nil)
              .disabled(action.disabled == true)
          }
        }
    }
  }

  /// A swipe's button, with the fill the swipe draws it on, which holds the
  /// white label iOS draws: `danger.solid` for `danger`; for `neutral`,
  /// `bg.inverse` in light mode and `neutral.subtle` in dark mode. It takes no
  /// role: a destructive role in a swipe removes the row from the list at
  /// once, whatever the app's data says, and the row stays until the data
  /// drops it.
  private func swiped(_ action: PMListItemAction) -> some View {
    let colors = theme.colors
    let neutral = scheme == .dark ? colors.neutralSubtle : colors.bgInverse
    return button(action, role: nil)
      .tint((action.tone == .danger ? colors.dangerSolid : neutral).color)
  }

  /// An action's button: its label and its icon.
  private func button(_ action: PMListItemAction, role: ButtonRole?) -> some View {
    Button(role: role) {
      // The field being edited commits first, as Button's press does (`PMEditing`).
      PMEditing.commit()
      action.onSelect()
    } label: {
      if let icon = action.icon {
        Label {
          Text(action.label)
        } icon: {
          Image.pmIcon(icon, brandIcons)
        }
      } else {
        Text(action.label)
      }
    }
  }
}

extension View {
  /// Reports the height of a row of the platform's list, measured on a clear
  /// background. `onGeometryChange` on the row itself hides the row's
  /// `listRowInsets`, `listRowSeparator` and `listRowBackground` from UIKit's
  /// list, which then draws its own insets and separator: each row is drawn
  /// taller than it reported, and the list, as tall as the reports, cuts off
  /// its last rows.
  func pmReportsRowHeight(_ report: @escaping (CGFloat) -> Void) -> some View {
    background {
      Color.clear.onGeometryChange(for: CGFloat.self) { $0.size.height } action: { report($0) }
    }
  }
}

/// One edge's swipe actions, where it has any. No full swipe runs an action.
private struct PMListSwipe<Action: View>: ViewModifier {
  let edge: HorizontalEdge
  let actions: [PMListItemAction]
  let button: (PMListItemAction) -> Action

  func body(content: Content) -> some View {
    if actions.isEmpty {
      content
    } else {
      content.swipeActions(edge: edge, allowsFullSwipe: false) {
        ForEach(actions, id: \.id) { action in
          button(action)
        }
      }
    }
  }
}

/// Which part of an item's row a child is; the text column is the default.
enum PMListItemPart: LayoutValueKey {
  static let defaultValue = Kind.text

  enum Kind {
    case leading, text, meta
  }
}

/// An item's row (`list.md`, A row wraps): the leading mark, the text column
/// and the meta, `gap` apart and centred on one line. The text asks for
/// `measure`, never more than three fifths of the row. Where the row holds it
/// beside the leading mark and the meta, the meta stands at the row's end and
/// the text takes what is left. Where it does not, as at the largest text
/// sizes, the meta goes to a line of its own at the row's end, `gap` under the
/// first, and the text takes the whole first line beside the leading mark, so
/// a title never breaks inside a word to make room for the meta. The leading
/// mark never shrinks; a meta wider than the row ends in an ellipsis.
struct PMListItemRow: Layout {
  let gap: CGFloat
  let measure: CGFloat

  private struct Arrangement {
    var leading: (index: Int, size: CGSize)?
    var text: (index: Int, size: CGSize)?
    var meta: (index: Int, size: CGSize)?
    var wrapped = false
    var width: CGFloat = 0
    var firstLine: CGFloat = 0
    var height: CGFloat = 0
  }

  private func arrange(_ subviews: Subviews, width offered: CGFloat?) -> Arrangement {
    var found = Arrangement()
    var textIndex: Int?
    var metaIndex: Int?
    for index in subviews.indices {
      switch subviews[index][PMListItemPart.self] {
      case .leading: found.leading = (index, subviews[index].sizeThatFits(.unspecified))
      case .text: textIndex = index
      case .meta: metaIndex = index
      }
    }
    let lead = found.leading.map { $0.size.width + gap } ?? 0
    let metaIdeal = metaIndex.map { subviews[$0].sizeThatFits(.unspecified) }
    let textIdeal = textIndex.map { subviews[$0].sizeThatFits(.unspecified) } ?? .zero
    let end = metaIdeal.map { $0.width + gap } ?? 0
    let width = offered ?? (lead + textIdeal.width + end)
    found.width = width
    found.wrapped = metaIdeal != nil && lead + min(measure, width * 0.6) + end > width
    let textWidth = max(0, width - lead - (found.wrapped ? 0 : end))
    if let textIndex {
      found.text = (
        textIndex, subviews[textIndex].sizeThatFits(ProposedViewSize(width: textWidth, height: nil))
      )
    }
    if let metaIndex, let metaIdeal {
      let across = min(metaIdeal.width, width)
      found.meta = (
        metaIndex, subviews[metaIndex].sizeThatFits(ProposedViewSize(width: across, height: nil))
      )
    }
    let onFirst = [
      found.leading?.size.height, found.text?.size.height,
      found.wrapped ? nil : found.meta?.size.height,
    ]
    found.firstLine = onFirst.compactMap { $0 }.max() ?? 0
    found.height = found.firstLine + (found.wrapped ? gap + (found.meta?.size.height ?? 0) : 0)
    return found
  }

  func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
    let found = arrange(subviews, width: proposal.width.flatMap { $0.isFinite ? $0 : nil })
    return CGSize(width: found.width, height: found.height)
  }

  func placeSubviews(
    in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()
  ) {
    let found = arrange(subviews, width: bounds.width)
    // The row's lines are centred in the box, which a minimum height can make taller.
    let top = bounds.minY + max(0, (bounds.height - found.height) / 2)
    func place(
      _ part: (index: Int, size: CGSize)?, x: CGFloat, line: CGFloat, lineHeight: CGFloat
    ) {
      guard let part else { return }
      subviews[part.index].place(
        at: CGPoint(x: x, y: line + (lineHeight - part.size.height) / 2), anchor: .topLeading,
        proposal: ProposedViewSize(part.size))
    }
    place(found.leading, x: bounds.minX, line: top, lineHeight: found.firstLine)
    let textX = bounds.minX + (found.leading.map { $0.size.width + gap } ?? 0)
    place(found.text, x: textX, line: top, lineHeight: found.firstLine)
    if let meta = found.meta {
      let x = max(bounds.minX, bounds.maxX - meta.size.width)
      if found.wrapped {
        place(meta, x: x, line: top + found.firstLine + gap, lineHeight: meta.size.height)
      } else {
        place(meta, x: x, line: top, lineHeight: found.firstLine)
      }
    }
  }
}

/// The trailing box's share of the row's press: a tap that no control in the
/// box takes runs `press`. Without one, the box takes no touch of its own.
private struct PMListTrailingPress: ViewModifier {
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

/// An item's press, reported to the item, which washes the whole row,
/// the trailing part's room included.
private struct PMListItemPress: ButtonStyle {
  @Binding var pressed: Bool

  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .onChange(of: configuration.isPressed) { _, now in pressed = now }
  }
}

private struct PMListRuledKey: EnvironmentKey {
  static let defaultValue = false
}

extension EnvironmentValues {
  /// Whether a List item draws the rule above it: inside a List, where items
  /// are separated; an item on its own draws none.
  fileprivate var pmListRuled: Bool {
    get { self[PMListRuledKey.self] }
    set { self[PMListRuledKey.self] = newValue }
  }
}

/// List's states, from the spec's States table: items that are read, that
/// navigate, the current page's item, items that are picked, a trailing
/// control beside a trailing mark, and a long title that wraps.
public struct ListStates: PMStates {
  public let member = "List"

  public init() {}

  private static let people = [
    ("Ada Okafor", "Owner · signed in 2 minutes ago", "2m", "#ada-okafor"),
    ("Bao Tran", "Member · signed in yesterday", "1d", "#bao-tran"),
    ("Carmen Ruiz", "Member · invited, not yet signed in", "6d", "#carmen-ruiz"),
  ]
  private static let signIns = "Recent sign-ins"
  private static let members = "Members"
  private static let accounts = "Accounts"
  private static let invitations = "Invitations"
  private static let exports = "Exports"
  private static let resend = "Resend"
  private static let expired = "Expired"
  private static let longTitle =
    "ticket-export-2026-eu-west-1-production-customer-support-archive-part-0001-of-0042"
  private static let longDescription =
    "\(longTitle).zip, requested by an administrator and kept for thirty days"

  private func list(_ label: String, _ items: some View) -> PMList {
    PMList(props: PMListProps(label: label, children: AnyView(items)))
  }

  private func avatar(_ name: String) -> PMContent {
    AnyView(PMAvatar(props: PMAvatarProps(name: name)))
  }

  public var entries: [PMStateEntry] {
    [
      PMStateEntry("items that are read", expect: ["label": Self.signIns]) {
        list(
          Self.signIns,
          ForEach(Self.people, id: \.0) { person in
            PMList.Item(
              props: PMListItemProps(title: person.0, description: person.1, meta: person.2))
          })
      },
      PMStateEntry(
        "items that navigate", expect: ["contains": "List[part=item interactive=true]"]
      ) {
        list(
          Self.members,
          ForEach(Self.people, id: \.0) { person in
            PMList.Item(
              props: PMListItemProps(
                title: person.0, description: person.1, meta: person.2, href: person.3,
                leading: avatar(person.0)))
          })
      },
      PMStateEntry(
        "the item of the open page is current",
        expect: ["contains": "List[part=item interactive=true current=true]"]
      ) {
        list(
          Self.members,
          ForEach(Array(Self.people.enumerated()), id: \.offset) { index, person in
            PMList.Item(
              props: PMListItemProps(
                title: person.0, description: person.1, href: person.3, current: index == 0))
          })
      },
      PMStateEntry(
        "items that are picked",
        expect: ["contains": "List[part=item interactive=true current=true]"]
      ) {
        list(
          Self.accounts,
          ForEach(Array(Self.people.enumerated()), id: \.offset) { index, person in
            PMList.Item(
              props: PMListItemProps(
                title: person.0, description: person.1, onSelect: {}, current: index == 0,
                leading: avatar(person.0)))
          })
      },
      PMStateEntry(
        "a trailing control — it takes its own press", expect: ["contains": "Button,Badge"]
      ) {
        list(
          Self.invitations,
          Group {
            PMList.Item(
              props: PMListItemProps(
                title: "Ada Okafor",
                description: "Invited as an owner",
                href: "#ada-okafor",
                trailing: AnyView(
                  PMButton(
                    props: PMButtonProps(label: Self.resend, appearance: .outlineNeutral, size: .sm)
                  ))))
            PMList.Item(
              props: PMListItemProps(
                title: "Bao Tran",
                description: "Invited as a member",
                href: "#bao-tran",
                trailing: AnyView(
                  PMBadge(props: PMBadgeProps(tone: .warning, children: Self.expired)))))
          })
      },
      PMStateEntry(
        "a long title and description — they wrap, so the list does not widen the page",
        expect: ["label": Self.exports]
      ) {
        list(
          Self.exports,
          PMList.Item(
            props: PMListItemProps(
              title: Self.longTitle, description: Self.longDescription, meta: "4.2 GB")))
      },
      PMStateEntry(
        "actions — a swipe shows an edge's, and the context menu lists every row's",
        expect: ["contains": "List[part=item interactive=true actions=true]"]
      ) {
        list(
          Self.members,
          ForEach(Array(Self.people.enumerated()), id: \.offset) { index, person in
            PMList.Item(
              props: PMListItemProps(
                title: person.0, description: person.1, meta: person.2, href: person.3,
                leading: avatar(person.0), leadingActions: Self.leadingActions,
                trailingActions: index == 2
                  ? [Self.resendAction] + Self.trailingActions : Self.trailingActions))
          })
      },
      PMStateEntry(
        "items that are read, with actions — the row's actions are its only control",
        expect: ["contains": "List[part=item actions=true interactive=]"]
      ) {
        list(
          Self.notifications,
          Group {
            PMList.Item(
              props: PMListItemProps(
                title: "Deploy finished", description: "production · 4 services", meta: "2m",
                trailingActions: Self.trailingActions))
            PMList.Item(
              props: PMListItemProps(
                title: "Invoice paid", description: "Northwind Traders · €1,240.00", meta: "1h",
                trailingActions: Self.trailingActions))
          })
      },
    ]
  }

  private static let notifications = "Notifications"

  /// A row's actions: a pin at its start, and an archive and a delete at its end.
  private static let leadingActions = [
    PMListItemAction(id: "pin", label: "Pin", icon: .pinned, onSelect: {})
  ]
  private static let trailingActions = [
    PMListItemAction(id: "archive", label: "Archive", icon: .archive, onSelect: {}),
    PMListItemAction(id: "delete", label: "Delete", icon: .delete, tone: .danger, onSelect: {}),
  ]
  /// An action the row cannot take now: in the context menu, disabled, and not swiped.
  private static let resendAction = PMListItemAction(
    id: "resend", label: "Resend invitation", disabled: true, onSelect: {})
}
