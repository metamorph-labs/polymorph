// What the pipeline, the accounts and the search show for a filter.

import XCTest

@testable import PlumblineApp

final class QueriesTests: XCTestCase {
  private let state = Fixture.state()
  private let today = Fixture.today

  private func viewing(_ change: @escaping (inout PipelineView) -> Void) -> AppState {
    reduce(state, .pipeline(change))
  }

  func testWithNoFilterThePipelineIsEveryOpenDeal() {
    XCTAssertEqual(Queries.pipeline(state, today: today).count, state.deals.filter(\.isOpen).count)
    XCTAssertFalse(Queries.isFiltered(state.pipeline))
  }

  func testTheOwnerFilterKeepsOnlyTheirDeals() {
    let shown = Queries.pipeline(viewing { $0.ownerId = "tobias" }, today: today)
    XCTAssertFalse(shown.isEmpty)
    XCTAssertTrue(shown.allSatisfy { $0.ownerId == "tobias" })
  }

  func testTheOverdueFilterKeepsDealsPastTheirCloseDate() {
    let shown = Queries.pipeline(viewing { $0.closing = .overdue }, today: today)
    XCTAssertFalse(shown.isEmpty)
    XCTAssertTrue(shown.allSatisfy { $0.close < today })
  }

  func testTheSearchFindsADealByItsAccount() {
    let shown = Queries.pipeline(viewing { $0.query = "fjordline" }, today: today)
    XCTAssertTrue(shown.contains { $0.id == "d-1001" })
  }

  func testSortingByValueDescendingPutsTheLargestFirst() {
    let sorted = Queries.sorted(
      Queries.pipeline(state, today: today), state, by: .value, ascending: false)
    XCTAssertEqual(sorted.first?.value, sorted.map(\.value).max())
  }

  func testAccountsNarrowByRegionAndSortByName() {
    let rows = Metrics.accountRows(state.accounts, state.deals, state.activities)
    let shown = Queries.accounts(rows, AccountFilter(sort: .name, region: .emea))
    XCTAssertFalse(shown.isEmpty)
    XCTAssertTrue(shown.allSatisfy { $0.account.region == .emea })
    let names = shown.map { $0.account.name.lowercased() }
    XCTAssertEqual(names, names.sorted())
  }

  func testTheSearchFindsOpenDealsAndAccounts() {
    let found = Queries.search(state, "fjord")
    XCTAssertTrue(found.accounts.contains { $0.name == "Fjordline Cargo" })
    XCTAssertTrue(found.deals.allSatisfy(\.isOpen))
    let blank = Queries.search(state, "  ")
    XCTAssertTrue(blank.deals.isEmpty && blank.accounts.isEmpty)
  }
}
