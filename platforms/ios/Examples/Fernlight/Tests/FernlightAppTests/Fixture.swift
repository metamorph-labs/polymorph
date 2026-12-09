// The seed the app bundles, read from the repository, and a model built from
// it against a fixed moment, with no wait, no session file unless a test
// gives one, and its own folder for files.

import Foundation
import XCTest

@testable import FernlightApp

enum Fixture {
  /// `Resources/data.json`, beside this package.
  static let seed: Data = {
    let file = URL(fileURLWithPath: #filePath)
      .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
      .appendingPathComponent("Resources/data.json")
    guard let data = try? Data(contentsOf: file) else { fatalError("No seed at \(file.path)") }
    return data
  }()

  /// The moment the seed's offsets are read against: the web seed's own.
  static let now = ISO8601DateFormatter().date(from: "2026-12-09T12:00:00Z")!

  @MainActor
  static func app(
    signedIn account: String? = "mara", file: SessionFile? = nil, media: Media = .temporary()
  ) -> AppModel {
    let app = AppModel(seed: seed, file: file, media: media, clock: { now }, pace: .zero)
    if let account { app.signIn(account) }
    return app
  }

  /// A session file in a folder of its own.
  static func sessionFile() -> SessionFile {
    let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    return SessionFile(url: folder.appendingPathComponent("session.json"))
  }
}
