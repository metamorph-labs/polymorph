// `polymorph-lint [--inventory] [--output <file>] <path>…` checks the Swift
// files under each path as one module of application code, prints each finding
// as a line Xcode and SwiftPM show at its place, and exits 1 when any is an
// error. `--inventory` prints the declared exceptions instead, and exits 1 on
// an undeclared one. `--output` names a file to write once the files pass: the
// build tool plugin declares it as the command's output, so the build runs the
// check again only when a source changes.

import Foundation
import PolymorphLintRules

var arguments = Array(CommandLine.arguments.dropFirst())
var listing = false
var output: String?
var paths: [String] = []
while !arguments.isEmpty {
  let argument = arguments.removeFirst()
  switch argument {
  case "--inventory":
    listing = true
  case "--output":
    guard !arguments.isEmpty else {
      FileHandle.standardError.write(Data("polymorph-lint: --output needs a file\n".utf8))
      exit(2)
    }
    output = arguments.removeFirst()
  case "--help", "-h":
    print("usage: polymorph-lint [--inventory] [--output <file>] <path>…")
    exit(0)
  default:
    paths.append(argument)
  }
}

guard !paths.isEmpty else {
  FileHandle.standardError.write(Data("usage: polymorph-lint [--inventory] [--output <file>] <path>…\n".utf8))
  exit(2)
}

let files = swiftFiles(under: paths).compactMap { path -> (path: String, text: String)? in
  guard let text = try? String(contentsOfFile: path, encoding: .utf8) else { return nil }
  return (path, text)
}
let report = check(files: files)

if listing {
  print(inventory(report))
  let undeclared = report.findings.contains { $0.value.rule == "no-undeclared-exceptions" }
  exit(undeclared ? 1 : 0)
}

for finding in report.findings { print(diagnostic(finding)) }
if report.errors > 0 {
  FileHandle.standardError.write(
    Data("polymorph-lint: \(report.errors) error(s) in \(files.count) file(s)\n".utf8))
  exit(1)
}
if let output {
  let text = "// Written by polymorph-lint once the target's \(files.count) file(s) passed the red rules.\n"
  try? text.write(toFile: output, atomically: true, encoding: .utf8)
}
