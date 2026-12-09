// swift-tools-version: 5.9
// Tidemark's code, everything but the app's entry, as a library: `swift test`
// runs its logic's tests on a Mac with no simulator, and its build runs
// Polymorph's red rules. `Tidemark.xcodeproj` wraps the library in the app and
// its UI tests.

import PackageDescription

let package = Package(
  name: "Tidemark",
  platforms: [.iOS(.v17), .macOS(.v14)],
  products: [.library(name: "TidemarkKit", targets: ["TidemarkKit"])],
  dependencies: [
    // The members and the tokens, from the iOS package two folders up, and the
    // red rules' plugin from its own package beside them.
    .package(name: "ios", path: "../.."),
    .package(name: "Lint", path: "../../Lint"),
  ],
  targets: [
    .target(
      name: "TidemarkKit",
      dependencies: [
        .product(name: "PolymorphTokens", package: "ios"),
        .product(name: "PolymorphUI", package: "ios"),
      ],
      resources: [.copy("Resources/seed.json")],
      plugins: [.plugin(name: "PolymorphLint", package: "Lint")]
    ),
    .testTarget(
      name: "TidemarkKitTests",
      dependencies: ["TidemarkKit"],
      resources: [.copy("web-stream.json")]
    ),
  ]
)
