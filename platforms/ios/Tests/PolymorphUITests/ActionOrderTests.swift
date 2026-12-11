#if os(iOS)
  import PolymorphTokens
  import SwiftUI
  import UIKit
  import XCTest

  @testable import PolymorphUI

  /// A member's VoiceOver actions come in the order the member gives them,
  /// the order its context menu lists them: a Board card's moves up, down,
  /// then to each column in the board's order, and a SortableList row's up,
  /// then down. VoiceOver offers an element's custom actions in UIKit's order,
  /// so they are read from UIKit, on the simulator, in the audit's run of
  /// `PolymorphUITests`.
  @MainActor
  final class ActionOrderTests: XCTestCase {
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

    /// The names of the custom actions of the element named `name`, in
    /// UIKit's order.
    private func actions(_ host: Host, of name: String) throws -> [String] {
      let element = try XCTUnwrap(
        host.elements().last {
          !($0.accessibilityCustomActions ?? []).isEmpty
            && ($0.accessibilityLabel?.hasPrefix(name) == true
              || $0.accessibilityValue?.hasPrefix(name) == true)
        }, "no element named \(name) with actions")
      return (element.accessibilityCustomActions ?? []).map(\.name)
    }

    func testACardOffersItsMovesInTheMenusOrder() throws {
      func column(_ id: String, _ title: String, _ items: [String]) -> PMBoardColumn {
        PMBoardColumn(
          id: id, title: title, items: items.map { PMBoardItem(id: $0, title: $0.capitalized) })
      }
      let host = Host(
        PMBoard(
          props: PMBoardProps(
            label: "Sprint 14",
            columns: [
              column("todo", "To do", ["login", "copy", "invoice"]),
              column("doing", "In progress", ["billing"]),
              column("review", "In review", []),
            ]))
          .environment(\.pmBoardLayout, .stacked)
          .frame(width: 360))
      defer { host.close() }
      XCTAssertEqual(
        try actions(host, of: "Copy"),
        [
          PMStrings.boardMoveUp, PMStrings.boardMoveDown,
          PMStrings.boardMoveTo(column: "In progress"), PMStrings.boardMoveTo(column: "In review"),
        ])
    }

    func testARowOffersMoveUpThenMoveDown() throws {
      let host = Host(
        PMSortableList(
          props: PMSortableListProps(
            label: "Order",
            items: ["Name", "Status", "Owner"].map { PMSortableListItem(id: $0, title: $0) }))
          .frame(width: 360))
      defer { host.close() }
      XCTAssertEqual(
        try actions(host, of: "Status"),
        [PMStrings.sortableListMoveUp, PMStrings.sortableListMoveDown])
    }
  }
#endif
