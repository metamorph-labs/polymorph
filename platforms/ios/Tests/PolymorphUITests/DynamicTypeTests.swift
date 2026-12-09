#if os(iOS)
  import PolymorphTokens
  import SwiftUI
  import UIKit
  import XCTest

  @testable import PolymorphUI

  /// What members draw at the larger Dynamic Type sizes, which only iOS
  /// scales (`@ScaledMetric` and the text styles hold still on macOS), and
  /// what a member publishes that only UIKit's accessibility shows. Each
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

    /// A title, and a stat's label, keep their words whole: at the largest
    /// text a title whose longest word does not fit the width stops growing,
    /// so it takes fewer lines than the same text at that size would, where a
    /// short title keeps growing.
    func testATitleStopsGrowingBeforeAWordBreaks() {
      let style = PMTheme.default.text.text2xl
      func height(_ title: String, whole: Bool) -> CGFloat {
        let text = Text(title).pmTextStyle(style).fixedSize(horizontal: false, vertical: true)
        return whole
          ? size(PMWholeWords(text: title, style: style) { text }, .accessibility5, width: 340).height
          : size(text, .accessibility5, width: 340).height
      }
      let long = "Rework onboarding so a household can finish without a meter"
      XCTAssertLessThan(height(long, whole: true), height(long, whole: false) - 1, "the title breaks words")
      XCTAssertEqual(height("Tickets", whole: true), height("Tickets", whole: false), accuracy: 0.5)
      XCTAssertEqual(
        PMWholeWords<EmptyView>.sizes(from: .accessibility2),
        [.accessibility2, .accessibility1, .xxxLarge, .xxLarge, .xLarge, .large])
      XCTAssertEqual(PMWholeWords<EmptyView>.sizes(from: .small), [.small])
    }

    /// At the largest text size a List item's meta goes under its title
    /// (`list.md`, A row wraps), so the item with a meta is the item without
    /// one and the meta's line: the title does not break to make room.
    func testAListItemsMetaMovesUnderTheTitleAtTheLargestText() {
      func item(_ meta: String?) -> some View {
        PMList.Item(props: PMListItemProps(title: "Ramana Iyer", meta: meta, onSelect: {}))
      }
      let meta = "Wrote in 12 pages"
      let line = size(Text(meta).pmTextStyle(PMTheme.default.text.xs).lineLimit(1), .accessibility5)
      let gap = PMTheme.default.defaultDensity.space.s3
      let with = size(item(meta), .accessibility5, width: 390).height
      let without = size(item(nil), .accessibility5, width: 390).height
      XCTAssertLessThanOrEqual(with, without + gap + line.height + 1, "the title breaks beside the meta")
    }

    /// A MasterDetailPage's title at the largest text size stays inside the
    /// page column, from its leading inset, whatever the list pane holds.
    func testAMasterDetailPagesTitleStaysOnScreenAtTheLargestText() throws {
      let host = Host(
        PMMasterDetailPage(
          props: PMMasterDetailPageProps(
            loadStatus: .ready, title: "History of “Incident response”",
            list: AnyView(
              PMList(
                props: PMListProps(
                  label: "Changes",
                  children: AnyView(
                    PMList.Item(
                      props: PMListItemProps(
                        title: "Ramana Iyer", meta: "Wrote in 12 pages", onSelect: {},
                        leading: AnyView(PMAvatar(props: PMAvatarProps(name: "Ramana Iyer"))),
                        trailing: AnyView(PMBadge(props: PMBadgeProps(children: "Editor"))))))))),
            listLabel: "Changes", emptyState: PMEmptyStateProps(title: "Nothing picked"),
            backLabel: "All changes", onBack: {}))
        .environment(\.pmPageScrolls, false)
        .dynamicTypeSize(.accessibility5))
      defer { host.close() }
      let title = try XCTUnwrap(host.frame(prefixed: "History of"))
      XCTAssertGreaterThanOrEqual(title.minX, 0, "the title runs off the leading edge")
      XCTAssertLessThanOrEqual(title.maxX, 390, "the title runs off the trailing edge")
    }

    /// A read-only field's element is its box grown to the hit target, as a
    /// system text field publishes its box: a read-only PasswordInput's,
    /// NumberInput's and Input's value is not one line of text.
    func testAReadOnlyFieldsElementIsItsBox() throws {
      let host = Host(
        VStack {
          PMPasswordInput(
            props: PMPasswordInputProps(
              toggleLabel: "Show the secret", value: "s3cret-token", readOnly: true,
              ariaLabel: "Secret"))
          PMNumberInput(
            props: PMNumberInputProps(defaultValue: 0.5, readOnly: true, ariaLabel: "Threshold"))
          PMInput(props: PMInputProps(readOnly: true, value: "Imani", ariaLabel: "Owner"))
        }
        .padding())
      defer { host.close() }
      let least = PMTheme.default.defaultDensity.hitTarget
      for name in ["Secret", "Threshold", "Owner"] {
        let frame = try XCTUnwrap(host.frame(named: name), name)
        XCTAssertGreaterThanOrEqual(frame.height, least - 0.5, "\(name) is one line high: \(frame)")
      }
    }

    /// At the accessibility text sizes a Dashboard's stats are one track on a
    /// phone, where two would break their labels inside words; below them two.
    func testAPhonesStatRowIsOneTrackAtTheAccessibilitySizes() throws {
      func frames(_ type: DynamicTypeSize) throws -> [CGRect] {
        let host = Host(
          PMDashboard(
            props: PMDashboardProps(
              loadStatus: .ready, title: "Today", primary: AnyView(Text(verbatim: "Panels")),
              stats: [
                PMStatProps(label: "Visits", value: "48"), PMStatProps(label: "In the clinic", value: "6"),
              ]))
          // The page's scroll view drawn at rest, so its elements are published
          // in the test process (`Harness.scene`).
          .environment(\.pmPageScrolls, false)
          .dynamicTypeSize(type))
        defer { host.close() }
        return try ["Visits", "In the clinic"].map { try XCTUnwrap(host.frame(prefixed: $0), $0) }
      }
      let large = try frames(.large)
      XCTAssertEqual(large[0].minY, large[1].minY, accuracy: 1, "two across at the default size")
      let largest = try frames(.accessibility3)
      XCTAssertGreaterThan(largest[1].minY, largest[0].maxY - 1, "two across at the largest size")
    }

    /// A horizontal Stepper on a phone keeps its labels' words whole: where a
    /// column is narrower than a word, its steps stack.
    func testAStepperStacksBeforeALabelBreaksInsideAWord() throws {
      let names = ["Patient", "Service", "Time", "Confirm"]
      func frames(_ type: DynamicTypeSize) throws -> [CGRect] {
        let host = Host(
          PMStepper(
            props: PMStepperProps(steps: names.map { PMStep(label: $0) }, activeIndex: 1))
            .padding(.horizontal, 16)
            .dynamicTypeSize(type))
        defer { host.close() }
        return try names.map { try XCTUnwrap(host.frame(prefixed: $0), $0) }
      }
      let large = try frames(.large)
      XCTAssertEqual(large[0].minY, large[3].minY, accuracy: 1, "one row at the default size")
      let largest = try frames(.accessibility5)
      for (above, below) in zip(largest, largest.dropFirst()) {
        XCTAssertGreaterThan(below.minY, above.minY, "the steps stay in a row at the largest size")
      }
    }

    /// An Avatar's initials stay whole at the largest text, smaller to fit
    /// the circle, never an ellipsis: their ink is as tall as at the default
    /// size, where an ellipsis is a row of dots.
    func testAnAvatarsInitialsFitTheCircleAtTheLargestText() throws {
      func inkHeight(_ type: DynamicTypeSize) throws -> Int {
        let renderer = ImageRenderer(
          content: PMAvatar(props: PMAvatarProps(name: "Helen Marsh", size: .lg))
            .pmTheme(PMTheme.default).environment(\.colorScheme, .light).dynamicTypeSize(type))
        renderer.scale = 2
        let image = try XCTUnwrap(renderer.uiImage?.cgImage)
        let data = try XCTUnwrap(image.dataProvider?.data as Data?)
        let row = image.bytesPerRow
        let step = image.bitsPerPixel / 8
        func luma(_ x: Int, _ y: Int) -> Int {
          let i = y * row + x * step
          return Int(data[i]) + Int(data[i + 1]) + Int(data[i + 2])
        }
        let fill = luma(image.width / 2, image.height / 8)
        // Rows inside the circle whose middle pixels differ from its fill.
        let band = (image.width * 3 / 10)..<(image.width * 7 / 10)
        let inked = ((image.height / 8)..<(image.height * 7 / 8)).filter { y in
          band.contains { x in abs(luma(x, y) - fill) > 120 }
        }
        return (inked.last ?? 0) - (inked.first ?? 0)
      }
      XCTAssertGreaterThanOrEqual(
        try inkHeight(.accessibility5), try inkHeight(.large) - 2, "the initials are an ellipsis")
    }

    /// A linked card's body is one element, as a system list row that
    /// navigates is: its `label` first, then what the body reads, with the
    /// link trait, and its press. A Progress inside it is part of it, not a
    /// 4-point element of its own under the press.
    func testALinkedCardIsOneElementWithItsContent() throws {
      var opened: [String] = []
      let host = Host(
        PMCard(
          props: PMCardProps(
            href: "app://projects/7", label: "Open Onboarding", onNavigate: { opened.append($0) },
            children: AnyView(
              VStack {
                Text(verbatim: "Twelve issues open")
                PMProgress(props: PMProgressProps(value: 40, label: "Done"))
              })))
        .padding())
      defer { host.close() }
      let named = host.elements().filter { ($0.accessibilityLabel ?? "").isEmpty == false }
      XCTAssertEqual(named.count, 1, "the card's parts are elements of their own: \(named.map(\.accessibilityLabel))")
      let card = try XCTUnwrap(named.first)
      XCTAssertEqual(card.accessibilityLabel, "Open Onboarding, Twelve issues open, Done")
      XCTAssertTrue(card.accessibilityTraits.contains(.link))
      XCTAssertFalse(card.accessibilityTraits.contains(.button))
      XCTAssertTrue(card.accessibilityActivate(), "the card takes no press")
      RunLoop.main.run(until: Date().addingTimeInterval(0.2))
      XCTAssertEqual(opened, ["app://projects/7"])
    }

    /// A month grid's header is a button that swaps the weeks for a month
    /// wheel and a year wheel, as the system's graphical date picker does:
    /// a year away is one turn of the year wheel, not twelve presses.
    func testAMonthGridsHeaderJumpsByMonthAndYear() throws {
      var shown: [String] = []
      let host = Host(
        PMCalendar(
          props: PMCalendarProps(
            locale: "en-GB", focusedValue: PMCalendarDate(year: 2026, month: 12, day: 1),
            onFocusChange: { shown.append("\(Int($0.year))-\(Int($0.month))") })))
      defer { host.close() }
      let header = try XCTUnwrap(
        host.elements().first {
          $0.accessibilityLabel == "December 2026" && $0.accessibilityTraits.contains(.button)
        }, "the month and year are not a button")
      XCTAssertTrue(header.accessibilityActivate())
      RunLoop.main.run(until: Date().addingTimeInterval(0.3))
      // The wheels are the system's picker views: the month's, then the year's.
      let wheels = host.elements().compactMap { $0 as? UIPickerView }
      XCTAssertEqual(wheels.count, 2, "the month and the year wheels do not show")
      let year = try XCTUnwrap(wheels.last)
      let row = year.selectedRow(inComponent: 0) - 1
      year.selectRow(row, inComponent: 0, animated: false)
      year.delegate?.pickerView?(year, didSelectRow: row, inComponent: 0)
      RunLoop.main.run(until: Date().addingTimeInterval(0.3))
      XCTAssertEqual(shown.last, "2025-12", "turning the year wheel shows that year's month")
      XCTAssertNotNil(host.frame(named: "December 2025"), "the header names the month shown")
    }

    /// `app-shell.md`: the tab bar's root page has no navigation bar when the
    /// topbar holds nothing, and what its page scrolls up passes under a band
    /// of the shell's `bg.app` behind the status bar, as under a large-title
    /// page's bar, and not under the clock.
    func testWhatScrollsUnderTheStatusBarOfABarsRootPageIsCovered() throws {
      let host = Host(
        PMAppShell(
          props: PMAppShellProps(
            sidebar: AnyView(
              ForEach(["Home", "Library"], id: \.self) { label in
                PMAppShell.NavItem(
                  props: PMAppShellNavItemProps(
                    label: label, icon: .inbox, current: label == "Home", onSelect: {}))
              }),
            compactNavigation: .bar,
            children: AnyView(
              ScrollView {
                Color(red: 1, green: 0, blue: 0).frame(height: 3000)
              }
              .defaultScrollAnchor(.bottom))))
        .environment(\.pmShellLayout, .stack),
        size: UIScreen.main.bounds.size)
      defer { host.close() }
      RunLoop.main.run(until: Date().addingTimeInterval(1))
      let top = host.window.safeAreaInsets.top
      XCTAssertGreaterThan(top, 20, "the window has no status bar to measure under")
      let picture = UIGraphicsImageRenderer(bounds: host.window.bounds).image { drawing in
        host.window.layer.render(in: drawing.cgContext)
      }
      let pixel = try XCTUnwrap(picture.cgImage?.cropping(to: CGRect(
        x: picture.size.width / 2 * picture.scale, y: top / 2 * picture.scale, width: 1, height: 1)))
      var rgba = [UInt8](repeating: 0, count: 4)
      let context = try XCTUnwrap(
        CGContext(
          data: &rgba, width: 1, height: 1, bitsPerComponent: 8, bytesPerRow: 4,
          space: CGColorSpaceCreateDeviceRGB(),
          bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue))
      context.draw(pixel, in: CGRect(x: 0, y: 0, width: 1, height: 1))
      XCTAssertFalse(
        rgba[0] > 200 && rgba[1] < 60 && rgba[2] < 60,
        "the page's content is drawn under the status bar: \(rgba)")
    }

    /// A FormField's `labelEnd` under its label wraps to the field's width at
    /// the largest text size, rather than run past the field on one line.
    func testALabelEndUnderTheLabelStaysInsideTheField() throws {
      let width: CGFloat = 264
      let field = VStack(spacing: 0) {
        PMFormField(
          props: PMFormFieldProps(
            label: "Password",
            labelEnd: AnyView(
              PMLink(
                props: PMLinkProps(
                  href: "#reset", variant: .standalone, children: "Forgot your password?"))),
            children: AnyView(PMInput(props: PMInputProps(type: .password)))))
        Spacer(minLength: 0)
      }
      .frame(width: width)
      .pmTheme(PMTheme.default)
      .dynamicTypeSize(.accessibility3)
      let host = Host(field, size: CGSize(width: width, height: 600))
      defer { host.close() }
      let link = try XCTUnwrap(
        host.elements().first { $0.accessibilityLabel == "Forgot your password?" })
      XCTAssertLessThanOrEqual(link.accessibilityFrame.maxX, width + 0.5)
    }

    /// An Input is never squeezed below its line: offered less height than its
    /// text needs at the largest text size, it keeps its own height, so the
    /// box a person taps holds the line UIKit draws.
    func testAnInputOfferedTooLittleHeightKeepsItsLine() throws {
      final class Boxes { var heights: [CGFloat] = [] }
      let boxes = Boxes()
      func input() -> some View {
        PMInput(props: PMInputProps(placeholder: "you@example.com", type: .email))
      }
      let own = UIHostingController(
        rootView: input().pmTheme(PMTheme.default).dynamicTypeSize(.accessibility5)
      ).sizeThatFits(in: CGSize(width: 264, height: CGFloat.greatestFiniteMagnitude)).height
      // The stack offers the field half of its 30 points first, the share a
      // field less flexible than its neighbour gets.
      let squeezed = VStack(spacing: 0) {
        input()
        Spacer(minLength: 0)
      }
      .frame(width: 264, height: 30, alignment: .top)
      .backgroundPreferenceValue(PMTapBoxKey.self) { anchors in
        GeometryReader { proxy in
          Color.clear.onAppear { boxes.heights = anchors.map { proxy[$0].height } }
        }
      }
      .pmTheme(PMTheme.default)
      .dynamicTypeSize(.accessibility5)
      let host = Host(squeezed, size: CGSize(width: 264, height: 200))
      defer { host.close() }
      XCTAssertGreaterThan(own, 44)
      let box = try XCTUnwrap(boxes.heights.first)
      XCTAssertEqual(box, own, accuracy: 0.5)
    }

    /// A view hosted in a window, and the frames of its accessibility elements.
    @MainActor
    /// A citation mark in Markdown's prose is said as a Citation is named,
    /// "{index}. {title}" (`citation.md`), not by its number alone, and a
    /// mark whose source has an address opens by that name.
    func testAMarkdownCitationIsNamedByItsNumberAndItsTitle() throws {
      let host = Host(
        PMMarkdown(
          props: PMMarkdownProps(
            sources: [
              PMCitationSource(title: "Rider survey", href: "https://example.com/survey"),
              PMCitationSource(title: "Stop audit"),
            ],
            children:
              "Run the N4 every 20 minutes [1] and light the worst stops [2]. See the "
              + "[timetable](https://example.com/n4)."))
        .padding())
      defer { host.close() }
      let labels = host.elements().compactMap(\.accessibilityLabel)
      let paragraph = try XCTUnwrap(labels.first { $0.hasPrefix("Run the N4") }, "\(labels)")
      XCTAssertTrue(paragraph.contains("1. Rider survey"), paragraph)
      XCTAssertTrue(paragraph.contains("2. Stop audit"), paragraph)
      let element = try XCTUnwrap(host.elements().first { $0.accessibilityLabel == paragraph })
      let actions = (element.accessibilityCustomActions ?? []).map(\.name)
      // Its own label takes the text's links rotor away, so every link is an action.
      XCTAssertEqual(Set(actions), ["1. Rider survey", "timetable"])
    }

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

      /// The frame of the first element whose name starts with `name`.
      func frame(prefixed name: String) -> CGRect? {
        elements().first { $0.accessibilityLabel?.hasPrefix(name) == true }?.accessibilityFrame
      }
    }
  }
#endif
