// What every UI test shares: a launch on a named screen, and where a test
// writes what it saw. `TIDEMARK_SHOTS` names a folder on the host for
// screenshots and reports; without it a test writes none.

import XCTest

enum Screen: String, CaseIterable {
  case overview, reports, report, new, accounts, account, drill, segments, segment, newsegment
  case annotations, annotation, details, newreport, settings, search

  /// The screens that load data, and so have a loading, an empty and a failed state.
  static let data: [Screen] = [.overview, .reports, .report, .accounts, .account, .segments, .annotations]
}

extension XCUIApplication {
  /// Launches signed in on a screen, as an account, under a pairing and a mode.
  /// With no screen, the app opens on sign-in with the demo's data fresh.
  static func tidemark(
    _ screen: Screen?, account: String? = nil, pairing: String? = nil, mode: String? = nil,
    state: String? = nil, extra: [String] = []
  ) -> XCUIApplication {
    let app = XCUIApplication()
    var arguments = ["-tidemark.fresh", "YES"]
    if let screen { arguments += ["-tidemark.screen", screen.rawValue] }
    if let account { arguments += ["-tidemark.account", account] }
    if let pairing { arguments += ["-tidemark.pairing", pairing] }
    if let mode { arguments += ["-tidemark.mode", mode] }
    if let state { arguments += ["-tidemark.state", state] }
    app.launchArguments = arguments + extra
    app.launch()
    return app
  }
}

enum Output {
  static var folder: URL? {
    ProcessInfo.processInfo.environment["TIDEMARK_SHOTS"].map { URL(fileURLWithPath: $0) }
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
  func waited(_ seconds: TimeInterval = 8, file: StaticString = #filePath, line: UInt = #line) -> XCUIElement {
    XCTAssertTrue(waitForExistence(timeout: seconds), "\(self) did not appear", file: file, line: line)
    return self
  }
}

extension XCUIApplication {
  /// The first element of a kind whose name starts with the words given.
  func named(_ type: XCUIElement.ElementType, startingWith prefix: String) -> XCUIElement {
    descendants(matching: type).matching(NSPredicate(format: "label BEGINSWITH %@", prefix)).firstMatch
  }

  /// The text with these words, in any case: a section's heading is drawn in capitals.
  func text(_ words: String) -> XCUIElement {
    staticTexts.matching(NSPredicate(format: "label ==[c] %@", words)).firstMatch
  }

  /// Closes the keyboard's own first-use tip, which the simulator shows over the keyboard
  /// once, when it is there.
  func keyboardTipDismissed() {
    let tip = buttons["Continue"]
    if tip.waitForExistence(timeout: 2) { tip.tap() }
  }

  /// Scrolls until the element can be pressed: down the page, then back up it.
  func reach(_ element: XCUIElement, swipes: Int = 12) {
    var left = swipes
    while !(element.exists && element.isHittable) && left > 0 {
      swipeUp(velocity: .slow)
      left -= 1
    }
    left = swipes * 2
    while !(element.exists && element.isHittable) && left > 0 {
      swipeDown(velocity: .slow)
      left -= 1
    }
  }
}

/// Xcode's accessibility audit of what the app shows, held to a list.
///
/// The audit reads the screen as drawn, so it reports what a member draws as
/// well as what the app composes. `known` lists what it reports that the app
/// does not cause, by the kind of issue and the element's label. An issue
/// outside the list fails the test. Every issue is written to
/// `audit-<name>.txt`, listed or not, when `TIDEMARK_SHOTS` names a folder.
enum Audit {
  struct Known {
    let kind: XCUIAccessibilityAuditType
    /// A regular expression the whole label matches.
    let label: String
  }

  static let known: [Known] = [
    // Stat's figures, Tabs' triggers, EmptyState's words and Badge: the members scale a system
    // font at a fixed size by `ScaledMetric`, which the audit reads as partial.
    Known(kind: .dynamicType, label: ".*"),
    // A label held to one line (Button, a Select's value, List's description), which the
    // members truncate by design at the largest sizes.
    Known(kind: .textClipped, label: ".*"),
    // Contrast is measured on the pixels drawn. Under the tab bar's glass the audit reads the
    // glass. Elsewhere it reports the members' muted and status colours, which the package holds
    // to APCA and the audit holds to its own measure.
    Known(kind: .contrast, label: ".*"),
    // Stat's loading placeholder publishes its spoken "Loading" as an element the audit holds
    // to 44 points.
    Known(kind: .hitRegion, label: "Loading"),
  ]

  /// Progress and Meter publish their bar, 4 points high, as an element the audit holds to
  /// 44 points. A bar is read, not pressed.
  static func isBar(_ frame: CGRect) -> Bool { frame.height <= 8 && frame.width > 40 }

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
        // the page under a sheet or the tab bar's glass.
        let unplaced = issue.auditType == .elementDetection && issue.element == nil
        // The keyboard is the system's, and its own keys are not the app's to name.
        let onKeyboard = keyboard.map { frame.isEmpty || $0.intersects(frame) } ?? false
        let bar = issue.auditType == .hitRegion && isBar(frame)
        let listed =
          unplaced || onKeyboard || bar
          || known.contains { known in
            issue.auditType == known.kind
              && label.range(of: "^(\(known.label))$", options: .regularExpression) != nil
          }
        if !listed { unlisted.append(text) }
        return true
      }
    } catch {
      unlisted.append("the audit threw: \(error)")
    }
    Output.write(all.joined(separator: "\n") + "\n", to: "audit-\(name).txt")
    let before = test.continueAfterFailure
    test.continueAfterFailure = true
    XCTAssertEqual(
      unlisted, [], "the audit of \(name) reports an issue outside the list", file: file, line: line)
    test.continueAfterFailure = before
  }
}
