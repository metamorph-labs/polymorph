// Outbound, the trip planning demo: the app's entry. It reads the bundled
// `data.json`, resolves its day offsets against today, draws the stays'
// pictures, and shows the root. Everything else is in
// `Sources/OutboundExample`, which the iOS package also builds and tests.

import SwiftUI

@main
struct OutboundApp: App {
  private let app: AppModel
  private let scenes: SceneLibrary

  init() {
    guard let file = Bundle.main.url(forResource: "data", withExtension: "json"),
      let data = try? TripData.decode(Data(contentsOf: file))
    else { fatalError("The app bundle holds no data.json that decodes.") }
    app = AppModel(data: data)
    scenes = SceneLibrary(stays: data.stays, directory: SceneLibrary.caches)
    LaunchOptions().apply(to: app)
  }

  var body: some Scene {
    WindowGroup {
      OutboundRoot(app: app, scenes: scenes)
    }
  }
}
