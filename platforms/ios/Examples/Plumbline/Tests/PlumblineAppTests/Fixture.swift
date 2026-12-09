// The seed the app bundles, read from the repository, and the day the tests
// stand on: Friday 4 December 2026, the day the seed was written from.

import Foundation
import XCTest

@testable import PlumblineApp

enum Fixture {
  /// `Resources/data.json`, beside this package.
  static let data: Data = {
    let file = URL(fileURLWithPath: #filePath)
      .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
      .appendingPathComponent("Resources/data.json")
    guard let data = try? Data(contentsOf: file) else { fatalError("No seed at \(file.path)") }
    return data
  }()

  static let seed: Seed = {
    guard let seed = try? Seed.decode(data) else { fatalError("The seed does not decode.") }
    return seed
  }()

  static let today = 20791

  /// Noon on the tests' day, in the zone of the machine that runs them.
  static let noon: Date = {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = .current
    let parts = Days.parts(today)
    return calendar.date(
      from: DateComponents(year: parts.year, month: parts.month, day: parts.day, hour: 12))!
  }()

  static func state(signedIn account: String? = "mara") -> AppState {
    let state = AppState(seed: seed, today: today)
    return account.map { reduce(state, .signIn($0)) } ?? state
  }

  /// A file of its own in the temporary folder, removed first.
  static func file() -> StateFile {
    let url = FileManager.default.temporaryDirectory
      .appendingPathComponent("plumbline-\(UUID().uuidString).json")
    return StateFile(url: url)
  }

  @MainActor
  static func app(signedIn account: String? = "mara", file: StateFile? = nil) -> AppModel {
    let app = AppModel(seed: data, file: file, now: { noon }, waits: false)
    if let account { app.signIn(account) }
    return app
  }
}
