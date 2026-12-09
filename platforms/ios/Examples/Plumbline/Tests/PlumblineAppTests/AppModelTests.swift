// The app's model: Undo, the state file, the failing load and the router.

import XCTest

@testable import PlumblineApp

@MainActor
final class AppModelTests: XCTestCase {
  func testAChangeCanBeUndone() throws {
    let app = Fixture.app()
    let before = app.state
    app.change(.delete(["d-1001"]), said: "Deleted")
    XCTAssertNil(app.state.deal("d-1001"))
    XCTAssertNotNil(try XCTUnwrap(app.flash).undo)
    app.undo()
    XCTAssertEqual(app.state.deals, before.deals)
    XCTAssertEqual(app.state.activities, before.activities)
  }

  func testTheStateIsWrittenAndReadAgain() {
    let file = Fixture.file()
    defer { file.remove() }
    let first = Fixture.app(signedIn: "priya", file: file)
    first.dispatch(.move(["d-1001"], .proposal, today: Fixture.today))
    first.dispatch(.settings { $0.pairing = "journal_umber" })
    first.saveNow()

    let second = Fixture.app(signedIn: nil, file: file)
    XCTAssertEqual(second.state.accountId, "priya")
    XCTAssertEqual(second.state.deal("d-1001")?.stage, .proposal)
    XCTAssertEqual(AppModel.key(second.theme), "journal_umber")
  }

  func testAnUnknownPairingFallsBackToHarborEmber() {
    let app = Fixture.app()
    app.dispatch(.settings { $0.pairing = "nothing_here" })
    XCTAssertEqual(AppModel.key(app.theme), "harbor_ember")
  }

  func testResetBringsTheSeedBackAndSaysSo() {
    let app = Fixture.app()
    app.dispatch(.delete(["d-1001"]))
    app.reset()
    XCTAssertNotNil(app.state.deal("d-1001"))
    XCTAssertEqual(app.state.accountId, "mara")
    XCTAssertEqual(app.flash?.title, Words.SettingsPage.resetDone)
  }

  func testSigningOutForgetsWhereThePersonWas() {
    let app = Fixture.app()
    app.router.open(.deal("d-1001"))
    app.signOut()
    XCTAssertNil(app.state.accountId)
    XCTAssertEqual(app.router.depth(of: .overview), 0)
  }

  func testTheFailingDealsActivityFailsOnceThenLoads() {
    let app = Fixture.app()
    XCTAssertFalse(app.activityLoads(failingDealId))
    XCTAssertTrue(app.activityLoads("d-1001"))
    app.retry(failingDealId)
    XCTAssertTrue(app.activityLoads(failingDealId))
  }

  func testAHeldStateIsShownUntilRetried() {
    let app = Fixture.app()
    app.forced = .failed(message: "")
    XCTAssertEqual(app.shown("overview", .ready), .failed(message: ""))
    app.retry()
    XCTAssertNotEqual(app.shown("overview", .ready), .failed(message: ""))
  }

  func testTheRouterGoesBackToTheTabItLeft() {
    let router = Router()
    router.select(.accounts)
    router.open(.account("a-01"))
    router.open(.deal("d-1001"))
    router.back()
    XCTAssertEqual(router.stack(.accounts), [.account("a-01")])
    router.back()
    XCTAssertEqual(router.tab, .accounts)
    XCTAssertEqual(router.stack(.accounts), [])
  }

  func testADeletedDealsPageClosesOnEveryTab() {
    let router = Router()
    router.open(.deal("d-1001"))
    router.select(.accounts)
    router.open(.account("a-01"))
    router.open(.deal("d-1001"))
    router.close { $0 == .deal("d-1001") }
    XCTAssertEqual(router.stack(.overview), [])
    XCTAssertEqual(router.stack(.accounts), [.account("a-01")])
  }

  func testASearchHitTakesTheSearchsPlace() {
    let router = Router()
    router.open(.search)
    router.replace(with: .deal("d-1001"))
    XCTAssertEqual(router.stack(.overview), [.deal("d-1001")])
  }
}
