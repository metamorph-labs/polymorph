#if os(macOS)
  import AppKit
  import PolymorphTokens
  import SwiftUI
  import XCTest

  @testable import PolymorphUI

  /// What AppShell draws for its destinations (`app-shell.md`, The bar on a
  /// phone), read through the accessibility tree AppKit publishes: the bar
  /// when the rail is one to five NavItems with no foot, the stack and its
  /// drawer otherwise, and a NavItem's press. The scene is
  /// `BehaviourTests.Scene`, with the compact container fixed, as on an iPhone.
  @MainActor
  final class ShellBehaviourTests: XCTestCase {
    typealias Scene = BehaviourTests.Scene

    override func setUp() async throws {
      _ = NSApplication.shared.perform(
        NSSelectorFromString("accessibilitySetValue:forAttribute:"),
        with: NSNumber(value: true), with: "AXEnhancedUserInterface" as NSString)
    }

    private static let labels = ["Inbox", "Archive", "Members", "Reports", "Schedule", "Settings"]

    /// A shell on a phone whose rail is `count` NavItems, the first current,
    /// each reporting its press.
    private func shell(
      _ count: Int, compact: PMAppShellCompactNavigation? = .bar, foot: Bool = false,
      pressed: @escaping @MainActor (String) -> Void = { _ in }
    ) -> some View {
      PMAppShell(
        props: PMAppShellProps(
          children: AnyView(Text(verbatim: "Every ticket")),
          compactNavigation: compact,
          sidebar: AnyView(
            ForEach(Array(Self.labels.prefix(count).enumerated()), id: \.offset) { index, label in
              PMAppShell.NavItem(
                props: PMAppShellNavItemProps(
                  current: index == 0, icon: .inbox, label: label, onSelect: { pressed(label) }))
            }),
          sidebarFooter: foot ? AnyView(Text(verbatim: "Rowan Ellis")) : nil)
      )
      .environment(\.pmShellLayout, .stack)
    }

    /// The content region's attributes, from its identifier.
    private func frame(_ scene: Scene) -> [String: String]? {
      Scene.elements(in: scene.host).lazy.compactMap {
        PMMember.parse(self.attribute($0, "accessibilityIdentifier") ?? "")
      }.first { $0.name == "AppShell" && $0.attributes["part"] == nil }?.attributes
    }

    /// A rail of three NavItems on a phone that asks for the bar is the bar:
    /// the content region says so, and the page is drawn in it.
    func testARailThatFitsIsTheBar() throws {
      let scene = Scene(shell(3), size: CGSize(width: 390, height: 700))
      defer { scene.close() }
      let found = try XCTUnwrap(frame(scene), "the shell draws no content region")
      XCTAssertEqual(found["bar"], "true")
      XCTAssertNotNil(scene.element(named: "Every ticket"), "the bar draws no page")
    }

    /// Six do not fit, a foot has no place in the bar, and a frame that does
    /// not ask for it keeps the drawer: each is the stack. (AppKit keeps a
    /// navigation bar's buttons in the window's toolbar, outside the hosted
    /// view, so the menu button is not read here.)
    func testARailThatDoesNotFitIsTheStackAndItsDrawer() throws {
      for (label, view) in [
        ("six", AnyView(shell(6))),
        ("a foot", AnyView(shell(3, foot: true))),
        ("no prop", AnyView(shell(3, compact: nil))),
      ] {
        let scene = Scene(view, size: CGSize(width: 390, height: 700))
        defer { scene.close() }
        let found = try XCTUnwrap(frame(scene), "\(label): the shell draws no content region")
        XCTAssertNil(found["bar"], "\(label): the shell draws the bar")
        XCTAssertEqual(found["layout"], "stack", "\(label): the shell draws no stack")
        XCTAssertNotNil(scene.element(named: "Every ticket"), "\(label): the stack draws no page")
      }
    }

    /// A NavItem in the rail is one element named by its label, the current
    /// one selected, and a press on it runs `onSelect`.
    func testANavItemInTheRailIsOneControlThatRunsItsPress() throws {
      var pressed: [String] = []
      let scene = Scene(
        VStack(spacing: 0) {
          PMAppShell.NavItem(
            props: PMAppShellNavItemProps(current: true, icon: .inbox, label: "Inbox", onSelect: { pressed.append("Inbox") }))
          PMAppShell.NavItem(
            props: PMAppShellNavItemProps(icon: .archive, label: "Archive", onSelect: { pressed.append("Archive") }))
        })
      defer { scene.close() }
      let archive = try XCTUnwrap(scene.element(role: .button, named: "Archive"))
      press(archive)
      XCTAssertEqual(pressed, ["Archive"])
      let inbox = try XCTUnwrap(scene.element(role: .button, named: "Inbox"))
      XCTAssertEqual(attribute(inbox, "isAccessibilitySelected"), "1", "the current item is not selected")
    }

    // MARK: Helpers

    private func press(_ element: NSObject) {
      _ = element.perform(NSSelectorFromString("accessibilityPerformPress"))
      RunLoop.main.run(until: Date().addingTimeInterval(0.2))
    }

    /// An attribute by its accessor's name. SwiftUI's nodes implement the
    /// accessors without declaring the protocols, so they are read by name.
    private func attribute(_ element: NSObject, _ name: String) -> String? {
      guard element.responds(to: NSSelectorFromString(name)) else { return nil }
      return element.value(forKey: name).map { "\($0)" }
    }
  }
#endif
