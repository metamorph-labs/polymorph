// Sorrel, the mail demo: the app's entry. It reads the bundled `data.json`,
// resolves its minute and day offsets against now, keeps the mailbox in
// Application Support, applies the launch options and shows the root.
// Everything else is in `Sources/SorrelKit`, which the package also builds
// and tests.

import SwiftUI

@main
struct SorrelApp: App {
  private let app: AppModel

  init() {
    let clock = MailClock()
    guard let url = Bundle.main.url(forResource: "data", withExtension: "json"),
      let file = try? SeedFile.decode(Data(contentsOf: url), clock: clock)
    else { fatalError("The app bundle holds no data.json that decodes.") }
    let folder = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)
      .first?.appendingPathComponent("Sorrel", isDirectory: true)
    let store = MailStore(
      file: file, clock: clock, storage: folder?.appendingPathComponent("mailbox.json"))
    app = AppModel(store: store)
    LaunchOptions().apply(to: app)
  }

  var body: some Scene {
    WindowGroup {
      SorrelRoot(app: app)
    }
  }
}
