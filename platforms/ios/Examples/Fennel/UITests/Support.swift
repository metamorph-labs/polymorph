// What every UI test shares: a launch on a named screen, and where a test
// writes what it saw. `FENNEL_SHOTS` names a folder on the host for
// screenshots and reports; without it a test writes none.

import XCTest

enum Screen: String, CaseIterable {
  case welcome, signUp, verify, signIn, reset, resetCode, setup, checkout, home, tour, invoices,
    invoice, overdue, draft, newInvoice, editInvoice, clients, client, newClient, account, plan,
    password, export, missing

  /// The screens a walk over every screen visits: all of them, or those `FENNEL_ONLY` names,
  /// comma-separated, for a quick run.
  static func chosen(_ screens: [Screen] = allCases) -> [Screen] {
    guard let only = ProcessInfo.processInfo.environment["FENNEL_ONLY"], !only.isEmpty else {
      return screens
    }
    let names = Set(only.split(separator: ",").map(String.init))
    return screens.filter { names.contains($0.rawValue) }
  }
}

extension XCUIApplication {
  /// Launches from the seed, signed in on a screen under a pairing and a mode, or signed out
  /// with no screen. `state` holds every data screen in one load state.
  static func fennel(
    _ screen: Screen?, pairing: String? = nil, mode: String? = nil, state: String? = nil,
    account: String? = nil, fresh: Bool = true, extra: [String] = []
  ) -> XCUIApplication {
    let app = XCUIApplication()
    var arguments = ["-fennel.fresh", fresh ? "YES" : "NO"]
    if let screen { arguments += ["-fennel.screen", screen.rawValue] }
    if let pairing { arguments += ["-fennel.pairing", pairing] }
    if let mode { arguments += ["-fennel.mode", mode] }
    if let state { arguments += ["-fennel.state", state] }
    if let account { arguments += ["-fennel.account", account] }
    app.launchArguments = arguments + extra
    app.launch()
    return app
  }
}

enum Output {
  static var folder: URL? {
    ProcessInfo.processInfo.environment["FENNEL_SHOTS"].map { URL(fileURLWithPath: $0) }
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
  func waited(_ seconds: TimeInterval = 15, file: StaticString = #filePath, line: UInt = #line) -> XCUIElement {
    if !waitForExistence(timeout: seconds) {
      // What was on the screen instead, for reading after the run.
      Output.shoot("missed-line\(line)")
      Output.write(XCUIApplication().debugDescription, to: "missed-line\(line).txt")
      XCTFail("\(self) did not appear", file: file, line: line)
    }
    return self
  }
}

/// Xcode's accessibility audit of what the app shows, held to a list.
///
/// The audit reads the screen as drawn, so it reports what a member draws as
/// well as what the app composes. `known` lists what it reports that the app
/// does not cause, by the kind of issue and the element's label. An issue
/// outside the list fails the test. Every issue is written to
/// `audit-<name>.txt`, listed or not, when `FENNEL_SHOTS` names a folder.
enum Audit {
  struct Known {
    let kind: XCUIAccessibilityAuditType
    /// A regular expression the whole label matches.
    let label: String
  }

  static let known: [Known] = [
    // A member that scales a system font at a fixed size by `ScaledMetric`, which the audit
    // reads as partial Dynamic Type.
    Known(kind: .dynamicType, label: ".*"),
    // A label the member holds to one line (Button, List's description, SearchInput).
    Known(kind: .textClipped, label: ".*"),
    // Contrast is measured on the pixels drawn: under the tab bar's glass the audit reads the
    // glass, and elsewhere the members' muted and status colours, which the package holds to
    // APCA and the audit holds to its own measure.
    Known(kind: .contrast, label: ".*"),
    // Progress's and Meter's bars are published as the system's ProgressView, which the audit
    // measures at the bar's height (the password's strength, first tasks, the month's invoices).
    Known(kind: .hitRegion, label: "Password strength.*|.*first tasks done|Invoices used this month.*"),
    // NumberInput publishes its editable line, one text line high, inside the 44-point box that
    // takes the tap (the editor's quantity and rate).
    Known(kind: .hitRegion, label: "Quantity|Rate"),
    // PricingTable publishes each of a plan's lines as one element of its glyph and its words,
    // which the audit measures as a control one text line high. A line is no control.
    Known(
      kind: .hitRegion,
      label:
        "(Not included, )?(5 invoices a month|3 clients|Card and transfer payments|Income reports"
        + "|Invoices and clients without limit|Automatic reminders and late fees"
        + "|Recurring invoices, quotes with deposits|Timer, expenses, tax summary"
        + "|A free seat for your accountant|Everything in Solo|Ten seats for one price"
        + "|Roles and approval before sending|A page for each client"
        + "|Next-day payouts, support in four hours)"),
    // Stat's loading Skeleton is one text line high and published as an element named "Loading".
    Known(kind: .hitRegion, label: "Loading"),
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
          "\(issue.compactDescription) [\(issue.auditType.rawValue)]: '\(label)' at \(Int(frame.minX)),\(Int(frame.minY)) \(Int(frame.width))x\(Int(frame.height))"
        all.append(text)
        // Text the audit sees drawn and finds no element for is reported with no element. It is
        // the page under a sheet, a popover or the tab bar's glass.
        let unplaced = issue.auditType == .elementDetection && issue.element == nil
        // The keyboard is the system's, and its own keys are not the app's to name. Its bar
        // publishes a button's words with no frame, which is reported at 0,0.
        let onKeyboard = keyboard.map { frame.isEmpty || $0.intersects(frame) } ?? false
        let listed = unplaced || onKeyboard || known.contains { known in
          // An issue may carry more than one kind.
          !issue.auditType.intersection(known.kind).isEmpty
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
      unlisted, [], "the audit of \(name) reports an issue outside the list", file: file, line: line)
    test.continueAfterFailure = before
  }
}
