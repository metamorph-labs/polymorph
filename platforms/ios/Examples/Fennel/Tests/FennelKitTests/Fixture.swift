// The seed the app bundles, read from the repository, and a store built from it
// against a fixed moment, with no wait and no file.

import Foundation
import XCTest

@testable import FennelKit

enum Fixture {
  /// `Resources/data.json`, beside this package.
  static let data: Data = {
    let file = URL(fileURLWithPath: #filePath)
      .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
      .appendingPathComponent("Resources/data.json")
    guard let data = try? Data(contentsOf: file) else { fatalError("No seed at \(file.path)") }
    return data
  }()

  static let catalog: Catalog = {
    guard let catalog = try? Catalog.decode(data) else { fatalError("The seed does not decode") }
    return catalog
  }()

  /// Wednesday 9 December 2026 at ten in the morning, in UTC.
  static let moment = Date(timeIntervalSince1970: 1_796_810_400)

  @MainActor
  static func store(storage: URL? = nil, signedIn: Bool = false) -> FennelStore {
    var draws = 0.0
    let store = FennelStore(
      catalog: catalog, storage: storage, clock: { moment },
      random: {
        draws += 0.137
        return draws.truncatingRemainder(dividingBy: 1)
      }, loadSeconds: 0)
    if signedIn { store.signInDemo() }
    return store
  }
}
