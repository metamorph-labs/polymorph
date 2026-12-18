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

    /// Grid's `minColumns` is a floor under its ladder (`grid.md`, The floor):
    /// a phone's Grid draws the floor, the middle band the larger of half the
    /// ceiling and the floor, the widest band the ceiling, and a floor above
    /// the ceiling is the ceiling.
    func testAGridsFloorHoldsUnderItsLadder() {
      let (phone, middle, wide): (CGFloat, CGFloat, CGFloat) = (343, 600, 900)
      XCTAssertEqual(PMGridLayout.columns(ceiling: 6, width: phone, floor: 3), 3)
      XCTAssertEqual(PMGridLayout.columns(ceiling: 6, width: middle, floor: 2), 3)
      XCTAssertEqual(PMGridLayout.columns(ceiling: 4, width: middle, floor: 3), 3)
      XCTAssertEqual(PMGridLayout.columns(ceiling: 6, width: wide, floor: 3), 6)
      XCTAssertEqual(PMGridLayout.columns(ceiling: 3, width: phone, floor: 4), 3)
    }

    /// A Grid with a floor draws it on a phone, its cells narrower, and says
    /// the floor in use; one above the ceiling is the ceiling.
    func testAGridWithAFloorDrawsItOnAPhone() throws {
      func grid(_ columns: PMGridColumns, _ floor: PMGridMinColumns) -> some View {
        PMGrid(
          props: PMGridProps(
            columns: columns, minColumns: floor, gap: .s3,
            children: AnyView(
              ForEach(1...6, id: \.self) { number in
                PMCard(props: PMCardProps(children: AnyView(Text(verbatim: "Album \(number)"))))
              })))
      }
      for (columns, floor, across) in [
        (PMGridColumns.columns6, PMGridMinColumns.minColumns3, 3),
        (.columns4, .minColumns2, 2), (.columns3, .minColumns4, 3),
      ] {
        let scene = Scene(grid(columns, floor), size: CGSize(width: 360, height: 700))
        defer { scene.close() }
        let cards = Scene.elements(in: scene.host).filter {
          PMMember.parse(attribute($0, "accessibilityIdentifier") ?? "")?.name == "Card"
        }.map { frame($0) }
        XCTAssertEqual(cards.count, 6)
        // AppKit's frames are from the screen's bottom, so a row's tops are its maxY.
        let first = cards.filter { abs($0.maxY - cards[0].maxY) < 0.5 }
        XCTAssertEqual(first.count, across, "\(columns) with \(floor) draws \(first.count) across")
        let root = Scene.elements(in: scene.host).lazy.compactMap {
          PMMember.parse(self.attribute($0, "accessibilityIdentifier") ?? "")
        }.first { $0.name == "Grid" }
        XCTAssertEqual(root?.attributes["min-columns"], String(across))
      }
    }

    /// A Bespoke zone that is a Grid's child is one cell (`grid.md`): the two
    /// Cards it holds stand one above the other in one track, as wide as the
    /// Card beside the zone, and do not take tracks of their own.
    func testABespokeZoneInAGridIsOneCell() throws {
      let scene = Scene(
        PMGrid(
          props: PMGridProps(
            columns: .columns3, gap: .s3,
            children: AnyView(
              Group {
                PMCard(props: PMCardProps(children: AnyView(Text(verbatim: "Beside"))))
                PMBespoke(
                  props: PMBespokeProps(
                    reason: "A one-off promotion the vocabulary has no member for.",
                    children: AnyView(
                      Group {
                        PMCard(props: PMCardProps(children: AnyView(Text(verbatim: "Disc"))))
                        PMCard(props: PMCardProps(children: AnyView(Text(verbatim: "Badge"))))
                      })))
              }))
        )
        // The hosting window takes its content's ideal width, which for a Grid
        // is one track, so the Grid is held at the width that draws three.
        .frame(width: 900),
        size: CGSize(width: 900, height: 700))
      defer { scene.close() }
      let cards = Scene.elements(in: scene.host).filter {
        PMMember.parse(attribute($0, "accessibilityIdentifier") ?? "")?.name == "Card"
      }.map { frame($0) }.sorted { ($0.minX, -$0.maxY) < ($1.minX, -$1.maxY) }
      XCTAssertEqual(cards.count, 3)
      guard cards.count == 3 else { return }
      let (beside, upper, lower) = (cards[0], cards[1], cards[2])
      // One track for the zone: its Cards start at one x, the track after the first.
      XCTAssertEqual(upper.minX, lower.minX, accuracy: 0.5)
      XCTAssertGreaterThan(upper.minX, beside.maxX)
      XCTAssertEqual(upper.width, beside.width, accuracy: 0.5)
      // AppKit's frames are from the screen's bottom: the second Card is below the first.
      XCTAssertLessThanOrEqual(lower.maxY, upper.minY + 0.5)
    }

    /// A Dashboard's stat cards in one row are one height, as the web's grid
    /// stretches them: a card whose label wraps does not stand taller than
    /// the card beside it (`dashboard.md`, the stat row).
    func testADashboardsStatCardsInARowAreOneHeight() throws {
      let scene = Scene(
        PMDashboard(
          props: PMDashboardProps(
            loadStatus: .ready, title: "Team", primary: AnyView(Text(verbatim: "Leaderboard")),
            stats: [
              PMStatProps(label: "Attainment", value: "76%"),
              PMStatProps(
                label: "Sales cycle", value: "66 days", description: "Created to won, on average"),
            ])),
        size: CGSize(width: 360, height: 700))
      defer { scene.close() }
      let cards = Scene.elements(in: scene.host).filter {
        PMMember.parse(attribute($0, "accessibilityIdentifier") ?? "")?.name == "Card"
      }.map { frame($0) }
      XCTAssertEqual(cards.count, 2)
      // AppKit's frames are from the screen's bottom, so a row's tops are its maxY.
      XCTAssertEqual(cards[0].maxY, cards[1].maxY, accuracy: 0.5, "the stats are not in one row")
      XCTAssertEqual(cards[0].height, cards[1].height, accuracy: 0.5, "the cards are \(cards)")
    }

    /// ConversationPage decides its form by the room the thread is left: with
    /// the keyboard down by the page's height, and with it up by the room the
    /// keyboard leaves, so a keyboard that leaves the thread under the largest
    /// space step turns the page to its scrolling form, the header going up
    /// past the top and the thread filling the room (`conversation-page.md`).
    func testAConversationPageTheKeyboardSqueezesScrollsItsHeaderAway() {
      let space = PMTheme.default.defaultDensity.space
      // A phone's page with the keyboard down: the thread has room.
      XCTAssertFalse(PMConversationPage.cramped(room: 700, besides: 400, measured: true, space: space))
      // The keyboard up leaves the region above the composer 300 points, and
      // the header 220 of them: the thread would get 80, under the step.
      XCTAssertTrue(PMConversationPage.cramped(room: 300, besides: 220, measured: true, space: space))
      XCTAssertFalse(PMConversationPage.cramped(room: 300, besides: 100, measured: true, space: space))
      // Nothing is decided before the header is measured.
      XCTAssertFalse(PMConversationPage.cramped(room: 300, besides: 220, measured: false, space: space))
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

    /// On a phone the detail scrolls, and it gives a LogView in it the
    /// detail's height (`log-view.md`), so the log is a box that scrolls
    /// itself rather than growing with its lines.
    func testANarrowPagesLogDetailTakesTheDetailsHeight() throws {
      let lines = (0..<300).map { PMLogLine(id: "\($0)", text: "Line \($0)") }
      let scene = Scene(
        PMMasterDetailPage(
          props: PMMasterDetailPageProps(
            loadStatus: .ready, title: "Logs", list: AnyView(Text(verbatim: "Streams")),
            listLabel: "Streams", emptyState: PMEmptyStateProps(title: "Nothing picked"),
            backLabel: "All streams", onBack: {},
            detail: AnyView(PMLogView(props: PMLogViewProps(label: "api", lines: lines))))),
        size: CGSize(width: 360, height: 600))
      defer { scene.close() }
      let log = try XCTUnwrap(scene.element(named: "api").map(frame))
      XCTAssertGreaterThan(log.height, 200, "the log has no height")
      XCTAssertLessThan(log.height, 600, "the log grows with its lines")
    }

    /// A list wider than the page column does not widen the page: the title
    /// keeps the column's leading inset.
    func testAListWiderThanTheColumnLeavesTheTitleInPlace() throws {
      let scene = Scene(
        PMMasterDetailPage(
          props: PMMasterDetailPageProps(
            loadStatus: .ready, title: "History",
            list: AnyView(Color.clear.frame(width: 600, height: 40)), listLabel: "Changes",
            emptyState: PMEmptyStateProps(title: "Nothing picked"), backLabel: "All changes",
            onBack: {})),
        size: CGSize(width: 360, height: 600))
      defer { scene.close() }
      let title = try XCTUnwrap(scene.element(named: "History").map(frame))
      let inset = PMTheme.default.defaultDensity.space.s6
      XCTAssertEqual(title.minX - scene.window.frame.minX, inset, accuracy: 1, "the title moved")
    }

    /// A detail written `if let x { … }` in the view-builder initialiser is
    /// absent while `x` is, so a phone draws the list alone and no way back,
    /// as with the detail left out; with `x` set the detail is drawn alone.
    func testADetailWrittenAsAnIfIsAbsentWhileItsConditionIsFalse() throws {
      func page(_ picked: String?) -> some View {
        PMMasterDetailPage(
          loadStatus: .ready, title: "Support",
          list: { Text(verbatim: "Login loop") }, listLabel: "Tickets",
          emptyState: PMEmptyStateProps(title: "No ticket selected"),
          backLabel: "All tickets", onBack: {},
          detail: {
            if let picked { Text(verbatim: picked) }
          })
      }
      let none = Scene(page(nil), size: CGSize(width: 360, height: 600))
      defer { none.close() }
      XCTAssertEqual(layout(none)["pane"], "list")
      XCTAssertNil(none.element(role: .button, named: "All tickets"), "a way back over no detail")

      let picked = Scene(page("Refund for a duplicate charge"), size: CGSize(width: 360, height: 600))
      defer { picked.close() }
      XCTAssertEqual(layout(picked)["pane"], "detail")

      // Every optional slot of a generated initialiser reads its builder the same way.
      XCTAssertNil(pmSlot { EmptyView() })
      XCTAssertNil(pmSlot { () -> Text? in nil })
      XCTAssertNotNil(pmSlot { () -> Text? in Text(verbatim: "Shown") })
      XCTAssertNotNil(pmSlot { Text(verbatim: "Shown") })
    }

    /// A ChatThread from its builder initialiser draws its `empty` slot while
    /// the builder draws no turn: a `ForEach` over no turns, or an `if` that
    /// is false. A turn in it draws the turns (`chat-thread.md`, Empty).
    func testAChatThreadsBuilderWithNoTurnsDrawsItsEmptySlot() throws {
      func thread(_ turns: [String], guarded: Bool) -> AnyView {
        let empty = { Text(verbatim: "Ask anything") }
        if guarded {
          return AnyView(
            PMChatThread(label: "Conversation", empty: empty) {
              if !turns.isEmpty { ForEach(turns, id: \.self) { Text(verbatim: $0) } }
            })
        }
        return AnyView(
          PMChatThread(label: "Conversation", empty: empty) {
            ForEach(turns, id: \.self) { Text(verbatim: $0) }
          })
      }
      for guarded in [false, true] {
        let none = Scene(thread([], guarded: guarded))
        defer { none.close() }
        XCTAssertNotNil(
          none.element(named: "Ask anything"), "no turns drew no empty slot (guarded: \(guarded))")

        let some = Scene(thread(["Hello"], guarded: guarded))
        defer { some.close() }
        XCTAssertNotNil(some.element(named: "Hello"))
        XCTAssertNil(some.element(named: "Ask anything"), "a thread with a turn drew its empty slot")
      }
      XCTAssertNil(pmSlot { ForEach([String](), id: \.self) { Text(verbatim: $0) } })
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

    // MARK: The way back

    /// PageHeader draws its way back above the title only with `backLabel`
    /// and `onBack`: first in reading order, before the title, and calling
    /// `onBack` once. With one of them alone it draws no back control, and
    /// the header is as tall as it is without them (`page-header.md`, The way
    /// back).
    func testAPageHeaderDrawsItsWayBackAboveTheTitleOnlyWithBoth() throws {
      var backs = 0
      func header(_ label: String?, _ onBack: (@MainActor () -> Void)?) -> PMPageHeader {
        PMPageHeader(
          props: PMPageHeaderProps(
            title: "Tickets", backLabel: label, onBack: onBack,
            description: "Everything customers have asked."))
      }
      let given = Scene(header("Back to projects") { backs += 1 })
      defer { given.close() }
      let back = try XCTUnwrap(given.element(role: .button, named: "Back to projects"))
      let title = try XCTUnwrap(given.element(named: "Tickets"))
      let order = Scene.elements(in: given.host)
      let (backAt, titleAt) = (order.firstIndex { $0 === back }, order.firstIndex { $0 === title })
      XCTAssertLessThan(try XCTUnwrap(backAt), try XCTUnwrap(titleAt), "the way back is after the title")
      press(back)
      XCTAssertEqual(backs, 1)

      for half in [header("Back to projects", nil), header(nil) {}] {
        let scene = Scene(half)
        defer { scene.close() }
        XCTAssertEqual(buttons(in: scene), 0, "the header drew a way back without its pair")
      }

      let plain = height(header(nil, nil))
      XCTAssertEqual(height(header("Back to projects", nil)), plain, "a name alone moved the header")
      XCTAssertEqual(height(header(nil) {}), plain, "an action alone moved the header")
      XCTAssertGreaterThan(height(header("Back to projects") {}), plain)
    }

    /// Every archetype that holds a PageHeader hands it the way back: drawn
    /// with both props and calling the action, and absent with the name
    /// alone. MasterDetailPage's pair is `pageBackLabel` and `onPageBack`.
    func testEveryArchetypeHandsItsHeaderTheWayBack() throws {
      let label = "Back to projects"
      let empty = PMEmptyStateProps(title: "Nothing here")
      let body = AnyView(Text(verbatim: "The body."))
      let pages: [(String, (String?, (@MainActor () -> Void)?) -> AnyView)] = [
        (
          "ListPage",
          { label, back in
            AnyView(
              PMListPage(
                props: PMListPageProps(
                  loadStatus: .ready, title: "Tickets", emptyState: empty, backLabel: label,
                  onBack: back, children: body)))
          }
        ),
        (
          "Dashboard",
          { label, back in
            AnyView(
              PMDashboard(
                props: PMDashboardProps(
                  loadStatus: .ready, title: "Overview", primary: body, backLabel: label,
                  onBack: back)))
          }
        ),
        (
          "FormPage",
          { label, back in
            AnyView(
              PMFormPage(
                props: PMFormPageProps(
                  loadStatus: .ready, title: "Edit ticket",
                  actions: AnyView(PMButton(props: PMButtonProps(label: "Save", type: .submit))),
                  backLabel: label, onBack: back, children: body)))
          }
        ),
        (
          "SettingsPage",
          { label, back in
            AnyView(
              PMSettingsPage(
                props: PMSettingsPageProps(
                  loadStatus: .ready, title: "Notifications", backLabel: label, onBack: back,
                  children: body)))
          }
        ),
        (
          "SearchPage",
          { label, back in
            AnyView(
              PMSearchPage(
                props: PMSearchPageProps(
                  loadStatus: .ready, title: "Search",
                  search: AnyView(
                    PMSearchInput(props: PMSearchInputProps(ariaLabel: "Search the workspace"))),
                  searchLabel: "Workspace", emptyState: empty, backLabel: label, onBack: back,
                  children: body)))
          }
        ),
        (
          "ConversationPage",
          { label, back in
            AnyView(
              PMConversationPage(
                props: PMConversationPageProps(
                  loadStatus: .ready, title: "Webhook retries", thread: body,
                  composer: AnyView(Text(verbatim: "The composer.")), backLabel: label,
                  onBack: back)))
          }
        ),
        (
          "MasterDetailPage",
          { label, back in
            AnyView(
              PMMasterDetailPage(
                props: PMMasterDetailPageProps(
                  loadStatus: .ready, title: "Support", list: body, listLabel: "Tickets",
                  emptyState: empty, backLabel: "All tickets", onBack: {}, pageBackLabel: label,
                  onPageBack: back)))
          }
        ),
      ]
      for (name, page) in pages {
        var backs = 0
        let given = Scene(page(label) { backs += 1 }, size: CGSize(width: 360, height: 600))
        defer { given.close() }
        press(try XCTUnwrap(given.element(role: .button, named: label), "\(name) drew no way back"))
        XCTAssertEqual(backs, 1, "\(name)'s way back did not call its action once")

        let half = Scene(page(label, nil), size: CGSize(width: 360, height: 600))
        defer { half.close() }
        XCTAssertNil(half.element(role: .button, named: label), "\(name) drew a way back with no action")
      }
    }

    /// In MasterDetailPage's one pane with the detail drawn alone, both ways
    /// back are drawn: the page's above the title and the list's above the
    /// detail, in that order, each calling its own action.
    func testANarrowPageWithItsDetailDrawsBothWaysBackInOrder() throws {
      var (page, list) = (0, 0)
      let scene = Scene(
        PMMasterDetailPage(
          props: PMMasterDetailPageProps(
            loadStatus: .ready, title: "Support",
            list: AnyView(Text(verbatim: "Login loop")), listLabel: "Tickets",
            emptyState: PMEmptyStateProps(title: "No ticket selected"), backLabel: "All tickets",
            onBack: { list += 1 }, detail: AnyView(Text(verbatim: "Refund for a duplicate charge")),
            pageBackLabel: "Back to projects", onPageBack: { page += 1 })),
        size: CGSize(width: 360, height: 600))
      defer { scene.close() }
      let order = Scene.elements(in: scene.host)
      let pageBack = try XCTUnwrap(scene.element(role: .button, named: "Back to projects"))
      let title = try XCTUnwrap(scene.element(named: "Support"))
      let listBack = try XCTUnwrap(scene.element(role: .button, named: "All tickets"))
      let at = { (element: NSObject) in order.firstIndex { $0 === element } ?? -1 }
      XCTAssertLessThan(at(pageBack), at(title), "the page's way back is after the title")
      XCTAssertLessThan(at(title), at(listBack), "the list's way back is before the title")
      press(pageBack)
      press(listBack)
      XCTAssertEqual([page, list], [1, 1])
    }

    // MARK: Refreshing

    /// A page offers its refresh only with `onRefresh`, and not while it
    /// loads, whatever `refreshing` says; its identifier says so,
    /// `refresh=ready`, or `running` while `refreshing`. A refresh keeps the
    /// body the load status draws (`list-page.md`, Refreshing).
    func testARefreshIsOfferedOnlyWithOnRefreshAndNotWhileLoading() throws {
      let row = "Refund for a duplicate charge"
      func list(
        _ status: PMLoadStatus, _ onRefresh: (@MainActor () -> Void)?, _ refreshing: Bool?
      ) -> some View {
        PMListPage(
          props: PMListPageProps(
            loadStatus: status, title: "Tickets", emptyState: PMEmptyStateProps(title: "No tickets"),
            onRefresh: onRefresh, refreshing: refreshing, children: AnyView(Text(verbatim: row))))
      }
      let cases: [(PMLoadStatus, Bool, Bool?, String?)] = [
        (.ready, false, nil, nil),
        (.ready, false, true, nil),
        (.ready, true, nil, "ready"),
        (.ready, true, true, "running"),
        (.empty, true, false, "ready"),
        (.failed(message: "The tickets could not be loaded."), true, true, "running"),
        (.loading, true, false, nil),
        (.loading, true, true, nil),
      ]
      for (status, offered, refreshing, expected) in cases {
        var onRefresh: (@MainActor () -> Void)?
        if offered { onRefresh = {} }
        let scene = Scene(list(status, onRefresh, refreshing))
        defer { scene.close() }
        let label = "\(status.kind), onRefresh \(offered), refreshing \(String(describing: refreshing))"
        XCTAssertEqual(attributes("ListPage", in: scene)?["refresh"], expected, label)
        if status == .ready {
          XCTAssertNotNil(scene.element(named: row), "\(label): the rows are not drawn")
        }
      }
    }

    /// DetailPage, Dashboard, SearchPage and MasterDetailPage offer the same
    /// refresh: `running` while `refreshing`, the body kept, and none while
    /// they load.
    func testEveryRefreshingArchetypeKeepsItsBodyAndOffersNoneWhileLoading() throws {
      let marker = "The body."
      let body = AnyView(Text(verbatim: marker))
      let empty = PMEmptyStateProps(title: "Nothing here")
      let pages: [(String, (PMLoadStatus) -> AnyView)] = [
        (
          "DetailPage",
          { status in
            AnyView(
              PMDetailPage(
                props: PMDetailPageProps(
                  loadStatus: status, title: "Northwind Traders", onRefresh: {}, refreshing: true,
                  children: body)))
          }
        ),
        (
          "Dashboard",
          { status in
            AnyView(
              PMDashboard(
                props: PMDashboardProps(
                  loadStatus: status, title: "Overview", primary: body, onRefresh: {},
                  refreshing: true)))
          }
        ),
        (
          "SearchPage",
          { status in
            AnyView(
              PMSearchPage(
                props: PMSearchPageProps(
                  loadStatus: status, title: "Search",
                  search: AnyView(
                    PMSearchInput(props: PMSearchInputProps(ariaLabel: "Search the workspace"))),
                  searchLabel: "Workspace", emptyState: empty, onRefresh: {}, refreshing: true,
                  children: body)))
          }
        ),
        (
          "MasterDetailPage",
          { status in
            AnyView(
              PMMasterDetailPage(
                props: PMMasterDetailPageProps(
                  loadStatus: status, title: "Support", list: body, listLabel: "Tickets",
                  emptyState: empty, backLabel: "All tickets", onBack: {}, onRefresh: {},
                  refreshing: true)))
          }
        ),
      ]
      for (name, page) in pages {
        let ready = Scene(page(.ready), size: CGSize(width: 360, height: 600))
        defer { ready.close() }
        XCTAssertEqual(attributes(name, in: ready)?["refresh"], "running", name)
        XCTAssertNotNil(ready.element(named: marker), "\(name): the body is not drawn while refreshing")

        let loading = Scene(page(.loading), size: CGSize(width: 360, height: 600))
        defer { loading.close() }
        XCTAssertNotNil(attributes(name, in: loading), "\(name) is not drawn")
        XCTAssertNil(attributes(name, in: loading)?["refresh"], "\(name) offers a refresh while loading")
      }
    }

    /// The page's scroll view has a refresh action only while the page offers
    /// one; a page without `onRefresh` leaves it the action its frame gives
    /// it; and nothing the page holds has one, so a scroll view inside it does
    /// not take the page's pull. The probe reads the environment where the
    /// page's scroll view reads it.
    func testTheRefreshReachesThePagesScrollViewOnlyWhileOfferedAndNothingInsideIt() throws {
      XCTAssertNotNil(PMPageRefresh.action, "SwiftUI's refresh action is not writable on this SDK")
      let offered = PMPageRefresh(onRefresh: {}, refreshing: false, status: .ready)
      let loading = PMPageRefresh(onRefresh: {}, refreshing: true, status: .loading)
      XCTAssertNotNil(reaching { $0.modifier(PMPageRefreshable(refresh: offered)) })
      XCTAssertNil(
        reaching {
          $0.modifier(PMPageRefreshable(refresh: loading)).refreshable {}
        }, "a loading page left its scroll view a refresh")
      XCTAssertNil(reaching { $0.modifier(PMPageRefreshable(refresh: nil)) })
      XCTAssertNil(
        reaching { $0.pmPageScrollContent().refreshable {} },
        "the page's content kept a refresh")

      // The frame's own action, kept for a page without `onRefresh`.
      let (frame, framed) = (Seen(), Seen())
      let around = Scene(
        RefreshProbe(seen: framed)
          .modifier(PMPageRefreshable(refresh: nil))
          .refreshable { frame.mark() })
      defer { around.close() }
      let kept = try XCTUnwrap(framed.action, "the page took its frame's refresh away")
      Task { await kept() }
      around.settle()
      XCTAssertTrue(frame.marked, "the page replaced its frame's refresh")

      // Inside a page that refreshes, a view the page holds has no action.
      let seen = Seen()
      let scene = Scene(
        PMListPage(
          props: PMListPageProps(
            loadStatus: .ready, title: "Tickets", emptyState: PMEmptyStateProps(title: "No tickets"),
            onRefresh: {}, children: AnyView(RefreshProbe(seen: seen)))))
      defer { scene.close() }
      XCTAssertTrue(seen.reported, "the probe inside the page was not drawn")
      XCTAssertNil(seen.action, "a view inside the page has the page's refresh")
    }

    /// A pull through SwiftUI's action asks the app once and ends once the
    /// app's `refreshing` is false again; a second pull while it runs asks for
    /// nothing and ends with it.
    func testAPullAsksOnceAndEndsWhenRefreshingIsFalseAgain() throws {
      let model = RefreshModel()
      let seen = Seen()
      let scene = Scene(RefreshingPage(model: model, seen: seen))
      defer { scene.close() }
      let action = try XCTUnwrap(seen.action, "the page offers no refresh")
      let (first, second) = (Seen(), Seen())
      Task {
        await action()
        first.mark()
      }
      scene.settle()
      XCTAssertEqual(model.asked, 1)
      XCTAssertTrue(model.refreshing)
      XCTAssertFalse(first.marked, "the pull ended while the refresh ran")
      Task {
        await action()
        second.mark()
      }
      scene.settle()
      XCTAssertEqual(model.asked, 1, "a pull asked for a second refresh while one ran")
      model.refreshing = false
      scene.settle()
      XCTAssertTrue(first.marked, "the pull did not end with the refresh")
      XCTAssertTrue(second.marked, "the second pull did not end with the refresh")
    }

    // MARK: Helpers

    /// What a probe saw, and whether something happened.
    @MainActor
    private final class Seen {
      var reported = false
      var action: RefreshAction?
      var marked = false
      func mark() { marked = true }
    }

    /// The app's side of a refresh: `refreshing`, set by `onRefresh`, and
    /// how many times it was asked.
    @MainActor @Observable
    fileprivate final class RefreshModel {
      var refreshing = false
      var asked = 0
    }

    /// Reports the refresh action in its environment, as a scroll view reads it.
    private struct RefreshProbe: View {
      @Environment(\.refresh) private var refresh
      let seen: Seen

      var body: some View {
        Text(verbatim: "Probe")
          .onAppear {
            seen.reported = true
            seen.action = refresh
          }
      }
    }

    /// A probe under the page's refresh, whose `onRefresh` sets the model's
    /// `refreshing`, as an app's store does.
    private struct RefreshingPage: View {
      let model: RefreshModel
      let seen: Seen

      var body: some View {
        RefreshProbe(seen: seen)
          .modifier(
            PMPageRefreshable(
              refresh: PMPageRefresh(
                onRefresh: {
                  model.refreshing = true
                  model.asked += 1
                }, refreshing: model.refreshing, status: .ready)))
      }
    }

    /// The refresh action a probe sees once `dress` has wrapped it, hosted.
    private func reaching<Dressed: View>(_ dress: (RefreshProbe) -> Dressed) -> RefreshAction? {
      let seen = Seen()
      let scene = Scene(dress(RefreshProbe(seen: seen)))
      defer { scene.close() }
      XCTAssertTrue(seen.reported, "the probe was not drawn")
      return seen.action
    }

    /// The member `name`'s identifier attributes, from the first element
    /// that carries its identifier.
    private func attributes(_ name: String, in scene: Scene) -> [String: String]? {
      Scene.elements(in: scene.host).lazy.compactMap {
        PMMember.parse(self.attribute($0, "accessibilityIdentifier") ?? "")
      }.first { $0.name == name }?.attributes
    }

    /// How many buttons the scene exposes.
    private func buttons(in scene: Scene) -> Int {
      Scene.elements(in: scene.host).filter {
        attribute($0, "accessibilityRole") == NSAccessibility.Role.button.rawValue
      }.count
    }

    /// The height `view` takes at the harness's width.
    private func height(_ view: some View) -> CGFloat {
      NSHostingController(rootView: view.pmTheme(PMTheme.default))
        .sizeThatFits(in: CGSize(width: Harness.canvas.width, height: Harness.tallest)).height
    }

    private func press(_ element: NSObject) {
      _ = element.perform(NSSelectorFromString("accessibilityPerformPress"))
      RunLoop.main.run(until: Date().addingTimeInterval(0.2))
    }

    /// An element's frame, in screen coordinates.
    private func frame(_ element: NSObject) -> CGRect {
      (element.value(forKey: "accessibilityFrame") as? NSValue)?.rectValue ?? .zero
    }

    /// An attribute by its accessor's name. SwiftUI's nodes implement the
    /// accessors without declaring the protocols, so they are read by name.
    private func attribute(_ element: NSObject, _ name: String) -> String? {
      guard element.responds(to: NSSelectorFromString(name)) else { return nil }
      return element.value(forKey: name).map { "\($0)" }
    }
  }
#endif
