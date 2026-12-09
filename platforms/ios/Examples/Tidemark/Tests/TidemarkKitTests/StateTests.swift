// The seeded workspace, every way the state changes, and the file that keeps it
// (`apps/analytics/src/state/state.test.ts`, `stored.test.tsx`).

import XCTest

@testable import TidemarkKit

final class StateTests: XCTestCase {
  private func seeded() -> AppState {
    var state = Seed.seedState(testNow)
    state.accountId = "noor"
    return state
  }

  func testTheSeededWorkspaceIsLivedIn() throws {
    let state = seeded()
    XCTAssertGreaterThan(state.reports.count, 24)
    XCTAssertEqual(7, Set(state.reports.map(\.def.kind)).count)
    XCTAssertEqual(6, state.pins.count)
    XCTAssertGreaterThan(state.segments.count, 4)
    XCTAssertEqual(5, state.annotations.count)
    for pin in state.pins { XCTAssertTrue(state.reports.contains { $0.id == pin.reportId }, pin.reportId) }
    for report in state.reports {
      XCTAssertTrue(report.folderId == nil || state.folders.contains { $0.id == report.folderId }, report.id)
    }
    XCTAssertEqual(Time.isoOfDay(testSeedDay - 150), state.annotations.first { $0.id == "n-launch" }?.date)
    let broken = try XCTUnwrap(state.report("r-broken"))
    XCTAssertTrue(Reports.fault(broken.def)?.contains("pageviews") ?? false)
    for report in state.reports where report.id != "r-broken" { XCTAssertNil(Reports.fault(report.def), report.id) }
  }

  func testEverySeededReportRuns() {
    let state = seeded()
    let context = testContext(segments: state.segments, annotations: state.annotations)
    for report in state.reports where Reports.fault(report.def) == nil {
      let result = Reports.run(report.def, context)
      XCTAssertFalse(result.table.columns.isEmpty, report.id)
    }
  }

  func testADraftBecomesTheReportWhenSaved() throws {
    var state = seeded()
    guard case .trend(var trend) = Reports.blank(.trend, testSeedDay - 1) else { return XCTFail("not a trend") }
    trend.measure = "upgrades"
    let def = ReportDef.trend(trend)
    state = reduce(state, .draft(key: "r-signups", def: def))
    XCTAssertNotEqual(def, try XCTUnwrap(state.report("r-signups")).def)
    state = reduce(state, .updateReport(id: "r-signups", def: def, at: testNow + 5))
    XCTAssertEqual(def, try XCTUnwrap(state.report("r-signups")).def)
    XCTAssertNil(state.drafts["r-signups"])
  }

  func testANewReportIsOwnedByWhoIsSignedIn() {
    var state = seeded()
    state.accountId = "amara"
    let def = Reports.blank(.funnel, testSeedDay - 1)
    state = reduce(state, .draft(key: "new:funnel", def: def))
    state = reduce(
      state,
      .createReport(
        id: "r-900", details: ReportDetails(name: "A funnel", description: "", folderId: nil, tags: ["x"]), def: def,
        from: "new:funnel", at: testNow))
    XCTAssertEqual("r-900", state.reports[0].id)
    XCTAssertEqual("amara", state.reports[0].ownerId)
    XCTAssertNil(state.drafts["new:funnel"])
  }

  func testADeleteTakesThePinAndARestorePutsBothBack() {
    let before = seeded()
    let after = reduce(before, .deleteReports(ids: ["r-signups"]))
    XCTAssertFalse(after.reports.contains { $0.id == "r-signups" })
    XCTAssertFalse(after.pins.contains { $0.reportId == "r-signups" })
    let back = reduce(after, .restore(Restore(reports: before.reports, pins: before.pins)))
    XCTAssertEqual(before.reports, back.reports)
    XCTAssertEqual(before.pins, back.pins)
  }

  func testPinsMoveWithinTheListAndPinOnce() {
    let state = seeded()
    let first = state.pins[0].reportId
    XCTAssertEqual(state, reduce(state, .movePin(reportId: first, by: -1)))
    XCTAssertEqual(first, reduce(state, .movePin(reportId: first, by: 1)).pins[1].reportId)
    XCTAssertEqual(state, reduce(state, .pinReport(reportId: "r-signups")))
    XCTAssertEqual(7, reduce(state, .pinReport(reportId: "r-uses")).pins.count)
  }

  func testASegmentIsSavedOverItsIdOrAdded() {
    let state = seeded()
    var renamed = state.segments[0]
    renamed.name = "Renamed"
    let saved = reduce(state, .saveSegment(renamed))
    XCTAssertEqual(state.segments.count, saved.segments.count)
    XCTAssertEqual("Renamed", saved.segments[0].name)
    var added = state.segments[0]
    added.id = "s-new"
    XCTAssertEqual(state.segments.count + 1, reduce(state, .saveSegment(added)).segments.count)
  }

  func testAResetKeepsWhoIsSignedInAndTheirSettings() {
    var state = seeded()
    state = reduce(state, .setPreferences { preferences in
      var changed = preferences
      changed.currency = .eur
      return changed
    })
    state = reduce(state, .deleteReports(ids: state.reports.map(\.id)))
    state = reduce(state, .reset(at: testNow))
    XCTAssertGreaterThan(state.reports.count, 24)
    XCTAssertEqual("noor", state.accountId)
    XCTAssertEqual(.eur, state.settings.preferences.currency)
  }

  func testFoldersAreNamedByTheirPath() {
    let folders = seeded().folders
    XCTAssertEqual("Product / Feature adoption", folderPath(folders, "f-features"))
    XCTAssertEqual("", folderPath(folders, nil))
    XCTAssertEqual(["f-product", "f-features"], folderWithin(folders, "f-product"))
    XCTAssertEqual(["Board pack", "Growth", "Product", "Revenue"], folderTree(folders).map(\.label))
  }

  func testTheStateFileReadsBackWhatItWrote() {
    var state = seeded()
    state = reduce(state, .draft(key: "new:scatter", def: Reports.blank(.scatter, testSeedDay - 1)))
    state = reduce(state, .setDrill(Drill(label: "Sign-ups · week", accounts: [1, 2, 3])))
    state = reduce(state, .setSettings { settings in
      var changed = settings
      changed.pairing = "terminal/petrol"
      changed.mode = .dark
      changed.density = .compact
      return changed
    })
    XCTAssertEqual(state, StateFile.read(StateFile.write(state)))
    XCTAssertNil(StateFile.read("{\"version\": 2}"))
    XCTAssertNil(StateFile.read("not json"))
  }
}
