// swift-tools-version: 5.9
// The Swift package an app adds by this repository's URL:
//
//   .package(url: "https://github.com/metamorph-labs/polymorph", from: "<version>")
//
// SwiftPM reads a package added by URL from the repository's root, and takes
// its version from the release tag. The sources live in `platforms/ios`, whose
// own `Package.swift` also holds the tests and the example app that
// `pnpm gate:ios` builds; this manifest names the same two libraries over the
// same sources and nothing else, so an app that resolves it compiles no test or
// example. The law in `packages/native/src/swift-package.test.ts` holds the two
// manifests' platforms, products and library targets to each other.
//
// It also offers the red rules for an app's own Swift (`docs/native.md`, "The
// red rules on iOS"): `PolymorphLint`, a build tool plugin an app applies to a
// target, and `PolymorphLintCommand`, `swift package polymorph-lint`. Their
// sources live in `platforms/ios/Lint`, whose own `Package.swift` holds their
// tests, and the same law holds the two lint manifests to each other. The tool
// depends on nothing but Foundation, and a target is built only when an app
// applies a plugin, so an app that uses only the libraries builds nothing more.

import PackageDescription

let package = Package(
  name: "Polymorph",
  platforms: [.iOS(.v17), .macOS(.v14)],
  products: [
    .library(name: "PolymorphTokens", targets: ["PolymorphTokens"]),
    .library(name: "PolymorphUI", targets: ["PolymorphUI"]),
    .plugin(name: "PolymorphLint", targets: ["PolymorphLint"]),
    .plugin(name: "PolymorphLintCommand", targets: ["PolymorphLintCommand"]),
  ],
  targets: [
    .target(name: "PolymorphTokens", path: "platforms/ios/Sources/PolymorphTokens"),
    .target(
      name: "PolymorphUI",
      dependencies: ["PolymorphTokens"],
      path: "platforms/ios/Sources/PolymorphUI"
    ),
    .target(name: "PolymorphLintRules", path: "platforms/ios/Lint/Sources/PolymorphLintRules"),
    .executableTarget(
      name: "PolymorphLintTool",
      dependencies: ["PolymorphLintRules"],
      path: "platforms/ios/Lint/Sources/PolymorphLintTool"
    ),
    .plugin(
      name: "PolymorphLint",
      capability: .buildTool(),
      dependencies: ["PolymorphLintTool"],
      path: "platforms/ios/Lint/Plugins/PolymorphLint"
    ),
    .plugin(
      name: "PolymorphLintCommand",
      capability: .command(
        intent: .custom(
          verb: "polymorph-lint",
          description: "Report what Swift application code decides that the vocabulary owns"
        )
      ),
      dependencies: ["PolymorphLintTool"],
      path: "platforms/ios/Lint/Plugins/PolymorphLintCommand"
    ),
  ]
)
