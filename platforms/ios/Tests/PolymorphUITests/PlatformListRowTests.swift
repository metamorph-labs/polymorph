#if os(iOS)
  import PolymorphTokens
  import SwiftUI
  import UIKit
  import XCTest

  @testable import PolymorphUI

  /// The rows a member draws in the platform's list (a List with actions, a
  /// scrolling Board's columns, a scrolling Listbox and SortableList) keep the
  /// insets, separator and background they set: each row sits where the
  /// member draws it without the platform's list, and the list is as tall as
  /// its rows. UIKit's list is the one that reads those settings, so this
  /// runs on the simulator, in the audit's run of `PolymorphUITests`.
  @MainActor
  final class PlatformListRowTests: XCTestCase {
    typealias Host = DynamicTypeTests.Host

    override func setUp() async throws {
      // SwiftUI publishes its elements once accessibility automation is on
      // (`AccessibilityAuditTests`).
      guard let library = dlopen("/usr/lib/libAccessibility.dylib", RTLD_NOW),
        let setter = dlsym(library, "_AXSSetAutomationEnabled")
      else { return }
      typealias Setter = @convention(c) (Int32) -> Void
      unsafeBitCast(setter, to: Setter.self)(1)
    }

    private static let start = "Start of the member"

    /// `member` below a text, at a phone's width, its scroll views drawn or not.
    private func placed(_ member: some View, scrolls: Bool) -> some View {
      VStack(spacing: 0) {
        Text(verbatim: Self.start)
        member
      }
      .environment(\.pmPageScrolls, scrolls)
      .frame(width: 360)
    }

    /// The frame of the innermost element whose name or value starts with
    /// each of `names`, from the origin of the text above the member. The
    /// innermost is the row's own element, not the list cell that holds it.
    /// A row the list cut off publishes no element.
    private func frames(_ host: Host, _ names: [String]) throws -> [CGRect] {
      let elements = host.elements()
      let start = try XCTUnwrap(
        elements.first { $0.accessibilityLabel == Self.start }, "no text above the member"
      ).accessibilityFrame.origin
      return try names.map { name in
        let element = try XCTUnwrap(
          elements.last {
            $0.accessibilityLabel?.hasPrefix(name) == true
              || $0.accessibilityValue?.hasPrefix(name) == true
          }, "no element named \(name): the list cut its row off")
        return element.accessibilityFrame.offsetBy(dx: -start.x, dy: -start.y)
      }
    }

    /// The rows named `names` in `member` drawn in the platform's list and
    /// drawn as a stack: the same left edge and top, and the same width and
    /// height where `sized`. A row in edit mode gives the reorder control its
    /// trailing room, so its width and height are not compared.
    private func assertRowsMatch(
      _ member: some View, _ names: [String], sized: Bool,
      file: StaticString = #filePath, line: UInt = #line
    ) throws {
      let stacked = Host(placed(member, scrolls: false))
      defer { stacked.close() }
      let listed = Host(placed(member, scrolls: true))
      defer { listed.close() }
      let stack = try frames(stacked, names)
      let rows = try frames(listed, names)
      for (row, drawn) in zip(rows, stack) {
        let said = "\(rows) against \(stack)"
        XCTAssertEqual(row.minX, drawn.minX, accuracy: 0.5, said, file: file, line: line)
        XCTAssertEqual(row.minY, drawn.minY, accuracy: 0.5, said, file: file, line: line)
        if sized {
          XCTAssertEqual(row.width, drawn.width, accuracy: 0.5, said, file: file, line: line)
          XCTAssertEqual(row.height, drawn.height, accuracy: 0.5, said, file: file, line: line)
        }
      }
    }

    private static let names = ["Ada Okafor", "Bao Tran", "Carmen Ruiz"]

    /// A List with actions draws each row where the List without them does.
    func testAListWithActionsDrawsItsRowsWhereTheColumnDoes() throws {
      func members(trailing: [PMListItemAction]?) -> some View {
        PMList(
          props: PMListProps(
            label: "Members",
            children: AnyView(
              ForEach(Self.names, id: \.self) { name in
                PMList.Item(
                  props: PMListItemProps(
                    title: name, description: "Member", meta: "2m", onSelect: {},
                    trailingActions: trailing))
              })))
      }
      let plain = Host(placed(members(trailing: nil), scrolls: true))
      defer { plain.close() }
      let acting = Host(
        placed(
          members(trailing: [PMListItemAction(id: "archive", label: "Archive", onSelect: {})]),
          scrolls: true))
      defer { acting.close() }
      let column = try frames(plain, Self.names)
      let rows = try frames(acting, Self.names)
      for (row, drawn) in zip(rows, column) {
        let said = "\(rows) against \(column)"
        XCTAssertEqual(row.minX, drawn.minX, accuracy: 0.5, said)
        XCTAssertEqual(row.minY, drawn.minY, accuracy: 0.5, said)
        XCTAssertEqual(row.width, drawn.width, accuracy: 0.5, said)
        XCTAssertEqual(row.height, drawn.height, accuracy: 0.5, said)
      }
    }

    /// A scrolling board's cards start where a board's cards start when it
    /// does not scroll. Each is at its ideal height: offered more, the board
    /// that does not scroll stretches its columns, and the scrolling one is as
    /// tall as its columns.
    func testAScrollingBoardsCardsStartWhereTheStackedCardsDo() throws {
      func column(_ id: String, _ title: String, _ items: [String]) -> PMBoardColumn {
        PMBoardColumn(
          id: id, title: title, items: items.map { PMBoardItem(id: $0, title: $0.capitalized) })
      }
      let board = PMBoard(
        props: PMBoardProps(
          label: "Sprint 14",
          columns: [
            column("todo", "To do", ["login", "copy", "invoice"]),
            column("doing", "In progress", ["billing"]),
          ]))
        .environment(\.pmBoardLayout, .stacked)
        .fixedSize(horizontal: false, vertical: true)
      try assertRowsMatch(board, ["Login", "Copy", "Invoice", "Billing"], sized: false)
    }

    /// A scrolling Listbox draws its options where the Listbox that does not
    /// scroll draws them. Each is at its ideal height: offered more, the
    /// stack takes the room of eight rows and centres its three.
    func testAScrollingListboxDrawsItsOptionsWhereTheStackDoes() throws {
      let listbox = PMListbox(
        props: PMListboxProps(
          options: Self.names.map { .option(PMListboxOption(value: $0, label: $0)) },
          ariaLabel: "Members"))
      try assertRowsMatch(listbox.fixedSize(horizontal: false, vertical: true), Self.names, sized: true)
    }

    /// A scrolling SortableList's rows start where the stacked rows start.
    func testAScrollingSortableListsRowsStartWhereTheStackedRowsDo() throws {
      let sortable = PMSortableList(
        props: PMSortableListProps(
          label: "Order", items: Self.names.map { PMSortableListItem(id: $0, title: $0) }))
      try assertRowsMatch(sortable, Self.names, sized: false)
    }
  }
#endif
