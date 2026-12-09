// swift-tools-version: 5.9
// Understory's code, everything but the app's entry, as a library: `swift test`
// runs its logic's tests on a Mac with no simulator, and its build runs
// Polymorph's red rules. `Understory.xcodeproj` compiles the same sources with
// `App/UnderstoryApp.swift` into the app, and holds its UI tests.

import PackageDescription

let package = Package(
  name: "Understory",
  platforms: [.iOS(.v17), .macOS(.v14)],
  products: [.library(name: "UnderstoryKit", targets: ["UnderstoryKit"])],
  dependencies: [
    // The members and the tokens, by their path in this repository.
    .package(path: "../.."),
    // The red rules for the app's own Swift.
    .package(path: "../../Lint"),
  ],
  targets: [
    .target(
      name: "UnderstoryKit",
      dependencies: [
        .product(name: "PolymorphTokens", package: "ios"),
        .product(name: "PolymorphUI", package: "ios"),
      ],
      plugins: [.plugin(name: "PolymorphLint", package: "Lint")]
    ),
    .testTarget(name: "UnderstoryKitTests", dependencies: ["UnderstoryKit"]),
  ]
)
