// Plumbline, the sales dashboard demo: the app's entry. It reads the bundled
// `data.json`, the seed, and the state a person left, and shows the root.
// Everything else is in `Sources/PlumblineApp`, which `Package.swift` also
// builds and tests.

import SwiftUI

@main
struct PlumblineApp: App {
  private let app: AppModel

  init() {
    guard let file = Bundle.main.url(forResource: "data", withExtension: "json"),
      let seed = try? Data(contentsOf: file)
    else { fatalError("The app bundle holds no data.json.") }
    let options = LaunchOptions()
    if options.fresh { StateFile.standard.remove() }
    app = AppModel(seed: seed, file: .standard)
    options.apply(to: app)
  }

  var body: some Scene {
    WindowGroup {
      PlumblineRoot(app: app)
    }
  }
}
