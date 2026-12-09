// Linden Desk, the clinic scheduler demo: the app's entry. Everything else is
// in `Sources/LindenDeskKit`, which `Package.swift` builds and tests.

import LindenDeskKit
import SwiftUI

@main
struct LindenDeskApp: App {
  var body: some Scene {
    WindowGroup { LindenDeskRoot() }
  }
}
