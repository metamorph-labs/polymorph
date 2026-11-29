import XCTest

@testable import PolymorphUI

/// DataTable draws its list where its own width is a phone's, whatever the
/// window's width class: a narrow column of an iPad draws the list.
final class DataTableLayoutTests: XCTestCase {
  func testADataTableIsAListWhereItsOwnWidthIsNarrow() {
    XCTAssertEqual(PMDataTable<Int>.form(compact: true, width: nil), .list)
    XCTAssertEqual(PMDataTable<Int>.form(compact: false, width: nil), .table)
    XCTAssertEqual(PMDataTable<Int>.form(compact: false, width: 280), .list)
    XCTAssertEqual(PMDataTable<Int>.form(compact: false, width: 820), .table)
    XCTAssertEqual(PMDataTable<Int>.form(compact: true, width: 820), .list)
  }
}
