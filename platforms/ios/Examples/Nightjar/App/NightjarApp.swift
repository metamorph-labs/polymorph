// Nightjar, the ops console demo: the app's entry. It reads the bundled
// `data.json`, keeps the state in Application Support, applies the launch
// options and shows the root. Everything else is in `Sources/NightjarKit`,
// which the package also builds and tests.

import SwiftUI

@main
struct NightjarApp: App {
  private let app: AppModel

  init() {
    guard let url = Bundle.main.url(forResource: "data", withExtension: "json"),
      let file = try? SeedFile.decode(Data(contentsOf: url))
    else { fatalError("The app bundle holds no data.json that decodes.") }
    let folder = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)
      .first?.appendingPathComponent("Nightjar", isDirectory: true)
    let store = OpsStore(file: file, storage: folder?.appendingPathComponent("state.json"))
    app = AppModel(store: store)
    LaunchOptions().apply(to: app)
  }

  var body: some Scene {
    WindowGroup {
      NightjarRoot(app: app)
    }
  }
}
