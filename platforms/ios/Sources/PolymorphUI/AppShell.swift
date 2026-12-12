// AppShell (`design/archetypes/app-shell.md`): the application's frame around
// its router, never a screen. On iOS it is the platform's own container:
//
// - **A compact width class** (iPhone): a `NavigationStack` around the content,
//   its bar carrying the topbar's slots and a `menu` button that opens the
//   rail as a sheet: below the web's drawer breakpoint the rail is a drawer
//   over the content, and on a phone it never collapses, so every item keeps
//   its visible label (the platform map's note). The sheet closes when the
//   page changes (`transitionKey`).
// - **A regular width class** (iPad, and macOS): a `NavigationSplitView`, the
//   rail in the sidebar column at the shell's rail width on the rail's
//   surface, the content in a `NavigationStack` in the detail column.
//   `collapsed`, controlled or not, hides and shows the sidebar column, and
//   the system's own sidebar button reports through `onCollapsedChange`.
//
// - **The bar on a phone** (`compactNavigation: .bar`, a compact width class):
//   the system's tab bar, a `TabView` with one tab per NavItem in `sidebar`,
//   each its glyph and its label, the current one selected. The shell reads
//   the destinations from the NavItems: it draws `sidebar` hidden, where each
//   NavItem draws nothing and publishes its label, glyph, `current` and press
//   (`PMShellDestinationsKey`). The bar holds one to five
//   (`PMRecipe.appShellBarMost`), and a rail with more, or with a
//   `sidebarFooter`, is the stack and its drawer, so a phone loses no
//   destination. The shell's content is in the tab of the current
//   destination, in that tab's `NavigationStack`, and each other tab keeps the
//   page it last showed, so its stack is where the reader left it. A press on
//   a tab presses its NavItem, so the app's router takes it as a press in the
//   rail. A NavItem's `end` is not drawn in the bar: the system's badge is a
//   number or a word, and `end` is a view. The root page's navigation bar is
//   hidden when the topbar holds no slot, because the page draws its own
//   title and the bar would hold nothing; the status bar's band is then
//   `bg.app`, so what the page scrolls up passes under it.
//
// `PMAppShell.NavItem` is a row of the rail, the web's `AppShell.NavItem`:
// start-aligned, a `Link` with an `href` (routed through `onNavigate`, or the
// environment's `openURL`) or a Button with `onSelect` alone, its glyph in
// `text.muted`, its label in `text.sm` `text.secondary` at the system's label
// weight (`theme.labelWeight`) on one line, and its
// `end`, `space.3` apart and `space.3` in, the medium control height tall
// inside the hit target, on `radius.md`. Under the pointer and while pressed
// it is `text.primary` on `bg.surface`; the current item is `selection.text`
// on `selection.bg` and has the selected trait, which is what VoiceOver says
// for the web's `aria-current`.
//
// `navigation`, which lays the web's rail along the top of a wide window,
// draws nothing here: both containers are drawn whatever it says
// (`undrawn.ts`). Nor does `resizable`, which draws a handle on the web's
// rail: the split view's sidebar column is the system's, at the shell's rail
// width, and folds through the system's sidebar button. The
// content region carries the app background; `contentLayout: .page` puts the
// children in a bounded, centred reading column. `dock` floats over the
// content's foot and the content leaves room for it, on the root page and on
// every page pushed over it. `pending` draws the
// page-transitions convention's ribbon along the top and a new
// `transitionKey` its arrival, which fades the content in without replacing
// it: the parts every page shares (`PMPageRibbon`, `PMPageArrival`).
//
// `banner` is a row of its own above either container, as wide as the frame.
// The navigation bar, the sidebar column and the content start under it, so
// the frame is shorter by the banner's height and nothing scrolls under it,
// which a safe-area inset would allow. The row is inside the top safe area,
// and a background the app gives its view reaches the screen's top edge, as a
// SwiftUI background does. The drawer's sheet opens over the row. The slot
// draws the view the app passes, and its region carries the shell's identity
// with `part=banner`.
//
// `messages` is the opaque `PMUnsupportedAppShellMessages` (an inline object
// type the contract cannot write), so the menu button's name is the spec's
// English default, looked up in the app's string catalog.

import PolymorphTokens
import SwiftUI

public struct PMAppShell: PMAppShellRendering {
  @Environment(\.pmTheme) private var theme
  @Environment(\.pmShellLayout) private var forced
  #if os(iOS)
    @Environment(\.horizontalSizeClass) private var sizeClass
  #endif
  @State private var drawer = false
  @State private var localCollapsed: Bool?
  private let props: PMAppShellProps

  public init(props: PMAppShellProps) {
    self.props = props
  }

  /// The stack on a compact width class, the split view otherwise.
  private var layout: PMShellLayout {
    if let forced { return forced }
    #if os(iOS)
      return sizeClass == .compact ? .stack : .split
    #else
      return .split
    #endif
  }

  private var collapsed: Bool {
    props.collapsed ?? localCollapsed ?? props.defaultCollapsed ?? false
  }

  /// Whether the topbar holds a slot. The bar's root page has no menu button,
  /// so without one its navigation bar would hold nothing.
  private var holdsSlots: Bool {
    props.topbar?.leading != nil || props.topbar?.trailing != nil
  }

  /// Whether the frame asks for the bar on a phone and has no foot, which a
  /// bar has no place for.
  private var wantsBar: Bool {
    props.compactNavigation == .bar && props.sidebarFooter == nil
  }

  public var body: some View {
    VStack(spacing: 0) {
      if let banner = props.banner {
        banner
          .frame(maxWidth: .infinity, alignment: .leading)
          .accessibilityElement(children: .contain)
          .pmMember("AppShell", ["part": "banner"])
      }
      switch layout {
      case .stack:
        if wantsBar { compact } else { stack }
      case .split: split
      }
    }
    .background(theme.colors.bgApp.color)
  }

  private func attributes(bar: Bool) -> [String: String] {
    var found = ["layout": layout.rawValue, "content": (props.contentLayout ?? .full).rawValue]
    if collapsed && layout == .split { found["collapsed"] = "true" }
    if props.pending == true { found["pending"] = "true" }
    if bar { found["bar"] = "true" }
    return found
  }

  // MARK: The two containers

  /// A phone that asks for the bar: the bar when the rail's NavItems fit it,
  /// the stack and its drawer when they do not.
  private var compact: some View {
    Color.clear
      .background { collector }
      .overlayPreferenceValue(PMShellDestinationsKey.self) { destinations in
        if (1...PMRecipe.appShellBarMost).contains(destinations.count) {
          PMShellTabs(
            destinations: destinations, identity: attributes(bar: true), dock: props.dock
          ) {
            content(bar: true)
              .toolbar { bar(menu: false) }
              .modifier(PMShellBarSurface())
              .modifier(PMShellBarShown(shown: holdsSlots))
          }
        } else {
          stack
        }
      }
  }

  /// The rail, drawn nowhere: each NavItem in it publishes its destination and
  /// draws nothing, and nothing else in it is seen, heard or touched.
  private var collector: some View {
    VStack(spacing: 0) { props.sidebar }
      .environment(\.pmShellCollects, true)
      .frame(width: 0, height: 0)
      .hidden()
      .accessibilityHidden(true)
      .allowsHitTesting(false)
  }

  private var stack: some View {
    NavigationStack {
      content(bar: false)
        .toolbar { bar(menu: true) }
        .modifier(PMShellBarSurface())
    }
    .modifier(PMShellDock(dock: props.dock))
    .sheet(isPresented: $drawer) {
      rail
        .presentationDragIndicator(.visible)
    }
    .onChange(of: props.transitionKey) { _, _ in drawer = false }
  }

  private var split: some View {
    NavigationSplitView(columnVisibility: visibility) {
      rail
        .navigationSplitViewColumnWidth(railWidth)
    } detail: {
      NavigationStack {
        content(bar: false)
          .toolbar { bar(menu: false) }
          .modifier(PMShellBarSurface())
      }
      .modifier(PMShellDock(dock: props.dock))
    }
  }

  /// The sidebar column's visibility, from `collapsed`; a change the system
  /// makes (its sidebar button) is reported and, uncontrolled, kept.
  private var visibility: Binding<NavigationSplitViewVisibility> {
    Binding(
      get: { collapsed ? .detailOnly : .all },
      set: { next in
        let hidden = next == .detailOnly
        guard hidden != collapsed else { return }
        if props.collapsed == nil { localCollapsed = hidden }
        props.onCollapsedChange?(hidden)
      })
  }

  /// The shell's rail width: two of the largest space step and one `space.7`,
  /// the web's `--pm-shell-sidebar-width`.
  private var railWidth: CGFloat {
    let space = theme.defaultDensity.space
    return space.s10 + space.s10 + space.s7
  }

  // MARK: The regions

  /// The rail: the brand, the app's navigation, and its footer, on the rail's
  /// surface.
  private var rail: some View {
    let space = theme.defaultDensity.space
    return VStack(alignment: .leading, spacing: space.s2) {
      if let brand = props.brand {
        brand
          .padding(.horizontal, space.s3)
          .frame(minHeight: space.s7 + space.s6, alignment: .leading)
      }
      ScrollView {
        VStack(alignment: .leading, spacing: space.s2) {
          props.sidebar
        }
        .frame(maxWidth: .infinity, alignment: .leading)
      }
      if let footer = props.sidebarFooter {
        footer
      }
    }
    .padding(space.s4)
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    .background(theme.shell.railBg.color)
    .accessibilityElement(children: .contain)
  }

  /// The content region: the children (in a reading column for `.page`), the
  /// pending ribbon and the arrival fade. The dock is not in it: it is inset
  /// on the navigation stack around it (`PMShellDock`), so a page pushed on
  /// the stack has it too.
  private func content(bar: Bool) -> some View {
    PMPageArrival(transitionKey: props.transitionKey) {
      if props.contentLayout == .page {
        PMShellReadingColumn { props.children }
      } else {
        props.children
      }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
    .background(theme.colors.bgApp.color)
    .overlay(alignment: .top) {
      if props.pending == true {
        PMPageRibbon()
      }
    }
    // The member's identity is on the content region, the web's `<main>`:
    // the navigation containers host their content apart from the views
    // around them, so an identifier outside them would reach no element.
    .accessibilityElement(children: .contain)
    .pmMember("AppShell", attributes(bar: bar))
  }

  /// The bar's slots: the menu button that opens the drawer (compact only),
  /// then the topbar's leading and trailing content.
  @ToolbarContentBuilder
  private func bar(menu: Bool) -> some ToolbarContent {
    if menu {
      ToolbarItem(placement: Self.leading) {
        // A label of a title and an icon is one the bar draws as its own
        // button: the icon alone, at the bar's size, named by the title, and
        // pressable anywhere on the bar's platter. The bar hosts a label of
        // any other view at its item height, which is under the hit target,
        // and a touch on the platter above or below that view reaches nothing.
        Button {
          drawer = true
        } label: {
          Label {
            Text(PMStrings.openNavigation)
          } icon: {
            PMIconView(.menu)
          }
        }
      }
    }
    if let leading = props.topbar?.leading {
      ToolbarItem(placement: Self.leading) { leading }
    }
    if let trailing = props.topbar?.trailing {
      ToolbarItem(placement: Self.trailing) { trailing }
    }
  }

  #if os(iOS)
    private static let leading: ToolbarItemPlacement = .topBarLeading
    private static let trailing: ToolbarItemPlacement = .topBarTrailing
  #else
    private static let leading: ToolbarItemPlacement = .navigation
    private static let trailing: ToolbarItemPlacement = .primaryAction
  #endif
}

/// The navigation bar on the topbar's surface, where the platform lets a bar
/// take a colour.
private struct PMShellBarSurface: ViewModifier {
  @Environment(\.pmTheme) private var theme

  func body(content: Content) -> some View {
    #if os(iOS)
      content
        .toolbarBackground(theme.shell.topbarBg.color, for: .navigationBar)
        .navigationBarTitleDisplayMode(.inline)
    #else
      content
    #endif
  }
}

// MARK: The rail's item

extension PMAppShell {
  /// A row of the rail, the web's `AppShell.NavItem`. Inside the hidden rail
  /// the bar is read from, it draws nothing and publishes its destination.
  public struct NavItem: View {
    @Environment(\.pmShellCollects) private var collects
    @Environment(\.openURL) private var openURL
    private let props: PMAppShellNavItemProps

    public init(props: PMAppShellNavItemProps) {
      self.props = props
    }

    public var body: some View {
      if collects {
        Color.clear
          .frame(width: 0, height: 0)
          .preference(key: PMShellDestinationsKey.self, value: [destination])
      } else {
        row
      }
    }

    /// What the bar draws for the item, and what a press on its tab runs.
    private var destination: PMShellDestination {
      PMShellDestination(
        label: props.label, icon: props.icon, current: props.current ?? false, press: press)
    }

    /// The item's press, as its row runs it: `onSelect`, then the route or
    /// `openURL` for an `href` that is a URL.
    private var press: @MainActor () -> Void {
      let select = props.onSelect
      let route = props.onNavigate
      let href = props.href
      let open = openURL
      return {
        select?()
        guard let href else { return }
        if let route {
          route(href)
        } else if let url = URL(string: href) {
          open(url)
        }
      }
    }

    @ViewBuilder
    private var row: some View {
      let current = props.current ?? false
      if let href = props.href, let url = URL(string: href) {
        Link(destination: url) { label }
          .buttonStyle(PMNavItemStyle(current: current))
          .modifier(PMSelectsFirst(onSelect: props.onSelect))
          .pmRoutes(href, to: props.onNavigate)
          .accessibilityAddTraits(current ? .isSelected : [])
          .pmMember("AppShell", attributes(current: current))
      } else {
        Button {
          props.onSelect?()
        } label: {
          label
        }
        .buttonStyle(PMNavItemStyle(current: current))
        .accessibilityAddTraits(current ? .isSelected : [])
        .pmMember("AppShell", attributes(current: current))
      }
    }

    /// The glyph, the label and the end, start-aligned.
    private var label: some View {
      PMNavItemLabel(icon: props.icon, label: props.label, end: props.end)
    }

    private func attributes(current: Bool) -> [String: String] {
      var found = ["part": "navItem"]
      if current { found["current"] = "true" }
      return found
    }
  }
}

/// A NavItem's glyph, label and end, start-aligned, in its row's colours.
private struct PMNavItemLabel: View {
  @Environment(\.pmTheme) private var theme
  @Environment(\.pmNavItemTone) private var tone
  let icon: PMIconRole?
  let label: String
  let end: PMContent?

  var body: some View {
    let space = theme.defaultDensity.space
    HStack(spacing: space.s3) {
      if let icon {
        PMIconView(icon)
          .foregroundStyle(tone.glyph.color)
      }
      Text(label)
        .pmTextStyle(theme.text.sm.label(in: theme))
        .foregroundStyle(tone.label.color)
        .lineLimit(1)
        .truncationMode(.tail)
        .frame(maxWidth: .infinity, alignment: .leading)
      if let end {
        end.fixedSize()
      }
    }
  }
}

/// The colours a NavItem's glyph and label take in its state.
private struct PMNavItemTone {
  let glyph: PMDynamicColor
  let label: PMDynamicColor
}

private struct PMNavItemToneKey: EnvironmentKey {
  static let defaultValue: PMNavItemTone? = nil
}

extension EnvironmentValues {
  /// The row's colours, which its style sets for the label it draws.
  fileprivate var pmNavItemTone: PMNavItemTone {
    get { self[PMNavItemToneKey.self] ?? PMNavItemTone(glyph: PMTheme.default.colors.textMuted, label: PMTheme.default.colors.textSecondary) }
    set { self[PMNavItemToneKey.self] = newValue }
  }
}

/// A NavItem's row: the selection on the current item, the surface with the
/// primary text under the pointer and while pressed on the others.
private struct PMNavItemStyle: ButtonStyle {
  let current: Bool

  func makeBody(configuration: Configuration) -> some View {
    PMNavItemChrome(current: current, pressed: configuration.isPressed) {
      configuration.label
    }
  }
}

private struct PMNavItemChrome<Label: View>: View {
  @Environment(\.pmTheme) private var theme
  @State private var hovering = false
  let current: Bool
  let pressed: Bool
  @ViewBuilder let label: () -> Label

  var body: some View {
    let density = theme.defaultDensity
    let colors = theme.colors
    let motion = theme.defaultMotion
    let active = !current && (hovering || pressed)
    let tone =
      current
      ? PMNavItemTone(glyph: colors.selectionText, label: colors.selectionText)
      : active
        ? PMNavItemTone(glyph: colors.textSecondary, label: colors.textPrimary)
        : PMNavItemTone(glyph: colors.textMuted, label: colors.textSecondary)
    let fill = current ? colors.selectionBg.color : active ? colors.bgSurface.color : .clear

    label()
      .environment(\.pmNavItemTone, tone)
      .padding(.horizontal, density.space.s3)
      .frame(maxWidth: .infinity, minHeight: density.controlHeight.md, alignment: .leading)
      .background(fill, in: RoundedRectangle(cornerRadius: theme.radius.md))
      .pmPressFeedback(pressed && !current)
      .animation(motion.easing.standard.animation(duration: motion.duration.control), value: active)
      .onHover { hovering = $0 }
      .pmHitTarget(alignment: .leading)
  }
}

// MARK: The bar on a phone

/// What the bar draws for one NavItem, and the press its tab runs.
struct PMShellDestination {
  let label: String
  let icon: PMIconRole?
  let current: Bool
  let press: @MainActor () -> Void
}

/// The destinations the NavItems of the hidden rail publish, in their order.
struct PMShellDestinationsKey: PreferenceKey {
  static var defaultValue: [PMShellDestination] { [] }

  static func reduce(value: inout [PMShellDestination], nextValue: () -> [PMShellDestination]) {
    value.append(contentsOf: nextValue())
  }
}

private struct PMShellCollectsKey: EnvironmentKey {
  static let defaultValue = false
}

extension EnvironmentValues {
  /// Whether a NavItem is in the rail the bar is read from, where it draws
  /// nothing and publishes its destination.
  var pmShellCollects: Bool {
    get { self[PMShellCollectsKey.self] }
    set { self[PMShellCollectsKey.self] = newValue }
  }
}

/// The pages each tab last showed, which the tab keeps while another is in
/// front. It is not state SwiftUI observes: a tab's page is written while the
/// shell draws it, and read when the tab is drawn behind another.
private final class PMShellShownPages {
  private var pages: [Int: AnyView] = [:]

  /// Keeps `page` as what the tab at `index` shows, and gives it back.
  func keeping(_ page: AnyView, at index: Int) -> AnyView {
    pages[index] = page
    return page
  }

  /// The page the tab at `index` last showed, or nothing for a tab not yet shown.
  func page(at index: Int) -> AnyView {
    pages[index] ?? AnyView(EmptyView())
  }
}

/// The system's tab bar over the shell's destinations. The tab of the current
/// destination holds the shell's content; the others hold the page each last
/// showed, so each tab's navigation stack stays where the reader left it.
private struct PMShellTabs<Page: View>: View {
  @Environment(\.pmTheme) private var theme
  @Environment(\.pmBrandIcons) private var brandIcons
  let destinations: [PMShellDestination]
  /// The shell's identity, which the tab bar's container carries as the
  /// content region does, so the frame is found from either.
  let identity: [String: String]
  /// The shell's dock, over the current tab's stack.
  let dock: PMContent?
  @ViewBuilder let page: () -> Page
  /// The tab the reader chose last, which is selected while the app marks no
  /// destination current.
  @State private var chosen: Int?
  @State private var shown = PMShellShownPages()

  var body: some View {
    // The app's router says which destination is current, as on the web, so the
    // selected tab is the current one; a press asks the router for another.
    let current = destinations.firstIndex { $0.current }
    let selected = current ?? chosen ?? 0
    let live = selected
    let here = shown.keeping(AnyView(page()), at: live)

    TabView(
      selection: Binding(
        get: { selected },
        set: { next in
          chosen = next
          if destinations.indices.contains(next) { destinations[next].press() }
        })
    ) {
      ForEach(destinations.indices, id: \.self) { index in
        NavigationStack {
          if index == live { here } else { shown.page(at: index) }
        }
        .modifier(PMShellDock(dock: index == live ? dock : nil))
        .modifier(PMShellTabBarSurface())
        .tabItem { tab(destinations[index]) }
        .tag(index)
      }
    }
    .tint(theme.colors.accentText.color)
    .pmMember("AppShell", identity)
  }

  private func tab(_ destination: PMShellDestination) -> some View {
    Label {
      Text(destination.label)
    } icon: {
      if let icon = destination.icon { Image.pmIcon(icon, brandIcons) }
    }
  }
}

/// The dock over the foot of a navigation stack: every page on the stack, its
/// root and each page pushed onto it, leaves room for it and has it in front,
/// as the web's dock floats over the content cell whatever page the router
/// shows (`app-shell.md`, dock). The dock is a region of the shell's own,
/// named as its part, as the banner is: outside the navigation stack, its
/// control can come before the content region in the order UIKit publishes,
/// and would otherwise be the first element the shell exposes.
private struct PMShellDock: ViewModifier {
  @Environment(\.pmTheme) private var theme
  let dock: PMContent?

  func body(content: Content) -> some View {
    let space = theme.defaultDensity.space
    content.safeAreaInset(edge: .bottom) {
      if let dock {
        dock
          .padding(.horizontal, space.s6)
          .padding(.bottom, space.s5)
          .accessibilityElement(children: .contain)
          .pmMember("AppShell", ["part": "dock"])
      }
    }
  }
}

/// The tab bar on the topbar's surface, as the navigation bar is.
private struct PMShellTabBarSurface: ViewModifier {
  @Environment(\.pmTheme) private var theme

  func body(content: Content) -> some View {
    #if os(iOS)
      content.toolbarBackground(theme.shell.topbarBg.color, for: .tabBar)
    #else
      content
    #endif
  }
}

/// A navigation bar that would hold nothing is not drawn: the page draws its
/// own title, and the tab bar's root page has no menu button. A page pushed
/// onto the tab's stack draws its own bar, with Back.
///
/// Without the bar, the status bar's band is the shell's `bg.app`, as a
/// large-title page's bar is clear over the page at rest and covers what
/// scrolls under it: the band matches the page at rest, and a page's content
/// that scrolls up passes under it and not under the clock.
private struct PMShellBarShown: ViewModifier {
  @Environment(\.pmTheme) private var theme
  let shown: Bool

  func body(content: Content) -> some View {
    #if os(iOS)
      if shown {
        content.toolbar(.automatic, for: .navigationBar)
      } else {
        content
          .toolbar(.hidden, for: .navigationBar)
          .overlay(alignment: .top) {
            GeometryReader { proxy in
              let band = proxy.safeAreaInsets.top
              theme.colors.bgApp.color
                .frame(width: proxy.size.width, height: band)
                .offset(y: -band)
            }
            .allowsHitTesting(false)
            .accessibilityHidden(true)
          }
      }
    #else
      content
    #endif
  }
}

/// `contentLayout: .page`: the children in a centred column no wider than the
/// recipe's reading measure (`PMRecipe.appShellReadingMeasure` steps of
/// `space.10`), inset `space.8`, one step less below 40rem.
private struct PMShellReadingColumn<Content: View>: View {
  @Environment(\.pmTheme) private var theme
  @Environment(\.pmPageScrolls) private var scrolls
  @ViewBuilder let content: () -> Content

  var body: some View {
    let space = theme.defaultDensity.space
    let column = PMPageColumn(
      wide: (space.s8, space.s8), narrow: (space.s6, space.s6),
      maxWidth: space.s10 * PMRecipe.appShellReadingMeasure
    ) {
      VStack(alignment: .leading, spacing: 0) { content() }
    }
    if scrolls {
      ScrollView { column }
    } else {
      column
    }
  }
}

/// Which container an AppShell draws. A fixture can fix it with
/// `\.pmShellLayout`; otherwise the width class decides.
enum PMShellLayout: String {
  case stack, split
}

private struct PMShellLayoutKey: EnvironmentKey {
  static let defaultValue: PMShellLayout? = nil
}

extension EnvironmentValues {
  /// The AppShell container to draw regardless of the width class, or `nil` to follow it.
  var pmShellLayout: PMShellLayout? {
    get { self[PMShellLayoutKey.self] }
    set { self[PMShellLayoutKey.self] = newValue }
  }
}

/// AppShell's states. The harness renders with `ImageRenderer`, which draws a
/// `NavigationStack`'s content but neither a split view nor a sheet, so every
/// entry draws the compact container; the regular one is compiled and
/// type-checked, not drawn here.
public struct AppShellStates: PMStates {
  public let member = "AppShell"

  public init() {}

  private static let pages: [(String, PMIconRole)] = [
    ("Inbox", .inbox), ("Customers", .team), ("Reports", .document),
  ]
  private static let more: [(String, PMIconRole)] = [
    ("Archive", .archive), ("Schedule", .calendar), ("Settings", .settings),
  ]
  private static let title = "Inbox"
  private static let body = "Every ticket waiting for a reply."
  private static let notice = "Your trial ends in 3 days."
  private static let upgrade = "Upgrade plan"

  /// The notice in the `banner` slot: a warning Banner with the way out.
  private static var banner: PMContent {
    AnyView(
      PMBanner(
        props: PMBannerProps(
          tone: .warning,
          action: AnyView(
            PMButton(props: PMButtonProps(label: Self.upgrade, appearance: .softAccent, size: .sm))),
          children: AnyView(Text(Self.notice)))))
  }

  /// The rail: a NavItem per page, the first current, with a count on it.
  private static func rail(_ pages: [(String, PMIconRole)]) -> PMContent {
    AnyView(
      ForEach(Array(pages.enumerated()), id: \.offset) { index, page in
        PMAppShell.NavItem(
          props: PMAppShellNavItemProps(
            label: page.0, icon: page.1, current: index == 0, href: "#\(page.0.lowercased())",
            end: index == 0 ? AnyView(PMBadge(props: PMBadgeProps(children: "12"))) : nil))
      })
  }

  private func shell(
    banner: PMContent? = nil, pending: Bool? = nil, layout: PMAppShellContentLayout? = nil,
    dock: PMContent? = nil, compact: PMAppShellCompactNavigation? = nil,
    pages: [(String, PMIconRole)] = Self.pages
  ) -> some View {
    PMAppShell(
      props: PMAppShellProps(
        sidebar: Self.rail(pages),
        compactNavigation: compact,
        topbar: PMAppShellTopbar(
          trailing: AnyView(PMAvatar(props: PMAvatarProps(name: "Ada Lovelace", size: .sm)))),
        banner: banner,
        dock: dock,
        contentLayout: layout,
        pending: pending,
        children: AnyView(
          PMStack(
            props: PMStackProps(
              gap: .s2,
              p: layout == .page ? nil : .s6,
              children: AnyView(
                Group {
                  PMHeading(props: PMHeadingProps(children: Self.title))
                  PMText(props: PMTextProps(tone: .secondary, children: AnyView(Text(Self.body))))
                }))))
      )
    )
    .environment(\.pmShellLayout, .stack)
  }

  public var entries: [PMStateEntry] {
    [
      PMStateEntry("full content", expect: ["layout": "stack", "content": "full"]) { shell() },
      PMStateEntry("page content", expect: ["content": "page"]) { shell(layout: .page) },
      PMStateEntry("pending", expect: ["pending": "true"]) { shell(pending: true) },
      PMStateEntry("with a dock") {
        shell(
          dock: AnyView(PMButton(props: PMButtonProps(label: "Ask a question", icon: .send))))
      },
      // The banner's region is the first element the shell exposes, so the
      // entry's root is that part. SwiftUI folds the Banner's own container
      // into the region, so the Banner's action is what the entry finds in it.
      PMStateEntry(
        "with a banner — a notice across the frame, above the rail and the topbar",
        expect: ["part": "banner", "contains": "Button"]
      ) {
        shell(banner: Self.banner)
      },
      PMStateEntry("bar on a phone — the system's tab bar", expect: ["bar": "true"]) {
        shell(compact: .bar)
      },
      PMStateEntry(
        "bar on a phone, too many for it — six destinations stay a drawer",
        expect: ["layout": "stack", "bar": ""]
      ) {
        shell(compact: .bar, pages: Self.pages + Self.more)
      },
      PMStateEntry(
        "nav item — rest", expect: ["part": "navItem", "current": ""]
      ) {
        PMAppShell.NavItem(props: PMAppShellNavItemProps(label: "Archive", icon: .archive, href: "#archive"))
      },
      PMStateEntry(
        "nav item — current, with a count", expect: ["part": "navItem", "current": "true"]
      ) {
        PMAppShell.NavItem(
          props: PMAppShellNavItemProps(
            label: "Inbox", icon: .inbox, current: true, href: "#inbox",
            end: AnyView(PMBadge(props: PMBadgeProps(children: "12")))))
      },
      PMStateEntry("nav item — a button, for a rail that routes in script", expect: ["part": "navItem"]) {
        PMAppShell.NavItem(props: PMAppShellNavItemProps(label: "Settings", icon: .settings, onSelect: {}))
      },
      PMStateEntry("nav item — a long label ends in an ellipsis", expect: ["part": "navItem"]) {
        PMAppShell.NavItem(
          props: PMAppShellNavItemProps(
            label: "Escalations awaiting a second reviewer", icon: .archive,
            href: "#escalations"))
      },
    ]
  }
}
