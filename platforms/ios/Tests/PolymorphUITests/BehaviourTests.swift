#if os(macOS)
  import AppKit
  import PolymorphTokens
  import SwiftUI
  import XCTest

  @testable import PolymorphUI

  /// What members do when a person acts on them, which a render cannot show:
  /// each member is hosted in a window, pressed through the accessibility tree
  /// as an assistive client presses it, typed into through the window's field
  /// editor, or sent keys and clicks as the window's events, and what it
  /// reports and exposes is read back.
  @MainActor
  final class BehaviourTests: XCTestCase {
    override func setUp() async throws {
      // SwiftUI builds its accessibility nodes once an assistive client asks;
      // setting `AXEnhancedUserInterface`, as such a client does, turns them on.
      _ = NSApplication.shared.perform(
        NSSelectorFromString("accessibilitySetValue:forAttribute:"),
        with: NSNumber(value: true), with: "AXEnhancedUserInterface" as NSString)
    }

    // MARK: Identity

    func testAnIdentifierValueKeepsItsSpacesAndPercentSigns() {
      let member = PMMember(
        "Tabs", attributes: ["active": "100% done now", "orientation": "horizontal"])
      XCTAssertEqual(
        member.identifier, "member:Tabs active=100%25%20done%20now orientation=horizontal")
      let parsed = PMMember.parse(member.identifier)
      XCTAssertEqual(parsed?.name, "Tabs")
      XCTAssertEqual(parsed?.attributes, ["active": "100% done now", "orientation": "horizontal"])
    }

    // MARK: Choices

    func testAControlledCheckboxReportsATapOnce() throws {
      var reported: [PMCheckedState] = []
      let scene = Scene(
        PMCheckbox(
          props: PMCheckboxProps(
            label: "Notify me", checked: .unchecked, onCheckedChange: { reported.append($0) })))
      defer { scene.close() }
      let box = try XCTUnwrap(scene.element(role: .checkBox, named: "Notify me"))
      press(box)
      XCTAssertEqual(reported, [.checked], "a tap reports the choice once")
    }

    /// The circle's border follows the recipe's rules as CSS resolves them:
    /// `radio-group.module.css`, where the invalid rule (0,3,0) outranks the
    /// checked one (0,2,0) and `.circle[data-disabled]` (0,2,0), and the hover
    /// rules, (0,3,0) later in the file and (0,4,0), outrank the invalid one.
    func testACircleBorderFollowsTheRecipesCascade() {
      let colors = PMTheme.default.colors
      let border = { (enabled: Bool, checked: Bool, invalid: Bool, active: Bool) in
        PMRadioGroup.circleBorder(
          colors, enabled: enabled, checked: checked, invalid: invalid, active: active)
      }
      XCTAssertEqual(border(true, false, false, false), colors.borderField)
      XCTAssertEqual(border(true, true, false, false), colors.accentBg)
      XCTAssertEqual(border(true, false, false, true), colors.borderStrong)
      XCTAssertEqual(border(true, true, false, true), colors.accentBgHover)
      XCTAssertEqual(
        border(true, true, true, false), colors.dangerBorder, "invalid outranks checked")
      XCTAssertEqual(border(true, false, true, false), colors.dangerBorder)
      XCTAssertEqual(
        border(true, true, true, true), colors.accentBgHover, "checked hover outranks invalid")
      XCTAssertEqual(border(true, false, true, true), colors.borderStrong, "hover outranks invalid")
      XCTAssertEqual(border(false, true, false, false), colors.borderSubtle)
      XCTAssertEqual(border(false, false, false, false), colors.borderSubtle)
      XCTAssertEqual(border(false, true, true, false), colors.borderSubtle)
      XCTAssertEqual(
        border(false, false, true, false), colors.dangerBorder, "invalid outranks disabled")
    }

    func testSegmentsDivideTheTrackEqually() throws {
      let scene = Scene(
        PMSegmentedControl(
          props: PMSegmentedControlProps(
            options: [
              PMSegmentedControlOption(value: "all", label: "All"),
              PMSegmentedControlOption(value: "waiting", label: "Waiting on the customer"),
              PMSegmentedControlOption(value: "mine", label: "Mine"),
            ],
            label: "Queue")))
      defer { scene.close() }
      let widths = try ["All", "Waiting on the customer", "Mine"].map { label in
        try XCTUnwrap(scene.element(role: .button, named: label).map(frame)).width
      }
      XCTAssertEqual(Set(widths).count, 1, "the segments are \(widths) wide")
    }

    /// Four short labels on a phone keep their words: offered less than its
    /// natural width, a segment's side padding gives way down to `space.3`
    /// before its label is cut, so "Favourites" keeps the width it needs in a
    /// quarter of a 370-point row. The track's natural width still counts the
    /// whole padding.
    func testPaddingGivesWayBeforeALabelIsCut() throws {
      let theme = PMTheme.default
      let metrics = PMControlMetrics(.md, theme)
      let least = theme.defaultDensity.space.s3
      let labels = ["Everyone", "Work", "Personal", "Favourites"]
      func natural(_ label: String) -> CGFloat {
        let renderer = ImageRenderer(
          content: Text(label).pmTextStyle(metrics.text).fixedSize().pmTheme(theme))
        return renderer.cgImage.map { CGFloat($0.width) / renderer.scale } ?? 0
      }
      let widest = try XCTUnwrap(labels.map(natural).max())
      let row: CGFloat = 370
      let share = row / CGFloat(labels.count)
      XCTAssertGreaterThan(widest + 2 * metrics.padding, share, "the full padding would cut a label")
      XCTAssertLessThanOrEqual(widest + 2 * least, share, "the least padding keeps the label")

      let control = PMSegmentedControl(
        props: PMSegmentedControlProps(
          options: labels.map { PMSegmentedControlOption(value: $0, label: $0) }, label: "Show"))
      let alone = Scene(control.fixedSize(), size: CGSize(width: 600, height: 120))
      let segment = try XCTUnwrap(alone.element(role: .button, named: "Favourites").map(frame))
      alone.close()
      XCTAssertEqual(segment.width, widest + 2 * metrics.padding, accuracy: 1, "the natural share")

      let scene = Scene(control.frame(width: row), size: CGSize(width: row, height: 120))
      defer { scene.close() }
      let narrow = try XCTUnwrap(scene.element(role: .button, named: "Favourites").map(frame))
      XCTAssertEqual(narrow.width, share, accuracy: 1)
      let renderer = ImageRenderer(
        content: control.frame(width: row).pmTheme(theme).environment(\.colorScheme, .light))
      renderer.scale = 2
      // The last segment's ink, from its first to its last drawn column, is
      // the whole label's width: a cut label ends in an ellipsis short of it.
      let image = NSBitmapImageRep(cgImage: try XCTUnwrap(renderer.cgImage))
      let track = try XCTUnwrap(image.colorAt(x: image.pixelsWide - 4, y: image.pixelsHigh / 2))
      let start = Int((share * 3 + 4) * 2)
      let rows = (image.pixelsHigh / 3)..<(image.pixelsHigh * 2 / 3)
      let inked = (start..<(image.pixelsWide - 4)).filter { x in
        rows.contains { y in
          guard let pixel = image.colorAt(x: x, y: y) else { return false }
          return abs(pixel.brightnessComponent - track.brightnessComponent) > 0.25
        }
      }
      let ink = CGFloat((inked.last ?? 0) - (inked.first ?? 0)) / 2
      XCTAssertGreaterThan(ink, widest - 4, "the label is cut: \(ink) of \(widest) points drawn")
    }

    /// Beside a sibling that takes any width, as a search field or a line of
    /// text does, the control keeps its natural width at the default text
    /// size and the sibling gives way.
    func testSegmentsKeepTheirWidthBesideAFlexibleSibling() throws {
      let options = ["All", "Waiting", "Mine"].map {
        PMSegmentedControlOption(value: $0.lowercased(), label: $0)
      }
      let control = PMSegmentedControl(
        props: PMSegmentedControlProps(options: options, label: "Queue"))
      let alone = Scene(control.fixedSize())
      let natural = try XCTUnwrap(alone.element(role: .button, named: "Waiting").map(frame)).width
      alone.close()
      let scene = Scene(
        HStack {
          control
          Text(verbatim: "Showing 24 of 120 tickets in the queue")
        })
      defer { scene.close() }
      let width = try XCTUnwrap(scene.element(role: .button, named: "Waiting").map(frame)).width
      XCTAssertEqual(width, natural, accuracy: 0.5, "the segment keeps its natural width")
    }

    // MARK: FilterBar

    private func filterBar(fold: PMFilterBarFold, messages: PMFilterBarMessages? = nil)
      -> PMFilterBar
    {
      PMFilterBar(
        props: PMFilterBarProps(
          isFiltered: true,
          onClear: {},
          resultCount: PMFilterResultCount(shown: 4, total: 27),
          fold: fold,
          messages: messages,
          children: AnyView(
            ForEach(["Status", "Assignee"], id: \.self) {
              PMButton(props: PMButtonProps(label: $0, appearance: .outlineNeutral, size: .sm))
            })))
    }

    /// Below the 36rem line, measured from the bar's own width, the filters are
    /// behind one control, and the clear button stays in the row.
    func testANarrowBarFoldsItsFiltersBehindOneControl() throws {
      let scene = Scene(filterBar(fold: .narrow), size: CGSize(width: 360, height: 240))
      defer { scene.close() }
      XCTAssertNotNil(scene.element(role: .button, named: "Filters"))
      XCTAssertNil(scene.element(role: .button, named: "Status"), "a filter stayed in the row")
      XCTAssertNotNil(scene.element(role: .button, named: "Clear filters"))
    }

    func testAWideBarKeepsItsFiltersInTheRow() throws {
      let scene = Scene(filterBar(fold: .narrow), size: CGSize(width: 800, height: 240))
      defer { scene.close() }
      XCTAssertNotNil(scene.element(role: .button, named: "Status"))
      XCTAssertNil(scene.element(role: .button, named: "Filters"))
    }

    func testABarFoldedAtEveryWidthFoldsWhenWide() throws {
      let scene = Scene(filterBar(fold: .always), size: CGSize(width: 800, height: 240))
      defer { scene.close() }
      XCTAssertNotNil(scene.element(role: .button, named: "Filters"))
      XCTAssertNil(scene.element(role: .button, named: "Status"))
    }

    /// A bar that folds keeps its filters, while wide, as compact fields of
    /// one width that share the row, each at the top of its line, so the
    /// labels of fields of different heights line up: a Slider that shows its
    /// value is taller than a Select by the value's line (`filter-bar.md`,
    /// Recipe).
    func testAWideBarKeepsItsFiltersCompactWithTheirLabelsOnOneLine() throws {
      let filters = AnyView(
        Group {
          PMFormField(
            props: PMFormFieldProps(
              label: "Rating",
              children: AnyView(
                PMSelect(
                  props: PMSelectProps(
                    options: [.option(PMSelectOption(value: "4", label: "4 or more"))], size: .sm,
                    emptyOption: "Any rating")))))
          PMFormField(
            props: PMFormFieldProps(
              label: "Price per night",
              children: AnyView(
                PMSlider(props: PMSliderProps(defaultValue: 120, max: 300, showValue: true)))))
          PMFormField(
            props: PMFormFieldProps(
              label: "Guests",
              children: AnyView(PMNumberInput(props: PMNumberInputProps(defaultValue: 2, size: .sm)))))
        })
      // A bar offered no width is the 36rem line wide; this one is given a page's width.
      let scene = Scene(
        PMFilterBar(
          props: PMFilterBarProps(isFiltered: false, onClear: {}, fold: .narrow, children: filters)
        )
        .frame(width: 1000),
        size: CGSize(width: 1100, height: 300))
      defer { scene.close() }
      let compact = PMTheme.default.defaultDensity.space.s10 * PMRecipe.filterBarFilterWidth
      let fields = Scene.elements(in: scene.host).filter {
        ($0.value(forKey: "accessibilityIdentifier") as? String)?.hasPrefix("member:FormField") ?? false
      }
      XCTAssertEqual(fields.count, 3)
      let frames = fields.map { ($0 as AnyObject).accessibilityFrame() as CGRect }
      for frame in frames {
        XCTAssertEqual(frame.width, compact, accuracy: 1, "a filter is \(frame.width) wide, not \(compact)")
      }
      // Each field's label is its first line, so fields whose tops are level have their labels on
      // one line. AppKit's screen coordinates grow upwards: a field's top is its frame's maxY.
      let tops = frames.map(\.maxY)
      XCTAssertTrue(tops.allSatisfy { abs($0 - tops[0]) < 1 }, "the fields' tops are at \(tops)")
    }

    /// A key the app gives replaces its default, and a key it leaves out keeps it.
    func testTheBarTakesItsWordsOneAtATime() throws {
      let scene = Scene(
        filterBar(fold: .always, messages: PMFilterBarMessages(filters: "Filtres")),
        size: CGSize(width: 800, height: 240))
      defer { scene.close() }
      XCTAssertNotNil(scene.element(role: .button, named: "Filtres"))
      XCTAssertNotNil(scene.element(role: .button, named: "Clear filters"))
    }

    // MARK: SettingsRow

    /// A control that leaves the text column less than its basis moves under
    /// the text and stays inside the row; a narrow one stays beside the label.
    func testASettingsRowStacksWhenItsControlDoesNotFitBesideTheLabel() throws {
      let wide = "Choose one of the longest options"
      let scene = Scene(
        VStack(spacing: 0) {
          PMSettingsRow(
            props: PMSettingsRowProps(
              label: "Currency",
              control: AnyView(
                PMButton(props: PMButtonProps(label: wide, appearance: .outlineNeutral)))))
          PMSettingsRow(
            props: PMSettingsRowProps(
              label: "Mobile push",
              control: AnyView(
                PMButton(props: PMButtonProps(label: "On", appearance: .outlineNeutral, size: .sm)))))
        }.frame(width: 320), size: CGSize(width: 320, height: 400))
      defer { scene.close() }
      let rows = Scene.elements(in: scene.host).filter {
        ($0.value(forKey: "accessibilityIdentifier") as? String)?.hasPrefix("member:SettingsRow")
          == true
      }
      XCTAssertEqual(rows.count, 2)
      let stacked = try XCTUnwrap(rows.first.map(frame))
      let beside = try XCTUnwrap(rows.last.map(frame))
      XCTAssertGreaterThan(
        stacked.height, beside.height * 1.5, "the wide control did not move under the label")
      XCTAssertLessThanOrEqual(stacked.maxX, 320.5)
    }

    /// A control that shows its own words keeps them as the row's name, and
    /// the row's label goes first in the hint (WCAG 2.5.3): a Button's label, a
    /// Link's text, the label a Checkbox or a Switch draws. An icon-only Button
    /// and a Switch with no label of its own take the row's label as their name.
    func testASettingsRowKeepsAControlsOwnWordsAsItsName() throws {
      let row = { (label: String, description: String?, control: AnyView) in
        PMSettingsRow(props: PMSettingsRowProps(label: label, control: control, description: description))
      }
      let scene = Scene(
        VStack(spacing: 0) {
          row("Signed in as Ada Lovelace", nil, AnyView(PMButton(props: PMButtonProps(label: "Sign out"))))
          row(
            "Billing", "Invoices and the card on file.",
            AnyView(
              PMLink(
                props: PMLinkProps(
                  href: "https://example.com/billing", variant: .button, children: "Manage billing"))))
          row("Weekly summary", nil, AnyView(PMCheckbox(props: PMCheckboxProps(label: "Email it to me"))))
          row("Desktop alerts", nil, AnyView(PMSwitch(props: PMSwitchProps(label: "While I am away"))))
          row(
            "Display name", nil,
            AnyView(PMButton(props: PMButtonProps(label: "Edit", icon: .edit, iconOnly: true))))
          row("Mobile push", nil, AnyView(PMSwitch(props: PMSwitchProps())))
        }, size: CGSize(width: 360, height: 640))
      defer { scene.close() }
      for (name, hint) in [
        ("Sign out", "Signed in as Ada Lovelace"), ("Manage billing", "Billing, Invoices and the card on file."),
        ("Email it to me", "Weekly summary"), ("While I am away", "Desktop alerts"),
      ] {
        let element = try XCTUnwrap(scene.element(named: name), "\(name) keeps its own words")
        XCTAssertEqual(attribute(element, "accessibilityHelp"), hint, "the row's label describes \(name)")
      }
      for label in ["Signed in as Ada Lovelace", "Billing", "Weekly summary", "Desktop alerts"] {
        XCTAssertNil(scene.element(named: label), "the row's label \(label) does not replace the words")
      }
      XCTAssertNotNil(scene.element(named: "Display name"), "an icon-only Button takes the row's label")
      XCTAssertNotNil(scene.element(named: "Mobile push"), "a Switch with no label takes the row's label")
    }

    /// A Text in the control slot is words, not a control: the row is read as
    /// a labelled value, its label and then the words, with the description
    /// as its hint, where a name in place of the label would drop the words.
    func testASettingsRowReadsATextControlAfterItsLabel() throws {
      let scene = Scene(
        PMSettingsRow(
          props: PMSettingsRowProps(
            label: "Desk PIN", control: AnyView(PMText(props: PMTextProps(children: AnyView(Text("Set"))))),
            description: "Asked for after five minutes away.")),
        size: CGSize(width: 360, height: 200))
      defer { scene.close() }
      let row = try XCTUnwrap(scene.element(named: "Desk PIN, Set"), "the row drops the Text's words")
      XCTAssertEqual(attribute(row, "accessibilityHelp"), "Asked for after five minutes away.")
    }

    /// A Button preset keeps its required `label` as its name, and the row's
    /// label goes first in the hint: a ProviderButton and a SplitButton draw
    /// the label, and a CopyButton's and an AvatarButton's says what the press
    /// does. A SplitButton stays two controls, so its chevron is an element of
    /// its own, by its own name, with no hint from the row.
    func testASettingsRowKeepsAButtonPresetsOwnName() throws {
      let row = { (label: String, description: String?, control: AnyView) in
        PMSettingsRow(props: PMSettingsRowProps(label: label, control: control, description: description))
      }
      let scene = Scene(
        VStack(spacing: 0) {
          row(
            "Connected accounts", "Sign in without a password.",
            AnyView(
              PMProviderButton(props: PMProviderButtonProps(provider: .google, label: "Connect Google"))))
          row(
            "Your data", nil,
            AnyView(
              PMSplitButton(
                props: PMSplitButtonProps(
                  label: "Export as CSV", entries: [], menuLabel: "More export formats"))))
          row(
            "Workspace ID", nil,
            AnyView(
              PMCopyButton(
                props: PMCopyButtonProps(
                  value: "ws_4f9a2c", label: "Copy workspace ID", copiedLabel: "Copied"))))
          row(
            "Profile picture", nil,
            AnyView(
              PMAvatarButton(props: PMAvatarButtonProps(name: "Ada Lovelace", label: "Change picture"))))
        }, size: CGSize(width: 360, height: 640))
      defer { scene.close() }
      for (name, hint) in [
        ("Connect Google", "Connected accounts, Sign in without a password."),
        ("Export as CSV", "Your data"), ("Copy workspace ID", "Workspace ID"),
        ("Change picture", "Profile picture"),
      ] {
        let element = try XCTUnwrap(scene.element(named: name), "\(name) keeps its own name")
        XCTAssertEqual(attribute(element, "accessibilityHelp"), hint, "the row's label describes \(name)")
      }
      for label in ["Connected accounts", "Your data", "Workspace ID", "Profile picture"] {
        XCTAssertNil(scene.element(named: label), "the row's label \(label) does not replace the name")
      }
      let chevron = try XCTUnwrap(
        scene.element(named: "More export formats"), "the chevron is a control of its own in the row")
      XCTAssertEqual(
        attribute(chevron, "accessibilityHelp") ?? "", "", "the row describes the primary half only")
    }

    /// A Select in a row is one element, named by the row's label, with the
    /// chosen option as its value, as a FormField's Select is.
    func testASelectInASettingsRowIsOneElementNamedByTheRow() throws {
      let scene = Scene(
        PMSettingsRow(
          props: PMSettingsRowProps(
            label: "Currency",
            control: AnyView(
              PMSelect(
                props: PMSelectProps(
                  options: [
                    .option(PMSelectOption(value: "gbp", label: "GBP, British pound")),
                    .option(PMSelectOption(value: "eur", label: "EUR, Euro")),
                  ],
                  defaultValue: "gbp"))))))
      defer { scene.close() }
      let named = Scene.elements(in: scene.host).filter { element in
        ["accessibilityLabel", "accessibilityTitle"].contains { key in
          attribute(element, key) == "GBP, British pound"
        }
      }
      XCTAssertEqual(named.count, 0, "no element is named by the chosen option")
      XCTAssertNotNil(scene.element(named: "Currency"))
    }

    func testSegmentsMirrorRightToLeft() throws {
      let scene = Scene(
        PMSegmentedControl(
          props: PMSegmentedControlProps(
            options: [
              PMSegmentedControlOption(value: "all", label: "All"),
              PMSegmentedControlOption(value: "mine", label: "Mine"),
            ],
            label: "Queue")
        )
        .environment(\.layoutDirection, .rightToLeft))
      defer { scene.close() }
      let all = try XCTUnwrap(scene.element(role: .button, named: "All").map(frame))
      let mine = try XCTUnwrap(scene.element(role: .button, named: "Mine").map(frame))
      XCTAssertGreaterThan(all.minX, mine.minX, "the first segment is at the start, the right")
    }

    func testASkeletonRowIsAnOptionRowTall() {
      let option = { (value: String) in
        PMOptionItem(value: value, label: value.capitalized, disabled: false, checked: false)
      }
      let height = { (options: [PMOptionItem], loading: Bool) -> CGFloat in
        let list = PMOptionList(
          member: "Combobox", query: .constant(""), searchLabel: "Assignee", options: options,
          loading: loading, emptyMessage: "", loadingMessage: "", countMessage: { _ in "" },
          onSelect: { _ in }, framed: true
        )
        .frame(width: Harness.canvas.width)
        .pmTheme(PMTheme.default)
        return NSHostingView(rootView: list).fittingSize.height
      }
      let one = height([option("ana")], false)
      let row = height([option("ana"), option("ben")], false) - one
      XCTAssertGreaterThan(row, 0)
      XCTAssertEqual(height([option("ana")], true) - one, row * 3, accuracy: 0.5)
    }

    // MARK: Hit regions

    /// The foundation's hit region (`pmHitRegion`, `pmHitTarget(drawn:)`): the
    /// part's element, which VoiceOver's touch exploration finds, is at least
    /// the hit target, and the layout keeps the part's drawn size, so the
    /// lines above and below it sit as close as the part is tall.
    func testAHitRegionReachesTheTargetAndKeepsTheDrawnSize() throws {
      let target = PMTheme.default.defaultDensity.hitTarget
      let scene = Scene(
        VStack(spacing: 0) {
          Text(verbatim: "Above")
          Button {
          } label: {
            Text(verbatim: "Go").pmHitRegion()
          }
          .buttonStyle(.plain)
          Text(verbatim: "Below")
        })
      defer { scene.close() }
      let part = try XCTUnwrap(scene.element(role: .button, named: "Go").map(frame))
      XCTAssertGreaterThanOrEqual(part.height, target, "the element is the hit target high")
      XCTAssertGreaterThanOrEqual(part.width, target, "the element is the hit target wide")
      let above = try XCTUnwrap(scene.element(named: "Above").map(frame))
      let below = try XCTUnwrap(scene.element(named: "Below").map(frame))
      let between = abs(below.midY - above.midY) - (above.height + below.height) / 2
      XCTAssertLessThan(between, target, "the layout keeps the part's drawn height")
    }

    /// A part taller than the height its recipe gives, as wrapped text at the
    /// largest text sizes is, keeps its own height in the layout: nothing is
    /// given back, so its neighbours do not run into it.
    func testAHitRegionKeepsAPartTallerThanItsGivenHeight() throws {
      let words = "Tickets waiting on the customer for more than a week"
      let scene = Scene(
        VStack(spacing: 0) {
          Text(verbatim: "Above")
          Button {
          } label: {
            Text(verbatim: words).frame(width: 60).pmHitRegion(height: 20)
          }
          .buttonStyle(.plain)
          Text(verbatim: "Below")
        })
      defer { scene.close() }
      let part = try XCTUnwrap(scene.element(role: .button, named: words).map(frame))
      XCTAssertGreaterThan(part.height, 20, "the words wrap past the given height")
      let above = try XCTUnwrap(scene.element(named: "Above").map(frame))
      let below = try XCTUnwrap(scene.element(named: "Below").map(frame))
      let between = abs(below.midY - above.midY) - (above.height + below.height) / 2
      XCTAssertEqual(between, part.height, accuracy: 1, "the layout keeps the part's own height")
    }

    /// A labelled Skeleton is one element the size of its block, whatever
    /// moment of the shimmer it is read at: the sweeping band draws nothing
    /// past the block.
    func testALabelledSkeletonIsItsBlockAtEveryMomentOfTheSweep() throws {
      let theme = PMTheme.default
      let scene = Scene(
        PMSkeleton(props: PMSkeletonProps(width: .width10, label: "Loading tickets")))
      defer { scene.close() }
      let block = CGSize(
        width: theme.defaultDensity.space.s10, height: theme.text.md.lineBox)
      for _ in 0..<3 {
        let element = try XCTUnwrap(scene.element(named: "Loading tickets").map(frame))
        XCTAssertEqual(
          element.width, block.width, accuracy: 0.5, "the element is the block's width")
        XCTAssertEqual(
          element.height, block.height, accuracy: 0.5, "the element is the block's height")
        // Another moment of the sweep.
        RunLoop.main.run(until: Date().addingTimeInterval(0.3))
      }
    }

    // MARK: Text

    func testTypingPastMaxLengthKeepsTheFieldAtItAndReportsOnce() throws {
      var reported: [String] = []
      let scene = Scene(
        PMInput(
          props: PMInputProps(
            onChange: { reported.append($0) }, maxLength: 3, ariaLabel: "Code")))
      defer { scene.close() }
      let field = try XCTUnwrap(scene.textField())
      scene.type("abc", into: field)
      scene.type("d", into: field)
      XCTAssertEqual(field.stringValue, "abc", "the field shows the text cut at the limit")
      XCTAssertEqual(reported, ["abc"], "the text at the limit is reported once")
    }

    func testATextareaPastMaxLengthKeepsTheFieldAtIt() throws {
      var reported: [String] = []
      let scene = Scene(
        PMTextarea(
          props: PMTextareaProps(
            onChange: { reported.append($0) }, maxLength: 3, ariaLabel: "Note")))
      defer { scene.close() }
      let field = try XCTUnwrap(scene.textField())
      scene.type("abc", into: field)
      scene.type("d", into: field)
      XCTAssertEqual(field.stringValue, "abc")
      XCTAssertEqual(reported, ["abc"])
    }

    func testAStepperClickStepsWithoutFocusingTheField() throws {
      var focused = 0
      var reported: [Double?] = []
      let scene = Scene(
        PMNumberInput(
          props: PMNumberInputProps(
            defaultValue: 5, onChange: { reported.append($0) }, onFocus: { focused += 1 },
            ariaLabel: "Agents")))
      defer { scene.close() }
      let step = try XCTUnwrap(scene.element(role: .button, named: PMStrings.numberInputIncrement))
      scene.click(at: frame(step))
      XCTAssertEqual(reported, [6], "the click steps the value")
      XCTAssertEqual(focused, 0, "the click on a stepper does not focus the field")
    }

    /// The steppers are named by `messages` (`number-input.md`, Icons), the app's
    /// words, and by the string catalog's names when the app passes none.
    func testTheSteppersAreNamedInTheAppsWords() throws {
      let french = Scene(
        PMNumberInput(
          props: PMNumberInputProps(
            defaultValue: 5,
            messages: PMNumberInputMessages(increment: "Augmenter", decrement: "Diminuer"),
            ariaLabel: "Agents")))
      defer { french.close() }
      XCTAssertNotNil(french.element(role: .button, named: "Augmenter"))
      XCTAssertNotNil(french.element(role: .button, named: "Diminuer"))
      XCTAssertNil(french.element(role: .button, named: PMStrings.numberInputIncrement))
      let english = Scene(
        PMNumberInput(props: PMNumberInputProps(defaultValue: 5, ariaLabel: "Agents")))
      defer { english.close() }
      XCTAssertNotNil(english.element(role: .button, named: PMStrings.numberInputDecrement))
    }

    /// Each end of a range is named by the field's name and then its own word,
    /// `messages.start` or `messages.end`, as the web names each half
    /// (`date-range-picker.md`, FormField integration), and by the catalogue's
    /// words when the app passes none. An empty end has no value.
    func testTheRangeEndsAreNamedInTheAppsWords() throws {
      let french = Scene(
        PMDateRangePicker(
          props: PMDateRangePickerProps(
            messages: PMDateRangePickerMessages(
              previousMonth: "Mois précédent", nextMonth: "Mois suivant",
              showCalendar: "Afficher le calendrier", clear: "Effacer",
              chooseRange: "Choisir les dates", start: "Arrivée", end: "Départ"),
            ariaLabel: "Séjour")))
      defer { french.close() }
      XCTAssertNotNil(french.element(role: .button, named: "Séjour, Arrivée"))
      XCTAssertNotNil(french.element(role: .button, named: "Séjour, Départ"))
      XCTAssertNil(french.element(role: .button, named: "Séjour"))
      let english = Scene(PMDateRangePicker(props: PMDateRangePickerProps(ariaLabel: "Stay")))
      defer { english.close() }
      let start = try XCTUnwrap(
        english.element(role: .button, named: "Stay, \(PMStrings.dateRangePickerStart)"))
      XCTAssertNotNil(english.element(role: .button, named: "Stay, \(PMStrings.dateRangePickerEnd)"))
      XCTAssertEqual(attribute(start, "accessibilityValue") ?? "", "", "an empty end has no value")
    }

    /// A press of a Button commits the field being edited before the
    /// Button's own action runs (`docs/native.md`, "A press commits the field
    /// being edited"). A press moves no focus here, as a tap on iOS moves
    /// none, so the field's blur never comes, and the phone pad and the
    /// number pad have no Return key.
    func testAButtonPressCommitsTheTypedNumberBeforeItsAction() throws {
      var events: [String] = []
      let scene = Scene(
        VStack {
          PMPhoneInput(
            props: PMPhoneInputProps(
              onChange: { events.append("phone \($0)") }, defaultCountry: "GB", locale: "en-GB",
              ariaLabel: "Phone"))
          PMButton(props: PMButtonProps(label: "Send code", onClick: { events.append("send") }))
        })
      defer { scene.close() }
      let field = try XCTUnwrap(scene.textField())
      scene.type("02079460958", into: field)
      XCTAssertEqual(events, [], "typing reports no draft")
      press(try XCTUnwrap(scene.element(role: .button, named: "Send code")))
      XCTAssertEqual(
        events, ["phone +442079460958", "send"],
        "the press commits the number, then runs its action")
      press(try XCTUnwrap(scene.element(role: .button, named: "Send code")))
      XCTAssertEqual(
        events, ["phone +442079460958", "send", "send"], "a second press commits nothing new")
    }

    func testAProviderButtonPressCommitsATypedQuantityBeforeItsAction() throws {
      var events: [String] = []
      let scene = Scene(
        VStack {
          PMNumberInput(
            props: PMNumberInputProps(
              onChange: { events.append("seats \($0.map(String.init(describing:)) ?? "nil")") },
              max: 10, ariaLabel: "Seats"))
          PMProviderButton(
            props: PMProviderButtonProps(
              provider: .github, label: "Continue with GitHub",
              onClick: { events.append("continue") }))
        })
      defer { scene.close() }
      let field = try XCTUnwrap(scene.textField())
      scene.type("12", into: field)
      XCTAssertEqual(events, [], "typing reports no draft")
      press(try XCTUnwrap(scene.element(role: .button, named: "Continue with GitHub")))
      XCTAssertEqual(
        events, ["seats 10.0", "continue"], "the press commits the clamped number, then continues")
    }

    /// On a phone's row the number keeps room for fourteen digits and the
    /// country gives up the shortfall (`phone-input.md`, Recipes).
    func testOnAPhonesRowTheNumberTakesMoreOfTheRowThanTheCountry() throws {
      let scene = Scene(
        PMPhoneInput(
          props: PMPhoneInputProps(
            defaultValue: "+442079460958", locale: "en-GB", ariaLabel: "Phone")),
        size: CGSize(width: 311, height: 120))
      defer { scene.close() }
      let field = try XCTUnwrap(scene.textField())
      let number = field.convert(field.bounds, to: nil).width
      let country = try XCTUnwrap(
        scene.element(role: .button, named: "\(PMStrings.phoneInputCountry), Phone").map(frame)
      ).width
      XCTAssertGreaterThan(number, country, "the number is \(number) wide, the country \(country)")
    }

    /// Apple's provider (`provider-button.md`, "Apple, on iOS only") is the
    /// system's own button, never a mark of the vocabulary's, and it is
    /// disabled until `pmAppleSignIn` takes Apple's flow, because a press
    /// would run that flow and drop its answer.
    func testAppleIsTheSystemsOwnButtonAndWaitsForTheAppsHandlers() throws {
      let scene = Scene(
        VStack {
          PMProviderButton(
            props: PMProviderButtonProps(provider: .google, label: "Continue with Google"))
          PMProviderButton(
            props: PMProviderButtonProps(provider: .apple, label: "Continue with Apple")
          )
          .pmAppleSignIn(onRequest: { _ in }, onCompletion: { _ in })
          PMProviderButton(
            props: PMProviderButtonProps(provider: .apple, label: "Continue with Apple"))
        })
      defer { scene.close() }
      func views(_ view: NSView) -> [NSView] { [view] + view.subviews.flatMap(views) }
      let system = views(scene.host).filter {
        String(describing: type(of: $0)).contains("ASAuthorizationAppleIDButton")
      }
      XCTAssertEqual(system.count, 2, "each Apple provider is the system's button, Google's is not")
      let apple = Scene.elements(in: scene.host).compactMap {
        PMMember.parse(attribute($0, "accessibilityIdentifier") ?? "")
      }.filter { $0.name == "ProviderButton" && $0.attributes["provider"] == "apple" }
      XCTAssertEqual(
        apple.map { $0.attributes["disabled"] }, [nil, "true"],
        "the button with Apple's handlers takes presses, the one without is disabled")
    }

    /// Apple's button is as tall as a ProviderButton with the same label, at
    /// every text size, and never narrower than Apple's 140 points.
    func testAppleIsAsLargeAsTheProviderButtonBesideIt() {
      func size(_ view: some View, _ type: DynamicTypeSize, width: CGFloat? = nil) -> CGSize {
        let renderer = ImageRenderer(
          content: view.frame(width: width).fixedSize(horizontal: width == nil, vertical: true)
            .pmTheme(PMTheme.default).dynamicTypeSize(type))
        return renderer.cgImage.map {
          CGSize(width: CGFloat($0.width) / renderer.scale, height: CGFloat($0.height) / renderer.scale)
        } ?? .zero
      }
      let label = "Continue with the workspace your whole team shares"
      let apple = PMProviderButton(props: PMProviderButtonProps(provider: .apple, label: label))
        .pmAppleSignIn(onRequest: { _ in }, onCompletion: { _ in })
      let github = PMProviderButton(props: PMProviderButtonProps(provider: .github, label: label))
      for type in [DynamicTypeSize.large, .accessibility3] {
        let beside = size(github, type, width: 200).height
        XCTAssertGreaterThanOrEqual(
          size(apple, type, width: 200).height, beside - 0.5, "Apple's button is not shorter at \(type)")
      }
      let short = PMProviderButton(props: PMProviderButtonProps(provider: .apple, label: "Go"))
      XCTAssertGreaterThanOrEqual(
        size(short, .large).width, PMGeometry.appleButtonMinimumWidth - 0.5)
      XCTAssertGreaterThanOrEqual(
        size(short, .large).height, PMGeometry.appleButtonMinimumHeight - 0.5)
    }

    /// At the accessibility text sizes a Button's and a ProviderButton's label
    /// wraps, so a long label makes the control taller than a short one, where
    /// below them it keeps to one line.
    func testALabelWrapsAtTheAccessibilityTextSizes() {
      let long = "Continue with the workspace your whole team shares"
      func height(_ view: some View, _ size: DynamicTypeSize) -> CGFloat {
        let renderer = ImageRenderer(
          content: view.frame(width: 150).fixedSize(horizontal: false, vertical: true)
            .pmTheme(PMTheme.default).dynamicTypeSize(size))
        return renderer.cgImage.map { CGFloat($0.height) / renderer.scale } ?? 0
      }
      for size in [DynamicTypeSize.large, .accessibility3] {
        let short = height(PMButton(props: PMButtonProps(label: "Go")), size)
        let button = height(PMButton(props: PMButtonProps(label: long)), size)
        let provider = height(
          PMProviderButton(props: PMProviderButtonProps(provider: .github, label: long)), size)
        if size.isAccessibilitySize {
          XCTAssertGreaterThan(button, short + 1, "the Button's label wraps at \(size)")
          XCTAssertGreaterThan(provider, short + 1, "the ProviderButton's label wraps at \(size)")
        } else {
          XCTAssertEqual(button, short, accuracy: 1, "the Button's label keeps to one line")
        }
      }
    }

    /// SplitButton's seam between its halves stays inside the drawn box,
    /// never in the hit target's room above and below it.
    func testSplitButtonsSeamKeepsToTheDrawnBox() throws {
      let split = PMSplitButton(
        props: PMSplitButtonProps(
          label: "New issue", entries: [.item(PMMenuItemEntry(label: "From a template", onSelect: {}))],
          menuLabel: "More ways to add", icon: .add))
      let renderer = ImageRenderer(
        content: split.fixedSize().pmTheme(PMTheme.default).environment(\.colorScheme, .light))
      renderer.scale = 2
      let image = NSBitmapImageRep(cgImage: try XCTUnwrap(renderer.cgImage))
      let drawn = PMControlMetrics(.md, PMTheme.default).height * 2
      let room = (CGFloat(image.pixelsHigh) - drawn) / 2
      XCTAssertGreaterThan(room, 2, "the group keeps no room above its drawn box")
      // The rows above the drawn box: nothing is drawn there.
      let above = (0..<Int(room) - 1).flatMap { y in
        (0..<image.pixelsWide).compactMap { x in image.colorAt(x: x, y: y)?.alphaComponent }
      }
      XCTAssertLessThan(above.max() ?? 0, 0.2, "something is drawn above the box: the seam")
    }

    /// A Button fills the column of a Stack that stretches its children, as
    /// the web's flex column stretches it, and is its label's width in a
    /// Stack aligned to the start, in an Inline and inside another member
    /// (`button.md`, Width). An icon-only Button stays square.
    func testAStretchingStackWidensAButtonAndNothingElseDoes() throws {
      let scene = Scene(
        PMStack(
          props: PMStackProps(
            gap: .s3,
            children: AnyView(
              Group {
                PMButton(props: PMButtonProps(label: "Stretched"))
                PMButton(props: PMButtonProps(label: "Edit", icon: .edit, iconOnly: true))
                PMStack(
                  props: PMStackProps(
                    align: .start,
                    children: AnyView(PMButton(props: PMButtonProps(label: "At the start")))))
                PMInline(props: PMInlineProps(children: AnyView(PMButton(props: PMButtonProps(label: "In a row")))))
                PMCard(props: PMCardProps(children: AnyView(PMButton(props: PMButtonProps(label: "In a card")))))
              }))
        )
        .frame(width: 311),
        size: CGSize(width: 311, height: 480))
      defer { scene.close() }
      let width = { (name: String) in
        try XCTUnwrap(scene.element(role: .button, named: name).map(self.frame)).width
      }
      XCTAssertEqual(try width("Stretched"), 311, accuracy: 1, "a stretching Stack widens its Button")
      XCTAssertLessThan(try width("Edit"), 100, "an icon-only Button stays square")
      XCTAssertLessThan(try width("At the start"), 200, "a Stack aligned to the start does not")
      XCTAssertLessThan(try width("In a row"), 200, "an Inline does not")
      XCTAssertLessThan(try width("In a card"), 200, "a member inside the Stack does not")
    }

    /// A `submit` Button in an AuthPage's card fills the card under its
    /// fields, as the web's archetype stretches it, and a Button of another
    /// type keeps its label's width (`button.md`, Width).
    func testASubmitButtonFillsAnAuthPagesCardAndAnotherButtonDoesNot() throws {
      let scene = Scene(
        PMAuthPage(
          props: PMAuthPageProps(
            loadStatus: .ready,
            title: "Sign in",
            children: AnyView(
              Group {
                PMButton(props: PMButtonProps(label: "Continue", type: .submit))
                PMButton(props: PMButtonProps(label: "Use a passkey"))
              }))),
        size: CGSize(width: 390, height: 640))
      defer { scene.close() }
      let width = { (name: String) in
        try XCTUnwrap(scene.element(role: .button, named: name).map(self.frame)).width
      }
      XCTAssertGreaterThan(try width("Continue"), 250, "the submit Button fills the card")
      XCTAssertLessThan(try width("Use a passkey"), 200, "a Button of another type keeps its own width")
    }

    /// A code that arrives whole, as a paste or the code the keyboard offers
    /// from Messages does, replaces the digits the field holds and completes
    /// once (`otp-input.md`, API); a full code replaced by another does not
    /// complete again.
    func testACodeThatArrivesWholeReplacesTheDigitsAndCompletesOnce() throws {
      var changes: [String] = []
      var completes: [String] = []
      let scene = Scene(
        PMOTPInput(
          props: PMOTPInputProps(
            onChange: { changes.append($0) }, onComplete: { completes.append($0) },
            ariaLabel: "Code")))
      defer { scene.close() }
      let field = try XCTUnwrap(scene.textField())
      scene.type("42", into: field)
      scene.type("Your code is 123-456.", into: field)
      XCTAssertEqual(changes.last, "123456", "the pasted code replaces the two digits typed")
      XCTAssertEqual(completes, ["123456"])

      // A full code, and another pasted over it. A field of its own, because the
      // macOS host's field editor keeps the raw text it was given while it edits.
      var full: [String] = []
      var again: [String] = []
      let second = Scene(
        PMOTPInput(
          props: PMOTPInputProps(
            defaultValue: "428051", onChange: { full.append($0) }, onComplete: { again.append($0) },
            ariaLabel: "Code")))
      defer { second.close() }
      second.type("111 222", into: try XCTUnwrap(second.textField()))
      XCTAssertEqual(full, ["111222"], "the pasted code replaces the full one")
      XCTAssertEqual(again, [], "a full code replaced by another does not complete again")
    }

    /// OTPInput's field lies under its cells and draws nothing: its name is the
    /// field's accessible name and never its prompt, which would show in the
    /// gaps between the cells (`otp-input.md`, A11y).
    func testTheCodesFieldDrawsNoPromptBetweenTheCells() throws {
      let scene = Scene(PMOTPInput(props: PMOTPInputProps(ariaLabel: "Six-digit code")))
      defer { scene.close() }
      let field = try XCTUnwrap(scene.textField())
      XCTAssertEqual(field.placeholderString ?? "", "", "the field's name is drawn as its prompt")
      XCTAssertEqual(field.placeholderAttributedString?.string ?? "", "")
      XCTAssertNotNil(scene.element(named: "Six-digit code"), "the field lost its name")
    }

    /// PhoneInput's row holds the country's floor, a calling code of four
    /// characters, and the number's, fourteen digits, on one line, the country
    /// taking the room first up to its width; a row too narrow for both wraps,
    /// the number under the country, each as wide as the row
    /// (`phone-input.md`, Recipes).
    func testAPhoneRowTooNarrowForBothFloorsWrapsTheNumberUnderTheCountry() throws {
      let row = PMPhoneRow(gap: 4, country: 288, code: 104, number: 176)
      let wide = row.split(600)
      XCTAssertEqual([wide.country, wide.number], [288, 308])
      XCTAssertFalse(wide.wraps)
      let phone = row.split(300)
      XCTAssertEqual([phone.country, phone.number], [120, 176])
      XCTAssertFalse(phone.wraps)
      let narrow = row.split(240)
      XCTAssertEqual([narrow.country, narrow.number], [240, 240])
      XCTAssertTrue(narrow.wraps)

      // In a 240pt field the number is on its own line, as wide as the field less its padding.
      let scene = Scene(
        PMPhoneInput(props: PMPhoneInputProps(defaultCountry: "UZ", locale: "en-GB", ariaLabel: "Phone"))
          .frame(width: 240))
      defer { scene.close() }
      let field = try XCTUnwrap(scene.textField())
      XCTAssertGreaterThan(field.frame.width, 180, "the number shares a line it cannot fit beside the country")
    }

    /// A number written with its calling code that arrives whole sets the
    /// country and replaces the digits the field held, and a national number
    /// with spaces keeps its digits, under the country shown.
    func testAPastedNumberWithItsCallingCodeReplacesTheDigitsAndSetsTheCountry() throws {
      var reported: [String] = []
      let scene = Scene(
        VStack {
          PMPhoneInput(
            props: PMPhoneInputProps(
              onChange: { reported.append($0) }, defaultCountry: "US", locale: "en-GB",
              ariaLabel: "Phone"))
          PMButton(props: PMButtonProps(label: "Save"))
        })
      defer { scene.close() }
      let field = try XCTUnwrap(scene.textField())
      scene.type("207", into: field)
      scene.type("+44 7700 900123", into: field)
      XCTAssertEqual(reported, ["+447700900123"])
      XCTAssertEqual(field.stringValue, "7700900123")
    }

    func testANationalNumberPastedWithSpacesKeepsItsDigits() throws {
      var reported: [String] = []
      let scene = Scene(
        VStack {
          PMPhoneInput(
            props: PMPhoneInputProps(
              onChange: { reported.append($0) }, defaultCountry: "GB", locale: "en-GB",
              ariaLabel: "Phone"))
          PMButton(props: PMButtonProps(label: "Save"))
        })
      defer { scene.close() }
      scene.type("020 7946 0958", into: try XCTUnwrap(scene.textField()))
      press(try XCTUnwrap(scene.element(role: .button, named: "Save")))
      XCTAssertEqual(reported, ["+442079460958"])
    }

    /// A pasted figure is read in the locale's own way of writing it.
    func testAPastedFigureIsReadInTheLocalesWayOfWritingIt() throws {
      for (locale, text) in [("en_US", "1,234.50"), ("de_DE", "1.234,50")] {
        var reported: [Double?] = []
        let scene = Scene(
          VStack {
            PMNumberInput(props: PMNumberInputProps(onChange: { reported.append($0) }, ariaLabel: "Amount"))
            PMButton(props: PMButtonProps(label: "Save"))
          }
          .environment(\.locale, Locale(identifier: locale)))
        defer { scene.close() }
        scene.type(text, into: try XCTUnwrap(scene.textField()))
        press(try XCTUnwrap(scene.element(role: .button, named: "Save")))
        XCTAssertEqual(reported, [1234.5], "\(text) in \(locale)")
      }
    }

    /// `locale` writes and reads the number in that locale in place of the
    /// environment's (`number-input.md`, `locale` on iOS and Android): a deal's
    /// value reads as the same figure on a phone set to India, a German figure
    /// is read the German way, and without the prop the environment's locale
    /// applies.
    func testLocaleWritesAndReadsTheNumberInPlaceOfTheEnvironments() throws {
      let format = PMNumberFormat(currency: "USD", maximumFractionDigits: 0, style: .currency)
      let cases: [(locale: String?, environment: String, shown: String, typed: String, read: Double)] = [
        ("en-US", "en_IN", "$184,000", "1,234.50", 1234.5),
        ("de-DE", "en_US", "184.000 $", "1.234,50", 1234.5),
        (nil, "en_IN", "$1,84,000", "1,23,400", 123_400),
      ]
      for item in cases {
        var reported: [Double?] = []
        let scene = Scene(
          VStack {
            PMNumberInput(
              props: PMNumberInputProps(
                defaultValue: 184_000, onChange: { reported.append($0) }, format: format,
                locale: item.locale, ariaLabel: "Deal value"))
            PMButton(props: PMButtonProps(label: "Save"))
          }
          .environment(\.locale, Locale(identifier: item.environment)))
        defer { scene.close() }
        let field = try XCTUnwrap(scene.textField())
        let name = item.locale ?? "no locale in \(item.environment)"
        XCTAssertEqual(spaced(field.stringValue), item.shown, "\(name) writes the number")
        scene.type(item.typed, into: field)
        press(try XCTUnwrap(scene.element(role: .button, named: "Save")))
        XCTAssertEqual(reported, [item.read], "\(name) reads \(item.typed)")
      }
    }

    /// A currency field writes its currency as `currencyDisplay` says, commits
    /// typed digits as the number, and reads a figure written with any of the
    /// currency's marks (`number-input.md`, The text). In American English the
    /// Canadian dollar's four marks differ: "CA$", "$", "CAD" and its name.
    func testACurrencyFieldWritesItsDisplayAndReadsEveryMark() throws {
      let shown: [PMNumberFormatCurrencyDisplay: String] = [
        .symbol: "CA$29.00", .narrowSymbol: "$29.00", .code: "CAD 29.00",
        .name: "29.00 Canadian dollars",
      ]
      let written: [(text: String, value: Double)] = [
        ("1234", 1234), ("CA$1,001.50", 1001.5), ("$1,002.50", 1002.5), ("CAD 1,003.50", 1003.5),
        ("1,004.50 Canadian dollars", 1004.5),
      ]
      for display in PMNumberFormatCurrencyDisplay.allCases {
        for figure in written {
          var reported: [Double?] = []
          let scene = Scene(
            VStack {
              PMNumberInput(
                props: PMNumberInputProps(
                  defaultValue: 29, onChange: { reported.append($0) },
                  format: PMNumberFormat(currency: "CAD", currencyDisplay: display, style: .currency),
                  ariaLabel: "Price per seat"))
              PMButton(props: PMButtonProps(label: "Save"))
            }
            .environment(\.locale, Locale(identifier: "en_US")))
          defer { scene.close() }
          let field = try XCTUnwrap(scene.textField())
          XCTAssertEqual(spaced(field.stringValue), shown[display], "the field writes its \(display)")
          scene.type(figure.text, into: field)
          press(try XCTUnwrap(scene.element(role: .button, named: "Save")))
          XCTAssertEqual(
            reported, [figure.value], "\(figure.text) where the field writes its \(display)")
          if figure.text == "1234" {
            XCTAssertEqual(
              spaced(field.stringValue), shown[display]?.replacingOccurrences(of: "29", with: "1,234"),
              "the committed number is drawn with the field's \(display)")
          }
        }
      }
    }

    /// A field reads back the narrow symbol it writes where Foundation's
    /// currency parse does not: where the narrow symbol is not the locale's
    /// symbol ("$" for the US dollar in British English, "￥" in Japanese).
    func testANarrowSymbolFieldReadsBackWhatItWrites() throws {
      for (locale, currency) in [("en_GB", "USD"), ("en_GB", "JPY"), ("ja_JP", "JPY")] {
        var reported: [Double?] = []
        let format = PMNumberFormat(currency: currency, currencyDisplay: .narrowSymbol, style: .currency)
        let scene = Scene(
          VStack {
            PMNumberInput(
              props: PMNumberInputProps(
                onChange: { reported.append($0) }, format: format, ariaLabel: "Price"))
            PMButton(props: PMButtonProps(label: "Save"))
          }
          .environment(\.locale, Locale(identifier: locale)))
        defer { scene.close() }
        let text = 1234.0.formatted(
          FloatingPointFormatStyle<Double>.Currency(code: currency, locale: Locale(identifier: locale))
            .presentation(.narrow))
        scene.type(text, into: try XCTUnwrap(scene.textField()))
        press(try XCTUnwrap(scene.element(role: .button, named: "Save")))
        XCTAssertEqual(reported, [1234], "\(text) in \(locale)")
      }
    }

    /// Text with each no-break space as a plain one: Foundation writes one
    /// after a code.
    private func spaced(_ text: String) -> String {
      text.replacingOccurrences(of: "\u{00A0}", with: " ").replacingOccurrences(
        of: "\u{202F}", with: " ")
    }

    /// Every member's press commits the field being edited before its own
    /// action, as Button's does (`docs/native.md`, "A press commits the field
    /// being edited"). CopyButton's press is left out: it writes the clipboard.
    func testEveryPressCommitsTheFieldBeingEdited() throws {
      let presses: [(name: String, view: AnyView)] = [
        ("Run", AnyView(PMSplitButton(props: PMSplitButtonProps(
          label: "Run", entries: [], menuLabel: "More runs", onClick: {})))),
        ("Ada Lovelace", AnyView(PMAvatarButton(props: PMAvatarButtonProps(
          name: "Ada Lovelace", label: "Ada Lovelace", onClick: {})))),
        ("Billing", AnyView(PMLink(props: PMLinkProps(
          href: "/billing", onNavigate: { _ in }, variant: .button, children: "Billing")))),
      ]
      for pressable in presses {
        var reported: [String] = []
        let scene = Scene(
          VStack {
            PMPhoneInput(
              props: PMPhoneInputProps(
                onChange: { reported.append($0) }, defaultCountry: "GB", locale: "en-GB",
                ariaLabel: "Phone"))
            pressable.view
          })
        defer { scene.close() }
        scene.type("02079460958", into: try XCTUnwrap(scene.textField()))
        press(try XCTUnwrap(scene.element(named: pressable.name)))
        XCTAssertEqual(reported, ["+442079460958"], "a press of \(pressable.name) commits the number")
      }
    }

    /// ColorInput's hex entry commits on a press, as the web's commits on blur.
    func testAPressCommitsTheTypedHex() throws {
      var reported: [String] = []
      let scene = Scene(
        VStack {
          PMColorInput(
            props: PMColorInputProps(
              pickerLabel: "Pick the brand colour", onChange: { reported.append($0) },
              ariaLabel: "Brand colour"))
          PMButton(props: PMButtonProps(label: "Save"))
        })
      defer { scene.close() }
      scene.type("336699", into: try XCTUnwrap(scene.textField()))
      press(try XCTUnwrap(scene.element(role: .button, named: "Save")))
      XCTAssertEqual(reported, ["#336699"])
    }

    /// `autoFocus` focuses a SearchInput as it appears, as Input's does
    /// (`search-input.md`, Taking focus as it mounts); without it the field
    /// waits for a press.
    func testASearchInputWithAutoFocusTakesFocusAsItAppears() throws {
      for autoFocus in [true, false] {
        let scene = Scene(
          PMSearchInput(props: PMSearchInputProps(autoFocus: autoFocus, ariaLabel: "Search tickets")))
        defer { scene.close() }
        let field = try XCTUnwrap(scene.textField())
        let editing = (scene.window.firstResponder as? NSTextView)?.delegate as? NSTextField === field
        XCTAssertEqual(editing, autoFocus, "autoFocus \(autoFocus)")
      }
    }

    func testTheRevealToggleRevealsWithoutFocusingTheField() throws {
      let scene = Scene(
        PMPasswordInput(
          props: PMPasswordInputProps(
            toggleLabel: "Show password", defaultValue: "hunter2", ariaLabel: "Password")))
      defer { scene.close() }
      let toggle = try XCTUnwrap(scene.element(named: "Show password"))
      scene.click(at: frame(toggle))
      let root = Scene.elements(in: scene.host).lazy
        .compactMap { attribute($0, "accessibilityIdentifier").flatMap(PMMember.parse) }
        .first { $0.name == "PasswordInput" }
      XCTAssertEqual(root?.attributes["state"], "visible", "the click reveals the password")
      XCTAssertNil(
        scene.window.firstResponder as? NSTextView,
        "the click on the toggle does not focus the field")
    }

    func testACommaCommitsTheTypedTextRawAndKeepsWhatIsRejected() throws {
      var seen: [String] = []
      var reported: [[String]] = []
      let scene = Scene(
        PMTagInput(
          props: PMTagInputProps(
            onChange: { reported.append($0) },
            validate: { raw in
              seen.append(raw)
              return raw.contains("?") ? nil : raw
            },
            ariaLabel: "Labels")))
      defer { scene.close() }
      let field = try XCTUnwrap(scene.textField())
      scene.type(" vip ,what?,urg", into: field)
      XCTAssertEqual(seen, [" vip ", "what?"], "validate gets each part as typed")
      XCTAssertEqual(reported, [[" vip "]])
      XCTAssertEqual(field.stringValue, "what? urg", "the rejected part stays before the rest")
    }

    /// A paste of several parts adds them together and reports once, so a
    /// controlled field, whose `value` the app has not updated between the
    /// parts, loses none of them.
    func testAPasteOfSeveralPartsReportsThemOnce() throws {
      var reported: [[String]] = []
      let scene = Scene(
        PMTagInput(
          props: PMTagInputProps(
            value: ["old"], onChange: { reported.append($0) }, ariaLabel: "Labels")))
      defer { scene.close() }
      let field = try XCTUnwrap(scene.textField())
      scene.type("a,b,c", into: field)
      XCTAssertEqual(reported, [["old", "a", "b"]])
      XCTAssertEqual(field.stringValue, "c", "the text after the last comma stays")
    }

    /// The parts past `max` are dropped with the text after them: a full
    /// field takes no text.
    func testAPastePastMaxDropsTheRest() throws {
      var reported: [[String]] = []
      let scene = Scene(
        PMTagInput(
          props: PMTagInputProps(onChange: { reported.append($0) }, max: 2, ariaLabel: "Labels")))
      defer { scene.close() }
      let field = try XCTUnwrap(scene.textField())
      scene.type("a,b,c,d", into: field)
      XCTAssertEqual(reported, [["a", "b"]])
      XCTAssertEqual(field.stringValue, "", "a full field holds no text")
    }

    /// `countLabel` states the count in the app's words (`tag-input.md`,
    /// FormField integration), given the count, `max` and whether the field
    /// holds it. Without it, the string catalog's sentence states the count.
    func testATagInputStatesItsCountInTheAppsWords() {
      var given: [PMTagInputCountFacts] = []
      let read = { (scene: Scene) in
        Scene.elements(in: scene.host).flatMap { element in
          ["accessibilityHelp", "accessibilityLabel", "accessibilityValue", "accessibilityTitle"]
            .compactMap { attribute(element, $0) }
        }
      }
      let english = Scene(
        PMTagInput(props: PMTagInputProps(defaultValue: ["a", "b"], max: 2, ariaLabel: "Labels")))
      let catalog = read(english)
      english.close()
      XCTAssertTrue(
        catalog.contains { $0.contains(PMStrings.tagInputMaximum(max: 2)) }, "read: \(catalog)")

      let scene = Scene(
        PMTagInput(
          props: PMTagInputProps(
            defaultValue: ["a", "b"],
            max: 2,
            countLabel: { tags in
              given.append(tags)
              return tags.atMax
                ? "höchstens \(Int(tags.max ?? 0)) Schlagwörter" : "\(Int(tags.count)) Schlagwörter"
            },
            ariaLabel: "Schlagwörter")))
      defer { scene.close() }
      let words = read(scene)
      XCTAssertTrue(words.contains { $0.contains("höchstens 2 Schlagwörter") }, "read: \(words)")
      XCTAssertFalse(words.contains { $0.contains(PMStrings.tagInputMaximum(max: 2)) })
      XCTAssertEqual(given.last?.count, 2)
      XCTAssertEqual(given.last?.max, 2)
      XCTAssertEqual(given.last?.atMax, true)
    }

    /// A removal announces `removedLabel`, the app's words (`tag-input.md`,
    /// A11y), given the tag and how many tags remain, and the string catalog's
    /// sentence when the app passes none.
    func testATagInputAnnouncesARemovalInTheAppsWords() {
      var given: [String] = []
      let french = PMTagInput(
        props: PMTagInputProps(
          defaultValue: ["a", "b"],
          removedLabel: { tag, count in
            given.append("\(tag) \(Int(count))")
            return "\(tag) retirée, il en reste \(Int(count))"
          },
          ariaLabel: "Étiquettes"))
      XCTAssertEqual(french.removal(of: "a", remain: 1), "a retirée, il en reste 1")
      XCTAssertEqual(given, ["a 1"])
      let english = PMTagInput(props: PMTagInputProps(defaultValue: ["a", "b"], ariaLabel: "Labels"))
      XCTAssertEqual(
        english.removal(of: "a", remain: 1), PMStrings.tagInputRemoved(tag: "a", count: 1))
      // The catalog's sentence says the verb in the singular for the one tag left.
      XCTAssertEqual(english.removal(of: "a", remain: 1), "a removed, 1 remains")
      XCTAssertEqual(english.removal(of: "a", remain: 2), "a removed, 2 remain")
    }

    func testClosingTheListClearsTheSearchText() throws {
      var typed: [String] = []
      var chosen: [String?] = []
      let scene = Scene(
        PMCombobox(
          props: PMComboboxProps(
            options: ComboboxStates.team, onChange: { chosen.append($0) },
            onInputChange: { typed.append($0) }, ariaLabel: "Assignee", defaultOpen: true)))
      defer { scene.close() }
      let panel = try XCTUnwrap(
        NSApp.windows.first { $0 !== scene.window && $0.isVisible && $0.contentView != nil },
        "the list is presented")
      let search = try XCTUnwrap(
        scene.textField(in: panel.contentView), "the list has its search field")
      scene.type("e", into: search)
      let row = try XCTUnwrap(
        Scene.element(in: panel.contentView ?? NSView(), role: .button, named: "Ben Okafor"))
      press(row)
      XCTAssertEqual(chosen, ["ben"])
      XCTAssertEqual(typed, ["e", ""], "closing the list clears its search text")
    }

    // MARK: Pages

    /// Return in a field that does its own thing with it, a Combobox's search
    /// and a TagInput, does that and no more: it does not submit the FormPage
    /// around it, as the web's Enter in them does not. Return in an Input
    /// submits the page.
    func testReturnInAComboboxOrATagInputDoesNotSubmitTheForm() throws {
      var submitted = 0
      var chosen: [String?] = []
      var tags: [[String]] = []
      let scene = Scene(
        PMFormPage(
          props: PMFormPageProps(
            loadStatus: .ready, title: "Add to the waiting list",
            actions: AnyView(PMButton(props: PMButtonProps(label: "Save", type: .submit))),
            onSubmit: { submitted += 1 },
            children: AnyView(
              VStack {
                PMInput(props: PMInputProps(ariaLabel: "Reason"))
                PMTagInput(props: PMTagInputProps(onChange: { tags.append($0) }, ariaLabel: "Labels"))
                PMCombobox(
                  props: PMComboboxProps(
                    options: ComboboxStates.team, onChange: { chosen.append($0) },
                    ariaLabel: "Patient", defaultOpen: true))
              }))),
        size: CGSize(width: 390, height: 700))
      defer { scene.close() }
      func pressReturn(in field: NSTextField) {
        scene.type("", into: field)
        (field.window?.firstResponder as? NSTextView)?.insertNewline(nil)
        scene.settle()
      }

      let panel = try XCTUnwrap(
        NSApp.windows.first { $0 !== scene.window && $0.isVisible && $0.contentView != nil },
        "the list is presented")
      let search = try XCTUnwrap(scene.textField(in: panel.contentView), "the list has its search")
      scene.type("Ben", into: search)
      pressReturn(in: search)
      XCTAssertEqual(chosen, ["ben"], "Return in the search chooses the first match")
      XCTAssertEqual(submitted, 0, "Return in the Combobox's search submits the form")

      func fields(_ view: NSView) -> [NSTextField] {
        ((view as? NSTextField).map { $0.isEditable ? [$0] : [] } ?? []) + view.subviews.flatMap(fields)
      }
      // AppKit's window coordinates grow upwards, so the first field is the highest.
      let ordered = fields(scene.host).sorted {
        $0.convert($0.bounds, to: nil).maxY > $1.convert($1.bounds, to: nil).maxY
      }
      XCTAssertGreaterThanOrEqual(ordered.count, 2, "the form has its Input and its TagInput")
      scene.type("urgent", into: ordered[1])
      pressReturn(in: ordered[1])
      XCTAssertEqual(tags.last, ["urgent"], "Return in the TagInput adds the tag")
      XCTAssertEqual(submitted, 0, "Return in the TagInput submits the form")

      pressReturn(in: ordered[0])
      XCTAssertEqual(submitted, 1, "Return in an Input does not submit the form")
    }

    /// FormPage's actions row with a leading action wraps (`form-page.md`):
    /// both on one line while they fit, and the actions on a line of their own
    /// under the leading action when they do not.
    func testAFormPagesActionsRowWrapsUnderItsLeadingAction() throws {
      func frames(_ labels: [String], width: CGFloat) throws -> (CGRect, CGRect) {
        let scene = Scene(
          PMFormPage(
            props: PMFormPageProps(
              loadStatus: .ready, title: "Edit the visit",
              actions: AnyView(
                PMInline(
                  props: PMInlineProps(
                    gap: .s3,
                    children: AnyView(
                      ForEach(labels, id: \.self) { PMButton(props: PMButtonProps(label: $0)) })))),
              leadingAction: AnyView(
                PMButton(props: PMButtonProps(label: "Delete", appearance: .ghostDanger))),
              children: AnyView(Text(verbatim: "Fields")))),
          size: CGSize(width: width, height: 600))
        defer { scene.close() }
        let delete = try XCTUnwrap(scene.element(role: .button, named: "Delete").map(frame))
        let last = try XCTUnwrap(scene.element(role: .button, named: labels.last ?? "").map(frame))
        return (delete, last)
      }
      let (delete, save) = try frames(["Save"], width: 390)
      XCTAssertEqual(delete.midY, save.midY, accuracy: 1, "one line while both fit")
      XCTAssertGreaterThan(save.midX, delete.midX)
      let (wide, end) = try frames(["Cancel the changes", "Save and send the reminder"], width: 390)
      // AppKit's window coordinates grow upwards.
      XCTAssertLessThanOrEqual(end.maxY, wide.minY + 0.5, "the actions are not under the leading action")
      XCTAssertGreaterThan(end.maxX, 390 / 2, "the actions are not at the row's end")
    }

    /// FormField's `labelEnd` (`form-field.md`): beside the label at the row's
    /// end while the label's longest word fits beside it, and under the label,
    /// at the start, where it does not, so no word of the label breaks.
    func testAFormFieldsLabelEndMovesUnderTheLabelWhereAWordWouldBreak() throws {
      func frames(width: CGFloat) throws -> (link: CGRect, field: CGRect) {
        let scene = Scene(
          PMFormField(
            props: PMFormFieldProps(
              label: "Password",
              labelEnd: AnyView(
                PMLink(
                  props: PMLinkProps(
                    href: "/reset", variant: .standalone, children: "Forgot password?"))),
              children: AnyView(PMInput(props: PMInputProps(type: .password)))))
          .frame(width: width),
          size: CGSize(width: width, height: 300))
        defer { scene.close() }
        let link = try XCTUnwrap(scene.element(role: .link, named: "Forgot password?").map(frame))
        let field = try XCTUnwrap(scene.element(named: "Password").map(frame))
        return (link, field)
      }
      let wide = try frames(width: 320)
      XCTAssertGreaterThan(wide.link.maxX, 320 - 2, "the link is not at the row's end")
      let narrow = try frames(width: 170)
      XCTAssertLessThan(narrow.link.minX, 2, "the link is not at the start under the label")
      // AppKit's window coordinates grow upwards: the link is a line under the
      // label, so it is lower beside the field than at the wide width.
      XCTAssertLessThan(
        narrow.link.minY - narrow.field.maxY, wide.link.minY - wide.field.maxY + 0.5,
        "the link is not under the label")
    }

    /// Table's list on a phone (`table.md`, adapted as DataTable's list): each
    /// value after a row's title sits after its column's term, the terms in
    /// one column; a numeric value sits at its line's end; and a cell that
    /// draws nothing, or has no content, takes no line and keeps the later
    /// values under their own columns' terms.
    func testATablesListNamesEachValueByItsColumn() throws {
      final class Frames { var all: [String: CGRect] = [:] }
      let frames = Frames()
      func probe(_ name: String) -> AnyView {
        AnyView(
          Text(name).onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: {
            frames.all[name] = $0
          })
      }
      func row(_ cells: [AnyView?], numeric: Set<Int> = [2]) -> some View {
        PMTable.Row(
          props: PMTableRowProps(
            children: AnyView(
              ForEach(cells.indices, id: \.self) { index in
                PMTable.Cell(
                  props: PMTableCellProps(numeric: numeric.contains(index), children: cells[index]))
              })))
      }
      let scene = Scene(
        PMTable(
          props: PMTableProps(
            caption: "Lines",
            children: AnyView(
              VStack(spacing: 0) {
                PMTable.Row(
                  props: PMTableRowProps(
                    children: AnyView(
                      Group {
                        PMTable.Header(props: PMTableHeaderProps(children: AnyView(Text("Item"))))
                        PMTable.Header(props: PMTableHeaderProps(children: AnyView(Text("Note"))))
                        PMTable.Header(
                          props: PMTableHeaderProps(numeric: true, children: AnyView(Text("Amount"))))
                      })))
                row([probe("Design work"), probe("Two rounds"), probe("1,200.00")])
                row([probe("Hosting"), AnyView(EmptyView()), probe("40.00")])
                row([probe("Total"), nil, probe("1,240.00")])
              }))
        )
        .environment(\.pmDataTableLayout, .list)
        .frame(width: 360),
        size: CGSize(width: 360, height: 400))
      defer { scene.close() }
      scene.settle()
      let title = try XCTUnwrap(frames.all["Design work"])
      let note = try XCTUnwrap(frames.all["Two rounds"])
      let amount = try XCTUnwrap(frames.all["1,200.00"])
      let small = try XCTUnwrap(frames.all["40.00"])
      let hosting = try XCTUnwrap(frames.all["Hosting"])
      XCTAssertGreaterThan(note.minX, title.minX + 40, "the note starts where the title does")
      XCTAssertEqual(amount.maxX, small.maxX, accuracy: 1, "the amounts do not end at one edge")
      XCTAssertGreaterThan(amount.maxX, 360 - 40, "the amount is not at its line's end")
      // The second row has no note: its amount is one line under its title.
      let full = amount.minY - title.minY
      let short = small.minY - hosting.minY
      XCTAssertLessThan(short, full - 10, "an empty cell takes a line")
      let total = try XCTUnwrap(frames.all["Total"])
      let sum = try XCTUnwrap(frames.all["1,240.00"])
      XCTAssertEqual(sum.minY - total.minY, short, accuracy: 0.5, "a cell with no content takes a line")
    }

    /// An Inline at its own width (a PageHeader's actions beside the title)
    /// gives each child its own width: a Select and a Button keep their
    /// labels whole, as each does alone.
    func testAnInlineAtItsOwnWidthGivesEachChildItsOwnWidth() throws {
      func select(_ name: String, _ label: String) -> some View {
        PMSelect(
          props: PMSelectProps(
            options: [.option(PMSelectOption(value: "a", label: label))], size: .sm,
            defaultValue: "a", ariaLabel: name))
      }
      let pause = PMButton(
        props: PMButtonProps(label: "Pause live updates", appearance: .outlineNeutral, size: .sm))
      func widths(_ view: some View) throws -> [CGFloat] {
        let scene = Scene(view.fixedSize(), size: CGSize(width: 800, height: 200))
        defer { scene.close() }
        return try ["Environment", "Window", "Pause live updates"].compactMap { name in
          scene.element(named: name).map(frame)?.width
        }
      }
      let together = try widths(
        PMInline(
          props: PMInlineProps(
            gap: .s3,
            children: AnyView(
              Group {
                select("Environment", "Production")
                select("Window", "1 hour")
                pause
              }))))
      let alone = try widths(
        HStack(spacing: 40) {
          select("Environment", "Production").fixedSize()
          select("Window", "1 hour").fixedSize()
          pause.fixedSize()
        })
      XCTAssertEqual(together.count, 3)
      for (shared, own) in zip(together, alone) {
        XCTAssertEqual(shared, own, accuracy: 0.5, "a child is squeezed below its own width")
      }
    }

    /// A List item's row (`list.md`, A row wraps): the meta stands at the
    /// row's end beside the text while the row holds the text's measure
    /// beside it, and goes to a line of its own under the text, at the end,
    /// where it does not, so the title keeps the whole first line.
    func testAListItemsMetaGoesUnderTheTextWhereTheRowCannotHoldBoth() throws {
      func frames(width: CGFloat) throws -> (title: CGRect, meta: CGRect) {
        let scene = Scene(
          PMListItemRow(gap: 12, measure: 160) {
            Text(verbatim: "Ramana Iyer")
            Text(verbatim: "Wrote in 12 pages").lineLimit(1)
              .layoutValue(key: PMListItemPart.self, value: .meta)
          }
          .frame(width: width),
          size: CGSize(width: width, height: 200))
        defer { scene.close() }
        return (
          try XCTUnwrap(scene.element(named: "Ramana Iyer").map(frame)),
          try XCTUnwrap(scene.element(named: "Wrote in 12 pages").map(frame))
        )
      }
      let wide = try frames(width: 400)
      XCTAssertEqual(wide.title.midY, wide.meta.midY, accuracy: 1, "the meta left the title's line")
      XCTAssertEqual(wide.meta.maxX, 400, accuracy: 1, "the meta is not at the row's end")

      let narrow = try frames(width: 200)
      // AppKit's window coordinates grow upwards.
      XCTAssertLessThanOrEqual(narrow.meta.maxY, narrow.title.minY + 0.5, "the meta is beside the title")
      XCTAssertEqual(narrow.meta.maxX, 200, accuracy: 1, "the meta is not at the row's end")
      XCTAssertEqual(narrow.title.height, wide.title.height, accuracy: 0.5, "the title broke")
    }

    /// EmptyState's two actions (`empty-state.md`) sit on one line while both
    /// fit, and the second goes under the first, whole, where they do not.
    func testAnEmptyStatesActionsWrapWhereTheyDoNotFit() throws {
      func frames(width: CGFloat) throws -> (CGRect, CGRect) {
        let scene = Scene(
          PMEmptyState(
            props: PMEmptyStateProps(
              title: "No pages yet",
              action: AnyView(PMButton(props: PMButtonProps(label: "Write the first page"))),
              secondaryAction: AnyView(
                PMButton(props: PMButtonProps(label: "Import pages", appearance: .ghostNeutral))))),
          size: CGSize(width: width, height: 400))
        defer { scene.close() }
        let first = try XCTUnwrap(scene.element(role: .button, named: "Write the first page").map(frame))
        let second = try XCTUnwrap(scene.element(role: .button, named: "Import pages").map(frame))
        return (first, second)
      }
      let (first, second) = try frames(width: 600)
      XCTAssertEqual(first.midY, second.midY, accuracy: 1, "one line while both fit")
      let (wide, under) = try frames(width: 240)
      // AppKit's window coordinates grow upwards.
      XCTAssertLessThanOrEqual(under.maxY, wide.minY + 0.5, "the second action is not under the first")
      XCTAssertEqual(wide.width, first.width, accuracy: 0.5, "the first action is cut")
      XCTAssertEqual(under.width, second.width, accuracy: 0.5, "the second action is cut")
    }

    /// A `submit` Button with an `onClick` runs it and then submits its form,
    /// once each, as the web's submit button runs its click handler before the
    /// form submits (`button.md`).
    func testASubmitButtonRunsItsClickThenSubmitsTheForm() throws {
      var did: [String] = []
      let scene = Scene(
        PMFormPage(
          props: PMFormPageProps(
            loadStatus: .ready, title: "New ticket",
            actions: AnyView(
              PMButton(props: PMButtonProps(label: "Save", type: .submit, onClick: { did.append("click") }))),
            onSubmit: { did.append("submit") },
            children: AnyView(PMInput(props: PMInputProps(ariaLabel: "Subject"))))),
        size: CGSize(width: 390, height: 500))
      defer { scene.close() }
      press(try XCTUnwrap(scene.element(role: .button, named: "Save")))
      XCTAssertEqual(did, ["click", "submit"])
    }

    /// FormPage (`form-page.md`, A11y): a submit the handler refuses by
    /// marking a field invalid moves focus to the first invalid field once the
    /// page is drawn with the error, here the second of two.
    func testARefusedSubmitFocusesTheFirstInvalidField() throws {
      let scene = Scene(RefusingForm(), size: CGSize(width: 390, height: 640))
      defer { scene.close() }
      func fields(_ view: NSView) -> [NSTextField] {
        ((view as? NSTextField).map { $0.isEditable ? [$0] : [] } ?? [])
          + view.subviews.flatMap(fields)
      }
      // AppKit's window coordinates grow upwards, so the first field is the highest.
      let ordered = fields(scene.host).sorted {
        $0.convert($0.bounds, to: nil).maxY > $1.convert($1.bounds, to: nil).maxY
      }
      XCTAssertEqual(ordered.count, 2, "the form has two fields")
      press(try XCTUnwrap(scene.element(role: .button, named: "Save")))
      scene.settle()
      XCTAssertTrue(
        (scene.window.firstResponder as? NSTextView)?.delegate as? NSTextField === ordered.last,
        "the invalid field, the second, takes focus")
    }

    /// ErrorSummary (`error-summary.md`): a link moves focus to the control of
    /// the FormField whose `id` it names wherever the two are drawn, not only
    /// inside a FormPage: here in a plain stack, as on an AuthPage or in a
    /// Dialog. A link to an id no field has goes on to the app's `openURL`.
    func testAnErrorSummaryLinkFocusesItsFieldOutsideAFormPage() throws {
      var opened: [String] = []
      let scene = Scene(
        VStack {
          PMErrorSummary(
            props: PMErrorSummaryProps(
              title: "There are 2 problems",
              errors: [
                PMErrorSummaryError(label: "Enter a subject", fieldId: "subject"),
                PMErrorSummaryError(label: "Pick a team", fieldId: "team"),
              ]))
          PMFormField(
            props: PMFormFieldProps(
              label: "Name", id: "name", children: AnyView(PMInput(props: PMInputProps()))))
          PMFormField(
            props: PMFormFieldProps(
              label: "Subject", error: "Enter a subject", id: "subject",
              children: AnyView(PMInput(props: PMInputProps()))))
        }
        .environment(
          \.openURL,
          OpenURLAction { url in
            opened.append(url.absoluteString)
            return .handled
          }),
        size: CGSize(width: 390, height: 640))
      defer { scene.close() }
      func fields(_ view: NSView) -> [NSTextField] {
        ((view as? NSTextField).map { $0.isEditable ? [$0] : [] } ?? [])
          + view.subviews.flatMap(fields)
      }
      let ordered = fields(scene.host).sorted {
        $0.convert($0.bounds, to: nil).maxY > $1.convert($1.bounds, to: nil).maxY
      }
      XCTAssertEqual(ordered.count, 2, "the form has two fields")
      press(try XCTUnwrap(scene.element(role: .link, named: "Enter a subject")))
      scene.settle()
      XCTAssertTrue(
        (scene.window.firstResponder as? NSTextView)?.delegate as? NSTextField === ordered.last,
        "the link does not focus the field it names")
      XCTAssertEqual(opened, [], "a link to a drawn field goes to the app")
      press(try XCTUnwrap(scene.element(role: .link, named: "Pick a team")))
      scene.settle()
      XCTAssertEqual(opened, ["#team"], "a link to no drawn field does not go to the app")
    }

    /// A page too short for the thread scrolls as a whole, and the composer
    /// keeps its draft and its focus across the change: the page keeps one
    /// structure, and the composer stays pinned inside the window.
    func testTheComposerKeepsItsDraftAndFocusWhenThePageScrollsAsAWhole() throws {
      let scene = Scene(
        PMConversationPage(
          props: PMConversationPageProps(
            loadStatus: .ready,
            title: "Webhook retries",
            thread: AnyView(PMChatThread(props: PMChatThreadProps(label: "Conversation"))),
            composer: AnyView(
              PMPromptInput(props: PMPromptInputProps(onSubmit: { _ in }, label: "Message"))),
            description: "Pilot can read the workspace and cite what it finds.")),
        size: CGSize(width: 360, height: 640))
      defer { scene.close() }
      let field = try XCTUnwrap(scene.textField())
      scene.type("Why do retries stop", into: field)
      // Too short for the thread: the header and the composer take the window.
      scene.window.setContentSize(CGSize(width: 360, height: 200))
      scene.host.layoutSubtreeIfNeeded()
      scene.settle()
      let now = try XCTUnwrap(scene.textField())
      XCTAssertTrue(now === field, "the composer's field is the one typed into")
      XCTAssertEqual(now.stringValue, "Why do retries stop", "the draft is kept")
      XCTAssertTrue(
        (scene.window.firstResponder as? NSTextView)?.delegate as? NSTextField === now,
        "the field keeps focus")
      let composer = now.convert(now.bounds, to: nil)
      XCTAssertTrue(
        scene.host.bounds.insetBy(dx: -1, dy: -1).contains(composer),
        "the composer stays inside the window, at \(composer) in \(scene.host.bounds)")
    }

    // MARK: Disabled

    func testADisabledSliderIsDisabledToAssistiveTechnology() throws {
      let scene = Scene(
        PMSlider(
          props: PMSliderProps(defaultValue: 40, disabled: true, ariaLabel: "Volume")))
      defer { scene.close() }
      let adjustable = try XCTUnwrap(scene.element(named: "Volume"))
      XCTAssertEqual(adjustable.value(forKey: "accessibilityEnabled") as? Bool, false)
    }

    /// Slider (`slider.md`, Recipes): the row asks for `space-10 × 2`, so a
    /// FormField holding it in a wrapping filter row, which lays each item out
    /// at its ideal width, is that wide and not its label's width.
    func testASliderInAFieldInAWrappingRowKeepsTheWidthItAsksFor() throws {
      let scene = Scene(
        PMFilterBar(
          props: PMFilterBarProps(
            isFiltered: false,
            onClear: {},
            children: AnyView(
              PMFormField(
                props: PMFormFieldProps(
                  label: "Price",
                  children: AnyView(PMSlider(props: PMSliderProps(defaultValue: 40)))))))),
        size: CGSize(width: 800, height: 240))
      defer { scene.close() }
      let slider = try XCTUnwrap(
        Scene.elements(in: scene.host).first {
          PMMember.parse(attribute($0, "accessibilityIdentifier") ?? "")?.name == "Slider"
        })
      let asked = PMTheme.default.defaultDensity.space.s10 * PMRecipe.sliderTrackWidth
      XCTAssertGreaterThanOrEqual(frame(slider).width, asked - 0.5)
    }

    // MARK: Tabs

    func testTheArrowsHomeAndEndChooseTheTabAlongTheStrip() {
      let tabs = [
        PMTabDescriptor(value: "a", label: "A"),
        PMTabDescriptor(value: "b", label: "B", disabled: true),
        PMTabDescriptor(value: "c", label: "C"),
        PMTabDescriptor(value: "d", label: "D"),
      ]
      let target = { (from: String, key: KeyEquivalent, vertical: Bool, rtl: Bool) in
        PMTabs.target(from: from, key: key, tabs: tabs, vertical: vertical, rightToLeft: rtl)
      }
      XCTAssertEqual(target("a", .rightArrow, false, false), "c", "a disabled tab is skipped")
      XCTAssertEqual(target("d", .rightArrow, false, false), "a", "the last wraps to the first")
      XCTAssertEqual(target("a", .leftArrow, false, false), "d", "the first wraps to the last")
      XCTAssertEqual(target("a", .leftArrow, false, true), "c", "right to left swaps the arrows")
      XCTAssertEqual(target("c", .rightArrow, false, true), "a")
      XCTAssertNil(target("a", .downArrow, false, false), "a row does not take Down")
      XCTAssertEqual(target("a", .downArrow, true, false), "c", "a column takes Down")
      XCTAssertEqual(target("a", .upArrow, true, false), "d")
      XCTAssertNil(target("a", .rightArrow, true, false), "a column does not take Right")
      XCTAssertEqual(target("c", .home, false, false), "a")
      XCTAssertEqual(target("a", .end, true, false), "d")
    }

    func testTheStripIsATabGroupOfItsTriggers() throws {
      let tabs = [
        PMTabDescriptor(value: "activity", label: "Activity"),
        PMTabDescriptor(value: "details", label: "Details"),
      ]
      let scene = Scene(PMTabs(props: PMTabsProps(tabs: tabs, children: PMContent(EmptyView()))))
      defer { scene.close() }
      let strip = try XCTUnwrap(
        Scene.elements(in: scene.host).first {
          attribute($0, "accessibilityRole") == NSAccessibility.Role.tabGroup.rawValue
        }, "the strip is a tab group, the web's tablist")
      XCTAssertNotNil(Scene.element(in: strip, role: .button, named: "Activity"))
      XCTAssertNotNil(Scene.element(in: strip, role: .button, named: "Details"))
    }

    /// Keys sent to the strip while a trigger has focus select along it,
    /// from that trigger. A button takes keyboard focus only while the
    /// system's keyboard navigation is on, which a test cannot turn on for its
    /// own process, so each trigger is focused as an assistive client focuses
    /// it, through its element, and the keys go to the strip's key handler
    /// from there. Moving focus to the selected trigger needs the system's
    /// setting, and no test here reaches it.
    func testAnArrowOnAFocusedTriggerSelectsAlongTheStrip() throws {
      var reported: [String] = []
      let tabs = [
        PMTabDescriptor(value: "activity", label: "Activity"),
        PMTabDescriptor(value: "details", label: "Details"),
        PMTabDescriptor(value: "audit", label: "Audit log"),
      ]
      let scene = Scene(
        PMTabs(
          props: PMTabsProps(
            tabs: tabs, onChange: { reported.append($0) }, children: PMContent(EmptyView()))))
      defer { scene.close() }
      for (label, key) in [
        ("Activity", KeyEquivalent.rightArrow), ("Details", .rightArrow),
        ("Audit log", .rightArrow), ("Activity", .end),
      ] {
        try focus(scene, label)
        scene.press(key: key)
      }
      XCTAssertEqual(reported, ["details", "audit", "activity", "audit"])
    }

    /// While the active tab is disabled, or `value` names no tab, the first
    /// enabled trigger is the strip's stop, so the keys still reach it.
    func testTheStripStaysReachableWithoutAnEnabledActiveTab() throws {
      for (value, disabled) in [("activity", true), ("gone", false)] {
        var reported: [String] = []
        let tabs = [
          PMTabDescriptor(value: "activity", label: "Activity", disabled: disabled),
          PMTabDescriptor(value: "details", label: "Details"),
          PMTabDescriptor(value: "audit", label: "Audit log"),
        ]
        let scene = Scene(
          PMTabs(
            props: PMTabsProps(
              tabs: tabs, value: value, onChange: { reported.append($0) },
              children: PMContent(EmptyView()))))
        defer { scene.close() }
        let first = disabled ? "Details" : "Activity"
        try focus(scene, first)
        scene.press(key: .rightArrow)
        XCTAssertEqual(
          reported, [disabled ? "audit" : "details"], "the keys move on from \(first)")
      }
    }

    /// A row wider than the strip scrolls inside it. The strip keeps the width
    /// it is given, opens with the active trigger in view, and brings a newly
    /// active trigger into view. Frames are read from the accessibility tree,
    /// where a trigger scrolled out of the strip lies outside the strip's frame.
    func testAStripWiderThanItsContainerScrollsToTheActiveTab() throws {
      let tabs = ["Overview", "Activity", "Members", "Billing", "Integrations", "Audit log", "Settings"]
        .map { PMTabDescriptor(value: $0.lowercased(), label: $0) }
      let width: CGFloat = 240
      let scene = Scene(
        PMTabs(
          props: PMTabsProps(
            tabs: tabs, defaultValue: "settings", children: PMContent(EmptyView()))),
        size: CGSize(width: width, height: 200))
      defer { scene.close() }
      let strip = try XCTUnwrap(
        Scene.elements(in: scene.host).first {
          attribute($0, "accessibilityRole") == NSAccessibility.Role.tabGroup.rawValue
        })
      XCTAssertLessThanOrEqual(frame(strip).width, width, "the strip keeps its container's width")
      // Whether the trigger is wholly inside the strip, with a point of slack for rounding.
      let shown = { (label: String) -> Bool in
        guard let trigger = Scene.element(in: strip, role: .button, named: label) else { return false }
        return self.frame(strip).insetBy(dx: -1, dy: -1).contains(self.frame(trigger))
      }
      XCTAssertTrue(shown("Settings"), "the strip opens on the active tab")
      XCTAssertFalse(shown("Overview"), "the first tab is scrolled out of the strip")

      let first = try XCTUnwrap(Scene.element(in: strip, role: .button, named: "Overview"))
      press(first)
      // The move takes the surface duration.
      for _ in 0..<10 where !shown("Overview") { scene.settle() }
      XCTAssertTrue(shown("Overview"), "a newly active tab is scrolled into view")
      XCTAssertFalse(shown("Settings"))
    }

    /// A row that fits draws no scroll view, so its triggers sit where a strip
    /// that never scrolls has them.
    func testAStripThatFitsDrawsNoScrollView() throws {
      let tabs = [
        PMTabDescriptor(value: "activity", label: "Activity"),
        PMTabDescriptor(value: "details", label: "Details"),
      ]
      let scene = Scene(PMTabs(props: PMTabsProps(tabs: tabs, children: PMContent(EmptyView()))))
      defer { scene.close() }
      func scrollViews(in view: NSView) -> [NSScrollView] {
        (view as? NSScrollView).map { [$0] } ?? view.subviews.flatMap(scrollViews)
      }
      XCTAssertTrue(scrollViews(in: scene.host).isEmpty)
    }

    /// Moves focus to the trigger named `label` as an assistive client does,
    /// and fails when it does not take it.
    private func focus(_ scene: Scene, _ label: String) throws {
      let trigger = try XCTUnwrap(scene.element(role: .button, named: label))
      _ = trigger.perform(
        NSSelectorFromString("setAccessibilityFocused:"), with: NSNumber(value: true))
      scene.settle()
      XCTAssertEqual(
        trigger.value(forKey: "accessibilityFocused") as? Bool, true, "\(label) takes focus")
    }

    // MARK: Overlays

    func testChoosingAConfirmDialogsActionClosesItOnce() throws {
      var opens: [Bool] = []
      var confirmed = 0
      let scene = Scene(
        PMConfirmDialog(
          props: PMConfirmDialogProps(
            title: "Discard this ticket?", confirmLabel: "Discard", onConfirm: { confirmed += 1 },
            description: "The draft will be lost.",
            trigger: PMContent(PMButton(props: PMButtonProps(label: "Discard"))), open: true,
            onOpenChange: { opens.append($0) })))
      defer { scene.close() }
      let sheet = try XCTUnwrap(scene.window.attachedSheet, "the dialog is presented")
      let action = try XCTUnwrap(
        Scene.element(in: sheet.contentView ?? NSView(), role: .button, named: "Discard"))
      press(action)
      scene.settle()
      XCTAssertEqual(confirmed, 1)
      XCTAssertEqual(opens, [false], "the dialog reports its close once")
    }

    /// An overlay asked for is presented on the run loop's next turn, after
    /// the changes that close another have begun (`PMPresentationGate`), so a
    /// ConfirmDialog asked for by a Menu's command, whose sheet is closing,
    /// appears; a close is at once.
    func testAnOverlayIsPresentedOnTheTurnAfterItIsAskedFor() {
      final class Held: ObservableObject {
        @Published var open = false
        var presented: [Bool] = []
      }
      struct Probe: View {
        @ObservedObject var held: Held
        @State private var shown = false
        var body: some View {
          Color.clear.frame(width: 10, height: 10)
            .modifier(PMPresentationGate(open: held.open, presented: $shown))
            .onChange(of: shown) { _, now in held.presented.append(now) }
        }
      }
      let held = Held()
      let scene = Scene(Probe(held: held))
      defer { scene.close() }
      held.open = true
      scene.settle()
      XCTAssertEqual(held.presented, [true])

      held.open = false
      scene.settle()
      XCTAssertEqual(held.presented, [true, false], "a close is at once")
    }

    /// An AvatarButton is an overlay's trigger as a Button is: a press runs its
    /// own action and then the opening action a Menu, a Popover or a Dialog
    /// puts in the environment, and while loading a press runs neither.
    func testAnAvatarButtonRunsItsOverlaysOpeningActionAfterItsOwn() throws {
      var events: [String] = []
      let scene = Scene(
        VStack {
          PMOverlayTrigger(
            trigger: PMContent(
              PMAvatarButton(
                props: PMAvatarButtonProps(
                  name: "Ada Lovelace", label: "Account menu",
                  onClick: { events.append("press") }))),
            open: { events.append("open") })
          PMOverlayTrigger(
            trigger: PMContent(
              PMAvatarButton(
                props: PMAvatarButtonProps(
                  name: "Ada Lovelace", label: "Signing out", loading: true,
                  onClick: { events.append("press") }))),
            open: { events.append("open") })
        })
      defer { scene.close() }
      let busy = try XCTUnwrap(scene.element(role: .button, named: "Signing out"))
      press(busy)
      XCTAssertEqual(events, [], "a loading button ignores the press")
      let account = try XCTUnwrap(scene.element(role: .button, named: "Account menu"))
      press(account)
      XCTAssertEqual(events, ["press", "open"], "its own action runs, then the overlay opens")
    }

    /// A typed confirmation: the confirm stays disabled until the field holds
    /// the phrase, letter case and the spaces around it aside; the error shows
    /// at the first character that cannot lead to the phrase and goes when the
    /// text can again; and the confirm then runs once and closes the sheet.
    func testATypedConfirmationWaitsForThePhrase() throws {
      var opens: [Bool] = []
      var confirmed = 0
      let scene = Scene(
        PMConfirmDialog(
          props: PMConfirmDialogProps(
            title: "Delete the acme-billing project?", confirmLabel: "Delete project",
            onConfirm: { confirmed += 1 },
            description: "Its tickets, members and settings are deleted with it.",
            trigger: PMContent(PMButton(props: PMButtonProps(label: "Delete"))), open: true,
            onOpenChange: { opens.append($0) }, confirmWith: "acme-billing")))
      defer { scene.close() }
      let sheet = try XCTUnwrap(scene.window.attachedSheet, "the typed confirmation is presented")
      let content = sheet.contentView ?? NSView()
      let field = try XCTUnwrap(scene.textField(in: content), "the sheet holds the phrase's field")
      XCTAssertNotNil(
        Scene.element(in: content, role: .textField, named: "Type acme-billing to confirm"),
        "the field is named by its label, with the phrase in it")
      let enabled = { () -> Bool? in
        Scene.element(in: content, role: .button, named: "Delete project")?
          .value(forKey: "accessibilityEnabled") as? Bool
      }
      // FormField speaks its error through the field; its own identity says it is invalid.
      let invalid = { () -> Bool in
        Scene.elements(in: content).contains { element in
          let member = attribute(element, "accessibilityIdentifier").flatMap(PMMember.parse)
          return member?.name == "FormField" && member?.attributes["invalid"] == "true"
        }
      }
      XCTAssertEqual(enabled(), false, "the confirm waits for the phrase")

      scene.type("ACME-b", into: field)
      XCTAssertFalse(invalid(), "no error while the text can still become the phrase")
      scene.type("u", into: field)
      XCTAssertTrue(invalid(), "the error shows at the first character that cannot")
      XCTAssertEqual(enabled(), false)
      XCTAssertTrue(
        (sheet.firstResponder as? NSTextView)?.delegate as? NSTextField === field,
        "the field keeps focus as its error appears")

      (sheet.firstResponder as? NSTextView)?.deleteBackward(nil)
      scene.settle()
      XCTAssertFalse(invalid(), "the error goes when the text can become the phrase again")
      scene.type("illing ", into: field)
      XCTAssertEqual(field.stringValue, "ACME-billing ")
      XCTAssertEqual(enabled(), true, "the phrase enables the confirm")

      press(try XCTUnwrap(Scene.element(in: content, role: .button, named: "Delete project")))
      scene.settle()
      XCTAssertEqual(confirmed, 1)
      XCTAssertEqual(opens, [false], "the confirm closes the sheet once")
    }

    /// A typed confirmation's field takes the phrase as typed: its field
    /// editor corrects nothing, where a plain Input's corrects as the
    /// system's setting says, because a correction can change a phrase such
    /// as "acme-billing" as it is typed. Capitalisation is iOS's alone.
    func testATypedConfirmationsFieldCorrectsNothing() throws {
      let scene = Scene(
        PMConfirmDialog(
          props: PMConfirmDialogProps(
            title: "Delete the acme-billing project?", confirmLabel: "Delete project",
            onConfirm: {}, description: "Its tickets, members and settings are deleted with it.",
            trigger: PMContent(PMButton(props: PMButtonProps(label: "Delete"))), open: true,
            confirmWith: "acme-billing")))
      defer { scene.close() }
      let sheet = try XCTUnwrap(scene.window.attachedSheet, "the typed confirmation is presented")
      let field = try XCTUnwrap(scene.textField(in: sheet.contentView ?? NSView()))
      scene.type("acme", into: field)
      let editor = try XCTUnwrap(sheet.firstResponder as? NSTextView, "the field is being edited")
      XCTAssertFalse(editor.isAutomaticSpellingCorrectionEnabled, "nothing corrects the phrase")

      let plain = Scene(PMInput(props: PMInputProps(ariaLabel: "Subject")))
      defer { plain.close() }
      plain.type("acme", into: try XCTUnwrap(plain.textField()))
      XCTAssertEqual(
        (plain.window.firstResponder as? NSTextView)?.isAutomaticSpellingCorrectionEnabled,
        NSSpellChecker.isAutomaticSpellingCorrectionEnabled,
        "a plain field corrects as the system says")
    }

    /// Input's `exact` takes the text as typed: its field editor corrects
    /// nothing, as the typed confirmation's field does, where a plain Input's
    /// corrects as the system's setting says.
    func testAnExactInputCorrectsNothing() throws {
      let scene = Scene(PMInput(props: PMInputProps(exact: true, ariaLabel: "Project name")))
      defer { scene.close() }
      scene.type("acme", into: try XCTUnwrap(scene.textField()))
      let editor = try XCTUnwrap(scene.window.firstResponder as? NSTextView, "the field is edited")
      XCTAssertFalse(editor.isAutomaticSpellingCorrectionEnabled, "nothing corrects the text")
    }

    /// RelativeTime: `mode: .both` joins the moment and the phrase with the
    /// app's `messages.both`, the moment first and the phrase second, so a
    /// locale orders and punctuates them.
    func testBothIsJoinedByTheAppsMessages() throws {
      let messages = PMRelativeTimeMessages(both: { moment, distance in
        "\(distance.isEmpty ? "" : "a distance"), after \(moment)"
      })
      let scene = Scene(
        PMRelativeTime(
          props: PMRelativeTimeProps(
            value: "2026-08-04", locale: "en_US", format: .long, mode: .both, messages: messages))
      )
      defer { scene.close() }
      XCTAssertNotNil(scene.element(named: "a distance, after August 4, 2026"))
    }

    // MARK: Image

    /// A 160 by 100 picture as a data URL, which `AsyncImage` reads without
    /// the network.
    private static let picture =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAKAAAABkCAIAAACO1KzYAAAAsklEQVR42u3RQQ0AAAjEsHOE"
      + "D6zg/48NQppMwZrq0eNiAWABFmABFmABFmDAAizAAizAAizAgAVYgAVYgAVYgAUYsAALsAALsAALMGABFmABFmABFmDA"
      + "AizAAizAAizAAgxYgAVYgAVYgAUYsAALsAALsAALMGAXAAuwAAuwAAuwAAMWYAEWYAEWYAEGLMACLMACLMACLMCABViA"
      + "BViABViAAQuwAAuwAAuwAAMWYAHWvRZDr606XF3XhAAAAABJRU5ErkJggg=="

    /// Image: a picture that arrives ends the loading state, in the box the
    /// props held for it and under the same name.
    func testAPictureLoadsIntoTheBoxItsPropsHeld() throws {
      let scene = Scene(
        PMImage(props: PMImageProps(src: Self.picture, alt: "A harbour", width: 160, height: 100)))
      defer { scene.close() }
      XCTAssertTrue(
        settles(scene) { self.identity(of: "Image", in: scene)?.attributes["state"] == nil },
        "the picture never loaded")
      let drawn = try XCTUnwrap(scene.element(named: "A harbour").map(frame))
      XCTAssertEqual(drawn.width, 160, accuracy: 0.5)
      XCTAssertEqual(drawn.height, 100, accuracy: 0.5)
    }

    /// Image: with no size given, a loaded picture is drawn at its own size.
    func testAPictureWithNoSizeGivenIsDrawnAtItsOwn() throws {
      // In a frame of the window's size: a hosting view sizes its window to its
      // content, and this content has no size until its picture arrives.
      let scene = Scene(
        PMImage(props: PMImageProps(src: Self.picture, alt: "A harbour"))
          .frame(width: 360, height: 480))
      defer { scene.close() }
      XCTAssertTrue(
        settles(scene) { self.identity(of: "Image", in: scene)?.attributes["state"] == nil },
        "the picture never loaded")
      let drawn = try XCTUnwrap(scene.element(named: "A harbour").map(frame))
      XCTAssertEqual(drawn.width, 160, accuracy: 0.5)
      XCTAssertEqual(drawn.height, 100, accuracy: 0.5)
    }

    /// Image: bytes that are no picture end in the failed state, in the same
    /// box and under the same name.
    func testAPictureThatCannotBeReadDrawsTheFallbackUnderItsName() throws {
      let scene = Scene(
        PMImage(
          props: PMImageProps(
            src: "data:image/png;base64,AAAA", alt: "A harbour", width: 160, height: 100)))
      defer { scene.close() }
      XCTAssertTrue(
        settles(scene) { self.identity(of: "Image", in: scene)?.attributes["state"] == "failed" },
        "the picture never failed")
      let drawn = try XCTUnwrap(scene.element(named: "A harbour").map(frame))
      XCTAssertEqual(drawn.width, 160, accuracy: 0.5)
      XCTAssertEqual(drawn.height, 100, accuracy: 0.5)
    }

    /// Turns the run loop until `condition` holds, for a few seconds at most:
    /// a picture settles when its loader does, not after a fixed wait.
    private func settles(_ scene: Scene, _ condition: () -> Bool) -> Bool {
      for _ in 0..<20 where !condition() { scene.settle() }
      return condition()
    }

    /// A content-high sheet (Tour's step, Dialog's sheet, a Menu on a phone,
    /// a bottom Drawer) is as tall as its measured content, up to its share
    /// of the room a sheet has, and opens at that cap until the content and
    /// the room are known. The presenter computes the height: a custom
    /// detent's context does not carry the presenter's environment, so a
    /// detent that read the height there stayed at the cap.
    func testAContentHighSheetIsItsContentsHeightUpToItsCap() {
      let room = PMSheetRoom.height
      defer { PMSheetRoom.height = room }
      PMSheetRoom.height = 0
      XCTAssertEqual(
        PMContentSheet.detent(180, share: PMRecipe.sheetHeight), .custom(PMSheetCapDetent.self),
        "with the room not known the sheet is not at its cap")
      PMSheetRoom.height = 800
      XCTAssertEqual(
        PMContentSheet.detent(0, share: PMRecipe.sheetHeight), .custom(PMSheetCapDetent.self),
        "with its content not measured the sheet is not at its cap")
      XCTAssertEqual(
        PMContentSheet.detent(180, share: PMRecipe.sheetHeight), .height(180),
        "a short sheet is not its content's height")
      XCTAssertEqual(
        PMContentSheet.detent(700, share: PMRecipe.sheetHeight),
        .height(800 * PMRecipe.sheetHeight), "a tall sheet passes its cap")
      XCTAssertEqual(
        PMContentSheet.detent(700, share: 0.8), .height(640), "a Drawer's own share is not its cap")
    }

    /// While a sheet a member presents is up, the toast is drawn in it, over
    /// the sheet (`toast.md`), and not under it; a press there dismisses the
    /// toast once, and when the sheet closes nothing is drawn again.
    func testAToastIsDrawnOverTheSheetAMemberPresents() throws {
      var dismissed = 0
      let screen = Scene(
        PMToast(
          props: PMToastProps(
            title: "Comment added", durationMs: .infinity, onDismiss: { dismissed += 1 })))
      defer { screen.close() }
      XCTAssertNotNil(screen.element(named: "Comment added"), "the toast is not drawn")

      // A member's sheet is a view in a window of its own, as a sheet is.
      let presenter = ToastOwner()
      let sheet = Scene(SheetLayer(owner: presenter))
      defer { sheet.close() }
      screen.settle()
      XCTAssertNotNil(sheet.element(named: "Comment added"), "the sheet does not draw the toast")
      XCTAssertNil(screen.element(named: "Comment added"), "the toast is drawn under the sheet")

      press(try XCTUnwrap(sheet.element(role: .button, named: PMStrings.dismiss)))
      screen.settle()
      XCTAssertEqual(dismissed, 1, "the dismissal is not reported once")
      presenter.shown = false
      sheet.settle()
      screen.settle()
      XCTAssertTrue(PMToastLayers.shared.sheets.isEmpty, "the closed sheet's layer stays")
      XCTAssertNil(screen.element(named: "Comment added"), "a dismissed toast is drawn again")
    }

    func testAToastReportsItsDismissalOnceAndItsRemovalNever() throws {
      var dismissed = 0
      let scene = Scene(
        PMToast(
          props: PMToastProps(
            title: "Ticket archived", durationMs: .infinity, onDismiss: { dismissed += 1 })))
      defer { scene.close() }
      let close = try XCTUnwrap(scene.element(role: .button, named: PMStrings.dismiss))
      press(close)
      scene.settle()
      XCTAssertEqual(dismissed, 1, "the close button reports the dismissal once")
      XCTAssertNil(scene.element(role: .button, named: PMStrings.dismiss), "the card left")
    }

    /// The time running out reports the dismissal once, to the `onDismiss`
    /// the owner gave last, although the timer started under an earlier one;
    /// and the owner removing the toast before its time is not a dismissal.
    func testAToastsTimeReportsItsDismissalToItsLatestCallback() throws {
      let owner = ToastOwner()
      let scene = Scene(OwnedToast(owner: owner))
      defer { scene.close() }
      owner.generation = 1
      scene.settle()
      RunLoop.main.run(until: Date().addingTimeInterval(1))
      XCTAssertEqual(owner.reported, [1], "the time reports once, to the latest callback")

      let removing = ToastOwner()
      let owned = Scene(OwnedToast(owner: removing))
      defer { owned.close() }
      removing.shown = false
      owned.settle()
      RunLoop.main.run(until: Date().addingTimeInterval(1))
      XCTAssertEqual(removing.reported, [], "the owner removing the toast is not a dismissal")
    }

    /// Toast: a call that sets neither `retained` nor `durationMs` takes its
    /// tone's lifetime, as the web's store gives it: danger and warning are
    /// pinned until they are dismissed, and success, info and neutral leave
    /// after the default duration, unless the toast has an action, which pins
    /// it whatever its tone. A call that sets either takes what it sets.
    func testAToastTakesItsLifetimeFromItsTone() throws {
      let undo = PMToastAction(label: "Undo", onClick: {})
      let cases: [(props: PMToastProps, pinned: Bool)] = [
        (PMToastProps(title: "Could not save", tone: .danger), true),
        (PMToastProps(title: "Storage nearly full", tone: .warning), true),
        (PMToastProps(title: "Saved", tone: .success), false),
        (PMToastProps(title: "Synced", tone: .info), false),
        (PMToastProps(title: "Ticket created"), false),
        (PMToastProps(title: "Could not save", tone: .danger, retained: false), false),
        (PMToastProps(title: "Saved", tone: .success, durationMs: .infinity), true),
        (PMToastProps(title: "Ticket archived", tone: .success, action: undo), true),
        (PMToastProps(title: "Ticket moved", action: undo), true),
        (PMToastProps(title: "Ticket closed", action: undo, durationMs: 5000), false),
      ]
      for (props, pinned) in cases {
        let scene = Scene(PMToast(props: props))
        defer { scene.close() }
        let toast = try XCTUnwrap(identity(of: "Toast", in: scene), props.title)
        XCTAssertEqual(toast.attributes["pinned"] == "true", pinned, "\(toast.attributes)")
      }

      var left: [String] = []
      let scene = Scene(
        VStack {
          PMToast(
            props: PMToastProps(
              title: "Saved", tone: .success, onDismiss: { left.append("success") }))
          PMToast(
            props: PMToastProps(
              title: "Could not save", tone: .danger, onDismiss: { left.append("danger") }))
        })
      defer { scene.close() }
      RunLoop.main.run(until: Date().addingTimeInterval(5.6))
      XCTAssertEqual(left, ["success"], "only the success toast left after 5000 ms")
    }

    /// CursorPagination's append form warns in a debug build when the app's
    /// `messages` leave out `more` or `end`, which would then be English
    /// beside the app's words; with both, or with no `messages`, it says
    /// nothing, as the web warns in development.
    func testTheAppendFormWarnsWhenItsWordsWouldMixLanguages() {
      let warning = "polymorph: CursorPagination: the append form"
      let pager = { (messages: PMCursorPaginationMessages?) in
        PMCursorPagination(
          props: PMCursorPaginationProps(
            hasPrevious: true, hasNext: true, onNext: {}, messages: messages, mode: .append))
      }
      let partial = PMCursorPaginationMessages(previous: "Précédent", next: "Suivant")
      let whole = PMCursorPaginationMessages(
        previous: "Précédent", next: "Suivant", more: "Charger plus", end: "Plus rien")
      XCTAssertTrue(printed { Scene(pager(partial)).close() }.contains(warning))
      XCTAssertFalse(printed { Scene(pager(whole)).close() }.contains(warning))
      XCTAssertFalse(printed { Scene(pager(nil)).close() }.contains(warning))
    }

    /// CursorPagination's append form remembers that it asked for a window and
    /// never reads `hasPrevious`: after a press, `hasNext` turning false takes
    /// the action away and the end line says the list ran out, and a form that
    /// never asked draws nothing without a next window.
    func testTheAppendFormEndsTheListAfterAPress() throws {
      let words = PMStrings.cursorPaginationMessages
      let more = try XCTUnwrap(words.more)
      let end = try XCTUnwrap(words.end)
      let feed = Feed()
      let scene = Scene(FeedPager(feed: feed))
      defer { scene.close() }
      press(try XCTUnwrap(scene.element(role: .button, named: more), "the action is drawn"))
      scene.settle()
      XCTAssertNotNil(scene.element(named: end), "the end line says the list ran out")
      XCTAssertNil(scene.element(role: .button, named: more), "the action left")

      let unpaged = Scene(
        PMCursorPagination(
          props: PMCursorPaginationProps(
            hasPrevious: true, hasNext: false, onNext: {}, mode: .append)))
      defer { unpaged.close() }
      XCTAssertNil(unpaged.element(named: end), "a form that never asked says nothing")
      XCTAssertNil(unpaged.element(named: PMStrings.pagination), "and draws nothing")
    }

    /// CursorPagination's `disabled` is the app's hold: both directions are
    /// disabled, and the same pager without it has them enabled. A direction
    /// the list has no cursor for stays disabled either way.
    func testAHeldPagerDisablesEveryDirection() throws {
      let words = PMStrings.cursorPaginationMessages
      let pager = { (disabled: Bool, hasNext: Bool) in
        PMCursorPagination(
          props: PMCursorPaginationProps(
            hasPrevious: true, hasNext: hasNext, onNext: {}, disabled: disabled, onPrevious: {}))
      }
      let enabled = { (scene: Scene, name: String) -> Bool? in
        scene.element(role: .button, named: name)?.value(forKey: "accessibilityEnabled") as? Bool
      }
      let held = Scene(pager(true, true))
      defer { held.close() }
      XCTAssertEqual(enabled(held, words.previous), false, "a held pager's previous is disabled")
      XCTAssertEqual(enabled(held, words.next), false, "and its next")

      let free = Scene(pager(false, false))
      defer { free.close() }
      XCTAssertEqual(enabled(free, words.previous), true, "without the hold, previous can be pressed")
      XCTAssertEqual(enabled(free, words.next), false, "a direction with no cursor stays disabled")
    }

    /// Pagination's `disabled` is the app's hold: both arrows and every page
    /// are disabled, the current page too, and the same pager without it has
    /// them enabled. An arrow at an end of the list stays disabled either way.
    func testAHeldPaginationDisablesEveryControl() throws {
      let words = PMStrings.paginationMessages
      let pager = { (disabled: Bool) in
        PMPagination(
          props: PMPaginationProps(
            page: 1, pageCount: 3, onPageChange: { _ in }, disabled: disabled))
      }
      let enabled = { (scene: Scene, name: String) -> Bool? in
        scene.element(role: .button, named: name)?.value(forKey: "accessibilityEnabled") as? Bool
      }
      let pages = [words.page(1), words.page(2), words.page(3)]

      let held = Scene(pager(true))
      defer { held.close() }
      for name in pages + [words.previous, words.next] {
        XCTAssertEqual(enabled(held, name), false, "a held pager's \(name) is disabled")
      }

      let free = Scene(pager(false))
      defer { free.close() }
      for name in pages + [words.next] {
        XCTAssertEqual(enabled(free, name), true, "without the hold, \(name) can be pressed")
      }
      XCTAssertEqual(enabled(free, words.previous), false, "the first page has no previous one")
    }

    /// What `body` prints to standard output, which is sent to a pipe while it
    /// runs.
    private func printed(_ body: () -> Void) -> String {
      let pipe = Pipe()
      fflush(stdout)
      let saved = dup(STDOUT_FILENO)
      dup2(pipe.fileHandleForWriting.fileDescriptor, STDOUT_FILENO)
      body()
      fflush(stdout)
      dup2(saved, STDOUT_FILENO)
      Darwin.close(saved)
      try? pipe.fileHandleForWriting.close()
      return String(decoding: pipe.fileHandleForReading.readDataToEndOfFile(), as: UTF8.self)
    }

    // MARK: Navigation

    /// Link (`link.md` §Routing): with `onNavigate`, a press calls it with the
    /// `href` in place of the environment's `openURL`; an external link, and a
    /// link without it, open as the environment says.
    func testOnNavigateTakesALinkInPlaceOfOpeningIt() throws {
      var routed: [String] = []
      var opened: [String] = []
      let scene = Scene(
        VStack {
          PMLink(
            props: PMLinkProps(
              href: "/tickets", onNavigate: { routed.append($0) }, children: "Tickets"))
          PMLink(
            props: PMLinkProps(
              href: "https://example.com/status", onNavigate: { routed.append($0) }, external: true,
              children: "Status page"))
          PMLink(props: PMLinkProps(href: "/billing", children: "Billing"))
        }
        .environment(
          \.openURL,
          OpenURLAction { url in
            opened.append(url.absoluteString)
            return .handled
          }))
      defer { scene.close() }
      press(try XCTUnwrap(scene.element(role: .link, named: "Tickets")))
      press(try XCTUnwrap(scene.element(role: .link, named: "Status page")))
      press(try XCTUnwrap(scene.element(role: .link, named: "Billing")))
      XCTAssertEqual(routed, ["/tickets"], "only the routed link reaches the router")
      XCTAssertEqual(opened, ["https://example.com/status", "/billing"])
    }

    /// Breadcrumbs: a crumb with an `href` goes to the trail's `onNavigate` in
    /// place of the environment's `openURL`, as Link does. A crumb with an
    /// `href` and `onSelect` stays a link, and runs `onSelect` before it
    /// routes or opens, as the web runs it beside the click.
    func testOnNavigateTakesACrumb() throws {
      var routed: [String] = []
      var opened: [String] = []
      var selected: [String] = []
      let crumbs = { (onNavigate: (@MainActor (String) -> Void)?) in
        PMBreadcrumbs(
          props: PMBreadcrumbsProps(
            items: [
              PMBreadcrumbItem(label: "Tickets", href: "/tickets"),
              PMBreadcrumbItem(
                label: "Queue", href: "/queue", onSelect: { selected.append("Queue") }),
              PMBreadcrumbItem(label: "Ticket #4182"),
            ],
            onNavigate: onNavigate)
        )
        .environment(
          \.openURL,
          OpenURLAction { url in
            opened.append(url.absoluteString)
            return .handled
          })
      }
      let scene = Scene(crumbs { routed.append($0) })
      defer { scene.close() }
      press(try XCTUnwrap(scene.element(role: .link, named: "Tickets")))
      XCTAssertEqual(routed, ["/tickets"])
      XCTAssertEqual(opened, [], "the router took the crumb, so nothing opened it")
      press(try XCTUnwrap(scene.element(role: .link, named: "Queue"), "the crumb is a link"))
      XCTAssertEqual(selected, ["Queue"], "the item's onSelect runs")
      XCTAssertEqual(routed, ["/tickets", "/queue"], "and the router takes its href")

      let unrouted = Scene(crumbs(nil))
      defer { unrouted.close() }
      press(try XCTUnwrap(unrouted.element(role: .link, named: "Queue")))
      XCTAssertEqual(selected, ["Queue", "Queue"])
      XCTAssertEqual(opened, ["/queue"], "without a router, the link opens its href")
    }

    /// Card: with `onNavigate`, a press on a linked card calls it with the
    /// `href` in place of the environment's `openURL`, as Link does; without
    /// it, the card opens as the environment says.
    func testOnNavigateTakesALinkedCard() throws {
      var routed: [String] = []
      var opened: [String] = []
      let card = { (onNavigate: (@MainActor (String) -> Void)?) in
        PMCard(
          props: PMCardProps(
            href: "/settings/billing", label: "Open billing settings", onNavigate: onNavigate,
            children: AnyView(Text("Invoices and the plan.")))
        )
        .environment(
          \.openURL,
          OpenURLAction { url in
            opened.append(url.absoluteString)
            return .handled
          })
      }
      let scene = Scene(card { routed.append($0) })
      defer { scene.close() }
      press(try XCTUnwrap(linkedCard(in: scene, named: "Open billing settings")))
      XCTAssertEqual(routed, ["/settings/billing"])
      XCTAssertEqual(opened, [], "the router took the card, so nothing opened it")

      let unrouted = Scene(card(nil))
      defer { unrouted.close() }
      press(try XCTUnwrap(linkedCard(in: unrouted, named: "Open billing settings")))
      XCTAssertEqual(opened, ["/settings/billing"], "without a router, the card opens its href")
    }

    /// Card (`card.md`, API): several children are drawn one under another,
    /// as block content flows on the web, with and without a title.
    func testACardsChildrenStackInAColumn() throws {
      let scene = Scene(
        VStack {
          PMCard(
            props: PMCardProps(
              children: AnyView(
                Group {
                  Text("First line")
                  Text("Second line")
                })))
          PMCard(
            props: PMCardProps(
              title: "Billing",
              children: AnyView(
                Group {
                  Text("Third line")
                  Text("Fourth line")
                })))
        }, size: CGSize(width: 360, height: 480))
      defer { scene.close() }
      for (first, second) in [("First line", "Second line"), ("Third line", "Fourth line")] {
        let above = (try XCTUnwrap(scene.element(named: first)) as AnyObject).accessibilityFrame()
        let below = (try XCTUnwrap(scene.element(named: second)) as AnyObject).accessibilityFrame()
        // AppKit's screen coordinates grow upwards.
        XCTAssertLessThanOrEqual(below.maxY, above.minY + 0.5, "\(second) is under \(first)")
      }
    }

    /// Card's media (`card.md`, The media): in a linked card a Carousel in the
    /// media keeps its Buttons, which move it and do not open the card, and the
    /// card is still one link named by its label.
    func testALinkedCardsMediaKeepsItsControls() throws {
      var routed: [String] = []
      var moved: [Double] = []
      let slides = ["One", "Two"].map { name in
        PMCarouselSlide(
          id: name, label: name,
          content: AnyView(
            PMImage(props: PMImageProps(src: "", alt: "Photograph \(name)", aspectRatio: 16.0 / 9.0))
          ))
      }
      let scene = Scene(
        PMCard(
          props: PMCardProps(
            href: "/listings/7",
            label: "Open the listing",
            onNavigate: { routed.append($0) },
            media: AnyView(
              PMCarousel(
                props: PMCarouselProps(
                  slides: slides, label: "Photographs", previousLabel: "Previous photograph",
                  nextLabel: "Next photograph", onIndexChange: { moved.append($0) }))),
            children: AnyView(Text("A flat by the river.")))),
        size: CGSize(width: 360, height: 640))
      defer { scene.close() }
      press(try XCTUnwrap(scene.element(role: .button, named: "Next photograph")))
      XCTAssertEqual(moved, [1], "the Carousel's next Button moves it")
      XCTAssertEqual(routed, [], "a press on a control of the media is not the card's")
      press(try XCTUnwrap(linkedCard(in: scene, named: "Open the listing")))
      XCTAssertEqual(routed, ["/listings/7"])
    }

    /// A linked card's body: one element named by its `label` first, then
    /// what the body reads (`card.md`, A11y).
    private func linkedCard(in scene: Scene, named label: String) -> NSObject? {
      Scene.elements(in: scene.host).first {
        attribute($0, "accessibilityLabel")?.hasPrefix(label) == true
      }
    }

    /// List (`list.md`): an item with an `href` is a link that runs `onSelect`
    /// and then goes to `onNavigate` in place of the environment's `openURL`,
    /// or opens through it without one; an item with `onSelect` alone is a
    /// button, selected while it is current; a trailing control takes its own
    /// press, which never reaches the row.
    func testAListItemFollowsItsLinkOrIsPickedAndItsTrailingControlIsItsOwn() throws {
      var did: [String] = []
      var opened: [String] = []
      let scene = Scene(
        PMList(
          props: PMListProps(
            label: "Members",
            children: AnyView(
              Group {
                PMList.Item(
                  props: PMListItemProps(
                    title: "Ada Okafor", href: "/members/ada",
                    onNavigate: { did.append("routed \($0)") },
                    onSelect: { did.append("selected Ada") }))
                PMList.Item(
                  props: PMListItemProps(
                    title: "Bao Tran",
                    onSelect: { did.append("picked Bao") },
                    current: true,
                    trailing: AnyView(
                      PMButton(
                        props: PMButtonProps(
                          label: "Resend", size: .sm, onClick: { did.append("resent") })))))
                PMList.Item(props: PMListItemProps(title: "Carmen Ruiz", href: "/members/carmen"))
              }))
        )
        .environment(
          \.openURL,
          OpenURLAction { url in
            opened.append(url.absoluteString)
            return .handled
          }))
      defer { scene.close() }
      press(try XCTUnwrap(scene.element(role: .link, named: "Ada Okafor")))
      XCTAssertEqual(did, ["selected Ada", "routed /members/ada"])
      let bao = try XCTUnwrap(scene.element(role: .button, named: "Bao Tran"))
      XCTAssertEqual(attribute(bao, "isAccessibilitySelected"), "1", "the current item is selected")
      press(bao)
      press(try XCTUnwrap(scene.element(role: .button, named: "Resend")))
      XCTAssertEqual(did, ["selected Ada", "routed /members/ada", "picked Bao", "resent"])
      press(try XCTUnwrap(scene.element(role: .link, named: "Carmen Ruiz")))
      XCTAssertEqual(opened, ["/members/carmen"], "without a router, the link opens its href")
      let list = try XCTUnwrap(identity(of: "List", in: scene))
      XCTAssertEqual(list.attributes, [:])
    }

    /// List (`list.md`): the trailing box takes the row's press for a touch
    /// that no control in it takes. What the box runs is the row's action, once:
    /// `onSelect`, then the route or `openURL` for an `href`. A click on a
    /// trailing Button runs the Button's action and not the row's. The box adds
    /// no element and no control: the Badge stays text with no action, and the
    /// only buttons are the two rows and Resend. A synthetic click reaches no
    /// SwiftUI tap gesture in this process, so the tap on the Badge itself is
    /// not driven here: the box's action is called as the gesture calls it.
    func testAPressOnATrailingMarkPressesTheRowAndATrailingControlKeepsItsOwn() throws {
      var ran: [String] = []
      let open = OpenURLAction { url in
        ran.append("opened \(url.absoluteString)")
        return .handled
      }
      let picked = PMList.Item.rowPress(
        PMListItemProps(title: "Bao Tran", onSelect: { ran.append("picked") }), openURL: open)
      picked?()
      XCTAssertEqual(ran, ["picked"])
      let routed = PMList.Item.rowPress(
        PMListItemProps(
          title: "Ada Okafor", href: "/members/ada", onNavigate: { ran.append("routed \($0)") },
          onSelect: { ran.append("selected") }), openURL: open)
      routed?()
      XCTAssertEqual(ran, ["picked", "selected", "routed /members/ada"])
      PMList.Item.rowPress(
        PMListItemProps(title: "Carmen Ruiz", href: "/members/carmen"), openURL: open)?()
      XCTAssertEqual(ran.last, "opened /members/carmen")
      XCTAssertNil(
        PMList.Item.rowPress(PMListItemProps(title: "Read only"), openURL: open),
        "an item that is only read gives its trailing box no press")

      var did: [String] = []
      let scene = Scene(
        PMList(
          props: PMListProps(
            label: "Invitations",
            children: AnyView(
              Group {
                PMList.Item(
                  props: PMListItemProps(
                    title: "Ada Okafor",
                    onSelect: { did.append("picked Ada") },
                    trailing: AnyView(
                      PMButton(
                        props: PMButtonProps(
                          label: "Resend", size: .sm, onClick: { did.append("resent") })))))
                PMList.Item(
                  props: PMListItemProps(
                    title: "Bao Tran",
                    onSelect: { did.append("picked Bao") },
                    trailing: AnyView(
                      PMBadge(props: PMBadgeProps(tone: .warning, children: "Expired")))))
              }))))
      defer { scene.close() }
      let badge = try XCTUnwrap(scene.element(named: "Expired"))
      XCTAssertEqual(
        attribute(badge, "accessibilityRole"), NSAccessibility.Role.staticText.rawValue,
        "the Badge stays text")
      press(badge)
      XCTAssertEqual(did, [], "the Badge has no action of its own")
      scene.click(at: frame(try XCTUnwrap(scene.element(role: .button, named: "Resend"))))
      XCTAssertEqual(did, ["resent"], "the Button takes its own press, and the row does not")
      let buttons = Scene.elements(in: scene.host).filter {
        attribute($0, "accessibilityRole") == NSAccessibility.Role.button.rawValue
      }
      XCTAssertEqual(buttons.count, 3, "the two rows and Resend, and nothing for a trailing box")
    }

    /// Timeline (`timeline.md`): an event with an `href` is a link that runs
    /// `onSelect` and then goes to `onNavigate` in place of the environment's
    /// `openURL`, or opens through it without one; an event with `onSelect`
    /// alone is a button, selected while it is current; an event with neither
    /// is text and no control. Each interactive event is at least the hit
    /// target tall and carries its part.
    func testATimelineEventOpensItsDetailOrIsPickedAndAReadEventIsNoControl() throws {
      var did: [String] = []
      var opened: [String] = []
      func timeline(routed: Bool) -> some View {
        // Set in a statement: in a conditional with `nil`, the closure's `append` is ambiguous.
        var route: (@MainActor (String) -> Void)? = nil
        if routed {
          route = { href in did.append("routed \(href)") }
        }
        return PMTimeline(
          props: PMTimelineProps(
            events: [
              PMTimelineEvent(
                title: "Order placed", time: "Monday", href: "/orders/7/placed",
                onSelect: { did.append("selected placed") }),
              PMTimelineEvent(title: "Packed", time: "Tuesday"),
              PMTimelineEvent(
                title: "Shipped", time: "Wednesday", onSelect: { did.append("picked shipped") },
                current: true),
            ], label: "Order history",
            onNavigate: route)
        )
        .environment(
          \.openURL,
          OpenURLAction { url in
            opened.append(url.absoluteString)
            return .handled
          })
      }
      /// The first element, with `role` when one is given, whose label, title
      /// or value begins with `title`: the event's element reads its title,
      /// then its time.
      func event(_ scene: Scene, _ role: NSAccessibility.Role?, _ title: String) -> NSObject? {
        Scene.elements(in: scene.host).first { element in
          let words = ["accessibilityLabel", "accessibilityTitle", "accessibilityValue"].compactMap {
            attribute(element, $0)
          }
          return (role.map { attribute(element, "accessibilityRole") == $0.rawValue } ?? true)
            && words.contains { $0.hasPrefix(title) }
        }
      }

      let scene = Scene(timeline(routed: true))
      defer { scene.close() }
      let placed = try XCTUnwrap(event(scene, .link, "Order placed"))
      press(placed)
      XCTAssertEqual(did, ["selected placed", "routed /orders/7/placed"])
      let shipped = try XCTUnwrap(event(scene, .button, "Shipped"))
      XCTAssertEqual(attribute(shipped, "isAccessibilitySelected"), "1", "the current event is selected")
      press(shipped)
      XCTAssertEqual(did, ["selected placed", "routed /orders/7/placed", "picked shipped"])
      XCTAssertNil(event(scene, .link, "Packed"))
      XCTAssertNil(event(scene, .button, "Packed"))
      XCTAssertNotNil(event(scene, nil, "Packed"), "the read event is still read")
      for element in [placed, shipped] {
        XCTAssertGreaterThanOrEqual(
          frame(element).height, PMTheme.default.defaultDensity.hitTarget - 0.5,
          "an interactive event is at least the hit target tall")
      }
      let parts = Scene.elements(in: scene.host).compactMap {
        PMMember.parse(attribute($0, "accessibilityIdentifier") ?? "")
      }.filter { $0.name == "Timeline" && $0.attributes["part"] == "event" }
      XCTAssertEqual(parts.map(\.attributes), [
        ["part": "event", "interactive": "true"],
        ["part": "event", "interactive": "true", "current": "true"],
      ])

      let unrouted = Scene(timeline(routed: false))
      defer { unrouted.close() }
      press(try XCTUnwrap(event(unrouted, .link, "Order placed")))
      XCTAssertEqual(opened, ["/orders/7/placed"], "without a router, the link opens its href")
    }

    /// Tree (`tree.md`): opening and selecting are separate acts. A branch's
    /// chevron is its disclosure group's label, which the platform publishes as
    /// the disclosure, named by the item's label, with the branch's state as
    /// its value (AppKit's `0` and `1`); a click on it opens the branch and
    /// selects nothing. The rest of the row is a button of its own: a click on
    /// it selects the item, once, and the selected row has the selected trait;
    /// pressing the selected row again reports nothing. A disabled item takes
    /// no press. Each row that asks for more reports its level's parent, `nil`
    /// for the top level.
    func testATreeRowSelectsAndItsChevronOpensTheBranch() throws {
      var selected: [String] = []
      var opened: [Set<String>] = []
      var asked: [String?] = []
      let scene = Scene(
        PMTree(
          props: PMTreeProps(
            label: "Organization units",
            items: [
              PMTreeItem(
                id: "engineering", label: "Engineering",
                children: [PMTreeItem(id: "platform", label: "Platform")], hasMore: true),
              PMTreeItem(id: "design", label: "Design", disabled: true),
            ],
            onExpandedChange: { opened.append($0) },
            onChange: { selected.append($0) },
            hasMore: true,
            onLoadMore: { asked.append($0) })))
      defer { scene.close() }
      let named = { (label: String) in
        Scene.elements(in: scene.host).filter {
          attribute($0, "accessibilityRole") == NSAccessibility.Role.button.rawValue
            && attribute($0, "accessibilityLabel") == label
        }
      }
      let chevron = try XCTUnwrap(scene.element(role: .disclosureTriangle, named: "Engineering"))
      XCTAssertEqual(attribute(chevron, "accessibilityValue"), "0", "the branch is closed")
      XCTAssertEqual(named("Engineering").count, 1, "the row is a button of its own")
      scene.click(at: frame(chevron))
      XCTAssertEqual(opened, [["engineering"]], "the chevron opens the branch")
      XCTAssertEqual(selected, [], "and selects nothing")
      XCTAssertEqual(
        attribute(try XCTUnwrap(scene.element(role: .disclosureTriangle, named: "Engineering")),
          "accessibilityValue"), "1", "the branch is open")

      let platform = try XCTUnwrap(scene.element(role: .button, named: "Platform"))
      scene.click(at: frame(platform))
      XCTAssertEqual(selected, ["platform"], "a click on the row selects the item")
      XCTAssertEqual(opened, [["engineering"]], "and opens nothing")
      let chosen = try XCTUnwrap(scene.element(role: .button, named: "Platform"))
      XCTAssertEqual(attribute(chosen, "isAccessibilitySelected"), "1", "the selected row is selected")
      press(chosen)
      XCTAssertEqual(selected, ["platform"], "selecting the selected item again reports nothing")

      press(try XCTUnwrap(named("Design").first))
      XCTAssertEqual(selected, ["platform"], "a disabled item takes no press")

      for more in named("Load more") { press(more) }
      XCTAssertEqual(asked, ["engineering", nil], "each row asks for its own level")
    }

    /// TreeSelect (`tree-select.md`) finds the chosen node and the branches
    /// above it, from the top level down, and opens them as its panel opens; a
    /// node no level holds, and no node, open nothing.
    func testATreeSelectOpensTheBranchesAboveTheChosenNode() {
      let items = [
        PMTreeItem(
          id: "engineering", label: "Engineering",
          children: [
            PMTreeItem(
              id: "platform", label: "Platform",
              children: [PMTreeItem(id: "storage", label: "Storage")])
          ]),
        PMTreeItem(id: "sales", label: "Sales"),
      ]
      XCTAssertEqual(PMTreeSelect.find(items, "storage")?.node.label, "Storage")
      XCTAssertEqual(PMTreeSelect.find(items, "storage")?.above, ["engineering", "platform"])
      XCTAssertEqual(PMTreeSelect.find(items, "sales")?.above, [])
      XCTAssertNil(PMTreeSelect.find(items, "billing"), "a node whose level is not loaded")
      XCTAssertEqual(
        PMTreeSelect.revealed(items, ["design"], "storage"), ["design", "engineering", "platform"])
      XCTAssertEqual(PMTreeSelect.revealed(items, ["design"], "billing"), ["design"])
      XCTAssertEqual(PMTreeSelect.revealed(items, ["design"], nil), ["design"])
      XCTAssertEqual(PMTree.toggled([], "engineering"), ["engineering"])
      XCTAssertEqual(PMTree.toggled(["engineering"], "engineering"), [])
    }

    /// TreeSelect (`tree-select.md`), its panel drawn in place, as the states
    /// fixture draws it: opening shows the chosen node, the branches above it
    /// opened and reported once. A press on the chosen node's row closes the
    /// panel and reports nothing. Opening a branch leaves the panel open; a
    /// press on a node's row chooses it, reports it and closes the panel, and
    /// the field's value is its label. The empty choice reports `nil` and the
    /// field shows its label as a value.
    func testATreeSelectChoosesANodeAndClosesOnTheChosenOneAgain() throws {
      var chosen: [String?] = []
      var opened: [Set<String>] = []
      let scene = Scene(
        PMTreeSelect(
          props: PMTreeSelectProps(
            label: "Organization units",
            items: [
              PMTreeItem(
                id: "engineering", label: "Engineering",
                children: [
                  PMTreeItem(
                    id: "platform", label: "Platform",
                    children: [PMTreeItem(id: "storage", label: "Storage")])
                ]),
              PMTreeItem(
                id: "sales", label: "Sales", children: [PMTreeItem(id: "emea", label: "EMEA")]),
            ],
            onExpandedChange: { opened.append($0) },
            defaultValue: "storage",
            onChange: { chosen.append($0) },
            emptyOption: "Top level",
            ariaLabel: "Parent unit"),
          inPlace: true),
        size: CGSize(width: 360, height: 640))
      defer { scene.close() }
      let field = { try XCTUnwrap(scene.element(role: .button, named: "Parent unit")) }
      // A row by its item, because the field's value is the chosen node's label too.
      let row = { (id: String) in
        Scene.elements(in: scene.host).first {
          PMMember.parse(attribute($0, "accessibilityIdentifier") ?? "")?.attributes["item"] == id
        }
      }
      XCTAssertEqual(attribute(try field(), "accessibilityValue"), "Storage")
      press(try field())
      XCTAssertEqual(opened, [["engineering", "platform"]], "the branches above the chosen node")
      let storage = try XCTUnwrap(row("storage"))
      XCTAssertEqual(attribute(storage, "isAccessibilitySelected"), "1")
      press(storage)
      XCTAssertNil(row("storage"), "the panel closes")
      XCTAssertEqual(chosen, [], "and the chosen node again reports nothing")

      press(try field())
      XCTAssertEqual(opened, [["engineering", "platform"]], "the branches are open already")
      scene.click(at: frame(try XCTUnwrap(scene.element(role: .disclosureTriangle, named: "Sales"))))
      XCTAssertEqual(opened.last, ["engineering", "platform", "sales"])
      press(try XCTUnwrap(row("emea")))
      XCTAssertEqual(chosen, ["emea"])
      XCTAssertNil(row("emea"), "choosing closes the panel")
      XCTAssertEqual(attribute(try field(), "accessibilityValue"), "EMEA")

      press(try field())
      press(try XCTUnwrap(scene.element(role: .button, named: "Top level")))
      XCTAssertEqual(chosen, ["emea", nil])
      XCTAssertEqual(attribute(try field(), "accessibilityValue"), "Top level")
    }

    /// SectionNav (`section-nav.md`): `current` marks the item whose page it
    /// names, as the web's own cases state it: a trailing slash, a query and a
    /// hash are not part of the page; a `current` written with its origin
    /// matches; an item written with an origin matches only the same origin;
    /// an exact `href` comes first; a hash is compared as written; the first
    /// of two items with one `href` is marked; and nothing is marked without
    /// a match.
    func testSectionNavMarksTheItemWhosePageCurrentNames() {
      let index = { (items: [PMSectionNavItem], current: String?) in
        PMSectionNav.currentIndex(items, current: current)
      }
      let hashes = ["#users", "#groups", "#roles", "#sessions"].map {
        PMSectionNavItem(label: $0, href: $0)
      }
      let pages = [
        PMSectionNavItem(label: "Users", href: "/identity/users"),
        PMSectionNavItem(label: "Groups", href: "/identity/groups/"),
        PMSectionNavItem(label: "Roles", href: "/identity/roles"),
      ]
      XCTAssertEqual(index(hashes, "#roles"), 2)
      XCTAssertEqual(index(pages, "/identity/users/"), 0)
      XCTAssertEqual(index(pages, "/identity/users?page=2#top"), 0)
      XCTAssertEqual(index(pages, "/identity/groups"), 1, "the slash may be on the item instead")
      XCTAssertNil(index(pages, "/identity/users/42"), "a page below an item's own is not matched")
      XCTAssertEqual(index(pages, "https://app.example.com/identity/users?page=2#top"), 0)
      XCTAssertEqual(
        index([PMSectionNavItem(label: "Home", href: "/")] + pages, "HTTPS://App.Example.com"), 0)
      let sites = [
        PMSectionNavItem(label: "Docs", href: "https://docs.example.com/identity/users"),
        PMSectionNavItem(label: "Users", href: "https://app.example.com/identity/users/"),
      ]
      XCTAssertEqual(index(sites, "https://app.example.com/identity/users"), 1)
      XCTAssertNil(index(sites, "/identity/users"), "no origin to compare an item's origin with")
      let ranges = [
        PMSectionNavItem(label: "This week", href: "/reports?range=week"),
        PMSectionNavItem(label: "This month", href: "/reports?range=month"),
      ]
      XCTAssertEqual(index(ranges, "/reports?range=month"), 1)
      XCTAssertEqual(index(ranges, "/reports/"), 0)
      let twice = [
        PMSectionNavItem(label: "Overview", href: "/identity"),
        PMSectionNavItem(label: "Summary", href: "/identity"),
      ]
      XCTAssertEqual(index(twice, "/identity"), 0)
      XCTAssertNil(index(hashes, nil))
      XCTAssertNil(index(hashes, "#elsewhere"))
    }

    /// SectionNav (`link.md` §Routing): a press on an item, the current one
    /// included, calls `onNavigate` with its `href` in place of the
    /// environment's `openURL`; without it the item opens as the environment
    /// says. The current item is selected and the root names its `href`.
    func testSectionNavRoutesEveryItemAndMarksTheCurrentOne() throws {
      var routed: [String] = []
      var opened: [String] = []
      let items = [
        PMSectionNavItem(label: "Users", href: "/identity/users"),
        PMSectionNavItem(label: "Groups", href: "/identity/groups"),
      ]
      let nav = { (onNavigate: (@MainActor (String) -> Void)?) in
        PMSectionNav(
          props: PMSectionNavProps(
            label: "Identity sections", items: items, current: "/identity/users/",
            onNavigate: onNavigate)
        )
        .environment(
          \.openURL,
          OpenURLAction { url in
            opened.append(url.absoluteString)
            return .handled
          })
      }
      let scene = Scene(nav { routed.append($0) })
      defer { scene.close() }
      let users = try XCTUnwrap(scene.element(role: .link, named: "Users"))
      XCTAssertEqual(attribute(users, "isAccessibilitySelected"), "1", "the current item is selected")
      XCTAssertEqual(identity(of: "SectionNav", in: scene)?.attributes, ["current": "/identity/users"])
      press(users)
      press(try XCTUnwrap(scene.element(role: .link, named: "Groups")))
      XCTAssertEqual(routed, ["/identity/users", "/identity/groups"])
      XCTAssertEqual(opened, [])

      let unrouted = Scene(nav(nil))
      defer { unrouted.close() }
      press(try XCTUnwrap(unrouted.element(role: .link, named: "Groups")))
      XCTAssertEqual(opened, ["/identity/groups"])
    }

    // MARK: The frame

    /// Banner (`banner.md`): the dismiss button is named by `dismissLabel`, or
    /// the spec's "Dismiss", and a press plays Alert's departure and then calls
    /// `onDismiss` once. A Banner without `onDismiss` draws no dismiss button.
    func testABannersDismissButtonCallsOnDismissOnce() throws {
      var dismissed: [String] = []
      let scene = Scene(
        VStack(spacing: 0) {
          PMBanner(
            props: PMBannerProps(
              tone: .info, onDismiss: { dismissed.append("Sunday") },
              children: AnyView(Text(verbatim: "Maintenance on Sunday"))))
          PMBanner(
            props: PMBannerProps(
              onDismiss: { dismissed.append("Monday") }, dismissLabel: "Masquer",
              children: AnyView(Text(verbatim: "Maintenance on Monday"))))
          PMBanner(
            props: PMBannerProps(
              tone: .danger, children: AnyView(Text(verbatim: "Payments are unavailable"))))
        })
      defer { scene.close() }
      let buttons = Scene.elements(in: scene.host).filter {
        attribute($0, "accessibilityRole") == NSAccessibility.Role.button.rawValue
      }
      XCTAssertEqual(buttons.count, 2, "the danger Banner, with no onDismiss, has no button")
      press(try XCTUnwrap(scene.element(role: .button, named: PMStrings.dismiss)))
      XCTAssertTrue(settles(scene) { dismissed == ["Sunday"] }, "\(dismissed)")
      press(try XCTUnwrap(scene.element(role: .button, named: "Masquer")))
      XCTAssertTrue(settles(scene) { dismissed == ["Sunday", "Monday"] }, "\(dismissed)")
    }

    /// AppShell's `banner` (`app-shell.md`): the view the app passes is a row
    /// of its own, offered the frame's whole width, above the content in both
    /// containers and above the rail where the rail is a column.
    func testAShellDrawsItsBannerAcrossTheFrameAboveItsNavigation() throws {
      let size = CGSize(width: 900, height: 600)
      for layout in [PMShellLayout.stack, .split] {
        var offered: CGFloat = 0
        let scene = Scene(
          PMAppShell(
            props: PMAppShellProps(
              sidebar: AnyView(Text(verbatim: "Inbox")),
              banner: AnyView(
                Text(verbatim: "Payments are delayed")
                  .frame(maxWidth: .infinity)
                  .background(GeometryReader { proxy in
                    Color.clear.onAppear { offered = proxy.size.width }
                  })),
              children: AnyView(Text(verbatim: "Every ticket")))
          )
          .environment(\.pmShellLayout, layout),
          size: size)
        defer { scene.close() }
        let region = try XCTUnwrap(
          Scene.elements(in: scene.host).first {
            let member = PMMember.parse(attribute($0, "accessibilityIdentifier") ?? "")
            return member?.name == "AppShell" && member?.attributes["part"] == "banner"
          }, "\(layout): the shell draws no banner region")
        let banner = try XCTUnwrap(
          Scene.element(in: region, role: nil, named: "Payments are delayed").map(frame),
          "\(layout): the region holds the view the app passed")
        XCTAssertEqual(offered, size.width, accuracy: 0.5, "\(layout): the banner spans the frame")
        // AppKit's frames are the screen's, whose y grows upwards.
        let page = try XCTUnwrap(scene.element(named: "Every ticket").map(frame))
        XCTAssertGreaterThanOrEqual(
          banner.minY, page.maxY, "\(layout): the content starts under the banner")
        if layout == .split {
          let rail = try XCTUnwrap(scene.element(named: "Inbox").map(frame))
          XCTAssertGreaterThanOrEqual(banner.minY, rail.maxY, "the rail starts under the banner")
        }
      }
    }

    /// A shell without a banner draws no row for one.
    func testAShellWithoutABannerDrawsNoRegionForOne() {
      let scene = Scene(
        PMAppShell(
          props: PMAppShellProps(
            sidebar: AnyView(Text(verbatim: "Inbox")),
            children: AnyView(Text(verbatim: "Every ticket")))
        )
        .environment(\.pmShellLayout, .stack))
      defer { scene.close() }
      XCTAssertFalse(
        Scene.elements(in: scene.host).contains {
          PMMember.parse(attribute($0, "accessibilityIdentifier") ?? "")?.attributes["part"] == "banner"
        })
    }

    // MARK: A row's detail

    /// DataTable's `rowDetail` (`data-table.md`), in the table and in the
    /// list: each row has a disclosure named from the row's own name, its
    /// value says whether the row is open, a press draws the detail under the
    /// row and above the next one and reports the open rows, a second press
    /// takes it away, and neither press opens the row.
    func testARowsDisclosureDrawsItsDetailUnderTheRow() throws {
      for layout in [PMDataTableLayout.table, .list] {
        var reported: [Set<String>] = []
        var opened: [String] = []
        let scene = Scene(
          invoices(
            layout: layout, onExpandedChange: { reported.append($0) },
            onRowClick: { opened.append($0.id) }))
        defer { scene.close() }
        let value = { (name: String) in
          scene.element(role: .button, named: name).flatMap { attribute($0, "accessibilityValue") }
        }
        let first = try XCTUnwrap(
          scene.element(role: .button, named: "Details for Invoice 12"),
          "\(layout): the row has no disclosure")
        XCTAssertEqual(value("Details for Invoice 12"), PMStrings.disclosure(open: false))
        XCTAssertNil(scene.element(named: "Lines of Invoice 12"), "\(layout): a closed row draws no detail")

        press(first)
        scene.settle()
        XCTAssertEqual(reported, [["i12"]], "\(layout): the press reports the open rows")
        XCTAssertEqual(value("Details for Invoice 12"), PMStrings.disclosure(open: true))
        XCTAssertEqual(value("Details for Invoice 13"), PMStrings.disclosure(open: false))
        let detail = try XCTUnwrap(
          scene.element(named: "Lines of Invoice 12").map(frame), "\(layout): the open row draws no detail")
        let row = try XCTUnwrap(scene.element(role: .button, named: "Details for Invoice 12").map(frame))
        let next = try XCTUnwrap(scene.element(role: .button, named: "Details for Invoice 13").map(frame))
        // AppKit's frames are the screen's, whose y grows upwards.
        XCTAssertLessThanOrEqual(detail.maxY, row.minY, "\(layout): the detail is under its row")
        XCTAssertGreaterThanOrEqual(detail.minY, next.maxY, "\(layout): and above the next row")

        press(try XCTUnwrap(scene.element(role: .button, named: "Details for Invoice 12")))
        scene.settle()
        XCTAssertEqual(reported, [["i12"], []], "\(layout): a second press closes the row")
        XCTAssertNil(scene.element(named: "Lines of Invoice 12"), "\(layout): the detail leaves")
        XCTAssertEqual(opened, [], "\(layout): a press on the disclosure does not open the row")
      }
    }

    /// The disclosure's name is the app's `detailsLabel` of what `getRowName`
    /// returns. Without `detailsLabel` it is the spec's default, and without
    /// `getRowName` the default for a row with no name.
    func testADisclosureIsNamedByTheAppsLabelOrTheDefault() {
      let unnamed = Scene(invoices(layout: .table, named: false))
      defer { unnamed.close() }
      XCTAssertNotNil(unnamed.element(role: .button, named: PMStrings.details))
      XCTAssertNil(unnamed.element(role: .button, named: "Details for Invoice 12"))

      let words = PMStrings.dataTable
      let localized = Scene(
        invoices(
          layout: .table,
          messages: PMDataTableMessages(
            selected: words.selected, selectAll: words.selectAll, selectRow: words.selectRow,
            detailsLabel: { name in "Lines: \(name ?? "none")" })))
      defer { localized.close() }
      XCTAssertNotNil(localized.element(role: .button, named: "Lines: Invoice 12"))
      XCTAssertNil(localized.element(role: .button, named: "Details for Invoice 12"))
    }

    /// A row `isRowExpandable` refuses has no disclosure and draws no detail,
    /// though the open set holds it, and a table without `rowDetail` has no
    /// disclosure at all.
    func testARowThatTakesNoDetailHasNoDisclosure() {
      for layout in [PMDataTableLayout.table, .list] {
        let scene = Scene(
          invoices(
            layout: layout, defaultExpanded: ["i12", "i13"], isRowExpandable: { $0.id != "i13" }))
        defer { scene.close() }
        XCTAssertNotNil(scene.element(role: .button, named: "Details for Invoice 12"))
        XCTAssertNotNil(scene.element(named: "Lines of Invoice 12"), "\(layout): the row opens at first")
        XCTAssertNil(
          scene.element(role: .button, named: "Details for Invoice 13"),
          "\(layout): a refused row has a disclosure")
        XCTAssertNil(scene.element(named: "Lines of Invoice 13"), "\(layout): a refused row draws a detail")

        let plain = Scene(invoices(layout: layout, detail: false))
        defer { plain.close() }
        XCTAssertNil(plain.element(role: .button, named: "Details for Invoice 12"))
      }
    }

    /// With `expanded` the app holds the open rows: a press reports the next
    /// set and the table stays as the app has it.
    func testAControlledTableReportsAPressAndDrawsWhatTheAppHolds() throws {
      var reported: [Set<String>] = []
      let closed = Scene(
        invoices(layout: .table, expanded: [], onExpandedChange: { reported.append($0) }))
      defer { closed.close() }
      press(try XCTUnwrap(closed.element(role: .button, named: "Details for Invoice 12")))
      closed.settle()
      XCTAssertEqual(reported, [["i12"]])
      XCTAssertNil(closed.element(named: "Lines of Invoice 12"), "the row opened by itself")

      reported = []
      let open = Scene(
        invoices(layout: .table, expanded: ["i12"], onExpandedChange: { reported.append($0) }))
      defer { open.close() }
      press(try XCTUnwrap(open.element(role: .button, named: "Details for Invoice 12")))
      open.settle()
      XCTAssertEqual(reported, [[]])
      XCTAssertNotNil(open.element(named: "Lines of Invoice 12"), "the row closed by itself")
    }

    /// `close`, which a detail is handed with its row, closes the row and
    /// reports the next set, in a table that holds the open rows and in one
    /// whose app does. Called again for the row once it is closed, it does
    /// nothing.
    func testADetailsCloseCollapsesItsRow() throws {
      var reported: [Set<String>] = []
      var closes: [String: @MainActor () -> Void] = [:]
      let scene = Scene(
        invoices(
          layout: .list, defaultExpanded: ["i12", "i13"],
          onExpandedChange: { reported.append($0) }, onDetail: { closes[$0.row.id] = $0.close }))
      defer { scene.close() }
      press(try XCTUnwrap(scene.element(role: .button, named: "Close Invoice 12")))
      scene.settle()
      XCTAssertEqual(reported, [["i13"]], "close reports the rows still open")
      XCTAssertNil(scene.element(named: "Lines of Invoice 12"), "the detail leaves")
      XCTAssertNotNil(scene.element(named: "Lines of Invoice 13"), "the other row stays open")
      closes["i12"]?()
      scene.settle()
      XCTAssertEqual(reported, [["i13"]], "close does nothing for a row that is not open")

      reported = []
      let held = Scene(
        invoices(layout: .list, expanded: ["i12"], onExpandedChange: { reported.append($0) }))
      defer { held.close() }
      press(try XCTUnwrap(held.element(role: .button, named: "Close Invoice 12")))
      held.settle()
      XCTAssertEqual(reported, [[]], "close reports to the app that holds the set")
      XCTAssertNotNil(held.element(named: "Lines of Invoice 12"), "and the app decides")
    }

    /// DataTable's list on a phone: the sort buttons are one line a hit target
    /// tall, with the select-all Checkbox beside it, where wrapped lines of
    /// buttons stood a third of the screen tall before the first record.
    func testADataTablesSortBarIsOneLine() throws {
      struct Deal { let id, name, stage, owner, value, close: String }
      let column = { (key: String, header: String, value: @escaping (Deal) -> String) in
        PMDataTableColumn<Deal>(key: key, header: header, value: value, sortable: true)
      }
      let scene = Scene(
        PMDataTable(
          props: PMDataTableProps(
            columns: [
              column("name", "Deal") { $0.name }, column("stage", "Stage") { $0.stage },
              column("owner", "Owner") { $0.owner }, column("value", "Value") { $0.value },
              column("close", "Close date") { $0.close },
            ],
            data: [
              Deal(
                id: "d1", name: "Fleet rollout", stage: "Proposal", owner: "Amara", value: "$40,000",
                close: "Dec 12")
            ],
            getRowId: { $0.id }, emptyState: nil, label: "Deals", sort: PMDataTableSort(key: "value", direction: .desc),
            onSortChange: { _ in }, selection: [], onSelectionChange: { _ in })
        )
        .environment(\.pmDataTableLayout, .list),
        size: CGSize(width: 340, height: 480))
      defer { scene.close() }
      let target = PMTheme.default.defaultDensity.hitTarget
      let deal = frame(try XCTUnwrap(scene.element(role: .button, named: "Deal")))
      let all = frame(try XCTUnwrap(scene.element(named: "Select all")))
      XCTAssertEqual(deal.height, target, accuracy: 0.5)
      XCTAssertEqual(all.midY, deal.midY, accuracy: 1, "select-all sits apart from the sort line")
      for name in ["Stage", "Owner", "Value", "Close date"] {
        let other = frame(try XCTUnwrap(scene.element(role: .button, named: name)))
        XCTAssertEqual(other.midY, deal.midY, accuracy: 0.5, "\(name) is on a line of its own")
      }
    }

    /// A DataTable of two invoices. A row's detail is a line that names the
    /// row and a button that calls `close`; `onDetail` is handed what each
    /// detail is drawn with. `labelled` gives each row's Checkbox its whole
    /// name, "Select Invoice 12", and `selection` turns selection on.
    private func invoices(
      layout: PMDataTableLayout, expanded: Set<String>? = nil,
      defaultExpanded: Set<String>? = nil,
      isRowExpandable: (@MainActor (Invoice) -> Bool)? = nil,
      messages: PMDataTableMessages? = nil,
      onExpandedChange: (@MainActor (Set<String>) -> Void)? = nil,
      onRowClick: (@MainActor (Invoice) -> Void)? = nil, detail: Bool = true, named: Bool = true,
      labelled: Bool = false, selection: Set<String>? = nil,
      onDetail: (@MainActor (PMDataTableRowDetail<Invoice>) -> Void)? = nil
    ) -> some View {
      var getRowLabel: (@MainActor (Invoice) -> String)?
      if labelled { getRowLabel = { "Select \($0.name)" } }
      var rowDetail: (@MainActor (PMDataTableRowDetail<Invoice>) -> PMContent)?
      if detail {
        rowDetail = { detail in
          onDetail?(detail)
          return AnyView(
            VStack {
              Text(verbatim: "Lines of \(detail.row.name)")
              PMButton(
                props: PMButtonProps(label: "Close \(detail.row.name)", onClick: detail.close))
            })
        }
      }
      var getRowName: (@MainActor (Invoice) -> String)?
      if named { getRowName = { $0.name } }
      return PMDataTable(
        props: PMDataTableProps(
          columns: [PMDataTableColumn(key: "name", header: "Invoice", value: { $0.name })],
          data: [Invoice(id: "i12", name: "Invoice 12"), Invoice(id: "i13", name: "Invoice 13")],
          getRowId: { $0.id }, emptyState: PMEmptyStateProps(title: "No invoices"),
          label: "Invoices", selection: selection, onSelectionChange: { _ in },
          getRowLabel: getRowLabel, getRowName: getRowName, onRowClick: onRowClick,
          rowDetail: rowDetail, expanded: expanded, defaultExpanded: defaultExpanded,
          isRowExpandable: isRowExpandable, onExpandedChange: onExpandedChange,
          messages: messages)
      )
      .environment(\.pmDataTableLayout, layout)
    }

    // MARK: A row's name

    /// DataTable, in the table and in the list: a row is named by
    /// `getRowName`, its own name, and not by `getRowLabel`, which is the whole
    /// name of its Checkbox. A row that is one element is a button of that
    /// name, a press opens it, and its select action has the Checkbox's name.
    /// A row whose elements stay apart is a group of that name, around a
    /// Checkbox with its own.
    func testARowIsNamedByGetRowNameAndItsCheckboxByGetRowLabel() throws {
      for layout in [PMDataTableLayout.table, .list] {
        var opened: [String] = []
        let whole = Scene(
          invoices(
            layout: layout, onRowClick: { opened.append($0.id) }, detail: false, labelled: true,
            selection: []))
        defer { whole.close() }
        let row = try XCTUnwrap(
          whole.element(role: .button, named: "Invoice 12"),
          "\(layout): the row is not named by getRowName")
        XCTAssertNil(
          whole.element(named: "Select Invoice 12"), "\(layout): the row has its Checkbox's name")
        XCTAssertEqual(
          actions(of: row), ["Select Invoice 12"], "\(layout): the select action's name")
        press(row)
        XCTAssertEqual(opened, ["i12"], "\(layout): a press on the row opens it")

        let apart = Scene(invoices(layout: layout, labelled: true, selection: []))
        defer { apart.close() }
        XCTAssertNotNil(
          apart.element(role: .group, named: "Invoice 12"),
          "\(layout): the row's group is not named by getRowName")
        XCTAssertNil(
          apart.element(role: .group, named: "Select Invoice 12"),
          "\(layout): the row's group has its Checkbox's name")
        XCTAssertNotNil(
          apart.element(role: .checkBox, named: "Select Invoice 12"),
          "\(layout): the Checkbox is not named by getRowLabel")
      }
    }

    /// DataTable: in a row whose elements stay apart (a column draws its own
    /// cell), the button that opens the row is named by the row's name and
    /// then each other column's header and value, so the press says whose row
    /// it opens.
    func testARowsOpeningButtonCarriesTheRowsName() throws {
      for layout in [PMDataTableLayout.list, .table] {
        var opened: [String] = []
        let scene = Scene(
          PMDataTable(
            props: PMDataTableProps(
              columns: [
                PMDataTableColumn(key: "name", header: "Patient", value: { $0.name }),
                PMDataTableColumn(
                  key: "born", header: "Born", value: { _ in "2 Aug 1983" },
                  cell: { _ in AnyView(PMBadge(props: PMBadgeProps(children: "2 Aug 1983"))) }),
              ],
              data: [Invoice(id: "p1", name: "Beatrix Okafor")],
              getRowId: { $0.id }, emptyState: PMEmptyStateProps(title: "No patients"),
              label: "Patients", getRowName: { $0.name }, onRowClick: { opened.append($0.id) }))
          .environment(\.pmDataTableLayout, layout),
          size: CGSize(width: 390, height: 300))
        defer { scene.close() }
        let button = try XCTUnwrap(
          scene.element(role: .button, named: "Beatrix Okafor, Born: 2 Aug 1983"),
          "\(layout): the row's button is not named by the row")
        press(button)
        XCTAssertEqual(opened, ["p1"], "\(layout): the button opens the row")
      }
    }

    /// DataTable without `getRowName`: a row keeps the name it had before the
    /// prop existed. It is `getRowLabel` when the app gives one, and each
    /// column's header and value when it does not.
    func testARowWithoutGetRowNameIsNamedByGetRowLabelOrItsCells() {
      for layout in [PMDataTableLayout.table, .list] {
        let labelled = Scene(
          invoices(
            layout: layout, onRowClick: { _ in }, detail: false, named: false, labelled: true,
            selection: []))
        defer { labelled.close() }
        let row = labelled.element(role: .button, named: "Select Invoice 12")
        XCTAssertNotNil(row, "\(layout): the row lost the name getRowLabel gives it")
        XCTAssertEqual(
          row.map { actions(of: $0) }, ["Select Invoice 12"], "\(layout): the select action's name")

        let bare = Scene(
          invoices(layout: layout, onRowClick: { _ in }, detail: false, named: false, selection: []))
        defer { bare.close() }
        let cells = bare.element(role: .button, named: "Invoice: Invoice 12")
        XCTAssertNotNil(cells, "\(layout): the row lost the name its cells give it")
        XCTAssertEqual(
          cells.map { actions(of: $0) }, [PMStrings.dataTable.selectRow],
          "\(layout): the select action's name")
      }
    }

    // MARK: Meter

    func testAMeterIsAGaugeInTheBarsFrameNamedByItsLabelThatSaysTheAppsWordsOrTheClampedValue()
      throws
    {
      let worded = Scene(
        PMMeter(
          props: PMMeterProps(
            label: "Storage used", value: 42, max: 50, warning: 40, danger: 45,
            valueText: "42 GB of 50 GB")))
      defer { worded.close() }
      let gauge = try XCTUnwrap(worded.element(named: "Storage used"))
      // AppKit publishes a level indicator's value as its fraction and the
      // words a reader hears as its value description.
      XCTAssertEqual(attribute(gauge, "accessibilityValue"), "0.84")
      XCTAssertEqual(attribute(gauge, "accessibilityValueDescription"), "42 GB of 50 GB")
      // The gauge is the bar, so a screen reader outlines the bar. A gauge
      // published at its own height would cover the line under the bar, and
      // at the largest text size what follows the meter.
      XCTAssertEqual(
        frame(gauge).height, PMTheme.default.defaultDensity.space.s2, accuracy: 0.5,
        "the gauge's frame is the bar's")
      XCTAssertNotNil(
        worded.element(named: "High"), "the warning glyph is an image named by its message")
      XCTAssertNil(
        Scene.elements(in: worded.host).first {
          attribute($0, "accessibilityRole") == NSAccessibility.Role.staticText.rawValue
        }, "the value text under the bar is hidden, because the gauge says it")

      let bare = Scene(PMMeter(props: PMMeterProps(label: "Allowance used", value: 130)))
      defer { bare.close() }
      let clamped = try XCTUnwrap(bare.element(named: "Allowance used"))
      XCTAssertEqual(attribute(clamped, "accessibilityValue"), "1")
      XCTAssertEqual(attribute(clamped, "accessibilityValueDescription"), 100.0.formatted())
    }

    // MARK: Rating

    func testAPressChoosesAMarkAndAPressOnTheChosenMarkClearsTheRating() throws {
      var reported: [Double?] = []
      let scene = Scene(
        PMRating(props: PMRatingProps(label: "Rate this answer", onChange: { reported.append($0) })))
      defer { scene.close() }
      press(try XCTUnwrap(scene.element(named: "3 stars")))
      XCTAssertEqual(reported, [3])
      press(try XCTUnwrap(scene.element(named: "3 stars")))
      XCTAssertEqual(reported, [3, nil], "a press on the chosen mark clears the rating")
      press(try XCTUnwrap(scene.element(named: "5 stars")))
      XCTAssertEqual(reported, [3, nil, 5])
      XCTAssertEqual(identity(of: "Rating", in: scene)?.attributes["checked"], "5")
    }

    func testARequiredRatingKeepsItsMarkAndTheIncrementChoosesTheNextMark() throws {
      var reported: [Double?] = []
      let scene = Scene(
        PMRating(
          props: PMRatingProps(
            label: "Rate this answer", defaultValue: 2, onChange: { reported.append($0) }, max: 3,
            ariaRequired: true)))
      defer { scene.close() }
      press(try XCTUnwrap(scene.element(named: "2 stars")))
      XCTAssertEqual(reported, [], "a required rating keeps its mark")
      let second = try XCTUnwrap(scene.element(named: "2 stars"))
      _ = second.perform(NSSelectorFromString("accessibilityPerformIncrement"))
      scene.settle()
      XCTAssertEqual(reported, [3])
      let third = try XCTUnwrap(scene.element(named: "3 stars"))
      _ = third.perform(NSSelectorFromString("accessibilityPerformIncrement"))
      scene.settle()
      XCTAssertEqual(reported, [3], "the increment stops at the last mark")
    }

    // MARK: Countdown

    func testACountdownReportsItsEndOnceAndAPastMomentOnceAfterItAppears() throws {
      let iso = ISO8601DateFormatter()
      iso.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
      var ended = 0
      let past = Scene(
        PMCountdown(
          props: PMCountdownProps(
            until: iso.string(from: Date().addingTimeInterval(-5)),
            label: "Time until the code expires", onEnd: { ended += 1 }, locale: "en-US")))
      defer { past.close() }
      XCTAssertEqual(ended, 1, "a moment already past is reported once after the countdown appears")
      past.settle()
      XCTAssertEqual(ended, 1)

      var reached = 0
      let soon = Scene(
        PMCountdown(
          props: PMCountdownProps(
            until: iso.string(from: Date().addingTimeInterval(1.2)),
            label: "Time until the code expires", onEnd: { reached += 1 }, locale: "en-US")))
      defer { soon.close() }
      XCTAssertEqual(reached, 0)
      XCTAssertEqual(identity(of: "Countdown", in: soon)?.attributes["ended"], nil)
      RunLoop.main.run(until: Date().addingTimeInterval(1.8))
      soon.settle()
      XCTAssertEqual(reached, 1, "the end is reported once, when the moment is reached")
      XCTAssertEqual(identity(of: "Countdown", in: soon)?.attributes["ended"], "true")
      let timer = try XCTUnwrap(soon.element(named: "Time until the code expires"))
      XCTAssertEqual(attribute(timer, "accessibilityValue"), "0 seconds")
    }

    // MARK: InlineEdit

    func testTheEditControlOpensTheFieldAndSaveReportsTheChangedTextOnce() throws {
      var committed: [String] = []
      var editing: [Bool] = []
      let scene = Scene(
        PMInlineEdit(
          props: PMInlineEditProps(
            value: "Acme billing", onCommit: { committed.append($0) }, label: "Project name",
            onEditingChange: { editing.append($0) })))
      defer { scene.close() }
      press(try XCTUnwrap(scene.element(named: "Edit Project name")))
      XCTAssertEqual(editing, [true])
      XCTAssertEqual(identity(of: "InlineEdit", in: scene)?.attributes["editing"], "true")
      let field = try XCTUnwrap(scene.textField())
      XCTAssertEqual(field.stringValue, "Acme billing", "the field holds the value")
      scene.type(" two", into: field)
      // AppKit's field editor selects the text a field opens with, and UIKit
      // puts the caret after it, so what the field holds is read back.
      let typed = field.stringValue
      XCTAssertTrue(typed.hasSuffix(" two"), typed)
      press(try XCTUnwrap(scene.element(named: "Save")))
      XCTAssertEqual(committed, [typed], "the text is reported once, as typed")
      XCTAssertEqual(
        identity(of: "InlineEdit", in: scene)?.attributes["editing"], nil,
        "an uncontrolled field closes once it saves")
    }

    func testAnUnchangedSaveAndACancelCloseTheFieldAndReportNoText() throws {
      var committed: [String] = []
      var editing: [Bool] = []
      let scene = Scene(
        PMInlineEdit(
          props: PMInlineEditProps(
            value: "Acme billing", onCommit: { committed.append($0) }, label: "Project name",
            defaultEditing: true, onEditingChange: { editing.append($0) })))
      defer { scene.close() }
      press(try XCTUnwrap(scene.element(named: "Save")))
      XCTAssertEqual(committed, [], "an unchanged text is not reported")
      XCTAssertEqual(editing, [false])
      press(try XCTUnwrap(scene.element(named: "Edit Project name")))
      scene.type("!", into: try XCTUnwrap(scene.textField()))
      press(try XCTUnwrap(scene.element(named: "Cancel")))
      XCTAssertEqual(committed, [], "a cancel reports nothing")
      XCTAssertEqual(editing, [false, true, false])
    }

    func testARequiredBlankTextCannotBeSaved() throws {
      let scene = Scene(
        PMInlineEdit(
          props: PMInlineEditProps(
            value: "", onCommit: { _ in }, label: "Project name", defaultEditing: true,
            required: true)))
      defer { scene.close() }
      let save = try XCTUnwrap(scene.element(named: "Save"))
      XCTAssertEqual(save.value(forKey: "accessibilityEnabled") as? Bool, false)
    }

    /// The names of an element's custom accessibility actions.
    private func actions(of element: NSObject) -> [String] {
      guard element.responds(to: NSSelectorFromString("accessibilityCustomActions")) else { return [] }
      let found = element.value(forKey: "accessibilityCustomActions") as? [NSAccessibilityCustomAction]
      return (found ?? []).map(\.name)
    }

    // MARK: The scene

    /// A view hosted in a key window under the default pairing.
    @MainActor
    struct Scene {
      let window: NSWindow
      let host: NSView

      init(_ view: some View, size: CGSize = CGSize(width: 360, height: 480)) {
        let host = NSHostingView(rootView: view.pmTheme(PMTheme.default))
        host.frame = CGRect(origin: .zero, size: size)
        let window = NSWindow(
          contentRect: host.frame, styleMask: [.titled], backing: .buffered, defer: false)
        // Closed at the end and released by Swift, not by AppKit on closing.
        window.isReleasedWhenClosed = false
        window.contentView = host
        window.makeKeyAndOrderFront(nil)
        host.layoutSubtreeIfNeeded()
        self.window = window
        self.host = host
        settle()
      }

      /// Closes the window and takes down what it presents, as an app's
      /// window going away does, so a member's sheet disappears with it.
      func close() {
        if let sheet = window.attachedSheet {
          window.endSheet(sheet)
          sheet.close()
        }
        window.close()
        window.contentView = nil
      }

      /// A few turns of the run loop, in which SwiftUI lays out, publishes its
      /// accessibility nodes, runs its tasks and moves focus.
      func settle() {
        RunLoop.main.run(until: Date().addingTimeInterval(0.2))
      }

      func element(role: NSAccessibility.Role? = nil, named name: String) -> NSObject? {
        Self.element(in: host, role: role, named: name)
      }

      /// Every element under `root`, at any depth, in order.
      static func elements(in root: NSObject) -> [NSObject] {
        children(of: root).compactMap { $0 as? NSObject }.flatMap { [$0] + elements(in: $0) }
      }

      /// The first element under `root`, at any depth, with `role` (any, when
      /// `nil`) whose label or title is `name`, or whose value is, as AppKit
      /// publishes a static text.
      static func element(in root: NSObject, role: NSAccessibility.Role?, named name: String)
        -> NSObject?
      {
        for case let child as NSObject in children(of: root) {
          let labels = [
            attribute(child, "accessibilityLabel"), attribute(child, "accessibilityTitle"),
            attribute(child, "accessibilityValue"),
          ]
          if role.map({ attribute(child, "accessibilityRole") == $0.rawValue }) ?? true,
            labels.contains(name)
          {
            return child
          }
          if let found = element(in: child, role: role, named: name) { return found }
        }
        return nil
      }

      /// The first text field in `root`'s views, or in the host's.
      func textField(in root: NSView? = nil) -> NSTextField? {
        func search(_ view: NSView) -> NSTextField? {
          if let field = view as? NSTextField, field.isEditable { return field }
          return view.subviews.lazy.compactMap(search).first
        }
        return search(root ?? host)
      }

      /// Focuses `field` and inserts `text` through its field editor, as typing
      /// does, in whichever window holds the field.
      func type(_ text: String, into field: NSTextField) {
        guard let window = field.window else { return }
        if (window.firstResponder as? NSTextView)?.delegate as? NSTextField !== field {
          window.makeFirstResponder(field)
          settle()
        }
        (window.firstResponder as? NSTextView)?.insertText(
          text, replacementRange: NSRange(location: NSNotFound, length: 0))
        settle()
      }

      /// A mouse click at the centre of `rect`, in screen coordinates.
      func click(at rect: CGRect) {
        let point = window.convertPoint(fromScreen: CGPoint(x: rect.midX, y: rect.midY))
        for type in [NSEvent.EventType.leftMouseDown, .leftMouseUp] {
          let event = NSEvent.mouseEvent(
            with: type, location: point, modifierFlags: [],
            timestamp: ProcessInfo.processInfo.systemUptime,
            windowNumber: window.windowNumber, context: nil, eventNumber: 0, clickCount: 1,
            pressure: type == .leftMouseDown ? 1 : 0)
          if let event { window.sendEvent(event) }
        }
        settle()
      }

      func press(key: KeyEquivalent) {
        let codes: [KeyEquivalent: (UInt16, Int)] = [
          .leftArrow: (123, NSLeftArrowFunctionKey), .rightArrow: (124, NSRightArrowFunctionKey),
          .downArrow: (125, NSDownArrowFunctionKey), .upArrow: (126, NSUpArrowFunctionKey),
          .home: (115, NSHomeFunctionKey), .end: (119, NSEndFunctionKey),
        ]
        guard let (code, scalar) = codes[key], let unicode = Unicode.Scalar(scalar) else { return }
        press(keyCode: code, characters: String(Character(unicode)))
      }

      private func press(keyCode: UInt16, characters: String) {
        for type in [NSEvent.EventType.keyDown, .keyUp] {
          let event = NSEvent.keyEvent(
            with: type, location: .zero, modifierFlags: [],
            timestamp: ProcessInfo.processInfo.systemUptime,
            windowNumber: window.windowNumber, context: nil, characters: characters,
            charactersIgnoringModifiers: characters, isARepeat: false, keyCode: keyCode)
          if let event { window.sendEvent(event) }
        }
        settle()
      }
    }

    /// The identity of the first element whose identifier names `member`.
    private func identity(of member: String, in scene: Scene) -> (
      name: String, attributes: [String: String]
    )? {
      for element in Scene.elements(in: scene.host) {
        if let parsed = PMMember.parse(attribute(element, "accessibilityIdentifier") ?? ""),
          parsed.name == member
        {
          return parsed
        }
      }
      return nil
    }

    private func press(_ element: NSObject) {
      _ = element.perform(NSSelectorFromString("accessibilityPerformPress"))
      RunLoop.main.run(until: Date().addingTimeInterval(0.2))
    }

    private func frame(_ element: NSObject) -> CGRect {
      (element.value(forKey: "accessibilityFrame") as? NSValue)?.rectValue ?? .zero
    }
  }

  /// A form whose handler refuses every submit by marking its second field invalid.
  private struct RefusingForm: View {
    @State private var error: String?

    var body: some View {
      PMFormPage(
        props: PMFormPageProps(
          loadStatus: .ready,
          title: "New ticket",
          actions: AnyView(PMButton(props: PMButtonProps(label: "Save", type: .submit))),
          onSubmit: { error = "A subject is required." },
          children: AnyView(
            VStack {
              PMFormField(
                props: PMFormFieldProps(label: "Name", children: AnyView(PMInput(props: PMInputProps()))))
              PMFormField(
                props: PMFormFieldProps(
                  label: "Subject", error: error,
                  children: AnyView(PMInput(props: PMInputProps()))))
            })))
    }
  }

  /// A row of the row-detail tests' table.
  private struct Invoice {
    let id: String
    let name: String
  }

  /// A feed whose next window, once asked for, is its last.
  @MainActor
  private final class Feed: ObservableObject {
    @Published var hasNext = true
  }

  /// The feed's append form, as a forward feed's query library drives it:
  /// `hasPrevious` is false throughout.
  private struct FeedPager: View {
    @ObservedObject var feed: Feed

    var body: some View {
      PMCursorPagination(
        props: PMCursorPaginationProps(
          hasPrevious: false, hasNext: feed.hasNext, onNext: { feed.hasNext = false },
          mode: .append))
    }
  }

  /// A toast's owner: each generation gives the toast a new `onDismiss`, and
  /// `reported` records the generation of each one called.
  @MainActor
  private final class ToastOwner: ObservableObject {
    @Published var generation = 0
    @Published var shown = true
    var reported: [Int] = []
  }

  /// A sheet's content while `owner.shown`, as a member presents it.
  private struct SheetLayer: View {
    @ObservedObject var owner: ToastOwner

    var body: some View {
      if owner.shown {
        Color.clear.frame(width: 360, height: 400).pmToastLayer()
      }
    }
  }

  /// The owner's toast, with a time shorter than the tests wait.
  private struct OwnedToast: View {
    @ObservedObject var owner: ToastOwner

    var body: some View {
      let generation = owner.generation
      if owner.shown {
        PMToast(
          props: PMToastProps(
            title: "Ticket archived", durationMs: 600,
            onDismiss: { owner.reported.append(generation) }))
      }
    }
  }

  /// An element's children, read by the accessor's name.
  @MainActor
  private func children(of element: NSObject) -> [Any] {
    guard element.responds(to: NSSelectorFromString("accessibilityChildren")) else { return [] }
    return element.value(forKey: "accessibilityChildren") as? [Any] ?? []
  }

  /// An attribute by its accessor's name. SwiftUI's nodes implement the
  /// accessors without declaring the protocols, so they are read by name.
  @MainActor
  private func attribute(_ element: NSObject, _ name: String) -> String? {
    guard element.responds(to: NSSelectorFromString(name)) else { return nil }
    return element.value(forKey: name).map { "\($0)" }
  }
#endif
