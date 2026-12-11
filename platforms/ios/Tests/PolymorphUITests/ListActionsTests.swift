#if os(macOS)
  import AppKit
  import PolymorphTokens
  import SwiftUI
  import XCTest

  @testable import PolymorphUI

  /// A List row's actions (`list.md`, Actions on a row): which actions each
  /// edge's swipe holds and which the context menu lists, and what a List with
  /// actions publishes, read through the accessibility tree AppKit publishes,
  /// as an assistive client reads it. The swipe itself is the platform's, and
  /// the simulator is where it is seen. The scene is `BehaviourTests.Scene`.
  @MainActor
  final class ListActionsTests: XCTestCase {
    typealias Scene = BehaviourTests.Scene

    override func setUp() async throws {
      // SwiftUI builds its accessibility nodes once an assistive client asks;
      // setting `AXEnhancedUserInterface`, as such a client does, turns them on.
      _ = NSApplication.shared.perform(
        NSSelectorFromString("accessibilitySetValue:forAttribute:"),
        with: NSNumber(value: true), with: "AXEnhancedUserInterface" as NSString)
    }

    private static func action(_ id: String, disabled: Bool = false) -> PMListItemAction {
      PMListItemAction(id: id, label: id.capitalized, disabled: disabled, onSelect: {})
    }

    /// An edge's swipe holds its first three enabled actions, in order; a
    /// disabled action is left out of it.
    func testAnEdgesSwipeHoldsItsFirstThreeEnabledActions() {
      let actions = [
        Self.action("resend", disabled: true), Self.action("pin"), Self.action("archive"),
        Self.action("snooze"), Self.action("delete"),
      ]
      XCTAssertEqual(PMListItemActions.swiped(actions).map(\.id), ["pin", "archive", "snooze"])
      XCTAssertEqual(PMListItemActions.swiped([Self.action("off", disabled: true)]).map(\.id), [])
      XCTAssertEqual(PMListItemActions.swiped([]).map(\.id), [])
    }

    /// The context menu lists every action, the leading ones then the
    /// trailing ones, a disabled one and a fourth included.
    func testTheContextMenuListsEveryActionLeadingThenTrailing() {
      let listed = PMListItemActions.listed(
        leading: [Self.action("pin")],
        trailing: [
          Self.action("resend", disabled: true), Self.action("archive"), Self.action("snooze"),
          Self.action("delete"),
        ])
      XCTAssertEqual(listed.map(\.id), ["pin", "resend", "archive", "snooze", "delete"])
    }

    /// The iOS map records List as adapted and says how a row's actions are
    /// drawn, since iOS draws no `more` control.
    func testTheCatalogueSaysHowARowsActionsAreDrawn() throws {
      let entry = try XCTUnwrap(PMCatalogue.members.first { $0.name == "List" })
      XCTAssertEqual(entry.status, .adapted)
      let renders = try XCTUnwrap(entry.rendersAs)
      XCTAssertTrue(renders.contains("swipe actions"), renders)
      XCTAssertTrue(renders.contains("context menu"), renders)
    }

    private func members(
      leading: [PMListItemAction]? = nil, trailing: [PMListItemAction]? = nil
    ) -> some View {
      PMList(
        props: PMListProps(
          label: "Members",
          children: AnyView(
            ForEach(["Ada Okafor", "Bao Tran", "Carmen Ruiz"], id: \.self) { name in
              PMList.Item(
                props: PMListItemProps(
                  title: name, description: "Member", meta: "2m", onSelect: {},
                  leadingActions: leading, trailingActions: trailing))
            })))
    }

    /// A List with actions draws its rows in the platform's list, which takes
    /// the same room as the List without them: the content needs the same
    /// height, and the text after the List is as far below the text before it.
    /// The hosting window fits each scene's content, so the room is measured
    /// between the two texts, not on the screen. No row is published twice.
    func testAListWithActionsTakesTheRoomOfItsRows() throws {
      func followed(_ list: some View) -> some View {
        VStack(spacing: 0) {
          Text(verbatim: "Start of the list")
          list
          Text(verbatim: "End of the list")
        }
      }
      let plain = Scene(followed(members()), size: CGSize(width: 360, height: 480))
      defer { plain.close() }
      let acting = Scene(
        followed(members(leading: [Self.action("pin")], trailing: [Self.action("archive")])),
        size: CGSize(width: 360, height: 480))
      defer { acting.close() }
      func room(in scene: Scene) throws -> CGFloat {
        let start = frame(try XCTUnwrap(scene.element(named: "Start of the list")))
        let end = frame(try XCTUnwrap(scene.element(named: "End of the list")))
        // AppKit's screen frames grow upward: the first text's bottom is its
        // least y, and the second's top its greatest.
        return start.minY - end.maxY
      }
      XCTAssertEqual(
        try room(in: acting), try room(in: plain), accuracy: 0.5,
        "the List with actions does not take the room of the List without")
      XCTAssertEqual(
        acting.host.fittingSize.height, plain.host.fittingSize.height, accuracy: 0.5,
        "the List with actions does not take the room of the List without")
      XCTAssertEqual(rows(in: acting).count, 3, "the platform's list does not draw the three rows")
      XCTAssertEqual(buttons(in: acting).count, 0, "a row is published twice")
      XCTAssertEqual(buttons(in: plain).count, 3, "the column without actions is not published")
      XCTAssertEqual(rows(in: plain).count, 0, "a List without actions is a platform list")
    }

    /// A List with actions draws each item once: the platform's list takes
    /// the height of its rows, and no copy of the items is laid out to size it,
    /// so what an item's content runs when it appears runs once.
    func testAListWithActionsDrawsEachItemOnce() {
      var appeared: [String] = []
      let names = ["Ada Okafor", "Bao Tran", "Carmen Ruiz"]
      let scene = Scene(
        PMList(
          props: PMListProps(
            label: "Members",
            children: AnyView(
              ForEach(names, id: \.self) { name in
                PMList.Item(
                  props: PMListItemProps(
                    title: name, onSelect: {},
                    leading: AnyView(
                      Color.clear.frame(width: 1, height: 1).onAppear { appeared.append(name) }),
                    trailingActions: [Self.action("archive")]))
              }))),
        size: CGSize(width: 360, height: 480))
      defer { scene.close() }
      XCTAssertEqual(rows(in: scene).count, 3, "the platform's list does not draw the three rows")
      XCTAssertEqual(appeared.sorted(), names, "an item is drawn more than once")
    }

    /// Each row offers its swipe actions to assistive technology as its own
    /// actions, the first three enabled ones of each edge, and running one
    /// calls its `onSelect` (`list.md`, On iOS).
    func testEachRowOffersItsSwipeActionsAsItsActions() throws {
      var ran: [String] = []
      let report = { (id: String) in
        PMListItemAction(id: id, label: id.capitalized, onSelect: { ran.append(id) })
      }
      let scene = Scene(
        members(
          leading: [report("pin")],
          trailing: [
            PMListItemAction(id: "resend", label: "Resend", disabled: true, onSelect: {}),
            report("archive"), report("snooze"), report("mute"), report("delete"),
          ]),
        size: CGSize(width: 360, height: 480))
      defer { scene.close() }
      let rows = rows(in: scene)
      XCTAssertEqual(rows.count, 3)
      for row in rows {
        XCTAssertEqual(
          Set(customActions(of: row).map(\.name)), ["Pin", "Archive", "Snooze", "Mute"],
          "a row offers a disabled action, or a fourth of an edge")
      }
      let archive = try XCTUnwrap(customActions(of: rows[1]).first { $0.name == "Archive" })
      if let handler = archive.handler {
        _ = handler()
      } else {
        _ = archive.target?.perform(archive.selector, with: archive)
      }
      scene.settle()
      XCTAssertEqual(ran, ["archive"])
    }

    /// Each row says it has actions; a row without them carries no `actions`,
    /// and its List draws its column as it does without the props.
    func testARowSaysWhetherItHasActions() throws {
      let plain = Scene(members(), size: CGSize(width: 360, height: 480))
      defer { plain.close() }
      let items = Scene.elements(in: plain.host).compactMap {
        PMMember.parse(attribute($0, "accessibilityIdentifier") ?? "")
      }.filter { $0.name == "List" && $0.attributes["part"] == "item" }
      XCTAssertEqual(items.count, 3)
      XCTAssertEqual(Set(items.map { $0.attributes["actions"] }), [nil])

      let column = Scene(
        members(trailing: [Self.action("archive")]).environment(\.pmPageScrolls, false),
        size: CGSize(width: 360, height: 480))
      defer { column.close() }
      let marked = Scene.elements(in: column.host).compactMap {
        PMMember.parse(attribute($0, "accessibilityIdentifier") ?? "")
      }.filter { $0.name == "List" && $0.attributes["part"] == "item" }
      XCTAssertEqual(marked.count, 3)
      XCTAssertEqual(Set(marked.map { $0.attributes["actions"] }), ["true"])
    }

    // MARK: Helpers

    /// The SwiftUI buttons a scene publishes: the column's items, which are picked.
    private func buttons(in scene: Scene) -> [NSObject] {
      Scene.elements(in: scene.host).filter {
        attribute($0, "accessibilityRole") == NSAccessibility.Role.button.rawValue
      }
    }

    /// The platform list's rows: the elements that offer custom actions.
    private func rows(in scene: Scene) -> [NSObject] {
      Scene.elements(in: scene.host).filter { !customActions(of: $0).isEmpty }
    }

    private func customActions(of element: NSObject) -> [NSAccessibilityCustomAction] {
      guard element.responds(to: NSSelectorFromString("accessibilityCustomActions")) else {
        return []
      }
      return element.value(forKey: "accessibilityCustomActions") as? [NSAccessibilityCustomAction]
        ?? []
    }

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
