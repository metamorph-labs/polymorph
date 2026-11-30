import Foundation
import XCTest

@testable import PolymorphLintRules

/// The example apps' own Swift, read as an app's build reads it: `Examples/Relay/Sources`,
/// `Examples/Outbound`'s `Sources` and `App`, and the starter's `Sources` and `App`, as one module
/// each. The findings are pinned, as the
/// inventory's law pins the web's exceptions, so a rule that starts or stops reporting on them is
/// a deliberate edit here. Each pinned finding is one the app should fix; a lawful platform use the
/// rules must allow, and a false report, are fixed in the rules and never pinned. Tests and UI
/// tests are not application code, as a consumer applies the plugin to its app's targets only.
final class ExamplesTests: XCTestCase {
  /// `platforms/ios`, from this file's place in `platforms/ios/Lint/Tests/PolymorphLintTests`.
  let ios = URL(fileURLWithPath: #filePath).deletingLastPathComponent().deletingLastPathComponent()
    .deletingLastPathComponent().deletingLastPathComponent()

  func run(_ directories: [String]) -> RunReport {
    let paths = swiftFiles(under: directories.map { ios.appendingPathComponent($0).path })
    XCTAssertFalse(paths.isEmpty, directories.joined(separator: ", "))
    let prefix = ios.path + "/"
    return check(
      files: paths.map { path in
        (String(path.dropFirst(prefix.count)), (try? String(contentsOfFile: path, encoding: .utf8)) ?? "")
      })
  }

  func testRelayHasThePinnedFindingsAndExceptions() {
    let report = run(["Examples/Relay/Sources"])
    XCTAssertEqual(report.findings.map(describe), [])
    XCTAssertEqual(
      report.declared.map(describe),
      ["Examples/Relay/Sources/RelayExample/InboxView.swift:190 rung 2 DensityScope compact"])
  }

  func testOutboundHasThePinnedFindingsAndExceptions() {
    let report = run(["Examples/Outbound/Sources", "Examples/Outbound/App"])
    XCTAssertEqual(report.findings.map(describe), [])
    XCTAssertEqual(
      report.declared.map { describe($0).components(separatedBy: " ").prefix(4).joined(separator: " ") },
      ["Examples/Outbound/Sources/OutboundExample/StayScreen.swift:156 rung 4 Bespoke"])
  }

  func testTheStarterHasNoFindingsAndNoExceptions() {
    let report = run(["Starter/Sources", "Starter/App"])
    XCTAssertEqual(report.findings.map(describe), [])
    XCTAssertEqual(report.declared.map(describe), [])
  }

  func describe(_ finding: Located<Finding>) -> String {
    "\(finding.path):\(finding.value.line) \(finding.value.rule)"
  }

  func describe(_ declared: Located<Declared>) -> String {
    "\(declared.path):\(declared.value.line) rung \(declared.value.rung) \(declared.value.what) \(declared.value.why)"
  }
}
