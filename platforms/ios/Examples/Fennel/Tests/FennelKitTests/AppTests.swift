// The app around the store: launch options, the router, setup's way out and
// back, Starter's allowance and the tour.

import XCTest

@testable import FennelKit

@MainActor
final class AppTests: XCTestCase {
  func testEveryLaunchScreenOpens() {
    for screen in LaunchOptions.screens {
      let app = AppModel(store: Fixture.store())
      LaunchOptions(screen: screen).apply(to: app)
      if LaunchOptions.entry.contains(screen) {
        XCTAssertFalse(app.store.signedIn, screen)
      } else {
        XCTAssertTrue(app.store.signedIn, screen)
      }
    }
  }

  func testANewAccountGoesThroughSetup() {
    let app = AppModel(store: Fixture.store())
    let code = app.store.signUp(
      name: "Ana", email: "ana@x.example", password: "Quiet-River-41", wanted: nil)
    _ = app.store.verify(code)
    app.entered()
    XCTAssertTrue(app.inSetup)
    app.finishLater()
    XCTAssertFalse(app.inSetup)
    app.resumeSetup()
    XCTAssertTrue(app.inSetup)
    app.finishSetup(plan: .solo, period: .monthly)
    XCTAssertEqual(app.router.sheet, .checkout(.solo, .monthly, fromSetup: true))
    app.completeSetup()
    XCTAssertEqual(app.store.account?.setup.finished, true)
    XCTAssertFalse(app.inSetup)
  }

  func testStarterStopsAtFiveInvoicesAMonth() {
    let app = AppModel(store: Fixture.store())
    LaunchOptions(screen: "home", account: "new").apply(to: app)
    let store = app.store
    for _ in 0..<5 {
      store.save(store.draft(clientId: store.client(named: "A").id, lines: [], note: ""))
    }
    app.newInvoice()
    XCTAssertNil(app.router.sheet)
    XCTAssertNotNil(app.notice)
  }

  func testTheTourEndsAndIsRemembered() {
    let app = AppModel(store: Fixture.store(signedIn: true))
    app.startTour()
    XCTAssertTrue(app.touring)
    app.endTour(.dismissed)
    XCTAssertEqual(app.store.account?.tour, .skipped)
    app.endTour(.finished)
    XCTAssertEqual(app.store.account?.tour, .finished)
  }

  func testAMissingInvoiceIsNotThere() {
    let app = AppModel(store: Fixture.store())
    LaunchOptions(screen: "missing").apply(to: app)
    XCTAssertEqual(app.router.stack(.invoices), [.invoice("inv-none")])
    XCTAssertNil(app.store.account?.invoice("inv-none"))
  }
}
