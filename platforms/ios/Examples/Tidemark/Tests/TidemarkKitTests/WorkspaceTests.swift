// The store around the state: undo, ids, the file across a launch, and signing out
// (`apps/analytics/src/state/store.tsx`, `stored.test.tsx`).

import XCTest

@testable import TidemarkKit

final class WorkspaceTests: XCTestCase {
  private func engine(_ storage: any Storage = MemoryStorage()) -> TidemarkEngine {
    TidemarkEngine(storage: storage, clock: { testNow })
  }

  func testADeleteWithUndoPutsTheReportAndItsPinBack() throws {
    let store = engine()
    store.start(Start(accountId: "noor"))
    let before = try XCTUnwrap(store.session).state
    XCTAssertTrue(before.isPinned("r-funnel"))
    store.change(
      .deleteReports(ids: ["r-funnel"]), said: "Deleted",
      before: Restore(reports: before.reports, pins: before.pins, drafts: before.drafts))
    XCTAssertNil(store.session?.state.report("r-funnel"))
    XCTAssertEqual(false, store.session?.state.isPinned("r-funnel"))
    store.undo(try XCTUnwrap(store.notice))
    XCTAssertNotNil(store.session?.state.report("r-funnel"))
    XCTAssertEqual(true, store.session?.state.isPinned("r-funnel"))
    XCTAssertNil(store.notice)
  }

  func testEachNewThingGetsAnIdNothingElseHas() throws {
    let store = engine()
    store.start(Start(accountId: "noor"))
    let folder = store.nextId("f")
    store.dispatch(.addFolder(id: folder, name: "Board", parentId: nil))
    let report = store.nextId("r")
    XCTAssertNotEqual(folder.split(separator: "-").last, report.split(separator: "-").last)
    let def = Reports.blank(.trend, try XCTUnwrap(store.session).data.lastDay)
    store.dispatch(
      .createReport(
        id: report, details: ReportDetails(name: "Board trend", description: "", folderId: folder, tags: []), def: def,
        from: "new:trend", at: testNow))
    XCTAssertEqual(folder, store.session?.state.report(report)?.folderId)
    XCTAssertNotEqual(report, store.nextId("r"))
    // Two annotations made one after the other stay two.
    store.dispatch(.saveAnnotation(Annotation(id: store.nextId("n"), date: "2026-11-02", label: "One", kind: .note)))
    store.dispatch(.saveAnnotation(Annotation(id: store.nextId("n"), date: "2026-11-03", label: "Two", kind: .note)))
    let labels = store.session?.state.annotations.map(\.label) ?? []
    XCTAssertTrue(labels.contains("One") && labels.contains("Two"))
  }

  func testTheStateIsWrittenAndReadBackAcrossALaunch() throws {
    let storage = MemoryStorage()
    let first = engine(storage)
    first.start(Start(accountId: "noor", pairing: "slate/teal", mode: .dark))
    first.dispatch(
      .saveAnnotation(Annotation(id: "n-board", date: "2026-11-02", label: "Board meeting", kind: .note)))
    XCTAssertTrue(first.unsaved)
    first.flush()
    XCTAssertFalse(first.unsaved)
    let second = engine(storage)
    second.start()
    let state = try XCTUnwrap(second.session).state
    XCTAssertEqual("noor", state.accountId)
    XCTAssertEqual("slate/teal", state.settings.pairing)
    XCTAssertEqual(.dark, state.settings.mode)
    XCTAssertTrue(state.annotations.contains { $0.id == "n-board" })
    let fresh = engine(storage)
    fresh.start(Start(reset: true))
    XCTAssertEqual(false, fresh.session?.state.annotations.contains { $0.id == "n-board" })
  }

  func testSigningOutForgetsWhoWasSignedInAndTheNotice() {
    let store = engine()
    store.start(Start(accountId: "noor"))
    store.notify("Saved")
    store.signOut()
    XCTAssertNotNil(store.session)
    XCTAssertNil(store.session?.state.accountId)
    XCTAssertNil(store.notice)
  }

  func testAPreparedSessionCanBeBuiltAwayFromTheScreen() async throws {
    let store = engine()
    let session = await Task.detached { store.prepare(Start(accountId: "amara")) }.value
    XCTAssertNil(store.session)
    store.begin(session)
    XCTAssertEqual("amara", store.session?.state.accountId)
    XCTAssertEqual("Amara Okonkwo-Reyes", store.session?.me.name)
    XCTAssertTrue(store.session?.data === store.streams.stream(testSeedDay))
  }
}
