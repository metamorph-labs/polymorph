// The seed holds the web's records, dated from the day the app opens.

import XCTest

@testable import PlumblineApp

final class SeedTests: XCTestCase {
  private let state = Fixture.state(signedIn: nil)

  func testTheDayTheTestsStandOnIsTheSeedsDay() {
    XCTAssertEqual(isoDay(Fixture.today), "2026-12-04")
  }

  func testTheSeedHoldsTheWebsRecords() {
    XCTAssertEqual(state.people.count, 10)
    XCTAssertEqual(state.accounts.count, 44)
    XCTAssertEqual(state.contacts.count, 127)
    XCTAssertEqual(state.deals.count, 584)
    XCTAssertEqual(state.activities.count, 1770)
    XCTAssertEqual(state.people.prefix(3).map(\.id), ["mara", "tobias", "priya"])
    XCTAssertTrue((40...120).contains(state.deals.filter(\.isOpen).count))
  }

  func testTheShowcaseDealClosesToday() throws {
    let deal = try XCTUnwrap(state.deal("d-1001"))
    XCTAssertEqual(deal.name, "Fjordline Cargo: Network rollout")
    XCTAssertEqual(deal.close, Fixture.today)
    XCTAssertEqual(deal.nextStepDay, Fixture.today)
    XCTAssertEqual(deal.stage, .negotiation)
    XCTAssertEqual(deal.stageSince, Fixture.today - 12)
  }

  func testEveryRepCarriesAQuotaAndTheManagerNone() {
    XCTAssertTrue(state.reps.allSatisfy { $0.quota >= 150_000 })
    XCTAssertEqual(state.person("mara")?.quota, 0)
  }

  func testTheSeedMovesWithTheDay() {
    let later = AppState(seed: Fixture.seed, today: Fixture.today + 30)
    XCTAssertEqual(later.deal("d-1001")?.close, Fixture.today + 30)
  }
}
