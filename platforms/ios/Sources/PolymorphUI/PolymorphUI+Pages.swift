// The page archetypes' shared parts (`design/archetypes/*.md`, and
// `design/native/screen-contract.md` for the load states): the page column, its
// insets, measure and gutter, one space step smaller in a region narrower than
// 40rem; the body panel in Card's surface recipe; the failed state's Alert; the
// loading state's Skeleton rows; the body of two regions that stacks below
// 44rem (DetailPage, Dashboard); the page-transitions convention's pending
// ribbon and arrival (AuthPage, AppShell); a fixture's page drawn from its
// top; the way back (PageHeader, DetailPage, MasterDetailPage); and the pull
// to refresh on a page's scroll view. Every archetype draws with them, so each
// is its regions and its states and nothing more.

import PolymorphTokens
import SwiftUI

/// The column every page archetype draws: its regions in order with the
/// content gutter between them, inside the page insets, no wider than the
/// measure, in a scroll view. The root carries the member's identity, the
/// load status and, while the page offers one, its refresh. The scroll view
/// takes the page's pull to refresh (`PMPageRefreshable`).
struct PMPage<Content: View>: View {
  @Environment(\.pmTheme) private var theme
  @Environment(\.pmPageScrolls) private var scrolls
  let measure: CGFloat
  let member: String
  let status: PMLoadStatus
  /// The page's refresh, when it takes `onRefresh`.
  var refresh: PMPageRefresh? = nil
  @ViewBuilder let content: () -> Content

  var body: some View {
    let space = theme.defaultDensity.space
    let motion = theme.defaultMotion
    let column = PMPageColumn(
      wide: (space.s7, space.s6), narrow: (space.s6, space.s5), maxWidth: space.s10 * measure
    ) {
      VStack(alignment: .leading, spacing: space.s6) {
        content()
      }
      .animation(
        motion.easing.standard.animation(duration: motion.duration.surface), value: status.kind)
    }
    Group {
      if scrolls {
        ScrollView { column.pmPageScrollContent() }
          .modifier(PMPageRefreshable(refresh: refresh))
      } else {
        column
      }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
    .background(theme.colors.bgApp.color)
    .accessibilityElement(children: .contain)
    .pmMember(member, PMPageRefresh.attributes(["status": status.kind], refresh))
  }
}

extension PMLoadStatus {
  /// The state's name: `loading`, `ready`, `empty` or `failed`.
  var kind: String {
    switch self {
    case .loading: "loading"
    case .ready: "ready"
    case .empty: "empty"
    case .failed: "failed"
    }
  }
}

/// The page's insets and measure. Its own width decides the insets, as the
/// web's page queries the region that holds it: below 40rem one space step
/// smaller on each axis. The page is no wider than `maxWidth` with its insets,
/// as the recipes' `max-inline-size` measures the border box, and its content
/// is centred inside them.
struct PMPageColumn: Layout {
  let wide: (horizontal: CGFloat, vertical: CGFloat)
  let narrow: (horizontal: CGFloat, vertical: CGFloat)
  let maxWidth: CGFloat

  /// The width below which a page steps its insets down, the recipes' 40rem.
  /// Geometry, not theme.
  private static let breakpoint = PMRecipe.pageNarrowBelow

  private func insets(_ width: CGFloat) -> (horizontal: CGFloat, vertical: CGFloat) {
    width < Self.breakpoint ? narrow : wide
  }

  private func contentWidth(_ width: CGFloat) -> CGFloat {
    max(0, min(maxWidth, width) - insets(width).horizontal * 2)
  }

  func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
    guard let content = subviews.first else { return .zero }
    let offered = proposal.width.flatMap { $0.isFinite ? $0 : nil }
    let width = offered ?? (content.sizeThatFits(.unspecified).width + wide.horizontal * 2)
    let inset = insets(width)
    let height = content.sizeThatFits(ProposedViewSize(width: contentWidth(width), height: nil))
      .height
    return CGSize(width: width, height: height + inset.vertical * 2)
  }

  func placeSubviews(
    in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()
  ) {
    let width = contentWidth(bounds.width)
    subviews.first?.place(
      at: CGPoint(x: bounds.midX - width / 2, y: bounds.minY + insets(bounds.width).vertical),
      anchor: .topLeading, proposal: ProposedViewSize(width: width, height: nil))
  }
}

/// A page's body panel: Card's surface recipe exactly, clipped, so a table's
/// rows reach its edges.
struct PMPagePanel<Content: View>: View {
  @Environment(\.pmTheme) private var theme
  @ViewBuilder let content: () -> Content

  var body: some View {
    let shape = RoundedRectangle(cornerRadius: theme.radius.surface)
    content()
      .frame(maxWidth: .infinity, alignment: .topLeading)
      .background(theme.colors.bgSurface.color)
      .clipShape(shape)
      .overlay { shape.strokeBorder(theme.colors.borderSubtle.color, lineWidth: 1) }
      .pmInsetShadow(theme.insetTop, in: shape)
      .pmShadow(theme.shadows.resting)
      .transition(.opacity)
  }
}

/// The failed state: a danger Alert with the message as its body, and the retry
/// as its action when the page has one. Alert announces nothing of its own,
/// because an Alert is usually on the screen from the start; a failure arrives
/// after the screen did, so it is announced when it appears, at high priority,
/// as the web's danger Alert is `aria-live="assertive"` (`alert.md`).
struct PMPageFailure: View {
  let message: String
  let onRetry: (@MainActor () -> Void)?

  var body: some View {
    PMAlert(
      props: PMAlertProps(
        tone: .danger,
        action: onRetry.map { retry in
          AnyView(
            PMButton(
              props: PMButtonProps(
                label: PMStrings.retry, appearance: .softDanger, size: .sm, onClick: retry)))
        },
        children: AnyView(Text(message)))
    )
    .pmLiveAnnouncement(message, assertive: true)
  }
}

/// The loading body: rows of text Skeletons separated by rules, the first named
/// "Loading" for assistive technology and the rest hidden.
struct PMPageSkeletonRows: View {
  @Environment(\.pmTheme) private var theme
  var rows = 5

  var body: some View {
    let space = theme.defaultDensity.space
    VStack(alignment: .leading, spacing: space.s4) {
      ForEach(0..<rows, id: \.self) { row in
        VStack(alignment: .leading, spacing: space.s2) {
          PMSkeleton(
            props: PMSkeletonProps(textStep: .sm, label: row == 0 ? PMStrings.loading : nil))
          PMSkeleton(props: PMSkeletonProps(textStep: .xs, width: .width10))
        }
      }
    }
  }
}

private struct PMPageScrollsKey: EnvironmentKey {
  static let defaultValue = true
}

extension EnvironmentValues {
  /// Whether a page archetype, or a member that scrolls in place (a wide
  /// CodeBlock, a wide Tabs row, Carousel's paging viewport, ScrollArea's
  /// viewport, SplitPane's pager), draws its scroll view. The rendering harness turns it off:
  /// `ImageRenderer` draws no scroll view's content.
  var pmPageScrolls: Bool {
    get { self[PMPageScrollsKey.self] }
    set { self[PMPageScrollsKey.self] = newValue }
  }
}

private struct PMScrollViewportKey: EnvironmentKey {
  static let defaultValue: CGFloat? = nil
}

extension EnvironmentValues {
  /// The height of the scroll view around a member, where the region that
  /// scrolls gives a member that fills its box that height (MasterDetailPage's
  /// detail); `nil` elsewhere. A LogView takes it where it is offered no
  /// height of its own (`PMFillsViewport`).
  var pmScrollViewport: CGFloat? {
    get { self[PMScrollViewportKey.self] }
    set { self[PMScrollViewportKey.self] = newValue }
  }
}

/// A member that fills the box it is given, laid out in a box: the height it
/// is offered, or `viewport` where it is offered none, as inside a scroll
/// view, and its own height where there is no viewport either.
struct PMFillsViewport: Layout {
  let viewport: CGFloat?

  private func height(_ proposal: ProposedViewSize) -> CGFloat? {
    if let offered = proposal.height, offered.isFinite { return offered }
    return viewport
  }

  func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
    guard let child = subviews.first else { return .zero }
    let size = child.sizeThatFits(ProposedViewSize(width: proposal.width, height: height(proposal)))
    return CGSize(width: size.width, height: height(proposal) ?? size.height)
  }

  func placeSubviews(
    in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()
  ) {
    subviews.first?.place(
      at: bounds.origin, anchor: .topLeading,
      proposal: ProposedViewSize(width: bounds.width, height: bounds.height))
  }
}

// MARK: - The page body's two regions, the narrow step, the transitions

/// A page body of two regions, a main one and a side one, side by side from
/// 44rem of the width it is offered and stacked below it, the side region
/// second, with `gap` between them either way. Grid's rule for two columns,
/// `ceil(2/2)` below 44rem: on a phone the side region would otherwise be a
/// margin beside a sliver. DetailPage's aside has a fixed width (`.aside`);
/// Dashboard's two regions share the width by weight (`.weighted`). With one
/// subview, the main region takes the width. Stacked, an empty main region
/// (DetailPage's, when its tabs are the body) adds no gap above the side one.
struct PMPageRegions: Layout {
  enum Tracks {
    /// The side region at this width, the main one taking the rest.
    case aside(CGFloat)
    /// The two regions sharing the width by these weights.
    case weighted(main: CGFloat, side: CGFloat)
  }

  let tracks: Tracks
  let gap: CGFloat

  /// The width from which the regions sit side by side, the recipes' 44rem.
  /// Geometry, not theme.
  static let breakpoint = PMRecipe.regionsStackBelow

  private func widths(_ width: CGFloat) -> (main: CGFloat, side: CGFloat)? {
    guard width >= Self.breakpoint else { return nil }
    let shared = max(0, width - gap)
    switch tracks {
    case .aside(let side):
      return (max(0, shared - side), min(side, shared))
    case .weighted(let main, let side):
      let total = max(main + side, 1)
      return (shared * main / total, shared * side / total)
    }
  }

  func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
    let offered = proposal.width.flatMap { $0.isFinite ? $0 : nil }
    let width = offered ?? subviews.map { $0.sizeThatFits(.unspecified).width }.reduce(0, +)
    guard subviews.count == 2 else {
      let height =
        subviews.first?.sizeThatFits(ProposedViewSize(width: width, height: nil)).height ?? 0
      return CGSize(width: width, height: height)
    }
    if let (main, side) = widths(width) {
      let height = max(
        subviews[0].sizeThatFits(ProposedViewSize(width: main, height: nil)).height,
        subviews[1].sizeThatFits(ProposedViewSize(width: side, height: nil)).height)
      return CGSize(width: width, height: height)
    }
    let heights = subviews.map {
      $0.sizeThatFits(ProposedViewSize(width: width, height: nil)).height
    }
    return CGSize(width: width, height: heights.reduce(0, +) + (heights[0] > 0 ? gap : 0))
  }

  func placeSubviews(
    in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()
  ) {
    guard subviews.count == 2 else {
      subviews.first?.place(
        at: bounds.origin, anchor: .topLeading,
        proposal: ProposedViewSize(width: bounds.width, height: nil))
      return
    }
    if let (main, side) = widths(bounds.width) {
      subviews[0].place(
        at: bounds.origin, anchor: .topLeading, proposal: ProposedViewSize(width: main, height: nil)
      )
      subviews[1].place(
        at: CGPoint(x: bounds.minX + main + gap, y: bounds.minY), anchor: .topLeading,
        proposal: ProposedViewSize(width: side, height: nil))
      return
    }
    let offer = ProposedViewSize(width: bounds.width, height: nil)
    let first = subviews[0].sizeThatFits(offer).height
    subviews[0].place(at: bounds.origin, anchor: .topLeading, proposal: offer)
    subviews[1].place(
      at: CGPoint(x: bounds.minX, y: bounds.minY + first + (first > 0 ? gap : 0)),
      anchor: .topLeading, proposal: offer)
  }
}

extension PMPageColumn {
  /// Whether a page `width` wide steps its insets down: the narrow step every
  /// page shares, for a page that lays out its own column.
  static func isNarrow(_ width: CGFloat) -> Bool {
    width < breakpoint
  }
}

/// The page-transitions convention's pending ribbon
/// (`design/conventions/page-transitions.md`): an accent bar the smallest
/// space step tall along the page's top, growing across it once an ambient
/// period; still and full under Reduce Motion and at the `none` temperament.
/// Decorative: the page's own state is what is announced.
struct PMPageRibbon: View {
  @Environment(\.pmTheme) private var theme
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  var body: some View {
    let period = theme.defaultMotion.ambient.shimmer
    let bar = theme.colors.accentBg.color
    Group {
      if reduceMotion || period == 0 {
        Rectangle().fill(bar)
      } else {
        TimelineView(.animation) { context in
          let phase =
            context.date.timeIntervalSinceReferenceDate
            .truncatingRemainder(dividingBy: period) / period
          Rectangle().fill(bar)
            .scaleEffect(x: phase, y: 1, anchor: .leading)
        }
      }
    }
    .frame(height: theme.defaultDensity.space.s1)
    .allowsHitTesting(false)
    .accessibilityHidden(true)
  }
}

/// The page-transitions convention's arrival: the content fades in again
/// whenever `transitionKey` changes, on the enter easing at the surface
/// duration, keeping the content, its state, its focus and its scroll
/// position. Reduce Motion and the `none` temperament skip the fade.
struct PMPageArrival<Content: View>: View {
  @Environment(\.pmTheme) private var theme
  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  @State private var arriving = false
  let transitionKey: String?
  @ViewBuilder let content: () -> Content

  var body: some View {
    let motion = theme.defaultMotion
    content()
      .opacity(arriving ? 0 : 1)
      .onChange(of: transitionKey) { _, _ in
        guard !reduceMotion, motion.duration.surface > 0 else { return }
        arriving = true
        withAnimation(motion.easing.enter.animation(duration: motion.duration.surface)) {
          arriving = false
        }
      }
  }
}

extension View {
  /// A page in a states fixture, drawn from its top: the harness draws an
  /// entry no taller than a phone's screen and centres one that is taller, so
  /// a long page would lose its header. Anchored at the top, it shows what a
  /// phone shows before the page scrolls.
  func pmFixtureScreenTop() -> some View {
    frame(minHeight: 0, maxHeight: .infinity, alignment: .top).clipped()
  }

  /// What a page's scroll view holds, with no refresh action in its
  /// environment. SwiftUI hands a refresh action to every scroll view under
  /// it, and a scroll view the page holds (a wide CodeBlock, a Tabs row, a
  /// ScrollArea's viewport) would take the page's pull as its own and bounce
  /// on the vertical axis for it. A member or an app that wants a refresh
  /// inside the page applies `refreshable` there, under this.
  func pmPageScrollContent() -> some View {
    modifier(PMPageRefreshCleared())
  }
}

// MARK: - The way back

/// The way back a page draws when its frame does not (`page-header.md`, The
/// way back): Button's ghost/neutral/sm with the `back` glyph, named by where
/// it leads, calling `onBack`. PageHeader draws it above its title, DetailPage
/// above its picture and its title, and MasterDetailPage's one pane above the
/// detail, so the way back is one drawing. A page pushed onto a navigation
/// stack draws none, because the stack's bar draws the system's Back.
struct PMPageBack: View {
  let label: String
  let onBack: @MainActor () -> Void

  var body: some View {
    PMButton(
      props: PMButtonProps(
        label: label, appearance: .ghostNeutral, size: .sm, icon: .back, onClick: onBack))
  }
}

// MARK: - Refreshing

/// A page's refresh (`list-page.md`, Refreshing), for a page that takes
/// `onRefresh`: the app's action, whether a refresh runs, and whether the
/// page offers it now. A page offers no refresh while it loads, whatever
/// `refreshing` says, because its Skeletons already say that it is loading;
/// from `ready`, `empty` and `failed` a pull refreshes. `refreshing` never
/// replaces the body, which is what the load status draws.
struct PMPageRefresh {
  let onRefresh: @MainActor () -> Void
  let refreshing: Bool
  let offered: Bool

  /// The refresh of a page in `status`, or `nil` for a page without
  /// `onRefresh`, which leaves its scroll view's refresh to its frame.
  init?(onRefresh: (@MainActor () -> Void)?, refreshing: Bool?, status: PMLoadStatus) {
    guard let onRefresh else { return nil }
    self.onRefresh = onRefresh
    self.refreshing = refreshing ?? false
    self.offered = status != .loading
  }

  /// `attributes` with `refresh` while the page offers one: `running` while
  /// a refresh runs, `ready` otherwise. A page that offers none has no
  /// `refresh`. The tests and the audits read it, as both platforms write it.
  static func attributes(_ attributes: [String: String], _ refresh: PMPageRefresh?)
    -> [String: String]
  {
    guard let refresh, refresh.offered else { return attributes }
    return attributes.merging(["refresh": refresh.refreshing ? "running" : "ready"]) { $1 }
  }

  /// The environment's refresh action as a path a page writes. SwiftUI
  /// publishes `refresh` to apps to read, and its setter is SwiftUI's own;
  /// the path names the property, and the setter with it, so the cast holds.
  /// The page writes it to take its pull away while it loads and to keep it
  /// from the scroll views it holds, which no public modifier does without
  /// rebuilding the scroll view. A rebuilt scroll view loses its scroll
  /// position, and the fields inside it their state and their focus, at
  /// every change of status. Where the cast fails, the page still takes its
  /// pull through `refreshable` alone (`PMPageRefreshable`).
  static let action =
    \EnvironmentValues.refresh as? WritableKeyPath<EnvironmentValues, RefreshAction?>
}

/// A page's scroll view with the page's pull to refresh. With `refresh`
/// offered, the scroll view's refresh action asks the app through
/// `onRefresh` and its spinner shows until `refreshing` is false again
/// (`PMPageRefreshBridge`). While the page loads, the scroll view has no
/// refresh action: no gesture and no spinner. A page without `onRefresh`
/// leaves its scroll view the action its frame gives it, an app's own
/// `refreshable` around the page. The modifiers are the same in every case,
/// so a change of status keeps the scroll view, its position and what it
/// holds. VoiceOver refreshes by its own gesture, from the same action.
struct PMPageRefreshable: ViewModifier {
  /// The action the frame around the page gives its scroll view.
  @Environment(\.refresh) private var framed
  @State private var bridge = PMPageRefreshBridge()
  let refresh: PMPageRefresh?

  func body(content: Content) -> some View {
    // The bridge is read here, while the view is drawn, and the action holds
    // that reference: a pull runs after the drawing.
    let bridge = self.bridge
    let refresh = self.refresh
    let framed = self.framed
    if let path = PMPageRefresh.action {
      content
        .transformEnvironment(path) { action in
          // `action` is the page's, from `refreshable` below.
          guard let refresh else {
            action = framed
            return
          }
          if !refresh.offered { action = nil }
        }
        .refreshable {
          guard let refresh, refresh.offered else { return }
          await bridge.pull(refresh.onRefresh)
        }
        .onChange(of: refresh?.refreshing ?? false, initial: true) { _, now in
          bridge.update(now)
        }
    } else if let refresh {
      // Without the path the scroll view keeps its pull while the page loads, and a pull then
      // ends at once; the scroll views the page holds take the action too.
      content
        .refreshable {
          guard refresh.offered else { return }
          await bridge.pull(refresh.onRefresh)
        }
        .onChange(of: refresh.refreshing, initial: true) { _, now in
          bridge.update(now)
        }
    } else {
      content
    }
  }
}

/// Takes the refresh action out of the environment of what it modifies
/// (`pmPageScrollContent`).
struct PMPageRefreshCleared: ViewModifier {
  func body(content: Content) -> some View {
    if let path = PMPageRefresh.action {
      content.environment(path, nil)
    } else {
      content
    }
  }
}

/// Bridges the app's plain `onRefresh` and its `refreshing` to SwiftUI's
/// refresh action, which is asynchronous: its spinner shows until the action
/// returns. A pull asks the app through `onRefresh`, then returns once
/// `refreshing` has been true and is false again. An app that refreshes at
/// once never sets `refreshing`, so a pull that sees no change within
/// `start` returns then, and the spinner does not stay. A pull while a
/// refresh already runs asks for no second one and waits for that one, as
/// the web's busy Refresh control sends no second request. The page draws
/// `refreshing` into `update`, so a pull reads the value as it is now, not
/// as it was when the pull began.
@MainActor
final class PMPageRefreshBridge {
  /// How long a pull waits for the app to say that its refresh began. An app
  /// that sets `refreshing` in `onRefresh`, or in a task it starts there, is
  /// drawn within a frame or two, well inside it. It is a constant and isolated
  /// to no actor, because `pull`'s default argument reads it outside the main
  /// actor.
  nonisolated static let start: Duration = .milliseconds(300)

  /// The app's `refreshing`, as the page last drew it.
  private(set) var refreshing = false
  /// How many times `refreshing` has changed, so a pull sees a change that
  /// came and went before it looked.
  private var changes = 0
  private var waiting: [Int: CheckedContinuation<Void, Never>] = [:]
  private var serial = 0

  /// The app's `refreshing`, drawn: wakes every pull that waits for it.
  func update(_ refreshing: Bool) {
    guard refreshing != self.refreshing else { return }
    self.refreshing = refreshing
    changes += 1
    let woken = waiting
    waiting = [:]
    for continuation in woken.values { continuation.resume() }
  }

  /// A pull: asks the app to refresh, unless a refresh runs already, and
  /// returns once it has ended, once no refresh began within `start`, or
  /// once the pull is cancelled.
  func pull(
    _ onRefresh: @MainActor () -> Void, start: Duration = PMPageRefreshBridge.start
  ) async {
    if !refreshing {
      let seen = changes
      onRefresh()
      await withTaskGroup(of: Void.self) { group in
        group.addTask { await self.change(since: seen) }
        group.addTask { try? await Task.sleep(for: start) }
        _ = await group.next()
        group.cancelAll()
      }
    }
    while refreshing, !Task.isCancelled {
      await change(since: changes)
    }
  }

  /// Returns once `refreshing` has changed since the change count was
  /// `seen`, at once when it already has, or once the task is cancelled.
  private func change(since seen: Int) async {
    guard changes == seen else { return }
    let id = serial
    serial += 1
    await withTaskCancellationHandler {
      await withCheckedContinuation { waiting[id] = $0 }
    } onCancel: {
      Task { @MainActor in self.resume(id) }
    }
  }

  private func resume(_ id: Int) {
    waiting.removeValue(forKey: id)?.resume()
  }
}
