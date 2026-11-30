// The red rules on demand: `swift package polymorph-lint` checks every Swift
// source target of the package but its tests, or the targets `--target`
// names, and `swift package polymorph-lint --inventory` lists the declared
// exceptions. In Xcode the same command runs from a project's context menu
// over its targets but its test bundles. It fails when a target has an error,
// or, with `--inventory`, an undeclared exception.
//
// The plugin is written to the plugin API of the package's tools version, 5.9,
// which names files by `Path`.

import Foundation
import PackagePlugin

@main
struct PolymorphLintCommand: CommandPlugin {
  func performCommand(context: PluginContext, arguments: [String]) async throws {
    var extractor = ArgumentExtractor(arguments)
    let named = extractor.extractOption(named: "target")
    let listing = extractor.extractFlag(named: "inventory") > 0
    let targets = try named.isEmpty ? context.package.targets : context.package.targets(named: named)
    let paths = targets.compactMap { $0 as? SourceModuleTarget }
      .filter { $0.kind != .test }
      .map(\.directory.string)
    try run(context.tool(named: "PolymorphLintTool").path, (listing ? ["--inventory"] : []) + paths)
  }
}

/// Runs the tool, and fails the command when the tool does.
func run(_ tool: Path, _ arguments: [String]) throws {
  let process = Process()
  process.executableURL = URL(fileURLWithPath: tool.string)
  process.arguments = arguments
  try process.run()
  process.waitUntilExit()
  if process.terminationStatus != 0 {
    Diagnostics.error("polymorph-lint found what the red rules refuse")
    throw PolymorphLintFailure()
  }
}

struct PolymorphLintFailure: Error {}

#if canImport(XcodeProjectPlugin)
  import XcodeProjectPlugin

  extension PolymorphLintCommand: XcodeCommandPlugin {
    func performCommand(context: XcodePluginContext, arguments: [String]) throws {
      var extractor = ArgumentExtractor(arguments)
      let listing = extractor.extractFlag(named: "inventory") > 0
      // The test bundles render screens rather than compose them.
      let files = context.xcodeProject.targets.filter { !$0.displayName.hasSuffix("Tests") }
        .flatMap(\.inputFiles).map(\.path).filter { $0.extension == "swift" }.map(\.string)
      try run(context.tool(named: "PolymorphLintTool").path, (listing ? ["--inventory"] : []) + files)
    }
  }
#endif
