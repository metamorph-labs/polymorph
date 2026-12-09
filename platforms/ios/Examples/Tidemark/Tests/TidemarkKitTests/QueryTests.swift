// The numbers a query states, and that every way of asking agrees
// (`apps/analytics/src/logic/query.test.ts`).

import XCTest

@testable import TidemarkKit

final class QueryTests: XCTestCase {
  private let data = testData
  private let context = testContext()
  private var year: Scope { Scope(range: DayRange(data.lastDay - 364, data.lastDay)) }

  private func sum(_ values: [Double?]) -> Double { values.reduce(0) { $0 + ($1 ?? 0) } }

  private func near(_ expected: Double, _ actual: Double?, line: UInt = #line) {
    guard let actual else { return XCTFail("expected \(expected), got nil", line: line) }
    XCTAssertLessThan(abs(expected - actual), 1e-6, "expected \(expected), got \(actual)", line: line)
  }

  private func scoped(_ range: DayRange, segmentId: String? = nil, filters: [Filter] = []) -> Scope {
    Scope(range: range, filters: filters, segmentId: segmentId)
  }

  func testTheStreamIsTheSameForTheSameSeedDayAndQuick() {
    let started = DispatchTime.now()
    let again = generate(seedDay: testSeedDay)
    let seconds = secondsSince(started)
    XCTAssertEqual(data.events.count, again.events.count)
    XCTAssertEqual(data.accounts.last, again.accounts.last)
    XCTAssertLessThan(seconds, 2, "the stream took \(seconds) s")
  }

  func testTheStreamCoversTwoYearsWithTensOfThousandsOfEvents() {
    XCTAssertEqual(730, data.lastDay - data.firstDay + 1)
    XCTAssertGreaterThan(data.events.count, 40_000)
    XCTAssertGreaterThan(data.accounts.count, 2_000)
    XCTAssertEqual(data.accounts.count, Set(data.accounts.map(\.name)).count)
  }

  func testTheLaunchTriplesSignUpsAndTheOutageLosesCustomers() throws {
    let launch = scoped(DayRange(data.launchDay, data.launchDay + 4))
    let before = scoped(DayRange(data.launchDay - 7, data.launchDay - 3))
    XCTAssertGreaterThan(
      try XCTUnwrap(Query.total(context, .signups, launch)), try XCTUnwrap(Query.total(context, .signups, before)) * 2)
    let outage = scoped(DayRange(data.outageDay, data.outageDay + 6))
    let earlier = scoped(Time.previousRange(outage.range))
    XCTAssertGreaterThan(
      try XCTUnwrap(Query.total(context, .churned, outage)), try XCTUnwrap(Query.total(context, .churned, earlier)) * 2)
    XCTAssertLessThan(try XCTUnwrap(Query.total(context, .netMrr, outage)), 0)
  }

  func testABreakdownAndTheBucketsOfATrendAddUpToTheTotal() {
    for dim in [Dim.plan, .country, .channel, .device] {
      XCTAssertEqual(
        Query.total(context, .signups, year), sum(Query.breakdown(context, .signups, dim, year).map(\.value)),
        dim.rawValue)
    }
    for grain in Grain.allCases {
      let result = Query.series(context, year, .featureUses, grain, nil)
      XCTAssertEqual(Query.total(context, .featureUses, year), sum(result.groups[0].values), grain.rawValue)
    }
  }

  func testTheGroupsPastTheSixthFoldIntoOne() {
    let result = Query.series(context, year, .signups, .month, .country)
    XCTAssertEqual(7, result.groups.count)
    XCTAssertEqual(Query.other, result.groups.last?.key)
    XCTAssertEqual(result.total, sum(result.groups.map(\.total)))
  }

  func testAnActiveAccountCountsOnceInAPeriod() throws {
    let days = Query.series(context, year, .activeAccounts, .day, nil)
    XCTAssertGreaterThan(sum(days.groups[0].values), try XCTUnwrap(days.total))
    XCTAssertEqual(days.total, Double(Query.accountsBehind(context, .activeAccounts, year).count))
  }

  func testARateOverNothingHasNoValue() {
    let nobody = scoped(year.range, filters: [Filter(dim: .feature, values: ["api"])])
    XCTAssertEqual(0.0, Query.total(context, .signups, nobody))
    XCTAssertNil(Query.total(context, .activationRate, nobody))
  }

  func testRevenueEndsAtWhatTheAccountsPayToday() {
    let today = Double(data.accounts.reduce(0) { $0 + $1.mrr }) / 100
    near(today, Query.total(context, .mrr, year))
    near(today, Query.total(context, .netMrr, scoped(DayRange(data.firstDay, data.lastDay))))
    let month = Query.series(context, scoped(DayRange(data.lastDay - 29, data.lastDay)), .mrr, .day, nil)
    near(today, month.groups[0].values.last ?? nil)
    for part in Query.breakdown(context, .mrr, .plan, year) {
      let index = Catalog.plans.firstIndex { $0.key == part.key }
      let paid = data.accounts.filter { $0.plan == index && !$0.churned }.reduce(0) { $0 + $1.mrr }
      near(Double(paid) / 100, part.value)
    }
  }

  func testTheZoneAndTheWeekStartMoveTheBuckets() {
    let day = scoped(DayRange(data.lastDay - 6, data.lastDay - 6))
    let tokyo = testContext(workspace: WorkspaceClock(weekStart: .monday, zoneOffset: 540))
    XCTAssertNotEqual(Query.total(context, .featureUses, day), Query.total(tokyo, .featureUses, day))
    let range = scoped(DayRange(data.lastDay - 27, data.lastDay))
    let monday = Query.series(context, range, .signups, .week, nil)
    let sunday = Query.series(
      testContext(workspace: WorkspaceClock(weekStart: .sunday, zoneOffset: 0)), range, .signups, .week, nil)
    XCTAssertEqual(monday.buckets[0] - 1, sunday.buckets[0])
    XCTAssertEqual(sum(monday.groups[0].values), sum(sunday.groups[0].values))
  }

  func testASegmentIsTheSameAsAFilterAndAsAList() {
    let large = Segment(
      id: "s-large", name: "Large teams", description: "", match: .all,
      rules: [Rule(field: .seats, op: .atLeast, value: "20"), Rule(field: .plan, op: .isNot, value: "free")])
    let members = Query.accountsMatching(data, .all, large.rules)
    XCTAssertGreaterThan(members.count, 0)
    for index in members.indexes {
      XCTAssertTrue(data.accounts[index].seats >= 20 && data.accounts[index].plan > 0)
    }
    XCTAssertGreaterThan(Query.accountsMatching(data, .any, large.rules).count, members.count)
    let with = testContext(segments: [large])
    let scope = scoped(year.range, segmentId: "s-large")
    XCTAssertEqual(
      members.count, Query.accountsIn(with, scoped(DayRange(data.firstDay, data.lastDay), segmentId: "s-large")).count)
    XCTAssertEqual(Query.total(with, .signups, scope), Double(Query.accountsBehind(with, .signups, scope).count))
    XCTAssertEqual(0.0, Query.total(context, .signups, scoped(year.range, segmentId: "s-gone")))
  }

  func testOneAccountHasNoUseInARangeItDidNothingIn() throws {
    let account = try XCTUnwrap(data.accounts.last)
    let first = DayRange(data.firstDay, data.firstDay)
    XCTAssertNil(Query.metricOf(context, .uses, account, first))
    XCTAssertEqual(Double(account.seats), Query.metricOf(context, .seats, account, first))
    let never = try XCTUnwrap(data.accounts.first { $0.activatedMinute == nil })
    XCTAssertNil(Query.metricOf(context, .daysToActivate, never, year.range))
  }
}
