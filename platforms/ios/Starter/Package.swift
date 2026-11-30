// swift-tools-version: 5.9
// The app's code, everything but its entry, as a library: `swift test` runs
// its tests on a Mac with no simulator, and its build runs Polymorph's red
// rules. `Starter.xcodeproj` wraps the library in the app and its UI tests.

import PackageDescription

let package = Package(
  name: "Starter",
  platforms: [.iOS(.v17), .macOS(.v14)],
  products: [.library(name: "StarterKit", targets: ["StarterKit"])],
  dependencies: [
    // Polymorph, by its path in the repository this directory is in. An app that
    // `polymorph init` writes names the release by URL here instead.
    .package(name: "polymorph", path: "../../.."),
  ],
  targets: [
    .target(
      name: "StarterKit",
      dependencies: [
        .product(name: "PolymorphTokens", package: "polymorph"),
        .product(name: "PolymorphUI", package: "polymorph"),
      ],
      plugins: [.plugin(name: "PolymorphLint", package: "polymorph")]
    ),
    .testTarget(name: "StarterKitTests", dependencies: ["StarterKit"]),
  ]
)
