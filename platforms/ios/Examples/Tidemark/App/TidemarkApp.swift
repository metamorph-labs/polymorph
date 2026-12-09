// Tidemark, the analytics workspace demo: the app's entry. Everything else is
// in `Sources/TidemarkKit`, which `Package.swift` builds and tests.

import SwiftUI
import TidemarkKit

@main
struct TidemarkApp: App {
  var body: some Scene {
    WindowGroup { TidemarkRoot() }
  }
}
