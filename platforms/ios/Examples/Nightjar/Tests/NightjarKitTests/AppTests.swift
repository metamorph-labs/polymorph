// The app model above the store: the router, launch options, the load
// states a screen shows, the destinations an audit entry names, the audit
// trail's windows and the theme a pairing key picks.

import PolymorphTokens
import PolymorphUI
import XCTest

@testable import NightjarKit

@MainActor
final class AppTests: XCTestCase {
  private func app(signIn: String? = "imani") -> AppModel {
    AppModel(store: Fixture.store(signIn: signIn))
  }

  func testTheRouterPushesGoesBackAndGoesHome() {
    let app = app()
    app.router.show(.more, [.access])
    app.router.open(.token("t-1"))
    XCTAssertEqual(app.router.stack(.more), [.access, .token("t-1")])
    app.router.replaceTop(with: .token("t-2"))
    XCTAssertEqual(app.router.stack(.more), [.access, .token("t-2")])
    app.router.back()
    XCTAssertEqual(app.router.stack(.more), [.access])
    app.router.sheet = .newToken
    app.router.home()
    XCTAssertEqual(app.router.tab, .overview)
    XCTAssertTrue(app.router.stacks.isEmpty)
    XCTAssertNil(app.router.sheet)
  }

  func testAPageLoadsOnceAndAForcedStateWins() async {
    let app = app()
    XCTAssertEqual(app.shown(.ready, page: "audit"), .loading)
    await app.load("audit")
    XCTAssertEqual(app.shown(.ready, page: "audit"), .ready)
    app.forced = .empty
    XCTAssertEqual(app.shown(.ready, page: "audit"), .empty)
    app.retry()
    XCTAssertEqual(app.shown(.ready, page: "audit"), .ready)
  }

  func testEveryNamedScreenOpensSignedIn() {
    for screen in LaunchOptions.screens {
      let app = app(signIn: nil)
      LaunchOptions(screen: screen).apply(to: app)
      XCTAssertTrue(app.store.signedIn, screen)
      let somewhere = !app.router.stack(app.router.tab).isEmpty || app.router.sheet != nil
      XCTAssertTrue(
        somewhere || ["overview", "services", "deploys", "incidents", "more"].contains(screen),
        "\(screen) opens nothing")
    }
  }

  func testAuditAddressesNameTheirDestinations() {
    let app = app()
    XCTAssertEqual(app.destination("deploys/d-1"), .deploy("d-1"))
    XCTAssertEqual(app.destination("incidents/INC-1"), .incident("INC-1"))
    XCTAssertEqual(app.destination("alerts"), .rules)
    XCTAssertEqual(app.destination("access"), .access)
    XCTAssertNil(app.destination("nowhere"))
    XCTAssertNil(app.destination(""))
  }

  func testTheAuditTrailIsReadAWindowAtATime() {
    let events = Fixture.store().state.audit
    XCTAssertGreaterThan(events.count, 40)
    let head = auditWindow(events, after: nil, before: nil, size: 20)
    XCTAssertEqual(head.events.count, 20)
    XCTAssertNil(head.previous)
    XCTAssertEqual(head.first, 1)
    let next = auditWindow(events, after: head.next, before: nil, size: 20)
    XCTAssertEqual(next.first, 21)
    XCTAssertEqual(next.events.first?.id, events[20].id)
    let back = auditWindow(events, after: nil, before: next.previous, size: 20)
    XCTAssertEqual(back.events.map(\.id), head.events.map(\.id))
  }

  func testAPairingKeyPicksItsTheme() {
    let app = app()
    for theme in PMTheme.catalogue {
      app.store.state.settings.pairing = AppModel.key(theme)
      XCTAssertEqual(AppModel.key(app.theme), AppModel.key(theme))
    }
    app.store.state.settings.pairing = "nothing_here"
    XCTAssertEqual(AppModel.key(app.theme), "terminal_petrol")
  }
}
