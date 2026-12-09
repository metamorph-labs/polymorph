// The figures every screen reads, held against the records they come from.

import XCTest

@testable import PlumblineApp

final class MetricsTests: XCTestCase {
  private let state = Fixture.state()
  private let today = Fixture.today
  private lazy var quarter = Periods.quarter(of: today, fiscalStart: 0)

  func testTheHeadlineCountsWhatClosedInTheRange() {
    let headline = Metrics.headline(state.deals, quarter)
    let won = state.deals.filter { $0.stage == .won && quarter.contains($0.close) }
    XCTAssertEqual(headline.won, won.count)
    XCTAssertEqual(headline.revenue, won.reduce(0) { $0 + $1.value }, accuracy: 0.01)
    XCTAssertTrue((0...1).contains(headline.winRate ?? -1))
  }

  func testTheForecastCategoriesAddUpToEveryDealClosingInTheQuarter() {
    let totals = Metrics.forecastTotals(state.deals, quarter)
    let closing = state.deals.filter { quarter.contains($0.close) && $0.stage != .lost }
    XCTAssertEqual(
      totals.closed + totals.commit + totals.best + totals.pipeline,
      closing.reduce(0) { $0 + $1.value }, accuracy: 0.01)
  }

  func testTheMonthsOfTheForecastAddUpToTheQuarter() {
    let totals = Metrics.forecastTotals(state.deals, quarter)
    let months = Metrics.forecastByMonth(state.deals, quarter)
    XCTAssertEqual(months.count, 3)
    XCTAssertEqual(months.reduce(0) { $0 + $1.1.commit }, totals.commit, accuracy: 0.01)
  }

  func testTheStagesHoldEveryOpenDeal() {
    let open = state.deals.filter(\.isOpen)
    let stages = Metrics.byStage(open)
    XCTAssertEqual(stages.reduce(0) { $0 + $1.count }, open.count)
    XCTAssertEqual(stages.reduce(0) { $0 + $1.value }, open.reduce(0) { $0 + $1.value }, accuracy: 0.01)
  }

  func testTheFunnelNarrowsAtEveryStep() {
    let steps = Metrics.conversion(state.deals, Periods.year(of: today, fiscalStart: 0))
    XCTAssertEqual(steps, steps.sorted(by: >))
  }

  func testADealPastItsCloseDateNeedsAttention() {
    let found = Metrics.attention(state.deals, state.activities, today: today, stalledDays: 14)
    let overdue = state.deals.filter { $0.isOpen && $0.close < today }
    XCTAssertFalse(overdue.isEmpty)
    for deal in overdue { XCTAssertTrue(found.contains { $0.deal.id == deal.id }, deal.id) }
  }

  func testEveryRepHasARowAndTheRowsAddUpToTheTeam() {
    let rows = Metrics.repRows(state.deals, reps: state.reps, quarter)
    XCTAssertEqual(rows.count, state.reps.count)
    XCTAssertEqual(
      rows.reduce(0) { $0 + $1.revenue }, Metrics.headline(state.deals, quarter).revenue,
      accuracy: 0.01)
  }

  func testAFiscalYearFromAprilPutsDecemberInTheThirdQuarter() {
    let fiscal = Periods.quarter(of: today, fiscalStart: 3)
    let named = Periods.name(of: fiscal, fiscalStart: 3)
    XCTAssertEqual(named.quarter, 3)
    XCTAssertEqual(named.year, 2027)
    XCTAssertEqual(isoDay(fiscal.start), "2026-10-01")
  }

  func testTheOpenPipelineHistoryEndsWithWhatIsOpenToday() {
    let history = Metrics.pipelineHistory(state.deals, today: today, weeks: 12)
    XCTAssertEqual(history.count, 12)
    XCTAssertEqual(history.last?.0, today)
    let open = state.deals.filter(\.isOpen).reduce(0) { $0 + $1.value }
    XCTAssertEqual(history.last?.1.values.reduce(0, +) ?? 0, open, accuracy: 0.01)
  }

  func testTheMoneyIsWrittenInUSDollars() {
    XCTAssertEqual(Format.money(184_000), "$184,000")
    XCTAssertEqual(Format.short(1_250_000), "$1.3M")
  }
}
