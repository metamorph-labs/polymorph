// Which screens have loaded. Nothing is fetched: a short wait stands in for a
// request, so each data screen draws its loading state on its first visit in a
// launch. One seeded source fails its first read, so the failed state and its
// retry can be seen. A hold keeps every data screen in one state.

import Foundation
import Observation

/// A state every data screen is held in.
public enum Hold: String, CaseIterable, Hashable, Sendable {
  case loading, empty, failed
}

public enum Load: Hashable, Sendable {
  case loading, ready, failed
}

public struct LoadsState: Hashable, Sendable {
  public var hold: Hold?
  public var loaded: Set<String>
  public var failed: Set<String>
  /// The keys that failed once and were retried, which load from then on.
  public var retried: Set<String>

  public init(
    hold: Hold? = nil, loaded: Set<String> = [], failed: Set<String> = [], retried: Set<String> = []
  ) {
    self.hold = hold
    self.loaded = loaded
    self.failed = failed
    self.retried = retried
  }
}

@MainActor
@Observable
public final class LoadsStore {
  public private(set) var state = LoadsState()

  /// How long a first load takes, in milliseconds. A test passes 0.
  private let loadMillis: Int

  public init(loadMillis: Int = 500) {
    self.loadMillis = loadMillis
  }

  public func hold(_ hold: Hold?) {
    state.hold = hold
  }

  /// A screen's first load. It fails under a hold on failure, and the first time for a key that
  /// `fails` names, until the retry.
  public func load(_ key: String, fails: Bool = false) async {
    if state.loaded.contains(key) || state.failed.contains(key) { return }
    if loadMillis > 0 {
      do {
        try await Task.sleep(nanoseconds: UInt64(loadMillis) * 1_000_000)
      } catch {
        return
      }
    }
    if state.hold == .failed || (fails && !state.retried.contains(key)) {
      state.failed.insert(key)
    } else {
      state.loaded.insert(key)
    }
  }

  /// Lets a failed screen load again. It ends a hold on failure, so the retry succeeds.
  public func retry(_ key: String) {
    if state.hold == .failed { state.hold = nil }
    state.failed.remove(key)
    state.retried.insert(key)
  }

  public nonisolated static func status(_ state: LoadsState, _ key: String) -> Load {
    if state.hold == .loading { return .loading }
    if state.failed.contains(key) { return .failed }
    if state.loaded.contains(key) { return .ready }
    return .loading
  }

  /// The hold a launch option names, or none.
  public nonisolated static func holdOf(_ name: String?) -> Hold? {
    guard let name else { return nil }
    return Hold.allCases.first { $0.rawValue.caseInsensitiveCompare(name) == .orderedSame }
  }
}
