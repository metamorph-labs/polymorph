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

  func testALaunchOpensAPageSignedInAsPriya() {
    let app = Fixture.app(signedIn: nil)
    LaunchOptions(screen: "page", id: "hb-expenses").apply(to: app)
    XCTAssertEqual(app.meId, "priya")
    XCTAssertEqual(app.router.tab, .home)
    XCTAssertEqual(app.router.stack(.home), [.page("hb-expenses")])
  }

  func testALaunchHoldsEveryScreenInAState() {
    let app = Fixture.app()
    LaunchOptions(screen: "changes", state: "empty").apply(to: app)
    XCTAssertEqual(app.shown("changes", .ready), .empty)
    app.retry()
    XCTAssertEqual(app.shown("changes", .ready), .loading, "the first visit still waits")
  }

  func testTheEditorAndTheNewPageFormShareOneSheet() {
    let app = Fixture.app()
    app.router.newPage = NewPageRequest(spaceId: "handbook")
    app.router.editor = EditRequest(pageId: nil)
    XCTAssertNil(app.router.newPage)
    XCTAssertEqual(app.router.sheet, .editor(EditRequest(pageId: nil)))
    app.router.editor = nil
    XCTAssertNil(app.router.sheet)
  }

  func testAMomentAfterTheLaunchReadsAsJustNow() {
    let clock = Fixture.clock
    XCTAssertEqual(clock.ago(clock.now.addingTimeInterval(20)), Words.justNow)
    XCTAssertEqual(clock.ago(clock.now.addingTimeInterval(-2 * 86_400)), "2 days ago")
  }

  func testASecondLaunchOpensTheChosenStartPage() throws {
    let url = FileManager.default.temporaryDirectory.appendingPathComponent("brindle-\(UUID()).json")
    defer { try? FileManager.default.removeItem(at: url) }
    let file = SessionFile(url: url)
    let first = Fixture.app(signedIn: "tomas", file: file)
    first.setPrefs { $0.startPage = .space }
    first.saveNow()
    let second = AppModel(seed: Fixture.seed, file: file, clock: Fixture.clock, pace: .zero)
    XCTAssertEqual(second.meId, "tomas")
    XCTAssertEqual(second.router.tab, .spaces)
    XCTAssertEqual(second.router.stack(.spaces), [.space("support")])
  }
}
