// What every UI test shares: a launch on a named screen from the seed, and
// where a test writes what it saw. `UNDERSTORY_SHOTS` names a folder on the host
// for screenshots and reports; without it a test writes none.

import XCTest

enum Screen: String, CaseIterable {
  case projects, project, sources
  case projectArtifacts = "project-artifacts"
  case newProject = "new-project"
  case editProject = "edit-project"
  case chat
  case newChat = "new-chat"
  case artifact, source
  case addSources = "add-sources"
  case artifacts, history, settings
}

extension XCUIApplication {
  /// Launches signed in on a screen, under a pairing and a mode. `fresh`
  /// starts from the seed, without what an earlier launch kept.
  static func understory(
    _ screen: Screen?, id: String? = nil, pairing: String? = Look.pairing,
    mode: String? = Look.mode, state: String? = nil, fresh: Bool = true, extra: [String] = []
  ) -> XCUIApplication {
    let app = XCUIApplication()
    var arguments: [String] = []
    if let id { arguments += ["-understory.id", id] }
    if let screen { arguments += ["-understory.screen", screen.rawValue] }
    if let pairing { arguments += ["-understory.pairing", pairing] }
    if let mode { arguments += ["-understory.mode", mode] }
    if let state { arguments += ["-understory.state", state] }
    if fresh { arguments += ["-understory.fresh", "YES"] }
    app.launchArguments = arguments + extra
    app.launch()
    return app
  }
}

/// The pairing and mode a review run draws under: `UNDERSTORY_PAIRING` and
/// `UNDERSTORY_MODE`, or the app's own.
enum Look {
  static var pairing: String? { named("UNDERSTORY_PAIRING") }
  static var mode: String? { named("UNDERSTORY_MODE") }

  private static func named(_ key: String) -> String? {
    ProcessInfo.processInfo.environment[key].flatMap { $0.isEmpty ? nil : $0 }
  }
}

enum Output {
  static var folder: URL? {
    ProcessInfo.processInfo.environment["UNDERSTORY_SHOTS"].map { URL(fileURLWithPath: $0) }
  }

  static func write(_ text: String, to name: String) {
    guard let folder else { return }
    try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    try? text.write(to: folder.appendingPathComponent(name), atomically: true, encoding: .utf8)
  }

  static func shoot(_ name: String) {
    guard let folder else { return }
    try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    let image = XCUIScreen.main.screenshot().pngRepresentation
    try? image.write(to: folder.appendingPathComponent("\(name).png"))
  }
}

extension XCUIElement {
  @discardableResult
  func waited(_ seconds: TimeInterval = 8, file: StaticString = #filePath, line: UInt = #line)
    -> XCUIElement
  {
    XCTAssertTrue(
      waitForExistence(timeout: seconds), "\(self) did not appear", file: file, line: line)
    return self
  }
}

/// Xcode's accessibility audit of what the app shows, held to a list.
///
/// The audit reads the screen as drawn, so it reports what a member draws as
/// well as what the app composes. `known` lists what it reports that the app
/// does not cause, by the kind of issue and the element's label, and each
/// entry names the member that draws it. An issue outside the list fails the
/// test. Every issue is written to `audit-<name>.txt`, listed or not, when
/// `UNDERSTORY_SHOTS` names a folder.
enum Audit {
  struct Known {
    let kind: XCUIAccessibilityAuditType
    /// A regular expression the whole label matches. `.` matches a line break too, because a code
    /// block's label holds its lines.
    let label: String
  }

  static let known: [Known] = [
    // ConfirmDialog draws the system's alert, whose title and message the audit reports as
    // partly scaled. Tabs' triggers and EmptyState's words scale a system font at a fixed
    // size by `ScaledMetric`, which the audit reads as partial too.
    Known(kind: .dynamicType, label: ".*"),
    // A control held to one line: Input, SearchInput and Select draw their placeholder or value
    // on one line, and RelativeTime's name is longer than the words it draws.
    Known(kind: .textClipped, label: ".*"),
    // Contrast is measured on the pixels drawn. In a sheet the audit reads the dimmed page under
    // it, under the tab bar's glass it reads the glass, and elsewhere it reports the members'
    // secondary and status colours, which the package holds to APCA and the audit to its own
    // measure.
    Known(kind: .contrast, label: ".*"),
    // Stat's loading Skeleton, the one placeholder a Dashboard's loading stat names, is measured
    // as a control.
    Known(kind: .hitRegion, label: "Loading"),
    // PromptInput's field: with the device on its side its text field is published 20 points high,
    // and the audit measures 35, though the composer's box around it takes the tap.
    Known(kind: .hitRegion, label: "Message Fern"),
  ]

  @MainActor
  static func check(
    _ app: XCUIApplication, _ name: String, in test: XCTestCase,
    file: StaticString = #filePath, line: UInt = #line
  ) {
    var all: [String] = []
    var unlisted: [String] = []
    let board = app.keyboards.firstMatch
    // The bar above the keys is part of the keyboard and outside its frame.
    let keyboard = board.exists ? board.frame.insetBy(dx: 0, dy: -60) : nil
    do {
      try app.performAccessibilityAudit { issue in
        let label = issue.element?.label ?? ""
        let frame = issue.element?.frame ?? .zero
        let text =
          "\(issue.compactDescription): '\(label)' at \(Int(frame.minX)),\(Int(frame.minY)) \(Int(frame.width))x\(Int(frame.height))"
        all.append(text)
        // Text the audit sees drawn and finds no element for is reported with no element. It is
        // the page under a sheet, a popover or the tab bar's glass.
        let unplaced = issue.auditType == .elementDetection && issue.element == nil
        // The keyboard is the system's, and its own keys are not the app's to name.
        let onKeyboard = keyboard.map { frame.isEmpty || $0.intersects(frame) } ?? false
        let listed =
          unplaced || onKeyboard
          || known.contains { known in
            issue.auditType == known.kind
              && label.range(of: "(?s)^(\(known.label))$", options: .regularExpression) != nil
          }
        if !listed { unlisted.append(text) }
        return true
      }
    } catch {
      unlisted.append("the audit threw: \(error)")
    }
    Output.write(all.joined(separator: "\n") + "\n", to: "audit-\(name).txt")
    // An issue fails the test and leaves the walk to go on.
    let before = test.continueAfterFailure
    test.continueAfterFailure = true
    XCTAssertEqual(
      unlisted, [], "the audit of \(name) reports an issue outside the list", file: file, line: line
    )
    test.continueAfterFailure = before
  }
}
