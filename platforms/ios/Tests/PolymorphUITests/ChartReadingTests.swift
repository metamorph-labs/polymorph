import SwiftUI
import XCTest

@testable import PolymorphUI

/// The reading position and the brush on iOS, held to the engine's machines
/// (`packages/engine/src/charts/reading.ts`, `brush.ts`) and to the walks the
/// laws in `packages/conformance/src/chart-reading.ts` state for the web: the
/// first arrow lands on an end, the walk stops at the ends unless it goes
/// around a radar, Home and End reach the ends, BarChart's first Down lands on
/// the first series and its first Up on the last, the walked series stays as
/// the arrows move, and a key that is not the chart's is left to the page.
@MainActor
final class ChartReadingTests: XCTestCase {
  func testTheFirstArrowLandsOnAnEndAndTheWalkStopsThere() {
    XCTAssertEqual(PMChartReading.step(nil, by: 1, count: 4)?.index, 0)
    XCTAssertEqual(PMChartReading.step(nil, by: -1, count: 4)?.index, 3)
    XCTAssertEqual(PMChartReading.step(PMChartReading(index: 3), by: 1, count: 4)?.index, 3)
    XCTAssertEqual(PMChartReading.step(PMChartReading(index: 0), by: -1, count: 4)?.index, 0)
    XCTAssertNil(PMChartReading.step(nil, by: 1, count: 0))
  }

  func testARadarsWalkGoesAroundItsSpokes() {
    XCTAssertEqual(PMChartReading.step(PMChartReading(index: 4), by: 1, count: 5, wraps: true)?.index, 0)
    XCTAssertEqual(PMChartReading.step(PMChartReading(index: 0), by: -1, count: 5, wraps: true)?.index, 4)
    XCTAssertEqual(PMChartReading.step(nil, by: -1, count: 5, wraps: true)?.index, 4)
  }

  func testHomeAndEndReachTheEndsAndKeepTheWalkedSeries() {
    let walked = PMChartReading(index: 2, series: 1, onSeries: true)
    XCTAssertEqual(PMChartReading.end(walked, last: false, count: 5), PMChartReading(index: 0, series: 1, onSeries: true))
    XCTAssertEqual(PMChartReading.end(nil, last: true, count: 5)?.index, 4)
    XCTAssertNil(PMChartReading.end(nil, last: true, count: 0))
  }

  func testABarChartsFirstDownLandsOnTheFirstSeriesAndItsFirstUpOnTheLast() {
    let band = PMChartReading(index: 1)
    XCTAssertEqual(
      PMChartReading.walkSeries(band, by: 1, count: 3, wholeFirst: true),
      PMChartReading(index: 1, series: 0, onSeries: true))
    XCTAssertEqual(
      PMChartReading.walkSeries(band, by: -1, count: 3, wholeFirst: true),
      PMChartReading(index: 1, series: 2, onSeries: true))
    // Then it walks and stops at the ends.
    let first = PMChartReading(index: 1, series: 0, onSeries: true)
    XCTAssertEqual(PMChartReading.walkSeries(first, by: -1, count: 3, wholeFirst: true)?.series, 0)
    XCTAssertEqual(PMChartReading.walkSeries(first, by: 1, count: 3, wholeFirst: true)?.series, 1)
  }

  func testAReadingThatHoldsASeriesWalksFromIt() {
    // A scatter's, a radar's or a heatmap's reading starts on the first series or row.
    XCTAssertEqual(PMChartReading.walkSeries(PMChartReading(index: 2), by: 1, count: 3)?.series, 1)
    XCTAssertEqual(PMChartReading.walkSeries(PMChartReading(index: 2), by: -1, count: 3)?.series, 0)
  }

  func testUpAndDownAreNotTheChartsWithNothingReadOrOneSeries() {
    XCTAssertNil(PMChartReading.walkSeries(nil, by: 1, count: 3, wholeFirst: true))
    XCTAssertNil(PMChartReading.walkSeries(PMChartReading(index: 0), by: 1, count: 1))
  }

  func testTheWalkedSeriesStaysAsTheArrowsMove() {
    let walked = PMChartReading(index: 1, series: 1, onSeries: true)
    XCTAssertEqual(
      PMChartReading.step(walked, by: 1, count: 5), PMChartReading(index: 2, series: 1, onSeries: true))
  }

  func testAKeyIsReadAsTheWebNamesIt() {
    XCTAssertEqual(PMChartKey(key: .home, shift: false), .first)
    XCTAssertEqual(PMChartKey(key: .end, shift: false), .last)
    XCTAssertEqual(PMChartKey(key: .return, shift: false), .enter)
    XCTAssertEqual(PMChartKey(key: .space, shift: false), .activate)
    XCTAssertEqual(PMChartKey(key: .rightArrow, shift: true), .extendNext)
    XCTAssertEqual(PMChartKey(key: .leftArrow, shift: false), .previous)
    XCTAssertNil(PMChartKey(key: "a", shift: false))
  }

  // MARK: LineChart's and AreaChart's walk and brush

  func testUpAndDownAreNotALineChartsKeys() {
    var walk = PMRangeWalk(reading: PMChartReading(index: 2))
    XCTAssertEqual(walk.press(.up, count: 5, brushable: false, selectable: true), .ignored)
    XCTAssertEqual(walk.press(.down, count: 5, brushable: false, selectable: true), .ignored)
    XCTAssertEqual(walk.reading?.index, 2)
  }

  func testEscapeWithNothingReadAndSpaceWithoutOnSelectAreLeftToThePage() {
    var walk = PMRangeWalk()
    XCTAssertEqual(walk.press(.escape, count: 5, brushable: false, selectable: false), .ignored)
    XCTAssertEqual(walk.press(.activate, count: 5, brushable: false, selectable: false), .ignored)
    XCTAssertEqual(walk.press(.enter, count: 5, brushable: false, selectable: false), .ignored)
    XCTAssertEqual(walk.press(.activate, count: 5, brushable: false, selectable: true), .activate)
  }

  func testTheFirstShiftArrowLandsOnAnEndAndExtendsFromTheReading() {
    var walk = PMRangeWalk()
    _ = walk.press(.extendNext, count: 30, brushable: true, selectable: false)
    XCTAssertEqual(walk.brush, PMChartBrush(anchor: 0, edge: 0, rows: 30))
    XCTAssertEqual(walk.reading?.index, 0)

    var back = PMRangeWalk()
    _ = back.press(.extendPrevious, count: 30, brushable: true, selectable: false)
    XCTAssertEqual(back.brush, PMChartBrush(anchor: 29, edge: 29, rows: 30))

    // A Shift+Arrow right after plain arrows extends from where the reader moved.
    var moved = PMRangeWalk(reading: PMChartReading(index: 4))
    _ = moved.press(.extendNext, count: 30, brushable: true, selectable: false)
    _ = moved.press(.extendNext, count: 30, brushable: true, selectable: false)
    _ = moved.press(.next, count: 30, brushable: true, selectable: false)
    _ = moved.press(.extendNext, count: 30, brushable: true, selectable: false)
    XCTAssertEqual(moved.brush, PMChartBrush(anchor: 4, edge: 8, rows: 30))
  }

  func testReturnCommitsARangeOfTwoRowsOnceAndItStays() {
    var walk = PMRangeWalk(reading: PMChartReading(index: 3))
    _ = walk.press(.extendNext, count: 30, brushable: true, selectable: true)
    _ = walk.press(.extendNext, count: 30, brushable: true, selectable: true)
    let committed = PMChartBrush(anchor: 3, edge: 5, committed: true, rows: 30)
    XCTAssertEqual(walk.press(.enter, count: 30, brushable: true, selectable: true), .commit(committed))
    XCTAssertEqual(walk.range(30), committed)
    // Return again is an activation, not a second report.
    XCTAssertEqual(walk.press(.enter, count: 30, brushable: true, selectable: true), .activate)
    // Space never commits.
    var spaced = PMRangeWalk(reading: PMChartReading(index: 3))
    _ = spaced.press(.extendNext, count: 30, brushable: true, selectable: false)
    XCTAssertEqual(spaced.press(.activate, count: 30, brushable: true, selectable: false), .ignored)
    XCTAssertEqual(spaced.range(30)?.committed, false)
  }

  func testARangeOfOneRowIsNotCommitted() {
    var walk = PMRangeWalk()
    _ = walk.press(.extendNext, count: 30, brushable: true, selectable: false)
    XCTAssertEqual(walk.press(.enter, count: 30, brushable: true, selectable: false), .ignored)
  }

  func testEscapeClearsTheRangeFirstThenTheReading() {
    var walk = PMRangeWalk(reading: PMChartReading(index: 3))
    _ = walk.press(.extendNext, count: 30, brushable: true, selectable: false)
    XCTAssertEqual(
      walk.press(.enter, count: 30, brushable: true, selectable: false),
      .commit(PMChartBrush(anchor: 3, edge: 4, committed: true, rows: 30)))
    XCTAssertEqual(walk.press(.escape, count: 30, brushable: true, selectable: false), .moved)
    XCTAssertNil(walk.brush)
    XCTAssertEqual(walk.reading?.index, 4)
    XCTAssertEqual(walk.press(.escape, count: 30, brushable: true, selectable: false), .moved)
    XCTAssertNil(walk.reading)
  }

  func testARangeBuiltOnOtherRowsIsNoRange() {
    var walk = PMRangeWalk()
    walk.brush = PMChartBrush(anchor: 25, edge: 28, committed: true, rows: 30)
    XCTAssertNil(walk.range(10))
    let xs = PMChartXValues(
      rows: (0..<10).map { ["x": .number(Double($0))] }, x: PMChartXAxis(key: "x", scale: .linear),
      kind: .linear,
      text: PMChartText(locale: Locale(identifier: "en_US"), messages: PMSpecDefault.chartMessages))
    XCTAssertNil(xs.range(25, 28, rows: (0..<10).map { ["x": .number(Double($0))] }, key: "x"))
  }

  func testLosingFocusClearsAnOpenRangeAndTheReadingButKeepsACommittedOne() {
    var open = PMRangeWalk(reading: PMChartReading(index: 3))
    _ = open.press(.extendNext, count: 30, brushable: true, selectable: false)
    open.blur(count: 30)
    XCTAssertNil(open.brush)
    XCTAssertNil(open.reading)
    var kept = PMRangeWalk()
    _ = kept.dragged(2, 6, count: 30)
    kept.blur(count: 30)
    XCTAssertEqual(kept.range(30), PMChartBrush(anchor: 2, edge: 6, committed: true, rows: 30))
    var same = PMRangeWalk()
    XCTAssertNil(same.dragged(4, 4, count: 30))
  }
}
