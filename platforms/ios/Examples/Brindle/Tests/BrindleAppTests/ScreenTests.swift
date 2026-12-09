// What the screens' models read from the app: home's numbers and lists.

import XCTest

@testable import BrindleApp

@MainActor
final class ScreenTests: XCTestCase {
  func testHomeNumbersCountTheWiki() {
    let app = Fixture.app()
    let stats = app.homeStats
    XCTAssertEqual(stats.map(\.value).first, String(app.live.count))
    XCTAssertGreaterThan(Int(stats[1].value) ?? 0, 0, "Something changed this week")
  }

  func testChangesPerDayCoverTwoWeeks() {
    let app = Fixture.app()
    let days = Events.perDay(app.events, now: app.clock.now)
    XCTAssertEqual(days.count, 14)
    XCTAssertGreaterThan(days.reduce(0, +), 0)
  }

  func testAnEventLineNamesWhoAndWhat() {
    let app = Fixture.app()
    let event = app.events.first { $0.kind == .created }!
    XCTAssertTrue(app.eventLine(event).hasPrefix(app.firstName(event.by)))
  }
}
