// swift-tools-version: 5.9
// Cairn's code, everything but the app's entry, as a library: `swift test`
// runs its logic's tests on a Mac with no simulator, and its build runs
// Polymorph's red rules. `Cairn.xcodeproj` compiles the same sources with
// `App/CairnApp.swift` into the app, and holds its UI tests.

import PackageDescription

let package = Package(
  name: "Cairn",
  platforms: [.iOS(.v17), .macOS(.v14)],
  products: [.library(name: "CairnApp", targets: ["CairnApp"])],
  dependencies: [
    // The members and the tokens, by their path in this repository.
    .package(path: "../.."),
    // The red rules for the app's own Swift.
    .package(path: "../../Lint"),
  ],
  targets: [
    .target(
      name: "CairnApp",
      dependencies: [
        .product(name: "PolymorphTokens", package: "ios"),
        .product(name: "PolymorphUI", package: "ios"),
      ],
      plugins: [.plugin(name: "PolymorphLint", package: "Lint")]
    ),
    .testTarget(name: "CairnAppTests", dependencies: ["CairnApp"]),
  ]
)
