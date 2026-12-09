// Fennel, the invoicing demo: the app's entry. It reads the bundled
// `data.json`, keeps the state in Application Support, applies the launch
// options and shows the root. Everything else is in `Sources/FennelKit`, which
// the package also builds and tests.

import SwiftUI

@main
struct FennelApp: App {
  private let app: AppModel

  init() {
    guard let url = Bundle.main.url(forResource: "data", withExtension: "json"),
      let catalog = try? Catalog.decode(Data(contentsOf: url))
    else { fatalError("The app bundle holds no data.json that decodes.") }
    let folder = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)
      .first?.appendingPathComponent("Fennel", isDirectory: true)
    let store = FennelStore(catalog: catalog, storage: folder?.appendingPathComponent("state.json"))
    app = AppModel(store: store)
    LaunchOptions().apply(to: app)
  }

  var body: some Scene {
    WindowGroup {
      FennelRoot(app: app)
    }
  }
}
