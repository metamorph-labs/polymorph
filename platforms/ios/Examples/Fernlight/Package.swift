// swift-tools-version: 5.9
// Fernlight's code, everything but the app's entry, as a library: `swift test`
// runs its logic's tests on a Mac with no simulator, and its build runs
// Polymorph's red rules. `Fernlight.xcodeproj` compiles the same sources with
// `App/FernlightApp.swift` into the app, and holds its UI tests.

import PackageDescription

let package = Package(
  name: "Fernlight",
  platforms: [.iOS(.v17), .macOS(.v14)],
  products: [.library(name: "FernlightApp", targets: ["FernlightApp"])],
  dependencies: [
    // The members and the tokens, by their path in this repository.
    .package(path: "../.."),
    // The red rules for the app's own Swift.
    .package(path: "../../Lint"),
  ],
  targets: [
    .target(
      name: "FernlightApp",
      dependencies: [
        .product(name: "PolymorphTokens", package: "ios"),
        .product(name: "PolymorphUI", package: "ios"),
      ],
      plugins: [.plugin(name: "PolymorphLint", package: "Lint")]
    ),
    .testTarget(name: "FernlightAppTests", dependencies: ["FernlightApp"]),
  ]
)
