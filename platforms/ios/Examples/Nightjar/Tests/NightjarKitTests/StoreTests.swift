// The store: changes write the trail, survive a relaunch, and reset.

import XCTest

@testable import NightjarKit

final class StoreTests: XCTestCase {
  @MainActor
  func testEveryChangeIsKeptAcrossALaunch() throws {
    let clock = TestClock()
    let file = Fixture.temporaryFile()
    let store = Fixture.store(clock, storage: file)
    var draft = IncidentDraft()
    draft.title = "Quotes failing"
    draft.serviceIds = ["rates"]
    draft.summary = "Checkout errors since the last deploy"
    let id = store.declare(draft)
    XCTAssertEqual(id, "INC-142")
    store.flush()

    let again = Fixture.store(clock, storage: file, signIn: nil)
    XCTAssertTrue(again.signedIn)
    XCTAssertEqual(again.state.openIncidents.first?.id, "INC-142")
    XCTAssertEqual(again.state.audit.first?.action, "incident.declared")
  }

  @MainActor
  func testAnIncidentIsResolvedAndReopened() {
    let store = Fixture.store()
    var draft = IncidentDraft()
    draft.title = "Slow labels"
    draft.serviceIds = ["labels"]
    draft.summary = "p95 up"
    let id = store.declare(draft)
    store.update(id, status: .identified, text: "Font cache cold")
    store.update(id, status: .resolved, text: "Warm again")
    XCTAssertTrue(store.state.openIncidents.isEmpty)
    store.reopen(id)
    XCTAssertEqual(store.incident(id)?.status, .identified)
    XCTAssertEqual(store.incident(id)?.updates.count, 2)
  }

  @MainActor
  func testARuleIsDeletedAndRestoredInItsPlace() throws {
    let store = Fixture.store()
    let (rule, index) = try XCTUnwrap(store.deleteRule("r-3"))
    XCTAssertNil(store.rule("r-3"))
    store.restoreRule(rule, at: index)
    XCTAssertEqual(store.state.rules[index].id, "r-3")
    XCTAssertEqual(store.state.audit.first?.action, "rule.restored")
  }

  @MainActor
  func testATokenIsCreatedRotatedAndRevoked() throws {
    let clock = TestClock()
    let store = Fixture.store(clock)
    let id = store.createToken(name: "Export", scopes: ["metrics:read"], days: 30)
    let first = try XCTUnwrap(store.token(id))
    XCTAssert(first.secret.hasPrefix(first.prefix))
    clock.advance(seconds: 5)
    store.rotateToken(id)
    XCTAssertNotEqual(store.token(id)?.secret, first.secret)
    let (token, index) = try XCTUnwrap(store.revokeToken(id))
    XCTAssertNil(store.token(id))
    store.restoreToken(token, at: index)
    XCTAssertNotNil(store.token(id))
  }

  @MainActor
  func testPausingFreezesTheClock() {
    let clock = TestClock()
    let store = Fixture.store(clock)
    store.setLive(false)
    let frozen = store.now
    clock.advance(seconds: 60)
    store.tick()
    XCTAssertEqual(store.now, frozen)
    store.setLive(true)
    XCTAssertEqual(store.now, clock.now)
  }

  @MainActor
  func testResetPutsTheSeedBackAndKeepsTheAccount() {
    let store = Fixture.store()
    _ = store.deleteRule("r-1")
    store.state.settings.pairing = "harbor_ember"
    store.reset()
    XCTAssertNotNil(store.rule("r-1"))
    XCTAssertEqual(store.state.accountId, "imani")
    XCTAssertEqual(store.state.settings.pairing, "harbor_ember")
  }
}
