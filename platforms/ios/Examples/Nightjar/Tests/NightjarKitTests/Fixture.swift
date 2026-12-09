// What every test starts from: the bundled `data.json`, read from the
// checkout, resolved against a fixed moment, with a clock the test moves by
// hand, so no test depends on the day or the time it runs at.

import Foundation
import XCTest

@testable import NightjarKit

/// A clock a test moves by hand.
final class TestClock: @unchecked Sendable {
  /// Wednesday 9 December 2026, 14:00 UTC: the moment the seed was written against.
  var now: Double = 1_796_824_800_000

  func advance(seconds: Double) { now += seconds * 1000 }
}

enum Fixture {
  static let file: SeedFile = {
    let url = URL(fileURLWithPath: #filePath)
      .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
      .appendingPathComponent("Resources/data.json")
    do {
      return try SeedFile.decode(Data(contentsOf: url))
    } catch {
      fatalError("data.json does not decode: \(error)")
    }
  }()

  /// A store signed in as Imani, with no waits, on a clock the test moves.
  @MainActor static func store(
    _ clock: TestClock = TestClock(), storage: URL? = nil, signIn: String? = "imani"
  ) -> OpsStore {
    let store = OpsStore(file: file, clock: { clock.now }, storage: storage)
    store.loadSeconds = 0
    if let signIn { store.signIn(signIn) }
    return store
  }

  static func temporaryFile() -> URL {
    FileManager.default.temporaryDirectory
      .appendingPathComponent("nightjar-\(UUID().uuidString)/state.json")
  }
}
