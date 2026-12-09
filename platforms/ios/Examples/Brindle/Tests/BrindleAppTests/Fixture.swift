// The seed the app bundles, read from the repository, and a model built from
// it against a fixed moment with no wait and no session file.

import Foundation
import XCTest

@testable import BrindleApp

enum Fixture {
  /// `Resources/data.json`, beside this package.
  static let seed: Data = {
    let file = URL(fileURLWithPath: #filePath)
      .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
      .appendingPathComponent("Resources/data.json")
    guard let data = try? Data(contentsOf: file) else { fatalError("No seed at \(file.path)") }
    return data
  }()

  /// A Wednesday at noon, in UTC: the moment the seed was written against.
  static let clock: Clock = {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(identifier: "UTC")!
    return Clock(now: Date(timeIntervalSince1970: 1_768_392_000), calendar: calendar)
  }()

  @MainActor
  static func app(signedIn account: String? = "priya", file: SessionFile? = nil) -> AppModel {
    let app = AppModel(seed: seed, file: file, clock: clock, pace: .zero)
    if let account { app.signIn(account) }
    return app
  }
}
