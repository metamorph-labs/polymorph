// Fernlight, the media studio demo: the app's entry. It reads the bundled
// `data.json`, the seed, and the session a person left, and shows the root.
// Everything else is in `Sources/FernlightApp`, which `Package.swift` also
// builds and tests.

import SwiftUI

@main
struct FernlightApp: App {
  private let app: AppModel

  init() {
    guard let file = Bundle.main.url(forResource: "data", withExtension: "json"),
      let seed = try? Data(contentsOf: file)
    else { fatalError("The app bundle holds no data.json.") }
    let options = LaunchOptions()
    if options.fresh {
      SessionFile.standard.remove()
      Media.standard.clear()
    }
    app = AppModel(seed: seed, file: .standard)
    options.apply(to: app)
  }

  var body: some Scene {
    WindowGroup {
      FernlightRoot(app: app)
    }
  }
}
