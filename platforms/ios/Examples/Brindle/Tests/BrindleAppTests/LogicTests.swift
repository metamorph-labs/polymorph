// Search, events and one page of a list.

import XCTest

@testable import BrindleApp

@MainActor
final class LogicTests: XCTestCase {
  func testSearchFindsTitlesFirst() {
    let app = Fixture.app()
    let hits = Search.run(app.pages, Query(text: "first"), now: Fixture.clock.now)
    XCTAssertEqual(hits.first?.page.id, "hb-first-week")
    XCTAssertTrue(hits.allSatisfy { $0.page.isLive })
  }

  func testSearchNarrowsBySpaceAndAuthor() {
    let app = Fixture.app()
    var query = Query(text: "")
    query.spaceId = "support"
    XCTAssertTrue(Search.run(app.pages, query, now: Fixture.clock.now).allSatisfy { $0.page.spaceId == "support" })
    query.authorId = "tomas"
    let hits = Search.run(app.pages, query, now: Fixture.clock.now)
    XCTAssertFalse(hits.isEmpty)
    XCTAssertTrue(hits.allSatisfy { Search.contributors($0.page).contains("tomas") })
    XCTAssertTrue(Search.run(app.pages, Query(text: "zzzqqq"), now: Fixture.clock.now).isEmpty)
  }

  func testEventsAreNewestFirst() {
    let app = Fixture.app()
    let events = app.events
    XCTAssertFalse(events.isEmpty)
    XCTAssertEqual(events, events.sorted { $0.at > $1.at || ($0.at == $1.at && $0.id < $1.id) })
    XCTAssertTrue(events.contains { $0.kind == .resolved })
    XCTAssertEqual(Events.perDay(events, now: Fixture.clock.now).count, 14)
  }

  func testAPagePastTheEndReadsAsTheLast() {
    let paged = Paged(Array(1...25), page: 9, size: 10)
    XCTAssertEqual(paged.page, 3)
    XCTAssertEqual(paged.pageCount, 3)
    XCTAssertEqual(paged.items, [21, 22, 23, 24, 25])
  }
}
