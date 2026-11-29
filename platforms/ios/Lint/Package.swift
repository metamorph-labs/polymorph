// swift-tools-version: 5.9
// The red rules for SwiftUI application code: the tool that reads an app's
// Swift sources and reports a design decision the vocabulary owns, the build
// tool plugin that runs it on every build of a target, and the command plugin
// that runs it over a package or a project on demand (`docs/native.md`, "The
// red rules on iOS").
//
// The root `Package.swift` offers the two plugins to an app over these same
// sources, as it offers the libraries over `platforms/ios/Sources`. This
// manifest holds the tests as well, so `swift test --package-path
// platforms/ios/Lint` builds the rules and nothing else. The law in
// `packages/native/src/swift-package.test.ts` holds the two manifests' lint
// declarations to each other.
//
// The tool depends on nothing but Foundation. It reads Swift with a lexer of
// its own rather than SwiftSyntax, so an app that applies the plugin resolves
// no other package and never meets a SwiftSyntax version another of its
// dependencies pins.

import PackageDescription

let package = Package(
  name: "PolymorphLint",
  platforms: [.macOS(.v14)],
  products: [
    .plugin(name: "PolymorphLint", targets: ["PolymorphLint"]),
    .plugin(name: "PolymorphLintCommand", targets: ["PolymorphLintCommand"]),
  ],
  targets: [
    .target(name: "PolymorphLintRules"),
    .executableTarget(name: "PolymorphLintTool", dependencies: ["PolymorphLintRules"]),
    .plugin(
      name: "PolymorphLint",
      capability: .buildTool(),
      dependencies: ["PolymorphLintTool"]
    ),
    .plugin(
      name: "PolymorphLintCommand",
      capability: .command(
        intent: .custom(
          verb: "polymorph-lint",
          description: "Report what Swift application code decides that the vocabulary owns"
        )
      ),
      dependencies: ["PolymorphLintTool"]
    ),
    .testTarget(name: "PolymorphLintTests", dependencies: ["PolymorphLintRules"]),
  ]
)
