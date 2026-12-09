// The seed the app bundles, read from the repository, and a model built from
// it against a fixed day with no wait and no session file.

import Foundation
import XCTest

@testable import CairnApp

enum Fixture {
  /// `Resources/data.json`, beside this package.
  static let seed: Data = {
    let file = URL(fileURLWithPath: #filePath)
      .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
      .appendingPathComponent("Resources/data.json")
    guard let data = try? Data(contentsOf: file) else { fatalError("No seed at \(file.path)") }
    return data
  }()

  /// A Wednesday at ten in the morning, in UTC.
  static let clock: Clock = {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(identifier: "UTC")!
    return Clock(now: Date(timeIntervalSince1970: 1_768_384_800), calendar: calendar)
  }()

  @MainActor
  static func app(signedIn account: String? = "ines", file: SessionFile? = nil) -> AppModel {
    let app = AppModel(seed: seed, file: file, clock: clock, pace: .zero)
    if let account { app.signIn(account) }
    return app
  }
}
