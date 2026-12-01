import XCTest

@testable import PolymorphUI

/// The bridge between a page's plain `onRefresh` and `refreshing` and SwiftUI's
/// asynchronous refresh action (`PMPageRefreshBridge`, `list-page.md`,
/// Refreshing): a pull asks the app once, and returns once the refresh it
/// asked for has ended, or at once when none began. The page draws the app's
/// `refreshing` into `update`, which a test calls in its place. Each pull that
/// should return before its `start` is given thirty seconds of it, so a pull
/// that waits for the limit fails on its time instead of passing late.
@MainActor
final class PageRefreshBridgeTests: XCTestCase {
  /// What a pull did.
  @MainActor
  private final class Record {
    var asked = 0
    var ended = false
  }

  private static let long: Duration = .seconds(30)
  private static let soon: Duration = .seconds(5)

  /// A moment in which the pull's tasks run.
  private func moment() async throws {
    try await Task.sleep(for: .milliseconds(100))
  }

  func testAPullWaitsUntilTheRefreshItAskedForHasEnded() async throws {
    let bridge = PMPageRefreshBridge()
    let record = Record()
    let pull = Task {
      await bridge.pull({ record.asked += 1 }, start: Self.long)
      record.ended = true
    }
    try await moment()
    // The app set `refreshing` in `onRefresh`; the page draws it after.
    bridge.update(true)
    try await moment()
    XCTAssertEqual(record.asked, 1)
    XCTAssertFalse(record.ended, "the pull ended while the refresh ran")
    bridge.update(false)
    await pull.value
    XCTAssertTrue(record.ended)
  }

  func testAPullThatSeesNoRefreshBeginEndsAfterItsStart() async {
    let bridge = PMPageRefreshBridge()
    let record = Record()
    let clock = ContinuousClock()
    let began = clock.now
    await bridge.pull({ record.asked += 1 }, start: .milliseconds(50))
    XCTAssertEqual(record.asked, 1)
    XCTAssertLessThan(clock.now - began, Self.soon, "a refresh that never ran held the spinner")
  }

  func testARefreshThatBeganAndEndedBeforeThePullLookedEndsIt() async {
    let bridge = PMPageRefreshBridge()
    let clock = ContinuousClock()
    let began = clock.now
    await bridge.pull(
      {
        bridge.update(true)
        bridge.update(false)
      }, start: Self.long)
    XCTAssertLessThan(clock.now - began, Self.soon, "the pull waited for a change that had come")
  }

  func testAPullWhileARefreshRunsAsksForNoSecondAndWaitsForThatOne() async throws {
    let bridge = PMPageRefreshBridge()
    let record = Record()
    bridge.update(true)
    let pull = Task {
      await bridge.pull({ record.asked += 1 }, start: Self.long)
      record.ended = true
    }
    try await moment()
    XCTAssertEqual(record.asked, 0, "a pull asked for a second refresh while one ran")
    XCTAssertFalse(record.ended)
    bridge.update(false)
    await pull.value
    XCTAssertTrue(record.ended)
  }

  func testACancelledPullEnds() async throws {
    let bridge = PMPageRefreshBridge()
    let clock = ContinuousClock()
    let began = clock.now
    // Cancelled while it waits for a refresh to begin.
    let starting = Task { await bridge.pull({}, start: Self.long) }
    try await moment()
    starting.cancel()
    await starting.value
    // Cancelled while it waits for a refresh to end.
    bridge.update(true)
    let running = Task { await bridge.pull({}, start: Self.long) }
    try await moment()
    running.cancel()
    await running.value
    XCTAssertLessThan(clock.now - began, Self.soon, "a cancelled pull kept waiting")
  }
}
