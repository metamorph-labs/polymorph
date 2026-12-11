#if os(macOS)
  import AppKit
  import PolymorphTokens
  import SwiftUI
  import UniformTypeIdentifiers
  import XCTest

  @testable import PolymorphUI

  /// Board's rules and its moves without a drag (`board.md`): where `value`
  /// puts each card, what a move changes and reports, which moves a card
  /// offers, what VoiceOver hears after one, and a card's press. The moves
  /// run as an assistive client runs them, through the actions AppKit
  /// publishes on each card. The system's reorder control and its drag are
  /// the platform's, and the simulator is where they are seen. The scene is
  /// `BehaviourTests.Scene`.
  @MainActor
  final class BoardTests: XCTestCase {
    typealias Scene = BehaviourTests.Scene

    override func setUp() async throws {
      // SwiftUI builds its accessibility nodes once an assistive client asks;
      // setting `AXEnhancedUserInterface`, as such a client does, turns them on.
      _ = NSApplication.shared.perform(
        NSSelectorFromString("accessibilitySetValue:forAttribute:"),
        with: NSNumber(value: true), with: "AXEnhancedUserInterface" as NSString)
    }

    private static func column(
      _ id: String, _ title: String, _ items: [String], disabled: Bool? = nil,
      fixed: Set<String> = []
    ) -> PMBoardColumn {
      PMBoardColumn(
        id: id, title: title,
        items: items.map { PMBoardItem(id: $0, title: $0.capitalized, disabled: fixed.contains($0)) },
        disabled: disabled)
    }

    private static let columns = [
      column("todo", "To do", ["login", "copy", "invoice"]),
      column("doing", "In progress", ["billing"]),
      column("review", "In review", []),
    ]

    private static func order(_ lanes: [PMBoardLane]) -> [String: [String]] {
      PMBoard.value(lanes)
    }

    // MARK: The model

    /// `value` puts each card in its column in its order, the columns taken in
    /// the board's order; an id no card has, one an earlier column placed and
    /// a column no column has are passed over; a card `value` does not place
    /// stays in its own column, after the placed ones.
    func testValuePlacesEachCardAndTheRestStayInTheirOwnColumns() {
      let lanes = PMBoard.placement(
        Self.columns,
        [
          "doing": ["copy", "invoice", "gone", "billing"],
          "todo": ["copy"],
          "elsewhere": ["login"],
        ])
      XCTAssertEqual(
        Self.order(lanes),
        ["todo": ["copy", "login"], "doing": ["invoice", "billing"], "review": []])
      XCTAssertEqual(lanes.map(\.column.id), ["todo", "doing", "review"])
      XCTAssertEqual(
        Self.order(PMBoard.placement(Self.columns, nil)),
        ["todo": ["login", "copy", "invoice"], "doing": ["billing"], "review": []])
    }

    /// Within a column a list's offset counts the card's own place, so a card
    /// dropped below itself lands one place higher; a card dropped where it
    /// was is no move.
    func testAMoveWithinAColumn() throws {
      let lanes = PMBoard.placement(Self.columns, nil)
      let (down, move) = try XCTUnwrap(
        PMBoard.moving("login", to: "todo", at: 2, counted: true, in: lanes))
      XCTAssertEqual(down["todo"], ["copy", "login", "invoice"])
      XCTAssertEqual(move.id, "login")
      XCTAssertEqual(move.from.column, "todo")
      XCTAssertEqual(move.from.index, 0)
      XCTAssertEqual(move.to.column, "todo")
      XCTAssertEqual(move.to.index, 1)

      let (up, raised) = try XCTUnwrap(
        PMBoard.moving("invoice", to: "todo", at: 0, counted: false, in: lanes))
      XCTAssertEqual(up["todo"], ["invoice", "login", "copy"])
      XCTAssertEqual(raised.to.index, 0)

      XCTAssertNil(PMBoard.moving("copy", to: "todo", at: 1, counted: true, in: lanes))
      XCTAssertNil(PMBoard.moving("copy", to: "todo", at: 2, counted: true, in: lanes))
      XCTAssertNil(PMBoard.moving("copy", to: "todo", at: 1, counted: false, in: lanes))
    }

    /// A card moved to another column leaves its own and takes its place in
    /// the other; past the other column's end it lands at the end.
    func testAMoveAcrossColumns() throws {
      let lanes = PMBoard.placement(Self.columns, nil)
      let (value, move) = try XCTUnwrap(
        PMBoard.moving("copy", to: "doing", at: 1, counted: true, in: lanes))
      XCTAssertEqual(value["todo"], ["login", "invoice"])
      XCTAssertEqual(value["doing"], ["billing", "copy"])
      XCTAssertEqual(value["review"], [])
      XCTAssertEqual(move.from.column, "todo")
      XCTAssertEqual(move.from.index, 1)
      XCTAssertEqual(move.to.column, "doing")
      XCTAssertEqual(move.to.index, 1)

      let (past, landed) = try XCTUnwrap(
        PMBoard.moving("invoice", to: "doing", at: 7, counted: false, in: lanes))
      XCTAssertEqual(past["doing"], ["billing", "invoice"])
      XCTAssertEqual(landed.to.index, 1)
    }

    /// A card moves into a column with no card, at its first place, and the
    /// column it left keeps the rest.
    func testAMoveIntoAnEmptyColumn() throws {
      let lanes = PMBoard.placement(Self.columns, nil)
      let (value, move) = try XCTUnwrap(
        PMBoard.moving("billing", to: "review", at: 0, counted: true, in: lanes))
      XCTAssertEqual(value, ["todo": ["login", "copy", "invoice"], "doing": [], "review": ["billing"]])
      XCTAssertEqual(move.to.column, "review")
      XCTAssertEqual(move.to.index, 0)
      XCTAssertNil(PMBoard.moving("gone", to: "review", at: 0, counted: true, in: lanes))
      XCTAssertNil(PMBoard.moving("login", to: "gone", at: 0, counted: true, in: lanes))
    }

    /// A card offers Move up and Move down where it is not at that end, then
    /// Move to each other column that takes cards, in the board's order,
    /// keeping its place or going to the end of a column with fewer cards.
    func testACardOffersItsMovesInOrder() {
      let lanes = PMBoard.placement(
        Self.columns + [Self.column("done", "Done", ["dark"], disabled: true)], nil)
      func offered(_ index: Int) -> [String] {
        PMBoard.options(
          for: lanes[0].items[index], at: index, in: lanes[0], lanes: lanes, disabled: false,
          messages: nil
        ).map { "\($0.label)>\($0.column)@\($0.index)" }
      }
      XCTAssertEqual(
        offered(0),
        ["Move down>todo@1", "Move to In progress>doing@0", "Move to In review>review@0"])
      XCTAssertEqual(
        offered(1),
        [
          "Move up>todo@0", "Move down>todo@2", "Move to In progress>doing@1",
          "Move to In review>review@0",
        ])
      XCTAssertEqual(
        offered(2),
        ["Move up>todo@1", "Move to In progress>doing@1", "Move to In review>review@0"])
      XCTAssertEqual(
        PMBoard.options(
          for: lanes[0].items[1], at: 1, in: lanes[0], lanes: lanes, disabled: true, messages: nil
        ).map(\.column), ["todo", "todo"],
        "a disabled board offers its columns as places to move to")
    }

    /// A fixed card, every card of a closed column and every card of a
    /// disabled board does not move; a closed column and a disabled board
    /// take no card.
    func testAFixedCardAClosedColumnAndADisabledBoardRefuseTheMove() {
      let open = Self.column("todo", "To do", ["login", "copy"], fixed: ["login"])
      let closed = Self.column("done", "Done", ["dark"], disabled: true)
      XCTAssertFalse(PMBoard.movable(open.items[0], in: open, disabled: false))
      XCTAssertTrue(PMBoard.movable(open.items[1], in: open, disabled: false))
      XCTAssertFalse(PMBoard.movable(open.items[1], in: open, disabled: true))
      XCTAssertFalse(PMBoard.movable(closed.items[0], in: closed, disabled: false))
      XCTAssertTrue(PMBoard.accepts(open, disabled: false))
      XCTAssertFalse(PMBoard.accepts(open, disabled: true))
      XCTAssertFalse(PMBoard.accepts(closed, disabled: false))
    }

    /// After a move VoiceOver hears `messages.moved`, or the string catalog's
    /// sentence, with the card's title, its column's title, its position from
    /// one and the column's count.
    func testTheAnnouncementSaysTheCardItsColumnItsPositionAndTheCount() {
      let plain = PMBoard(props: PMBoardProps(label: "Sprint 14", columns: Self.columns))
      XCTAssertEqual(
        plain.said("Copy", column: "In progress", position: 2, count: 2),
        "Copy moved to In progress, position 2 of 2.")
      var messages = Self.messages
      messages.moved = { title, column, position, count in
        "\(title) → \(column) \(Int(position))/\(Int(count))"
      }
      let said = PMBoard(
        props: PMBoardProps(label: "Sprint 14", columns: Self.columns, messages: messages))
      XCTAssertEqual(
        said.said("Copy", column: "In progress", position: 2, count: 2), "Copy → In progress 2/2")
    }

    // MARK: The drag's payload

    /// A dragged card carries the mark of the board that lifted it and its id,
    /// through the item provider the system's drag carries, and a board takes
    /// only its own: another board's card with the same id is refused. The
    /// payload's type needs no declaration in an Info.plist, is data and not
    /// text, and a payload without a board's mark is not read as a card.
    func testADraggedCardCarriesItsBoardAndOnlyThatBoardTakesIt() async throws {
      let board = UUID()
      let other = UUID()
      let provider = NSItemProvider()
      provider.register(PMBoardCardDrag(board: board, id: "login"))
      XCTAssertEqual(provider.registeredContentTypes, [.pmBoardCard])
      let carried = try await withCheckedThrowingContinuation {
        (done: CheckedContinuation<PMBoardCardDrag, Error>) in
        _ = provider.loadTransferable(type: PMBoardCardDrag.self) { done.resume(with: $0) }
      }
      XCTAssertEqual(carried.board, board)
      XCTAssertEqual(carried.id, "login")
      XCTAssertEqual(PMBoard.taken(carried, by: board), "login")
      XCTAssertNil(PMBoard.taken(carried, by: other), "a board took another board's card")
      XCTAssertThrowsError(
        try JSONDecoder().decode(PMBoardCardDrag.self, from: Data(#"{"id":"login"}"#.utf8)))
      XCTAssertTrue(UTType.pmBoardCard.isDynamic, "the payload's type needs a declaration")
      XCTAssertTrue(UTType.pmBoardCard.conforms(to: .data))
      XCTAssertFalse(UTType.pmBoardCard.conforms(to: .text), "a text field takes a card as text")
    }

    // MARK: The moves without a drag

    /// A board drawn in a scene, its moves reported to `changes`.
    private func board(
      _ columns: [PMBoardColumn]? = nil, value: [String: [String]]? = nil,
      disabled: Bool? = nil, messages: PMBoardMessages? = nil, scrolls: Bool = false,
      changes: @escaping ([String: [String]], PMBoardMove) -> Void = { _, _ in }
    ) -> Scene {
      let props = PMBoardProps(
        label: "Sprint 14", columns: columns ?? Self.columns, value: value, onChange: changes,
        disabled: disabled, messages: messages)
      let view = PMBoard(props: props)
        .environment(\.pmPageScrolls, scrolls)
        .environment(\.pmBoardLayout, .stacked)
      return Scene(view, size: CGSize(width: 360, height: 900))
    }

    /// The board's own identity: its `order`, `layout` and `disabled`.
    private func root(_ scene: Scene) throws -> (name: String, attributes: [String: String]) {
      typealias Identity = (name: String, attributes: [String: String])
      let members: [Identity] = Scene.elements(in: scene.host).compactMap { element in
        PMMember.parse(self.attribute(element, "accessibilityIdentifier") ?? "")
      }
      let found = members.first { $0.name == "Board" && $0.attributes["part"] == nil }
      return try XCTUnwrap(found, "the board publishes no identity")
    }

    /// Runs the action named `name` on the card named `card`.
    private func run(_ name: String, on card: String, in scene: Scene) throws {
      let element = try XCTUnwrap(scene.element(named: card), "no card named \(card)")
      let action = try XCTUnwrap(
        customActions(of: element).first { $0.name == name },
        "\(card) offers no \(name): \(customActions(of: element).map(\.name))")
      if let handler = action.handler {
        _ = handler()
      } else {
        _ = action.target?.perform(action.selector, with: action)
      }
      scene.settle()
    }

    /// Move down moves a card within its column, reports it once with the
    /// move, and the board draws the new order.
    func testMoveDownMovesACardWithinItsColumnAndReportsItOnce() throws {
      var changes: [([String: [String]], PMBoardMove)] = []
      let scene = board { changes.append(($0, $1)) }
      defer { scene.close() }
      try run("Move down", on: "Login", in: scene)
      XCTAssertEqual(changes.count, 1)
      XCTAssertEqual(changes.first?.0["todo"], ["copy", "login", "invoice"])
      XCTAssertEqual(changes.first?.1.id, "login")
      XCTAssertEqual(changes.first?.1.from.index, 0)
      XCTAssertEqual(changes.first?.1.to.column, "todo")
      XCTAssertEqual(changes.first?.1.to.index, 1)
      XCTAssertEqual(
        try root(scene).attributes["order"], "todo:copy,login,invoice;doing:billing;review:")
    }

    /// Move to a column moves a card across, keeping its place or going to
    /// the end, and into a column with no card.
    func testMoveToMovesACardAcrossColumnsAndIntoAnEmptyOne() throws {
      var changes: [PMBoardMove] = []
      let scene = board { changes.append($1) }
      defer { scene.close() }
      try run("Move to In progress", on: "Invoice", in: scene)
      XCTAssertEqual(
        try root(scene).attributes["order"], "todo:login,copy;doing:billing,invoice;review:")
      try run("Move to In review", on: "Billing", in: scene)
      XCTAssertEqual(try root(scene).attributes["order"], "todo:login,copy;doing:invoice;review:billing")
      XCTAssertEqual(changes.count, 2)
      XCTAssertEqual(changes.map(\.to.column), ["doing", "review"])
      XCTAssertEqual(changes.map(\.to.index), [1, 0])
      XCTAssertEqual(changes.map(\.from.index), [2, 0])
    }

    /// A fixed card offers no move, a closed column is offered to no card, and
    /// a disabled board's cards offer none.
    func testAFixedCardAndAClosedColumnOfferNoMove() throws {
      let columns = [
        Self.column("todo", "To do", ["login", "copy"], fixed: ["login"]),
        Self.column("doing", "In progress", ["billing"]),
        Self.column("done", "Done", ["dark"], disabled: true),
      ]
      let scene = board(columns)
      defer { scene.close() }
      XCTAssertEqual(try names(of: "Login", in: scene), [])
      XCTAssertEqual(try names(of: "Dark", in: scene), [])
      XCTAssertEqual(try names(of: "Copy", in: scene), ["Move to In progress", "Move up"])

      let disabled = board(columns, disabled: true)
      defer { disabled.close() }
      for card in ["Login", "Copy", "Billing", "Dark"] {
        XCTAssertEqual(try names(of: card, in: disabled), [], card)
      }
      XCTAssertEqual(try root(disabled).attributes["disabled"], "true")
    }

    /// With `value` the application holds where each card is: a move reports
    /// the new value once, and the board keeps drawing the application's.
    func testAControlledBoardDrawsTheApplicationsValue() throws {
      var changes: [[String: [String]]] = []
      let value = ["todo": ["copy", "login"], "doing": ["invoice", "billing"]]
      let scene = board(value: value) { next, _ in changes.append(next) }
      defer { scene.close() }
      let held = "todo:copy,login;doing:invoice,billing;review:"
      XCTAssertEqual(try root(scene).attributes["order"], held)
      try run("Move down", on: "Copy", in: scene)
      XCTAssertEqual(
        changes, [["todo": ["login", "copy"], "doing": ["invoice", "billing"], "review": []]])
      XCTAssertEqual(try root(scene).attributes["order"], held)
    }

    /// The moves take their words from `messages`, Move to with the column's
    /// title, and from the string catalog without it.
    func testTheMovesTakeTheirWordsFromMessages() throws {
      var messages = Self.messages
      messages.moveUp = "Up"
      messages.moveDown = "Down"
      messages.moveTo = { "To \($0)" }
      let scene = board(messages: messages)
      defer { scene.close() }
      XCTAssertEqual(
        try names(of: "Copy", in: scene), ["Down", "To In progress", "To In review", "Up"])
      let plain = board()
      defer { plain.close() }
      XCTAssertEqual(
        try names(of: "Copy", in: plain),
        ["Move down", "Move to In progress", "Move to In review", "Move up"])
    }

    // MARK: A card's height

    /// A card is as tall as its text where the column is offered less than
    /// its cards ask, as in a rendered image of the member: a title that
    /// wraps grows its card, and the card after it starts below it.
    func testACardThatWrapsIsAsTallAsItsTextAndTheNextStartsBelowIt() throws {
      let long = "quarterly-revenue-report-2026-eu-west-1-production-finance-archive-part-0001-of-0042"
      let columns = [
        PMBoardColumn(
          id: "queued", title: "Queued",
          items: [
            PMBoardItem(id: "long", title: long, meta: "4.2 GB"),
            PMBoardItem(id: "short", title: "Summary", meta: "12 KB"),
          ])
      ]
      let view = PMBoard(props: PMBoardProps(label: "Exports", columns: columns))
        .environment(\.pmPageScrolls, false)
        .environment(\.pmBoardLayout, .stacked)
        .frame(width: 360, height: 120, alignment: .top)
      let scene = Scene(view, size: CGSize(width: 360, height: 120))
      defer { scene.close() }
      func card(_ title: String) throws -> CGRect {
        // A card that only reads is one text, its title and its meta.
        let element = Scene.elements(in: scene.host).first {
          (attribute($0, "accessibilityValue") ?? "").hasPrefix(title)
        }
        return frame(try XCTUnwrap(element, "no card named \(title)"))
      }
      let first = try card(long)
      let second = try card("Summary")
      // AppKit's frames grow upward: the first card's bottom is its least y.
      XCTAssertGreaterThanOrEqual(
        first.minY, second.maxY - 0.5, "the card after a wrapped title is drawn over it")
      XCTAssertGreaterThan(first.height, second.height * 1.5, "the wrapped title does not grow its card")
    }

    // MARK: A card that opens

    /// A press on a card with `onSelect` calls it; one with an `href` runs
    /// `onSelect` first and hands the `href` to `onNavigate`; neither moves a card.
    func testACardOpensOnAPress() throws {
      var opened: [String] = []
      let columns = [
        PMBoardColumn(
          id: "todo", title: "To do",
          items: [
            PMBoardItem(
              id: "login", title: "Login", href: "#login",
              onSelect: { opened.append("select login") }),
            PMBoardItem(id: "copy", title: "Copy", onSelect: { opened.append("select copy") }),
            PMBoardItem(id: "audit", title: "Audit"),
          ])
      ]
      var changes = 0
      let scene = Scene(
        PMBoard(
          props: PMBoardProps(
            label: "Sprint 14", columns: columns, onChange: { _, _ in changes += 1 },
            onNavigate: { opened.append("navigate \($0)") })
        )
        .environment(\.pmPageScrolls, false)
        .environment(\.pmBoardLayout, .stacked),
        size: CGSize(width: 360, height: 600))
      defer { scene.close() }
      press(try XCTUnwrap(scene.element(role: .button, named: "Copy")))
      press(try XCTUnwrap(scene.element(role: .link, named: "Login")))
      XCTAssertEqual(opened, ["select copy", "select login", "navigate #login"])
      XCTAssertEqual(changes, 0)
      XCTAssertNil(scene.element(role: .button, named: "Audit"), "a card that only reads is a button")
      XCTAssertNil(scene.element(role: .link, named: "Audit"), "a card that only reads is a link")
    }

    /// Each column's title is a heading, named as written and not as drawn,
    /// its count its value; an empty column says so.
    func testEachColumnIsAHeadingAndAnEmptyColumnSaysSo() throws {
      let scene = board()
      defer { scene.close() }
      let headings = Scene.elements(in: scene.host).filter {
        attribute($0, "accessibilityRole") == "AXHeading"
      }
      XCTAssertEqual(
        headings.map { attribute($0, "accessibilityLabel") }, ["To do", "In progress", "In review"])
      XCTAssertEqual(headings.map { attribute($0, "accessibilityValue") }, ["3", "1", "0"])
      XCTAssertNotNil(scene.element(named: "No cards"))
    }

    /// A board offered less height than its lanes scrolls inside the box, the
    /// first column's heading at the box's top and not over what is above it;
    /// in a page's scroll view it is as tall as its lanes.
    func testABoardInAShortBoxScrollsInsideItAndInAPageIsAsTallAsItsLanes() throws {
      let board = PMBoard(props: PMBoardProps(label: "Sprint 14", columns: Self.columns))
      func scene(_ view: some View, scrolls: Bool) -> Scene {
        Scene(
          view.environment(\.pmPageScrolls, scrolls).environment(\.pmBoardLayout, .stacked),
          size: CGSize(width: 360, height: 900))
      }
      func heading(_ name: String, in scene: Scene) throws -> CGRect {
        let found = Scene.elements(in: scene.host).first {
          attribute($0, "accessibilityRole") == "AXHeading" && attribute($0, "accessibilityLabel") == name
        }
        return frame(try XCTUnwrap(found, "no heading named \(name)"))
      }

      let short = scene(
        VStack(spacing: 0) {
          Text(verbatim: "Above the board")
          board.frame(height: 160)
          Spacer(minLength: 0)
        }, scrolls: true)
      defer { short.close() }
      // AppKit's frames are in screen coordinates, which grow upwards.
      let above = frame(try XCTUnwrap(short.element(named: "Above the board"))).minY
      let first = try heading("To do", in: short)
      XCTAssertLessThanOrEqual(
        first.maxY, above + 1, "the first heading is drawn over what is above the board")
      XCTAssertGreaterThanOrEqual(first.minY, above - 161, "the first heading lies below the board's box")

      let page = scene(ScrollView { board }, scrolls: true)
      defer { page.close() }
      let rest = scene(board.fixedSize(horizontal: false, vertical: true), scrolls: false)
      defer { rest.close() }
      let listed = frame(try XCTUnwrap(page.element(named: "Sprint 14"), "no board in the page"))
      let stacked = frame(try XCTUnwrap(rest.element(named: "Sprint 14"), "no board at rest"))
      XCTAssertEqual(
        listed.height, stacked.height, accuracy: 1,
        "in a page's scroll view the board is not as tall as its lanes")
    }

    // MARK: Helpers

    private static let messages = PMBoardMessages(
      handle: { "Move \($0)" }, instructions: "", moveUp: "Move up", moveDown: "Move down",
      movePrevious: "", moveNext: "", moveTo: { "Move to \($0)" }, empty: "No cards",
      count: { "\(Int($0))" },
      lifted: { _, _, _, _ in "" }, moved: { _, _, _, _ in "" }, dropped: { _, _, _, _ in "" },
      cancelled: { _, _, _, _ in "" })

    /// The names of the actions the card named `card` offers. AppKit lists a
    /// SwiftUI view's actions in no order the view sets, so they are sorted;
    /// `testACardOffersItsMovesInOrder` holds the order the card gives them.
    private func names(of card: String, in scene: Scene) throws -> [String] {
      let element = try XCTUnwrap(scene.element(named: card), "no card named \(card)")
      return customActions(of: element).map(\.name).sorted()
    }

    private func press(_ element: NSObject) {
      _ = element.perform(NSSelectorFromString("accessibilityPerformPress"))
      RunLoop.main.run(until: Date().addingTimeInterval(0.2))
    }

    private func frame(_ element: NSObject) -> CGRect {
      (element.value(forKey: "accessibilityFrame") as? NSValue)?.rectValue ?? .zero
    }

    private func customActions(of element: NSObject) -> [NSAccessibilityCustomAction] {
      guard element.responds(to: NSSelectorFromString("accessibilityCustomActions")) else {
        return []
      }
      return element.value(forKey: "accessibilityCustomActions") as? [NSAccessibilityCustomAction]
        ?? []
    }

    /// An attribute by its accessor's name. SwiftUI's nodes implement the
    /// accessors without declaring the protocols, so they are read by name.
    private func attribute(_ element: NSObject, _ name: String) -> String? {
      guard element.responds(to: NSSelectorFromString(name)) else { return nil }
      return element.value(forKey: name).map { "\($0)" }
    }
  }
#endif
