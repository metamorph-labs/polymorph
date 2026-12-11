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
    /// the same room as the List without them. The column it is measured by
    /// is hidden from assistive technology, so no row is published twice.
    func testAListWithActionsKeepsItsSizeAndHidesTheColumnItIsMeasuredBy() throws {
      let plain = Scene(members(), size: CGSize(width: 360, height: 480))
      defer { plain.close() }
      let acting = Scene(
        members(leading: [Self.action("pin")], trailing: [Self.action("archive")]),
        size: CGSize(width: 360, height: 480))
      defer { acting.close() }
      XCTAssertEqual(
        frame(try XCTUnwrap(root(of: "List", in: acting))).size,
        frame(try XCTUnwrap(root(of: "List", in: plain))).size,
        "the List with actions is not the size of the List without")
      XCTAssertEqual(rows(in: acting).count, 3, "the platform's list does not draw the three rows")
      XCTAssertEqual(
        buttons(in: acting).count, 0, "the column under the platform's list is published")
      XCTAssertEqual(buttons(in: plain).count, 3, "the column without actions is not published")
      XCTAssertEqual(rows(in: plain).count, 0, "a List without actions is a platform list")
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

    /// The first element whose identifier names `member` with no `part`.
    private func root(of member: String, in scene: Scene) -> NSObject? {
      Scene.elements(in: scene.host).first {
        guard let parsed = PMMember.parse(attribute($0, "accessibilityIdentifier") ?? "") else {
          return false
        }
        return parsed.name == member && parsed.attributes["part"] == nil
      }
    }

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
