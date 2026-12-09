// Holds the Swift engine to the web's (`apps/analytics/src/logic/events.ts`, `query.ts` and
// `reports.ts`). `web-stream.json` is the web's stream on one day, written by `scripts/seed.mjs` as
// one line per record, hashed, with a few numbers and reports run by the web's own modules; the
// same lines and numbers are made here. The times printed are for a Debug build.

import CryptoKit
import XCTest

@testable import TidemarkKit

final class StreamTests: XCTestCase {
  private static let web: [String: JSON] = {
    let url = Bundle.module.url(forResource: "web-stream", withExtension: "json")!
    let text = try! String(contentsOf: url, encoding: .utf8)
    return JSON.parse(text)!.object!
  }()

  private var web: [String: JSON] { Self.web }

  private func hash(_ lines: [String]) -> String {
    SHA256.hash(data: Data(lines.joined(separator: "\n").utf8)).map { String(format: "%02x", $0) }.joined()
  }

  private func accountLine(_ a: Account) -> String {
    [
      a.id, a.name, String(a.country), String(a.channel), String(a.device), String(a.seats), String(a.signupMinute),
      a.activatedMinute.map(String.init) ?? "", String(a.plan), String(a.mrr), String(a.churned),
    ].joined(separator: "|")
  }

  private func eventLine(_ e: Event) -> String {
    [e.t, e.a, e.type, e.plan, e.device, e.feature, e.amount, e.fromPlan, e.prev].map(String.init).joined(separator: "|")
  }

  private let context = testContext(segments: Seed.segments, annotations: Seed.seedState(testNow).annotations)

  func testTheSeedDayIsTheWebs() {
    XCTAssertEqual(web["seedDay"]?.int, testSeedDay)
  }

  func testGenerationTime() {
    let started = DispatchTime.now()
    let data = generate(seedDay: testSeedDay)
    let seconds = secondsSince(started)
    print("Tidemark: generate made \(data.accounts.count) accounts and \(data.events.count) events in \(String(format: "%.3f", seconds)) s")
    XCTAssertEqual(data.events.count, testData.events.count)
  }

  func testTheAccountsAreTheWebs() {
    let accounts = web["accounts"]?.object
    XCTAssertEqual(web["firstAccount"]?.string, accountLine(testData.accounts[0]))
    XCTAssertEqual(accounts?["count"]?.int, testData.accounts.count)
    XCTAssertEqual(accounts?["sha256"]?.string, hash(testData.accounts.map(accountLine)))
  }

  func testTheEventsAreTheWebs() {
    let events = web["events"]?.object
    let lines = (0..<testData.events.count).map { eventLine(testData.events[$0]) }
    XCTAssertEqual(events?["first"]?.array?.compactMap(\.string), Array(lines.prefix(3)))
    XCTAssertEqual(events?["count"]?.int, lines.count)
    XCTAssertEqual(events?["sha256"]?.string, hash(lines))
  }

  private func close(_ expected: Double?, _ actual: Double?, _ what: String, line: UInt = #line) {
    guard let expected, let actual else {
      XCTAssertEqual(expected, actual, what, line: line)
      return
    }
    XCTAssertLessThanOrEqual(
      abs(expected - actual), 1e-6 * max(1, abs(expected)), "\(what): expected \(expected), got \(actual)", line: line)
  }

  func testTheTotalsAndASeriesAreTheWebs() {
    let month = Scope(range: DayRange(testData.lastDay - 29, testData.lastDay))
    close(web["signups30"]?.number, Query.total(context, .signups, month), "signups")
    close(web["mrr30"]?.number, Query.total(context, .mrr, month), "mrr")
    let quarter = Scope(range: DayRange(testData.lastDay - 89, testData.lastDay))
    let series = Query.series(context, quarter, .signups, .week, .channel)
    let groups = web["channelWeeks"]?.array?.compactMap(\.object) ?? []
    XCTAssertEqual(groups.compactMap { $0["key"]?.string }, series.groups.map(\.key))
    for (expected, actual) in zip(groups, series.groups) {
      let values = expected["values"]?.array?.map(\.number) ?? []
      XCTAssertEqual(values, actual.values, actual.key)
    }
  }

  func testTheSegmentsHoldTheWebsAccounts() {
    for entry in web["segmentSizes"]?.array?.compactMap(\.object) ?? [] {
      let id = entry["id"]?.string
      guard let segment = Seed.segments.first(where: { $0.id == id }) else {
        XCTFail("no segment \(id ?? "")")
        continue
      }
      XCTAssertEqual(entry["size"]?.int, Query.accountsMatching(testData, segment.match, segment.rules).count, segment.id)
    }
  }

  func testTheReportsAreTheWebs() throws {
    let state = Seed.seedState(testNow)
    let reports = try XCTUnwrap(web["reports"]?.object)
    XCTAssertEqual(8, reports.count)
    for (id, expected) in reports.sorted(by: { $0.key < $1.key }) {
      let def = try XCTUnwrap(state.report(id)?.def, id)
      let started = DispatchTime.now()
      let result = Reports.run(def, context)
      let seconds = secondsSince(started)
      print("Tidemark: report \(id) ran in \(String(format: "%.1f", seconds * 1000)) ms")
      XCTAssertEqual(expected["empty"]?.bool, result.empty, id)
      let rows = expected["cells"]?.array ?? []
      XCTAssertEqual(rows.count, result.table.rows.count, "\(id) rows")
      for (index, (want, row)) in zip(rows, result.table.rows).enumerated() {
        let cells = result.table.columns.map { row[$0.key] }
        let wanted = want.array ?? []
        XCTAssertEqual(wanted.count, cells.count, "\(id) row \(index) cells")
        for (cell, got) in zip(wanted, cells) {
          switch cell {
          case .null: XCTAssertEqual(CellValue.empty, got, "\(id) row \(index)")
          case .string(let text): XCTAssertEqual(CellValue.text(text), got, "\(id) row \(index)")
          default: close(cell.number, got.number, "\(id) row \(index)")
          }
        }
      }
    }
  }
}
