// The red rules as a build tool plugin: applied to a target, it checks the
// target's Swift files on every build, in Xcode and with `swift build`, and the
// build fails on a finding that is an error. Each finding shows at its line.
//
// The command's output is a Swift file with one comment in it, written once
// the files pass. Declaring it lets the build system run the check again only
// when a source changes, and a Swift output is compiled into the target, where
// it adds nothing.
//
// The plugin is written to the plugin API of the package's tools version, 5.9,
// which names files by `Path`.

import Foundation
import PackagePlugin

@main
struct PolymorphLint: BuildToolPlugin {
  func createBuildCommands(context: PluginContext, target: Target) throws -> [Command] {
    guard let module = target as? SourceModuleTarget else { return [] }
    let inputs = module.sourceFiles(withSuffix: "swift").map(\.path)
    return [
      try command(
        named: target.name, inputs: inputs, tool: context.tool(named: "PolymorphLintTool").path,
        work: context.pluginWorkDirectory)
    ]
  }
}

/// The one command: the tool over the target's Swift files, writing its output once they pass.
func command(named name: String, inputs: [Path], tool: Path, work: Path) throws -> Command {
  let output = work.appending("PolymorphLint.swift")
  return .buildCommand(
    displayName: "Polymorph red rules for \(name)",
    executable: tool,
    arguments: ["--output", output.string] + inputs.map(\.string),
    inputFiles: inputs,
    outputFiles: [output])
}

#if canImport(XcodeProjectPlugin)
  import XcodeProjectPlugin

  extension PolymorphLint: XcodeBuildToolPlugin {
    func createBuildCommands(context: XcodePluginContext, target: XcodeTarget) throws -> [Command] {
      let inputs = target.inputFiles.map(\.path).filter { $0.extension == "swift" }
      return [
        try command(
          named: target.displayName, inputs: inputs,
          tool: context.tool(named: "PolymorphLintTool").path, work: context.pluginWorkDirectory)
      ]
    }
  }
#endif
