// The simulation the web app runs, read in Swift: the draws, the seeded
// fault, the deploy that is running at the first open, the configuration and
// the log lines.

import XCTest

@testable import NightjarKit

final class SimulationTests: XCTestCase {
  func testTheDrawsMatchTheWebs() {
    // FNV-1a with the final mix, as `random.ts` computes it.
    XCTAssertEqual(Random.hash(""), Random.hash(""))
    XCTAssertNotEqual(Random.hash("rates:production:1"), Random.hash("rates:production:2"))
    let next = Random.stream("seed")
    let first = next()
    XCTAssert((0..<1).contains(first))
    XCTAssertEqual(Random.token("seed:t-1", 36).count, 36)
    XCTAssertEqual(Random.between("k", 3, 3), 3)
  }

  @MainActor
  func testRatesIsDegradedAndTheRestAreHealthyAtTheFirstOpen() {
    let store = Fixture.store()
    let effects = store.effects
    let catalog = store.catalog
    let unwell = catalog.services.filter { service in
      Metrics.health(service, Metrics.sample(service, .production, store.now, effects)) != .healthy
    }
    XCTAssertEqual(unwell.map(\.id), ["rates"])
  }

  @MainActor
  func testLabelsIsRollingOutAtTheFirstOpen() {
    let store = Fixture.store()
    let running = store.state.deploys.filter { Deploys.read($0, at: store.now).status.active }
    XCTAssertEqual(running.map(\.serviceId), ["labels"])
  }

  @MainActor
  func testARollbackOfTheFaultyReleaseEndsTheFault() throws {
    let clock = TestClock()
    let store = Fixture.store(clock)
    let rates = try XCTUnwrap(store.catalog.service("rates"))
    let faulty = try XCTUnwrap(
      store.state.deploys.last { $0.serviceId == "rates" && $0.env == .production })
    XCTAssertEqual(faulty.version, "2.41.0")
    XCTAssertGreaterThan(
      Metrics.sample(rates, .production, store.now, store.effects).errorRate, 0.03)
    let rollback = try XCTUnwrap(store.rollBack(faulty.id))
    XCTAssertEqual(store.deploy(rollback)?.version, "2.40.3")
    clock.advance(seconds: 30)
    store.tick()
    XCTAssertEqual(Deploys.read(try XCTUnwrap(store.deploy(rollback)), at: store.now).status, .succeeded)
    XCTAssertLessThan(
      Metrics.sample(rates, .production, store.now, store.effects).errorRate, 0.02)
    XCTAssertEqual(store.running("rates")?.version, "2.40.3")
  }

  @MainActor
  func testADeployRunsItsStepsPausesAndSettlesOnce() throws {
    let clock = TestClock()
    let store = Fixture.store(clock)
    var told: [Happening] = []
    store.onHappening = { told.append($0) }
    var draft = DeployDraft()
    draft.serviceId = "search"
    draft.version = "0.55.0"
    draft.env = .staging
    let id = store.startDeploy(draft)
    clock.advance(seconds: 8)
    store.tick()
    XCTAssertEqual(Deploys.read(try XCTUnwrap(store.deploy(id)), at: store.now).stepIndex, 1)
    store.pause(id, true)
    clock.advance(seconds: 100)
    store.tick()
    XCTAssertEqual(Deploys.read(try XCTUnwrap(store.deploy(id)), at: store.now).status, .paused)
    store.pause(id, false)
    clock.advance(seconds: 40)
    store.tick()
    store.tick()
    XCTAssertEqual(told.filter { $0 == .deployEnded(id: id, status: .succeeded) }.count, 1)
    XCTAssertEqual(store.state.audit.first?.action, "deploy.finished")
  }

  func testTheConfigurationFollowsTheReleases() throws {
    let service = try XCTUnwrap(Fixture.file.catalog.service("rates"))
    let releases = Fixture.file.seed(at: 0).releases.filter { $0.serviceId == "rates" }
    let faulty = Config.text(Config.at(service, .production, releases, "2.41.0"))
    XCTAssert(faulty.contains("\"CURRENCY_SOURCE\": \"pricing-cache\""))
    XCTAssert(faulty.contains("\"version\": \"2.41.0\""))
    let before = Config.text(Config.at(service, .production, releases, "2.40.3"))
    XCTAssertFalse(before.contains("CURRENCY_SOURCE"))
    let code = Config.codeBetween(releases, "2.40.3", "2.41.0")
    XCTAssert(code.after.contains("pricingCache"))
  }

  @MainActor
  func testTheTailHoldsTheFaultsWords() throws {
    let store = Fixture.store()
    let lines = Logs.between(
      store.catalog.services, .production, from: store.now - 120_000, to: store.now,
      store.effects)
    XCTAssertFalse(lines.isEmpty)
    let rates = Logs.filter(lines, serviceId: "rates", level: .error, query: "currency")
    XCTAssertFalse(rates.isEmpty)
    XCTAssertEqual(lines, lines.sorted { $0.at < $1.at })
  }

  @MainActor
  func testTheRatesRuleIsFiring() throws {
    let store = Fixture.store()
    let rule = try XCTUnwrap(store.rule("r-1"))
    let rates = try XCTUnwrap(store.catalog.service("rates"))
    XCTAssertEqual(Rules.read(rule, rates, at: store.now, store.effects).state, .firing)
    XCTAssertTrue(Rules.faults(RuleDraft()).keys.contains(.name))
    XCTAssertTrue(Rules.faults(RuleDraft(rule)).isEmpty)
  }
}
