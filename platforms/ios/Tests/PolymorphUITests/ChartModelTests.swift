import SwiftUI
import XCTest

@testable import PolymorphUI

/// What the SwiftUI chart members draw and report, held to the engine's
/// models for the same props (`packages/engine/src/charts/`): BarChart's
/// paint, bounds and selection, DonutChart's shares, Histogram's flat sample,
/// Heatmap's duplicate cells and legend, ScatterChart's bubbles, marks and
/// walk, Treemap's plates, LineChart's end labels and the annotations' labels.
@MainActor
final class ChartModelTests: XCTestCase {
  private let theme = EnvironmentValues().pmTheme
  private let locale = Locale(identifier: "en_US")

  // MARK: BarChart

  private let backlog: [PMChartRow] = [
    ["week": "W31", "delta": 12], ["week": "W32", "delta": -8],
  ]

  func testOneSignedSeriesTakesArmThreeBySignInADivergingStackToo() throws {
    let model = BarModel(
      props: PMBarChartProps(
        data: backlog, series: [PMChartSeries(key: "delta", label: "Backlog change")],
        x: PMChartXAxis(key: "week"), label: "Backlog change", mode: .diverging),
      theme: theme, locale: locale, hidden: [])
    XCTAssertEqual(try XCTUnwrap(model.bar(row: 0, series: 0)).paint, theme.chart.pos3)
    XCTAssertEqual(try XCTUnwrap(model.bar(row: 1, series: 0)).paint, theme.chart.neg3)
  }

  func testAStackBelowZeroKeepsEachDataEndAtItsValue() throws {
    let model = BarModel(
      props: PMBarChartProps(
        data: [["day": "Mon", "a": -3, "b": -2]],
        series: [PMChartSeries(key: "a", label: "A"), PMChartSeries(key: "b", label: "B")],
        x: PMChartXAxis(key: "day"), label: "Below zero", mode: .stacked),
      theme: theme, locale: locale, hidden: [])
    let b = try XCTUnwrap(model.bar(row: 0, series: 1))
    // `from` is the end the surface gap is taken at, nearer zero; `to` the data end.
    XCTAssertEqual([b.from, b.to], [-3, -5])
    XCTAssertFalse(b.positive)
    XCTAssertTrue(b.inner)
    XCTAssertEqual([model.domain.lower, model.domain.upper], [-5, 0])
  }

  func testAZeroSegmentAboveAnotherDrawsNothing() throws {
    let model = BarModel(
      props: PMBarChartProps(
        data: [["day": "Mon", "urgent": 4, "high": 0, "normal": 17]],
        series: ["urgent", "high", "normal"].map { PMChartSeries(key: $0, label: $0) },
        x: PMChartXAxis(key: "day"), label: "Priority", mode: .stacked),
      theme: theme, locale: locale, hidden: [])
    let high = try XCTUnwrap(model.bar(row: 0, series: 1))
    XCTAssertFalse(model.draws(high, pointsPerUnit: nil))
    XCTAssertFalse(model.draws(high, pointsPerUnit: 10))
    let normal = try XCTUnwrap(model.bar(row: 0, series: 2))
    XCTAssertTrue(model.draws(normal, pointsPerUnit: 10))
    // A segment no longer than the gap at this scale draws nothing either.
    XCTAssertFalse(model.draws(normal, pointsPerUnit: 0.1))
  }

  func testAPressOnAWalkedGapReportsNothingAndABandReportsItsFirstSeries() {
    let model = BarModel(
      props: PMBarChartProps(
        data: [["day": "Mon", "opened": 32, "resolved": nil]],
        series: [PMChartSeries(key: "opened", label: "Opened"), PMChartSeries(key: "resolved", label: "Resolved")],
        x: PMChartXAxis(key: "day"), label: "Flow"),
      theme: theme, locale: locale, hidden: [])
    XCTAssertEqual(model.selection(at: PMChartReading(index: 0))?.key, "opened")
    XCTAssertNil(model.selection(at: PMChartReading(index: 0, series: 1, onSeries: true)))
    XCTAssertEqual(model.selection(at: PMChartReading(index: 0, series: 0, onSeries: true))?.key, "opened")
    XCTAssertNil(model.selection(at: PMChartReading(index: 3)))
  }

  func testAPointAnnotationSitsOnlyOnABandTheAxisHas() {
    let model = BarModel(
      props: PMBarChartProps(
        data: [["channel": "Email", "tickets": 214]],
        series: [PMChartSeries(key: "tickets", label: "Tickets")], x: PMChartXAxis(key: "channel"),
        label: "Channels"),
      theme: theme, locale: locale, hidden: [])
    XCTAssertEqual(model.band(of: .text("Email")), "Email")
    XCTAssertNil(model.band(of: .text("Fax")))
  }

  func testBandLabelsThinToTheEstimatedWidthKeepingTheEnds() {
    let bands = (1...10).map { "Agent \($0)" }
    // "Agent 10" estimates at 8 × 12 × 0.6 = 57.6, so 160 points hold two labels a gap apart.
    XCTAssertEqual(
      PMChartAxes.thinned(bands, length: 160, across: true) { $0 }, ["Agent 1", "Agent 10"])
    XCTAssertEqual(PMChartAxes.thinned(bands, length: nil, across: true) { $0 }, bands)
    // Down a horizontal chart each label takes a line box, 18, and a gap.
    XCTAssertEqual(PMChartAxes.thinned(bands, length: 300, across: false) { $0 }.count, 10)
    XCTAssertEqual(PMChartAxes.thinned(bands, length: 90, across: false) { $0 }, ["Agent 1", "Agent 5", "Agent 10"])
  }

  /// A value axis's labels give way where they would collide, every tick
  /// and gridline kept: along the bottom by their estimated widths, the
  /// anchored last label taking its neighbour's place, and up the side where
  /// two labels' centres come nearer than a label's line at the text size.
  func testValueLabelsThatWouldCollideGiveWay() {
    let money = { (value: Double) in "$" + Int(value).formatted(.number.locale(Locale(identifier: "en_US"))) }
    let across = stride(from: 0.0, through: 250_000, by: 50_000).map { $0 }
    let quiet = PMChartAxes.crowded(across, span: 0...250_000, length: 300, label: money)
    XCTAssertFalse(quiet.isEmpty, "six figures of up to eight characters in 300 points all drawn")
    XCTAssertFalse(quiet.contains(0))
    XCTAssertFalse(quiet.contains(across.count - 1))
    XCTAssertTrue(quiet.contains(across.count - 2), "the last two figures are both drawn")
    XCTAssertEqual(PMChartAxes.crowded(across, span: 0...250_000, length: 900, label: money), [])

    let up = stride(from: 0.0, through: 400_000, by: 100_000).map { $0 }
    XCTAssertEqual(PMChartAxes.stacked(up, span: 0...400_000, length: 120, scale: 1), [])
    // At the largest accessibility size a label's line is about 56 points, so every second one is drawn.
    XCTAssertEqual(PMChartAxes.stacked(up, span: 0...400_000, length: 120, scale: 3.1), [1, 3])
    XCTAssertEqual(PMChartAxes.stacked(up, span: 0...400_000, length: nil, scale: 3.1), [])
  }

  /// A horizontal BarChart sets its names in a gutter before the plot, as the
  /// web's y axis does, never inside it where a band's first bar is drawn
  /// over its name: a longer name moves where the bars start.
  func testAHorizontalBarChartsNamesSitBeforeItsBars() throws {
    func start(_ name: String) throws -> Int {
      let chart = PMBarChart(
        props: PMBarChartProps(
          data: [["rep": .text(name), "won": .number(100)], ["rep": .text("B"), "won": .number(40)]],
          series: [PMChartSeries(key: "won", label: "Won")], x: PMChartXAxis(key: "rep"),
          label: "Wins by rep", orientation: .horizontal))
      let renderer = ImageRenderer(content: chart.frame(width: 340).pmTheme(theme))
      renderer.scale = 1
      let image = try XCTUnwrap(renderer.cgImage)
      let data = try XCTUnwrap(image.dataProvider?.data as Data?)
      let row = image.bytesPerRow
      let step = image.bitsPerPixel / 8
      // The longest run of one colour across any row is the first bar; it starts where the bars do.
      var best = (length: 0, start: 0)
      for y in 0..<image.height {
        var x = 0
        while x < image.width {
          let at = y * row + x * step
          let pixel = data[at..<(at + 3)]
          var end = x + 1
          while end < image.width, data[(y * row + end * step)..<(y * row + end * step + 3)] == pixel {
            end += 1
          }
          let isPaper = pixel.allSatisfy { $0 > 235 } || data[at + 3] == 0
          if !isPaper, end - x > best.length { best = (end - x, x) }
          x = end
        }
      }
      return best.start
    }
    let short = try start("A")
    let long = try start("Hannah Abernathy")
    XCTAssertGreaterThan(long, short + 40, "the bars start at \(long) with a long name and \(short) with a short one")
  }

  // MARK: DonutChart

  func testADonutsShareIsWrittenToOneDecimalPlace() {
    let model = DonutModel(
      props: PMDonutChartProps(
        segments: [
          PMDonutSegment(key: "email", label: "Email", value: 214),
          PMDonutSegment(key: "chat", label: "Chat", value: 96),
          PMDonutSegment(key: "phone", label: "Phone", value: 41),
          PMDonutSegment(key: "social", label: "Social", value: 18),
        ],
        label: "Channels"),
      theme: theme, locale: locale)
    XCTAssertEqual((0..<4).map(model.shareText), ["58%", "26%", "11.1%", "4.9%"])
    XCTAssertEqual(model.twin.rows[2], ["Phone", "41", "11.1%"])
    XCTAssertEqual(model.row(2).value, "41 · 11.1%")
  }

  // MARK: Histogram

  func testAFlatSampleIsOneBinAcrossTheWholePlot() {
    let model = HistogramModel(
      props: PMHistogramProps(data: [40, 40, 40], label: "Flat"), theme: theme, locale: locale)
    XCTAssertTrue(model.flat)
    XCTAssertEqual(model.edges, [40])
    XCTAssertEqual(model.xRange, 39.5...40.5)
    XCTAssertEqual(model.bins.map(\.count), [3])
  }

  func testTheEdgeLabelsThinKeepingTheFirstAndTheLast() {
    let model = HistogramModel(
      props: PMHistogramProps(data: (0..<100).map(Double.init), label: "Even", bins: 20),
      theme: theme, locale: locale)
    XCTAssertEqual(model.edges.count, 21)
    let kept = model.edgeTicks(width: 120)
    XCTAssertEqual(kept.first, 0)
    XCTAssertEqual(kept.last, 100)
    XCTAssertLessThan(kept.count, model.edges.count)
    XCTAssertEqual(model.edgeTicks(width: nil), model.edges)
  }

  // MARK: Heatmap

  private func heatmap(_ data: [PMChartRow]) -> HeatmapModel {
    HeatmapModel(
      props: PMHeatmapProps(
        data: data, x: PMChartXAxis(key: "x"), y: PMHeatmapYAxis(key: "y"),
        value: PMHeatmapValue(key: "v"), label: "Grid"),
      theme: theme, locale: locale)
  }

  func testTheFirstRowForACellWins() {
    let model = heatmap([["x": "a", "y": "r", "v": 1], ["x": "a", "y": "r", "v": 9]])
    XCTAssertEqual(model.cell(column: 0, row: 0)?.value, 1)
    let gapFirst = heatmap([["x": "a", "y": "r", "v": nil], ["x": "a", "y": "r", "v": 9]])
    XCTAssertNil(gapFirst.cell(column: 0, row: 0)?.value)
  }

  func testAGridOfGapsShowsNoScale() {
    XCTAssertFalse(heatmap([["x": "a", "y": "r", "v": nil]]).measured)
    XCTAssertTrue(heatmap([["x": "a", "y": "r", "v": 3]]).measured)
  }

  // MARK: ScatterChart

  private func scatter(_ data: [PMChartRow], bubble: Bool = false) -> ScatterModel {
    ScatterModel(
      props: PMScatterChartProps(
        data: data,
        series: [PMChartSeries(key: "y", label: "Y"), PMChartSeries(key: "z", label: "Z")],
        x: PMChartXAxis(key: "x"), label: "Scatter",
        bubble: bubble ? PMScatterBubble(key: "size") : nil),
      theme: theme, locale: locale, hidden: [])
  }

  func testABubbleBelowZeroTakesItsSignedRoot() throws {
    let model = scatter(
      [["x": 1, "y": 1, "size": -4], ["x": 2, "y": 2, "size": 0], ["x": 3, "y": 3, "size": 16]],
      bubble: true)
    XCTAssertEqual(Double(try XCTUnwrap(model.diameter(0))), 8, accuracy: 1e-9)
    XCTAssertEqual(Double(try XCTUnwrap(model.diameter(1))), 2 * (4 + 8.0 / 3), accuracy: 1e-9)
    XCTAssertEqual(Double(try XCTUnwrap(model.diameter(2))), 24, accuracy: 1e-9)
  }

  func testAMarkWithNoSizeIsNotDrawnAndReportsNothing() {
    let model = scatter([["x": 1, "y": 1, "size": nil], ["x": 2, "y": 2, "size": 5]], bubble: true)
    XCTAssertFalse(model.draws(PMChartReading(index: 0)))
    XCTAssertTrue(model.draws(PMChartReading(index: 1)))
    XCTAssertFalse(model.draws(PMChartReading(index: 1, series: 1)))
  }

  func testOneObservationSitsInTheMiddleOfBothAxes() {
    let model = scatter([["x": 5, "y": 4.32]])
    XCTAssertEqual([model.xDomain.lower, model.xDomain.upper], [0, 10])
    XCTAssertEqual([model.yDomain.lower, model.yDomain.upper], [0, 10])
  }

  func testVoiceOversWalkReachesEveryMarkSeriesBySeries() {
    let model = scatter([["x": 1, "y": 1, "z": 2], ["x": 2, "y": 2, "z": 3]])
    var reading: PMChartReading?
    var walked: [PMChartReading] = []
    for _ in 0..<5 {
      reading = model.walk(reading, forward: true)
      walked.append(reading!)
    }
    XCTAssertEqual(walked.map { [$0.series, $0.index] }, [[0, 0], [0, 1], [1, 0], [1, 1], [1, 1]])
    XCTAssertEqual(model.walk(nil, forward: false).map { [$0.series, $0.index] }, [1, 1])
  }

  // MARK: Treemap

  func testATileTakesAPlateWhereTheEnginesFitTestFindsRoom() throws {
    let metrics = TreemapModel(
      props: PMTreemapProps(items: [PMTreemapItem(key: "a", label: "Exports", value: 180)], label: "Storage"),
      theme: theme, locale: locale
    ).metrics(theme)
    XCTAssertEqual(metrics.padding, 4)
    // "Exports" estimates at 50.4; with 4 either side it needs 58.4 of a 64-wide tile's 56.
    let paint = CGRect(x: 0, y: 0, width: 64, height: 60)
    XCTAssertNil(PMTreemapTiling.plate(paint, label: "Exports", value: "180", metrics: metrics))
    let wider = CGRect(x: 0, y: 0, width: 67, height: 60)
    XCTAssertNotNil(PMTreemapTiling.plate(wider, label: "Exports", value: "180", metrics: metrics))
  }

  // MARK: LineChart

  private func line(_ last: (Double, Double), domain: PMChartYAxisDomain? = nil) -> PMRangeModel {
    PMRangeModel(
      line: PMLineChartProps(
        data: [["w": "W1", "a": 10, "b": 50], ["w": "W2", "a": .number(last.0), "b": .number(last.1)]],
        series: [PMChartSeries(key: "a", label: "A"), PMChartSeries(key: "b", label: "B")],
        x: PMChartXAxis(key: "w"), label: "Lines", y: PMChartYAxis(domain: domain)),
      theme: theme, locale: locale, hidden: [])
  }

  func testEndLabelsDropWhenTheirBaselinesComeNearerThanALine() {
    // A domain of 0 to 50 on a plot 200 tall: 4 points apart is 16, under 16.8.
    let near = line((30, 34), domain: .zero)
    XCTAssertEqual([near.domain.lower, near.domain.upper], [0, 50])
    XCTAssertTrue(near.endLabels(height: 200).isEmpty)
    // 6 points apart is 24.
    XCTAssertEqual(line((30, 36), domain: .zero).endLabels(height: 200).map(\.text), ["30", "36"])
  }

  func testAnEndLabelAtTheTopSitsBelowItsEndpoint() throws {
    let model = line((50, 20), domain: .zero)
    let labels = model.endLabels(height: 200)
    XCTAssertEqual(labels.map(\.below), [true, false])
  }

  func testEndLabelsDropWhereOneWouldCoverAnAnnotationsLabel() {
    // On a domain of 0 to 50, 200 tall, the label of 30 has its baseline at 74, at the plot's end.
    let model = line((30, 36), domain: .zero)
    let near = CGRect(x: 200, y: 60, width: 100, height: 16.8)
    XCTAssertTrue(model.endLabels(height: 200, width: 300, clearOf: [near]).isEmpty)
    let far = CGRect(x: 200, y: 150, width: 100, height: 16.8)
    XCTAssertEqual(
      model.endLabels(height: 200, width: 300, clearOf: [far]).map(\.text), ["30", "36"])
  }

  func testALineChartsDataInkIsItsStrokesInThePlotsPoints() {
    // Two bands across 300 centre at 75 and 225; on 0 to 50, 200 tall, 10 is at 160 and 30 at 80.
    let ink = line((30, 36), domain: .zero).dataInk(CGSize(width: 300, height: 200))
    XCTAssertEqual(ink.strokes.first, [CGPoint(x: 75, y: 160), CGPoint(x: 225, y: 80)])
    XCTAssertEqual(ink.curve, .monotone)
  }

  // MARK: Annotations

  /// A labelled line at 25 on a domain of 0 to 50, on a plot 300 by 200: its rule is at 100.
  private func target(_ data: PMChartDataInk) -> PMChartAnnotationLayer {
    PMChartAnnotationLayer(
      annotations: [.line(PMChartLineAnnotation(value: 25, label: "Target"))], theme: theme,
      plot: CGSize(width: 300, height: 200), domain: PMChartDomain(lower: 0, upper: 50, ticks: []),
      data: data)
  }

  func testAnAnnotationsLabelTakesItsFirstPlaceClearOfTheData() throws {
    let open = try XCTUnwrap(target(PMChartDataInk()).placements()[0])
    XCTAssertEqual([open.below, open.leading], [false, false])
    // A mark over the plot's end above the rule moves the label below it.
    let covered = target(PMChartDataInk(boxes: [CGRect(x: 250, y: 70, width: 50, height: 28)]))
    let moved = try XCTUnwrap(covered.placements()[0])
    XCTAssertEqual([moved.below, moved.leading], [true, false])
  }

  func testAnAnnotationWithNoClearPlaceIsReadInsteadOfDrawn() {
    // Two flat strokes, 10 above and 10 below the rule, cover all four places.
    let layer = target(
      PMChartDataInk(strokes: [
        [CGPoint(x: 0, y: 90), CGPoint(x: 300, y: 90)],
        [CGPoint(x: 0, y: 110), CGPoint(x: 300, y: 110)],
      ]))
    XCTAssertNil(layer.placements()[0])
    XCTAssertTrue(layer.drawnLabelBoxes().isEmpty)
    let text = PMChartText(locale: locale, messages: PMSpecDefault.chartMessages)
    let notes = layer.notes(format: nil, text: text)
    XCTAssertEqual(notes.map(\.label), ["Target"])
    XCTAssertEqual(notes.map(\.value), ["25"])
  }
}
