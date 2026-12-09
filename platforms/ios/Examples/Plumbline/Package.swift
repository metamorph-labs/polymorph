// swift-tools-version: 5.9
// Plumbline's code, everything but the app's entry, as a library: `swift test`
// runs its logic's tests on a Mac with no simulator, and its build runs
// Polymorph's red rules. `Plumbline.xcodeproj` compiles the same sources with
// `App/PlumblineApp.swift` into the app, and holds its UI tests.

import PackageDescription

let package = Package(
  name: "Plumbline",
  platforms: [.iOS(.v17), .macOS(.v14)],
  products: [.library(name: "PlumblineApp", targets: ["PlumblineApp"])],
  dependencies: [
    // The members and the tokens, by their path in this repository.
    .package(path: "../.."),
    // The red rules for the app's own Swift.
    .package(path: "../../Lint"),
  ],
  targets: [
    .target(
      name: "PlumblineApp",
      dependencies: [
        .product(name: "PolymorphTokens", package: "ios"),
        .product(name: "PolymorphUI", package: "ios"),
      ],
      plugins: [.plugin(name: "PolymorphLint", package: "Lint")]
    ),
    .testTarget(name: "PlumblineAppTests", dependencies: ["PlumblineApp"]),
  ]
)
