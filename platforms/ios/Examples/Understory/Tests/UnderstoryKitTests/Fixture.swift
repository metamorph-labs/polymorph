// The seed the app bundles, read from the repository against a fixed moment,
// and a store built from it that plays a reply at once and keeps no file
// unless a test gives it one.

import Foundation
import XCTest

@testable import UnderstoryKit

enum Fixture {
  /// The moment the seed was written against.
  static let now: Date = {
    guard let now = Codec.instant("2026-12-09T12:00:00Z") else {
      fatalError("The fixed moment does not read.")
    }
    return now
  }()

  /// `Resources/data.json`, beside this package.
  static let seedURL = URL(fileURLWithPath: #filePath)
    .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
    .appendingPathComponent("Resources/data.json")

  static let seedText: String = {
    guard let text = try? String(contentsOf: seedURL, encoding: .utf8) else {
      fatalError("No seed at \(seedURL.path)")
    }
    return text
  }()

  static let seed: Seed = {
    do {
      return try Seeds.read(from: seedURL, now: now)
    } catch {
      fatalError("The seed at \(seedURL.path) does not read: \(error)")
    }
  }()

  /// A store on the fixed moment, at pace 0, with Imani signed in.
  @MainActor
  static func store(_ storage: (any Storage)? = nil) -> Store {
    let store = Store(seed: seed, storage: storage, clock: { now }, pace: 0)
    store.signIn("imani")
    return store
  }
}

/// A state file held in memory.
final class MemoryStorage: Storage {
  var data: Data?

  func read() -> Data? { data }

  func write(_ data: Data) {
    self.data = data
  }
}

extension Store {
  func conversation(_ id: String) -> Conversation {
    guard let conversation = state.workspace.conversation(id) else {
      fatalError("No conversation \(id)")
    }
    return conversation
  }

  func lastReply(_ id: String) -> Message {
    guard let last = Tree.thread(conversation(id)).last else {
      fatalError("Conversation \(id) has no messages")
    }
    return last
  }

  /// Lets the replies play, a turn of the main actor at a time, until `done` holds, as a test
  /// that acts part way through a reply needs.
  func until(_ done: (Store) -> Bool, file: StaticString = #filePath, line: UInt = #line) async {
    for _ in 0..<100_000 {
      if done(self) { return }
      await Task.yield()
    }
    XCTFail("The store never reached the state the test waits for.", file: file, line: line)
  }
}
