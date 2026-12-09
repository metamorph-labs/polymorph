// What each action does to the state.

import XCTest

@testable import PlumblineApp

final class ReducerTests: XCTestCase {
  private let state = Fixture.state()
  private let today = Fixture.today
  private let showcase = "d-1001"

  func testMovingADealRecordsTheStageAndTheDay() throws {
    let next = reduce(state, .move([showcase], .proposal, today: today))
    let deal = try XCTUnwrap(next.deal(showcase))
    XCTAssertEqual(deal.stage, .proposal)
    XCTAssertEqual(deal.history.last, StageChange(stage: .proposal, day: today))
    XCTAssertEqual(deal.stageSince, today)
  }

  func testMovingADealToTheStageItIsInChangesNothing() {
    let next = reduce(state, .move([showcase], .negotiation, today: today))
    XCTAssertEqual(next.deal(showcase), state.deal(showcase))
  }

  func testWinningADealClosesItAtTheFinalValue() throws {
    let next = reduce(state, .win(showcase, value: 190_000, day: today))
    let deal = try XCTUnwrap(next.deal(showcase))
    XCTAssertEqual(deal.stage, .won)
    XCTAssertEqual(deal.value, 190_000)
    XCTAssertEqual(deal.close, today)
    XCTAssertFalse(deal.isOpen)
  }

  func testLosingADealKeepsTheReasonAndLogsTheNote() throws {
    let note = "They chose a cheaper carrier."
    let next = reduce(
      state, .lose(showcase, reason: .price, note: note, day: today, byId: "mara"))
    let deal = try XCTUnwrap(next.deal(showcase))
    XCTAssertEqual(deal.stage, .lost)
    XCTAssertEqual(deal.lostReason, .price)
    XCTAssertTrue(next.activities.contains { $0.dealId == showcase && $0.text == note })
  }

  func testReopeningALostDealClearsTheReason() throws {
    let lost = reduce(state, .lose(showcase, reason: .price, note: "", day: today, byId: "mara"))
    let next = reduce(lost, .move([showcase], .negotiation, today: today))
    let deal = try XCTUnwrap(next.deal(showcase))
    XCTAssertTrue(deal.isOpen)
    XCTAssertNil(deal.lostReason)
  }

  func testDeletingDealsTakesTheirActivityWithThem() {
    let next = reduce(state, .delete([showcase]))
    XCTAssertNil(next.deal(showcase))
    XCTAssertFalse(next.activities.contains { $0.dealId == showcase })
  }

  func testRestoringPutsDeletedDealsBack() {
    let deleted = reduce(state, .delete([showcase]))
    let restored = reduce(deleted, .restore(deals: state.deals, activities: state.activities))
    XCTAssertEqual(restored.deals, state.deals)
    XCTAssertEqual(restored.activities, state.activities)
  }

  func testANewDealTakesTheNextIdAndOpensInItsStage() throws {
    let draft = DealDraft(
      name: "Fjordline Cargo: Yard pilot", accountId: try XCTUnwrap(state.deal(showcase)).accountId,
      ownerId: "tobias", value: 25_000, stage: .qualified, forecast: .pipeline, close: today + 30,
      source: .referral, nextStep: "", nextStepDay: nil)
    let id = state.nextDealId
    let next = reduce(state, .create(draft, today: today))
    let deal = try XCTUnwrap(next.deal(id))
    XCTAssertEqual(deal.stage, .qualified)
    XCTAssertEqual(deal.created, today)
    XCTAssertNotEqual(next.nextDealId, id)
  }

  func testEditingADealKeepsItsHistory() throws {
    let before = try XCTUnwrap(state.deal(showcase))
    let draft = DealDraft(
      name: "Fjordline Cargo: Network rollout, round 1", accountId: before.accountId,
      ownerId: before.ownerId, value: 200_000, stage: before.stage, forecast: .commit,
      close: before.close, source: before.source, nextStep: before.nextStep,
      nextStepDay: before.nextStepDay)
    let next = reduce(state, .edit(showcase, draft, today: today))
    let deal = try XCTUnwrap(next.deal(showcase))
    XCTAssertEqual(deal.name, draft.name)
    XCTAssertEqual(deal.value, 200_000)
    XCTAssertEqual(deal.forecast, .commit)
    XCTAssertEqual(deal.history, before.history)
  }

  func testLoggingAnActivityAddsItToTheDeal() {
    let before = state.activities.filter { $0.dealId == showcase }.count
    let next = reduce(
      state, .log(showcase, kind: .call, text: "Called about the dates.", day: today, byId: "mara"))
    XCTAssertEqual(next.activities.filter { $0.dealId == showcase }.count, before + 1)
  }

  func testTheNextStepIsSavedWithItsDay() {
    let next = reduce(state, .nextStep(showcase, text: "Send the contract", day: today + 2))
    XCTAssertEqual(next.deal(showcase)?.nextStep, "Send the contract")
    XCTAssertEqual(next.deal(showcase)?.nextStepDay, today + 2)
  }

  func testQuotasChangeOnlyTheRepsNamed() {
    let next = reduce(state, .quotas(["tobias": 200_000]))
    XCTAssertEqual(next.person("tobias")?.quota, 200_000)
    XCTAssertEqual(next.person("priya")?.quota, state.person("priya")?.quota)
  }

  func testSigningInAsARepNarrowsThePipelineToTheirDeals() {
    let next = Fixture.state(signedIn: "tobias")
    XCTAssertEqual(next.pipeline.ownerId, "tobias")
    XCTAssertNil(state.pipeline.ownerId)
  }

  func testResetKeepsWhoIsSignedInAndTheSettings() {
    let changed = reduce(
      reduce(state, .delete([showcase])), .settings { $0.pairing = "journal_umber" })
    let next = reduce(changed, .reset(AppState(seed: Fixture.seed, today: today)))
    XCTAssertEqual(next.accountId, "mara")
    XCTAssertEqual(next.settings.pairing, "journal_umber")
    XCTAssertNotNil(next.deal(showcase))
  }
}
