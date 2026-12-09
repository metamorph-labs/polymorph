#if os(iOS)
  import PolymorphTokens
  import SwiftUI
  import UIKit
  import XCTest

  @testable import PolymorphUI

  /// What members draw at the larger Dynamic Type sizes, which only iOS
  /// scales (`@ScaledMetric` and the text styles hold still on macOS). Each
  /// view is rendered with `ImageRenderer` at a text size, or hosted in a
  /// window, and measured. It runs where UIKit does, on the simulator, in the
  /// audit's run of `PolymorphUITests`.
  @MainActor
  final class DynamicTypeTests: XCTestCase {
    override func setUp() async throws {
      // SwiftUI publishes its elements once accessibility automation is on
      // (`AccessibilityAuditTests`).
      guard let library = dlopen("/usr/lib/libAccessibility.dylib", RTLD_NOW),
        let setter = dlsym(library, "_AXSSetAutomationEnabled")
      else { return }
      typealias Setter = @convention(c) (Int32) -> Void
      unsafeBitCast(setter, to: Setter.self)(1)
    }

    /// The size `view` draws at, at its ideal width or in `width`, at `type`.
    private func size(_ view: some View, _ type: DynamicTypeSize, width: CGFloat? = nil) -> CGSize {
      let renderer = ImageRenderer(
        content: view.frame(width: width).fixedSize(horizontal: width == nil, vertical: true)
          .pmTheme(PMTheme.default).dynamicTypeSize(type))
      return renderer.cgImage.map {
        CGSize(width: CGFloat($0.width) / renderer.scale, height: CGFloat($0.height) / renderer.scale)
      } ?? .zero
    }

    /// An icon beside a label grows with Dynamic Type as the label does, as a
    /// symbol in a system control's label grows: a Button's icon, a
    /// checkbox's box, and an Icon in a slot beside a row's text. An Icon on
    /// its own and an icon-only Button's icon keep their size.
    func testAnIconBesideALabelGrowsWithTheText() {
      // The icon and its gap: a Button with the icon less the same Button without.
      func icon(_ type: DynamicTypeSize) -> CGFloat {
        size(PMButton(props: PMButtonProps(label: "Archive", icon: .archive)), type).width
          - size(PMButton(props: PMButtonProps(label: "Archive")), type).width
      }
      XCTAssertGreaterThan(icon(.accessibility3), icon(.large) + 4, "a Button's icon keeps its size")

      // The box and its gap: a Checkbox less its label.
      func box(_ type: DynamicTypeSize) -> CGFloat {
        size(PMCheckbox(props: PMCheckboxProps(label: "Has an attachment")), type).width
          - size(Text("Has an attachment").pmTextStyle(PMTheme.default.text.sm), type).width
      }
      XCTAssertGreaterThan(box(.accessibility3), box(.large) + 4, "the checkbox's box keeps its size")

      let alone = PMIcon(props: PMIconProps(name: .inbox))
      XCTAssertEqual(
        size(alone, .accessibility3).width, size(alone, .large).width, accuracy: 0.5,
        "an icon on its own grows")
      XCTAssertGreaterThan(
        size(alone.environment(\.pmIconBesideText, true), .accessibility3).width,
        size(alone, .large).width + 4, "an icon beside a row's text keeps its size")
      let iconOnly = PMButton(props: PMButtonProps(label: "Archive", icon: .archive, iconOnly: true))
      XCTAssertEqual(
        size(iconOnly.environment(\.pmIconBesideText, true), .accessibility3).width,
        size(iconOnly, .large).width, accuracy: 0.5, "an icon-only Button's icon grows")
    }

    /// At the largest text SplitButton's chevron half is as tall as the
    /// primary half, one control, and grows its glyph with the label.
    func testSplitButtonsHalvesAreOneHeight() throws {
      let split = PMSplitButton(
        props: PMSplitButtonProps(
          label: "New issue",
          entries: [.item(PMMenuItemEntry(label: "From a template", onSelect: {}))],
          menuLabel: "More ways to add", icon: .add))
      let host = Host(split.dynamicTypeSize(.accessibility3))
      defer { host.close() }
      let primary = try XCTUnwrap(host.frame(named: "New issue"))
      let chevron = try XCTUnwrap(host.frame(named: "More ways to add"))
      XCTAssertGreaterThan(primary.height, 44, "the primary half does not grow")
      XCTAssertEqual(chevron.height, primary.height, accuracy: 0.5, "the halves differ in height")
    }

    /// A view hosted in a window, and the frames of its accessibility elements.
    @MainActor
    struct Host {
      let window: UIWindow

      init(_ view: some View, size: CGSize = CGSize(width: 390, height: 844)) {
        window = UIWindow(frame: CGRect(origin: .zero, size: size))
        window.rootViewController = UIHostingController(rootView: view.pmTheme(PMTheme.default))
        window.makeKeyAndVisible()
        window.layoutIfNeeded()
        RunLoop.main.run(until: Date().addingTimeInterval(0.3))
      }

      func close() {
        window.isHidden = true
        window.rootViewController = nil
      }

      /// Every element under `root`, at any depth, in order.
      static func elements(in root: NSObject) -> [NSObject] {
        let children: [NSObject]
        let count = root.accessibilityElementCount()
        if let declared = root.accessibilityElements {
          children = declared.compactMap { $0 as? NSObject }
        } else if count != NSNotFound, count > 0 {
          children = (0..<count).compactMap { root.accessibilityElement(at: $0) as? NSObject }
        } else {
          children = (root as? UIView)?.subviews ?? []
        }
        return children.flatMap { [$0] + elements(in: $0) }
      }

      func elements() -> [NSObject] {
        Self.elements(in: window.rootViewController?.view ?? window)
      }

      /// The frame of the first element named `name`, in the window's points.
      func frame(named name: String) -> CGRect? {
        elements().first { $0.accessibilityLabel == name }?.accessibilityFrame
      }
    }
  }
#endif
