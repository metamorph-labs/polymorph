// swift-tools-version: 5.9
// Sorrel's code, everything but the app's entry, as a library: `swift test`
// runs its logic's tests on a Mac with no simulator, and its build runs
// Polymorph's red rules. `Sorrel.xcodeproj` compiles the same sources into the
// app and holds its UI tests.

import PackageDescription

let package = Package(
  name: "Sorrel",
  platforms: [.iOS(.v17), .macOS(.v14)],
  products: [.library(name: "SorrelKit", targets: ["SorrelKit"])],
  dependencies: [
    // The members and the tokens, from the package two folders up.
    .package(path: "../.."),
    // The red rules for the app's own Swift.
    .package(path: "../../Lint"),
  ],
  targets: [
    .target(
      name: "SorrelKit",
      dependencies: [
        .product(name: "PolymorphTokens", package: "ios"),
        .product(name: "PolymorphUI", package: "ios"),
      ],
      plugins: [.plugin(name: "PolymorphLint", package: "Lint")]
    ),
    .testTarget(
      name: "SorrelKitTests",
      dependencies: [
        "SorrelKit",
        .product(name: "PolymorphTokens", package: "ios"),
        .product(name: "PolymorphUI", package: "ios"),
      ]
    ),
  ]
)
