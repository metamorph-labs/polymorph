// A run over many files: the rules for each, the names the module declares
// read across all of them, the lines a build prints for Xcode and SwiftPM, and
// the inventory of declared exceptions, as `pnpm inventory` prints it on the
// web.

import Foundation

public struct Located<Value: Sendable>: Sendable {
  public let path: String
  public let value: Value
}

public struct RunReport: Sendable {
  public let findings: [Located<Finding>]
  public let declared: [Located<Declared>]

  public var errors: Int { findings.filter { $0.value.severity == .error }.count }
}

/// Checks every file, with the names the files declare as one module.
public func check(files: [(path: String, text: String)]) -> RunReport {
  let sources = files.map { SourceFile(path: $0.path, text: $0.text) }
  let module = declaredNames(in: sources)
  var findings: [Located<Finding>] = []
  var declared: [Located<Declared>] = []
  for source in sources {
    let report = check(source, declared: module)
    findings += report.findings.map { Located(path: source.path, value: $0) }
    declared += report.declared.map { Located(path: source.path, value: $0) }
  }
  return RunReport(findings: findings, declared: declared)
}

/// The Swift files under each path, sorted, leaving out build output and dependencies.
public func swiftFiles(under paths: [String]) -> [String] {
  let manager = FileManager.default
  let skipped: Set<String> = [".build", ".swiftpm", "DerivedData", "Pods", "Carthage", "node_modules"]
  var found: [String] = []
  for path in paths {
    var isDirectory: ObjCBool = false
    guard manager.fileExists(atPath: path, isDirectory: &isDirectory) else { continue }
    if !isDirectory.boolValue {
      if path.hasSuffix(".swift") { found.append(path) }
      continue
    }
    guard let walker = manager.enumerator(atPath: path) else { continue }
    while let relative = walker.nextObject() as? String {
      let name = (relative as NSString).lastPathComponent
      if skipped.contains(name) {
        walker.skipDescendants()
        continue
      }
      if name.hasSuffix(".swift") { found.append((path as NSString).appendingPathComponent(relative)) }
    }
  }
  return Array(Set(found)).sorted()
}

/// A finding as a line Xcode and SwiftPM show at its place: `path:line:column: error: …`.
public func diagnostic(_ finding: Located<Finding>) -> String {
  let value = finding.value
  return "\(finding.path):\(value.line):\(value.column): \(value.severity.rawValue): \(value.message) [polymorph/\(value.rule)]"
}

/// The declared exceptions as a table, then their count.
public func inventory(_ report: RunReport) -> String {
  let rows = report.declared.sorted { ($0.path, $0.value.line) < ($1.path, $1.value.line) }
    .map { entry -> [String] in
      ["rung \(entry.value.rung)", "\(entry.path):\(entry.value.line)", entry.value.what, entry.value.why]
    }
  let undeclared = report.findings.filter { $0.value.rule == "no-undeclared-exceptions" }
    .map { ["none", "\($0.path):\($0.value.line)", "disable comment", "a comment that turns no rule off"] }
  let table = [["RUNG", "WHERE", "WHAT", "WHY"]] + rows + undeclared
  var widths = [0, 0, 0]
  for row in table {
    for column in 0..<3 { widths[column] = max(widths[column], row[column].count) }
  }
  func pad(_ text: String, _ width: Int) -> String { text + String(repeating: " ", count: width - text.count) }
  var lines = table.map { row in
    (0..<3).map { pad(row[$0], widths[$0]) }.joined(separator: "  ") + "  " + row[3]
  }
  lines.insert(widths.map { String(repeating: "-", count: $0) }.joined(separator: "  ") + "  ---", at: 1)
  lines.append("")
  lines.append("\(rows.count) declared exception(s).")
  if !undeclared.isEmpty { lines.append("\(undeclared.count) undeclared exception(s).") }
  return lines.joined(separator: "\n")
}
