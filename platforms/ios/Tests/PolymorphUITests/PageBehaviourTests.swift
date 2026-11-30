#if os(macOS)
  import AppKit
  import PolymorphTokens
  import SwiftUI
  import XCTest

  @testable import PolymorphUI

  /// What the page archetypes do when a person moves through them, read
  /// through the accessibility tree AppKit publishes: MasterDetailPage's two
  /// arrangements and its way back (`master-detail-page.md`). The scene is
  /// `BehaviourTests.Scene`.
  @MainActor
  final class PageBehaviourTests: XCTestCase {
    typealias Scene = BehaviourTests.Scene

    override func setUp() async throws {
      // SwiftUI builds its accessibility nodes once an assistive client asks;
      // setting `AXEnhancedUserInterface`, as such a client does, turns them on.
      _ = NSApplication.shared.perform(
        NSSelectorFromString("accessibilitySetValue:forAttribute:"),
        with: NSNumber(value: true), with: "AXEnhancedUserInterface" as NSString)
    }

    private func inbox(selected: Bool, onBack: @escaping @MainActor () -> Void) -> some View {
      PMMasterDetailPage(
        props: PMMasterDetailPageProps(
          loadStatus: .ready,
          title: "Support",
          list: AnyView(
            PMList(
              props: PMListProps(
                label: "Tickets",
                children: AnyView(
                  PMList.Item(props: PMListItemProps(title: "Login loop", onSelect: {})))))),
          listLabel: "Tickets",
          emptyState: PMEmptyStateProps(title: "No ticket selected"),
          backLabel: "All tickets",
          onBack: onBack,
          detail: selected ? AnyView(Text(verbatim: "Refund for a duplicate charge")) : nil))
    }

    /// The page's arrangement, from its identifier.
    private func layout(_ scene: Scene) -> [String: String] {
      Scene.elements(in: scene.host).lazy.compactMap {
        PMMember.parse(self.attribute($0, "accessibilityIdentifier") ?? "")
      }.first { $0.name == "MasterDetailPage" }?.attributes ?? [:]
    }

    /// Grid's columns follow its ladder, and Dashboard's stat row keeps a floor
    /// of two below 44rem (`dashboard.md`), never more than its count.
    func testAGridsColumnsFollowItsLadderAndTheStatRowKeepsTwo() {
      let (phone, middle, wide): (CGFloat, CGFloat, CGFloat) = (343, 600, 900)
      XCTAssertEqual(PMGridLayout.columns(ceiling: 4, width: phone), 1)
      XCTAssertEqual(PMGridLayout.columns(ceiling: 4, width: middle), 2)
      XCTAssertEqual(PMGridLayout.columns(ceiling: 4, width: wide), 4)
      XCTAssertEqual(PMGridLayout.columns(ceiling: 2, width: middle), 1)
      for count in 2...4 {
        XCTAssertEqual(PMGridLayout.columns(ceiling: count, width: phone, floor: 2), 2)
        XCTAssertEqual(PMGridLayout.columns(ceiling: count, width: middle, floor: 2), 2)
        XCTAssertEqual(PMGridLayout.columns(ceiling: count, width: wide, floor: 2), count)
      }
      XCTAssertEqual(PMGridLayout.columns(ceiling: 1, width: phone, floor: 2), 1)
    }

    /// Below 48rem the detail is drawn alone under the way back, which calls
    /// `onBack` once, and the list is out of the tree meanwhile; from 48rem
    /// the list and the detail are SplitPane's two panes, with no way back.
    func testANarrowPageDrawsTheDetailAloneAndTheWayBackCallsOnBack() throws {
      var backs = 0
      let narrow = Scene(inbox(selected: true) { backs += 1 }, size: CGSize(width: 360, height: 600))
      defer { narrow.close() }
      XCTAssertEqual(layout(narrow)["layout"], "single")
      XCTAssertEqual(layout(narrow)["pane"], "detail")
      XCTAssertNil(narrow.element(named: "Login loop"), "the list is drawn beside the detail")
      press(try XCTUnwrap(narrow.element(role: .button, named: "All tickets")))
      XCTAssertEqual(backs, 1)

      let wide = Scene(inbox(selected: true) { backs += 1 }, size: CGSize(width: 1000, height: 600))
      defer { wide.close() }
      XCTAssertEqual(layout(wide)["layout"], "split")
      XCTAssertNotNil(wide.element(named: "Login loop"), "the split draws no list")
      XCTAssertNotNil(wide.element(named: "Refund for a duplicate charge"), "the split draws no detail")
      XCTAssertNil(wide.element(role: .button, named: "All tickets"), "the split draws a way back")
    }

    /// DetailPage draws its back Button only with `backLabel` and `onBack`; a
    /// page pushed onto a navigation stack takes neither, because the bar
    /// draws the system's Back, and then the page draws no second one
    /// (`detail-page.md`, The way back).
    func testADetailPageDrawsItsWayBackOnlyWithItsNameAndItsAction() throws {
      var backs = 0
      let given = Scene(
        PMDetailPage(
          props: PMDetailPageProps(
            loadStatus: .ready, title: "Northwind Traders", backLabel: "Back to customers",
            onBack: { backs += 1 }, children: AnyView(Text(verbatim: "The account.")))))
      defer { given.close() }
      press(try XCTUnwrap(given.element(role: .button, named: "Back to customers")))
      XCTAssertEqual(backs, 1)

      let pushed = Scene(
        PMDetailPage(
          props: PMDetailPageProps(
            loadStatus: .ready, title: "Northwind Traders",
            children: AnyView(Text(verbatim: "The account.")))))
      defer { pushed.close() }
      XCTAssertNotNil(pushed.element(named: "Northwind Traders"), "the title is not drawn")
      XCTAssertEqual(
        Scene.elements(in: pushed.host).filter {
          attribute($0, "accessibilityRole") == NSAccessibility.Role.button.rawValue
        }.count, 0, "a page with no way back draws a button")
    }

    /// SearchPage with `stickySearch` keeps its search block in view while the
    /// results scroll under it; without it the block scrolls away with the page
    /// (`search-page.md`, The search that stays in view).
    func testASearchThatStaysInViewIsPinnedWhileTheResultsScroll() throws {
      func page(sticky: Bool) -> some View {
        PMSearchPage(
          props: PMSearchPageProps(
            loadStatus: .ready, title: "Search",
            search: AnyView(PMSearchInput(props: PMSearchInputProps(ariaLabel: "Search the workspace"))),
            searchLabel: "Workspace", emptyState: PMEmptyStateProps(title: "Nothing found"),
            stickySearch: sticky,
            children: AnyView(
              VStack(alignment: .leading, spacing: 0) {
                ForEach(0..<60, id: \.self) { Text(verbatim: "Result \($0)").frame(height: 40) }
              })))
      }
      func scrollViews(in view: NSView) -> [NSScrollView] {
        (view as? NSScrollView).map { [$0] } ?? view.subviews.flatMap(scrollViews)
      }
      for sticky in [true, false] {
        let scene = Scene(page(sticky: sticky), size: CGSize(width: 360, height: 480))
        defer { scene.close() }
        let scroll = try XCTUnwrap(scrollViews(in: scene.host).first, "the page draws no scroll view")
        scroll.contentView.scroll(to: NSPoint(x: 0, y: 1200))
        scroll.reflectScrolledClipView(scroll.contentView)
        scene.settle()
        let field = try XCTUnwrap(scene.textField())
        let shown = scroll.documentVisibleRect
        let drawn = field.convert(field.bounds, to: scroll.documentView)
        XCTAssertGreaterThan(shown.minY, 600, "the page did not scroll")
        XCTAssertEqual(
          shown.intersects(drawn), sticky,
          sticky ? "the search block scrolled away" : "the search block stayed without the prop")
      }
    }

    // MARK: Helpers

    private func press(_ element: NSObject) {
      _ = element.perform(NSSelectorFromString("accessibilityPerformPress"))
      RunLoop.main.run(until: Date().addingTimeInterval(0.2))
    }

    /// An attribute by its accessor's name. SwiftUI's nodes implement the
    /// accessors without declaring the protocols, so they are read by name.
    private func attribute(_ element: NSObject, _ name: String) -> String? {
      guard element.responds(to: NSSelectorFromString(name)) else { return nil }
      return element.value(forKey: name).map { "\($0)" }
    }
  }
#endif
