// Understory, the research workspace demo: the app's entry. It reads the
// bundled `data.json`, the seed, and the state a person left in Application
// Support, and shows the root. Everything else is in `Sources/UnderstoryKit`,
// which `Package.swift` also builds and tests.

import SwiftUI

@main
struct UnderstoryApp: App {
  private let app: AppModel

  init() {
    guard let file = Bundle.main.url(forResource: "data", withExtension: "json"),
      let seed = try? Seeds.read(from: file, now: Date())
    else { fatalError("The app bundle holds no readable data.json.") }
    let folder =
      (try? FileManager.default.url(
        for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true))
      ?? FileManager.default.temporaryDirectory
    let state = folder.appendingPathComponent("understory-state.json")
    let options = LaunchOptions()
    if options.fresh { try? FileManager.default.removeItem(at: state) }
    app = AppModel(seed: seed, storage: FileStorage(url: state))
    options.apply(to: app)
  }

  var body: some Scene {
    WindowGroup {
      UnderstoryRoot(app: app)
    }
  }
}
