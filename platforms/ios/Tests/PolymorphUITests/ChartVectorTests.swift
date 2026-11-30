import XCTest

@testable import PolymorphUI

/// The chart engine's numbers as vectors, inputs and what the engine gives for
/// them (`packages/native/src/chart-vectors.ts`, which writes
/// `platforms/android/ui/src/test/fixtures/chart-vectors.json` and holds it to
/// the engine): the iOS port of the engine in `PolymorphUI+Charts.swift` is
/// held to the same file wherever it computes the numbers itself, so the same
/// data gives the same ticks, domains, stacks, bins, steps, radii and words on
/// iOS as on the web and on Android. The times were computed in UTC, so the
/// time scale is read with a UTC calendar here. A checkout without the file
/// skips; `PM_CHART_VECTORS` names another copy.
@MainActor
final class ChartVectorTests: XCTestCase {
  private static let file: URL = {
    if let path = ProcessInfo.processInfo.environment["PM_CHART_VECTORS"] {
      return URL(fileURLWithPath: path)
    }
    return Harness.packageRoot.deletingLastPathComponent()
      .appendingPathComponent("android/ui/src/test/fixtures/chart-vectors.json")
  }()

  private func vectors(_ family: String) throws -> [[String: Any]] {
    guard let data = try? Data(contentsOf: Self.file) else {
      throw XCTSkip("no chart vectors at \(Self.file.path)")
    }
    let root = try XCTUnwrap(JSONSerialization.jsonObject(with: data) as? [String: Any])
    return try XCTUnwrap(root[family] as? [[String: Any]], "no \(family) vectors")
  }

  /// A number as the file writes it: JSON's own, or `"NaN"` and `"Infinity"`.
  private func number(_ value: Any?) -> Double {
    if let number = value as? NSNumber { return number.doubleValue }
    switch value as? String {
    case "Infinity": return .infinity
    case "-Infinity": return -.infinity
    default: return .nan
    }
  }

  private func numbers(_ value: Any?) -> [Double] {
    (value as? [Any] ?? []).map { number($0) }
  }

  private func assertClose(
    _ actual: [Double], _ expected: [Double], _ message: String, line: UInt = #line
  ) {
    XCTAssertEqual(actual.count, expected.count, "\(message): \(actual) against \(expected)", line: line)
    for (a, b) in zip(actual, expected) {
      XCTAssertEqual(a, b, accuracy: max(1e-9, abs(b) * 1e-12), "\(message): \(actual) against \(expected)", line: line)
    }
  }

  private static let utc: Calendar = {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(identifier: "UTC")!
    return calendar
  }()

  func testTicksAndNiceDomainsAreD3s() throws {
    for vector in try vectors("ticks") {
      let (start, stop, count) = (number(vector["start"]), number(vector["stop"]), number(vector["count"]))
      let label = "\(start)…\(stop) by \(count)"
      // A linear scale's domain, nice'd, and the ticks across it, as `continuousScale` gives them.
      let nice = PMChartScale.nice(start, stop, count)
      assertClose([nice.0, nice.1], numbers(vector["nice"]), "nice of \(label)")
      assertClose(PMChartScale.ticks(nice.0, nice.1, count), numbers(vector["ticks"]), "ticks of \(label)")
    }
  }

  func testAValueDomainIsTheEnginesBeforeNice() throws {
    for vector in try vectors("valueDomain") {
      let values = numbers(vector["values"])
      let extent = PMChartScale.extent(values, zero: vector["mode"] as? String == "zero")
      assertClose([extent.0, extent.1], numbers(vector["domain"]), "domain of \(values)")
    }
  }

  func testATimeAxisNicesAndTicksOnTheLocalCalendarAsD3Does() throws {
    for vector in try vectors("time") {
      let domain = numbers(vector["domain"])
      let axis = PMChartTimeAxis(
        extent: (domain[0], domain[1]), count: number(vector["count"]), calendar: Self.utc)
      let label = "\(domain) by \(number(vector["count"]))"
      assertClose(
        [axis.lower, axis.upper].map { ($0.timeIntervalSince1970 * 1000).rounded() },
        numbers(vector["nice"]), "nice of \(label)")
      assertClose(
        axis.ticks.map { ($0.timeIntervalSince1970 * 1000).rounded() }, numbers(vector["ticks"]),
        "ticks of \(label)")
      XCTAssertEqual(axis.step * 1000, number(vector["step"]), accuracy: 1, "step of \(label)")
    }
  }

  func testLabelsThinAtAnEvenStrideKeepingTheEnds() throws {
    for vector in try vectors("thin") {
      let count = Int(number(vector["count"]))
      let capacity = Int(number(vector["max"]))
      XCTAssertEqual(
        PMChartThinning.kept(count, capacity: capacity), numbers(vector["kept"]).map { Int($0) },
        "\(count) labels, \(capacity) fit")
    }
  }

  func testStacksAreD3sOffsets() throws {
    for vector in try vectors("stack") {
      let rows: [PMChartRow] = (vector["rows"] as? [[String: Any]] ?? []).map { row in
        row.mapValues { cell -> PMChartValue? in
          switch cell {
          case let text as String: return .text(text)
          case let number as NSNumber: return .number(number.doubleValue)
          default: return nil
          }
        }
      }
      let keys = vector["keys"] as? [String] ?? []
      let mode: PMChartStack.Mode =
        switch vector["mode"] as? String {
        case "percent": .percent
        case "diverging": .diverging
        default: .stacked
        }
      let layers = PMChartStack.segments(rows, keys, mode)
      let expected = vector["layers"] as? [[[Any]]] ?? []
      XCTAssertEqual(layers.count, expected.count, "\(keys) \(mode)")
      for (layer, want) in zip(layers, expected) {
        for (segment, cell) in zip(layer, want) {
          XCTAssertEqual(segment.from, number(cell[0]), accuracy: 1e-12, "\(keys) \(mode)")
          XCTAssertEqual(segment.to, number(cell[1]), accuracy: 1e-12, "\(keys) \(mode)")
          XCTAssertEqual(segment.present, cell[2] as? Bool, "\(keys) \(mode)")
        }
      }
    }
  }

  func testASampleBinsAsD3Bins() throws {
    for vector in try vectors("bins") {
      let sample = numbers(vector["sample"])
      let target = vector["bins"].flatMap { $0 is NSNull ? nil : number($0) }
      let bins = PMChartScale.bins(sample, target: target)
      let expected = vector["result"] as? [[Any]] ?? []
      XCTAssertEqual(bins.count, expected.count, "bins of \(sample)")
      for (bin, want) in zip(bins, expected) {
        XCTAssertEqual(bin.from, number(want[0]), accuracy: 1e-12, "bins of \(sample)")
        XCTAssertEqual(bin.to, number(want[1]), accuracy: 1e-12, "bins of \(sample)")
        XCTAssertEqual(Double(bin.count), number(want[2]), "bins of \(sample)")
      }
    }
  }

  func testAHeatmapQuantisesAsTheEngineDoes() throws {
    for vector in try vectors("binOf") {
      let extent = numbers(vector["extent"])
      XCTAssertEqual(
        PMChartScale.bin(
          number(vector["value"]), extent[0], extent[1], count: Int(number(vector["count"]))),
        Int(number(vector["bin"])), "\(vector)")
    }
    for vector in try vectors("signedBinOf") {
      XCTAssertEqual(
        PMChartScale.signedBin(number(vector["value"]), amplitude: number(vector["amplitude"])),
        Int(number(vector["arm"])), "\(vector)")
    }
  }

  func testABubblesRadiusRunsWithTheSquareRoot() throws {
    for vector in try vectors("sqrt") {
      let extent = numbers(vector["extent"])
      let range = numbers(vector["range"])
      for pair in vector["values"] as? [[Any]] ?? [] {
        let radius = PMChartScale.sqrtRadius(
          number(pair[0]), extent: (extent[0], extent[1]),
          range: (CGFloat(range[0]), CGFloat(range[1])))
        XCTAssertEqual(Double(radius), number(pair[1]), accuracy: 1e-9, "\(pair[0]) over \(extent)")
      }
    }
  }

  /// A RadarChart's outer radius is the engine's: the largest that keeps every axis name inside
  /// the plot (`radar-chart.md`, Recipe).
  func testARadarsRadiusLeavesItsAxisNamesRoomAsTheEngineDoes() throws {
    guard let data = try? Data(contentsOf: Self.file) else {
      throw XCTSkip("no chart vectors at \(Self.file.path)")
    }
    let root = try XCTUnwrap(JSONSerialization.jsonObject(with: data) as? [String: Any])
    let models = try XCTUnwrap(root["models"] as? [String: Any], "no model vectors")
    let radars = try XCTUnwrap(models["radar"] as? [[String: Any]], "no radar vectors")
    XCTAssertFalse(radars.isEmpty)
    for vector in radars {
      let input = try XCTUnwrap(vector["input"] as? [String: Any])
      let box = try XCTUnwrap(input["box"] as? [String: Any])
      let names = (input["axes"] as? [[String: Any]] ?? []).compactMap { $0["label"] as? String }
      let plot = try XCTUnwrap(vector["plot"] as? [String: Any])
      let radius = PMRadarRadius.of(
        CGSize(width: number(box["width"]), height: number(box["height"])), names: names)
      XCTAssertEqual(Double(radius), number(plot["radius"]), accuracy: 1e-9, "\(names)")
    }
  }

  func testAFigureIsWrittenAsTheWebWritesIt() throws {
    for vector in try vectors("numbers") {
      let format = (vector["format"] as? [String: Any]).map { format in
        PMValueFormat(
          style: (format["style"] as? String).flatMap(PMValueFormatStyle.init(rawValue:)),
          currency: format["currency"] as? String,
          currencyDisplay: (format["currencyDisplay"] as? String)
            .flatMap(PMValueFormatCurrencyDisplay.init(rawValue:)),
          maximumFractionDigits: format["maximumFractionDigits"].map { number($0) })
      }
      XCTAssertEqual(
        PMChartText.number(
          number(vector["value"]), format,
          Locale(identifier: (vector["locale"] as? String) ?? "en-US")),
        vector["text"] as? String, "\(vector)")
    }
  }

  func testADateIsWrittenAtItsGranularity() throws {
    let text = PMChartText(locale: Locale(identifier: "en_US"), messages: PMSpecDefault.chartMessages)
    for vector in try vectors("dates") {
      let date = try XCTUnwrap(PMChartTime.parse(vector["iso"] as? String ?? ""))
      let granularity = try XCTUnwrap(
        (vector["granularity"] as? String).flatMap(PMDateGranularity.init(rawValue:)))
      XCTAssertEqual(text.date(date, granularity), vector["text"] as? String, "\(vector)")
    }
  }
}
