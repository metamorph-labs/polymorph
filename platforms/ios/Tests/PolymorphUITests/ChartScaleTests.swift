import XCTest

@testable import PolymorphUI

/// The scale arithmetic iOS ports from the chart engine, held to the engine's
/// numbers for the cases the members' fixtures meet (the values are the
/// engine's, from `packages/native/src/chart-vectors.ts`): a flat value
/// domain, a time axis's nice'd domain, its ticks and the granularity its
/// labels take, the tick count a stated granularity asks for, a timestamp
/// with no offset, and the quarter the catalog is handed. `ChartVectorTests`
/// holds the whole of each family where the vector file is present.
@MainActor
final class ChartScaleTests: XCTestCase {
  private static let utc: Calendar = {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(identifier: "UTC")!
    return calendar
  }()

  /// Midnight UTC of an ISO date, in epoch milliseconds, as the vectors write it.
  private func day(_ iso: String) -> Double {
    let parts = iso.split(separator: "-").compactMap { Int($0) }
    let date = Self.utc.date(from: DateComponents(year: parts[0], month: parts[1], day: parts[2]))!
    return date.timeIntervalSince1970 * 1000
  }

  func testAFlatDomainWidensAsTheEngineWidensIt() {
    // `auto` moves both ends by the value, or by 1 at zero, so the value sits in the middle.
    XCTAssertTrue(PMChartScale.extent([40, 40], zero: false) == (0, 80))
    XCTAssertTrue(PMChartScale.extent([0], zero: false) == (-1, 1))
    XCTAssertTrue(PMChartScale.extent([-5, -5], zero: true) == (-5, 0))
    XCTAssertTrue(PMChartScale.extent([0, 0], zero: true) == (0, 1))
    XCTAssertTrue(PMChartScale.extent([.nan, 4, .infinity], zero: true) == (0, 4))
    let one = PMChartScale.value([4.32], zero: false, count: 5)
    XCTAssertEqual([one.lower, one.upper], [0, 10])
    XCTAssertEqual(one.ticks, [0, 2, 4, 6, 8, 10])
  }

  func testNiceKeepsTheDomainUntilTheStepSettles() {
    XCTAssertTrue(PMChartScale.nice(0, 214, 5) == (0, 250))
    XCTAssertTrue(PMChartScale.nice(100, 0, 5) == (100, 0))
    XCTAssertTrue(PMChartScale.nice(0, 100, 0) == (0, 100))
    XCTAssertTrue(PMChartScale.nice(1, 1, 5) == (1, 1))
  }

  func testATimeAxisSpansWholeWeeksFromSunday() {
    // Thirty days of August: weekly ticks, the domain widened to Sundays.
    let axis = PMChartTimeAxis(
      extent: (day("2026-08-01"), day("2026-08-30")), count: 5, calendar: Self.utc)
    XCTAssertEqual(axis.lower.timeIntervalSince1970 * 1000, day("2026-07-26"))
    XCTAssertEqual(axis.upper.timeIntervalSince1970 * 1000, day("2026-08-30"))
    XCTAssertEqual(
      axis.ticks.map { $0.timeIntervalSince1970 * 1000 },
      ["2026-07-26", "2026-08-02", "2026-08-09", "2026-08-16", "2026-08-23", "2026-08-30"].map(day))
    XCTAssertEqual(PMChartTime.granularity(step: axis.step), .week)
  }

  func testATimeAxisOfAQuarterTicksOnTheFirstOfEachMonth() {
    let axis = PMChartTimeAxis(
      extent: (day("2026-01-05"), day("2026-03-30")), count: 5, calendar: Self.utc)
    XCTAssertEqual(
      axis.ticks.map { $0.timeIntervalSince1970 * 1000 },
      ["2026-01-01", "2026-02-01", "2026-03-01", "2026-04-01"].map(day))
    XCTAssertEqual(axis.lower.timeIntervalSince1970 * 1000, day("2026-01-01"))
    XCTAssertEqual(axis.upper.timeIntervalSince1970 * 1000, day("2026-04-01"))
    XCTAssertEqual(PMChartTime.granularity(step: axis.step), .month)
  }

  func testASingleDateIsAMillisecondWide() {
    let date = Date(timeIntervalSince1970: day("2026-08-04") / 1000)
    let extent = PMChartTimeAxis.extent([date, date])
    XCTAssertEqual(extent.1 - extent.0, 1)
  }

  func testAStatedGranularityAsksForATickPerUnit() {
    // Twelve months, January to December: about one tick a month, never fewer than two.
    let year = (day("2026-01-01"), day("2026-12-01"))
    let monthly = PMChartXAxis(key: "month", format: PMValueFormat(style: .date, granularity: .month))
    XCTAssertEqual(PMChartTimeAxis.count(extent: year, x: monthly), 11)
    let set = PMChartXAxis(key: "month", format: PMValueFormat(granularity: .month), ticks: 3)
    XCTAssertEqual(PMChartTimeAxis.count(extent: year, x: set), 3)
    let week = (day("2026-08-03"), day("2026-08-05"))
    let weekly = PMChartXAxis(key: "day", format: PMValueFormat(granularity: .week))
    XCTAssertEqual(PMChartTimeAxis.count(extent: week, x: weekly), 2)
    XCTAssertEqual(PMChartTimeAxis.count(extent: year, x: PMChartXAxis(key: "month")), 5)
  }

  func testARowsLabelTakesTheTickStepsGranularity() {
    // A hundred and thirty days of rows tick monthly, so every row reads as its month.
    let rows: [PMChartRow] = (0..<131).map { index in
      let date = Calendar(identifier: .gregorian).date(
        byAdding: .day, value: index,
        to: Calendar(identifier: .gregorian).date(from: DateComponents(year: 2026, month: 3, day: 1))!)!
      let parts = Calendar(identifier: .gregorian).dateComponents([.year, .month, .day], from: date)
      return ["day": .text(String(format: "%04d-%02d-%02d", parts.year!, parts.month!, parts.day!))]
    }
    let xs = PMChartXValues(
      rows: rows, x: PMChartXAxis(key: "day", scale: .time), kind: .time,
      text: PMChartText(locale: Locale(identifier: "en_US"), messages: PMSpecDefault.chartMessages))
    XCTAssertEqual(xs.granularity, .month)
    XCTAssertEqual(xs.labels[13], "Mar")
  }

  func testATimestampWithNoOffsetIsLocalTime() throws {
    let date = try XCTUnwrap(PMChartTime.parse("2026-07-01T09:30"))
    let parts = Calendar(identifier: .gregorian).dateComponents([.year, .month, .day, .hour, .minute], from: date)
    XCTAssertEqual([parts.year, parts.month, parts.day, parts.hour, parts.minute], [2026, 7, 1, 9, 30])
    XCTAssertNotNil(PMChartTime.parse("2026-07-01T09:30:15.250"))
    XCTAssertNil(PMChartTime.parse("Mon"))
    let rows: [PMChartRow] = [["at": "2026-07-01T09:00"], ["at": "2026-07-01T10:00"]]
    XCTAssertEqual(PMChartXAxis(key: "at").kind(inferredFrom: rows), .time)
  }

  func testTheCatalogIsHandedAWholeQuarter() {
    var messages = PMSpecDefault.chartMessages
    var handed: [Double] = []
    messages.quarter = { quarter in
      handed.append(quarter)
      return "T\(Int(quarter))"
    }
    let text = PMChartText(locale: Locale(identifier: "fr_FR"), messages: messages)
    let august = Calendar(identifier: .gregorian).date(from: DateComponents(year: 2026, month: 8, day: 4))!
    XCTAssertEqual(text.date(august, .quarter), "T3")
    XCTAssertEqual(handed, [3])
  }

  func testATimeAxisDropsATickWhoseLabelRepeatsTheOneBefore() {
    let ticks = [0.0, 0.5, 1, 1.5, 2]
    let format = PMValueFormat(maximumFractionDigits: 0)
    let kept = PMChartAxes.distinct(ticks) { PMChartText.number($0, format, Locale(identifier: "en_US")) }
    XCTAssertEqual(kept, [0, 0.5, 1.5])
  }
}
