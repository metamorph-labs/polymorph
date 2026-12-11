import XCTest

@testable import PolymorphLintRules

/// The rules other than `no-raw-styles`, each with lawful and unlawful code.
final class RulesTests: XCTestCase {
  // MARK: no-raw-interactive

  func testAPlatformControlAMemberDrawsIsRefused() {
    XCTAssertEqual(found(screen(#"Button("Book") { book() }"#)), ["no-raw-interactive@6"])
    XCTAssertEqual(found(screen(#"Toggle("Alerts", isOn: $alerts)"#)), ["no-raw-interactive@6"])
    XCTAssertEqual(found(screen(#"TextField("Name", text: $name)"#)), ["no-raw-interactive@6"])
    XCTAssertEqual(found(screen(#"Picker("Sort", selection: $sort) { Text("Price") }"#)), ["no-raw-interactive@6"])
    XCTAssertEqual(
      found(screen(#"NavigationLink(value: stay) { Text(stay.name) }"#)), ["no-raw-interactive@6"])
    XCTAssertEqual(
      found(screen("Menu {\n  Text(\"a\")\n} label: {\n  Text(\"More\")\n}")), ["no-raw-interactive@6"])
    XCTAssertEqual(
      messages(screen(#"Button("Book") { book() }"#)),
      [
        "Unexpected `Button`. Use `PMButton` (rung 1): it carries the control's states, its hit target and its VoiceOver name."
      ])
  }

  func testAGestureOrAnOverlayAMemberDrawsIsRefused() {
    XCTAssertEqual(
      found(screen(#"PMImage(props: .init(src: url)).onTapGesture { open() }"#)), ["no-raw-interactive@6"])
    XCTAssertEqual(found(screen(#"Text("x").onLongPressGesture { menu() }"#)), ["no-raw-interactive@6"])
    XCTAssertEqual(found(screen(#"Text("x").gesture(DragGesture().onChanged { _ in })"#)), ["no-raw-interactive@6"])
    XCTAssertEqual(
      found(screen(#"Text("x").alert("Cancel the trip?", isPresented: $asking) { }"#)), ["no-raw-interactive@6"])
    XCTAssertEqual(found(screen(#"Text("x").contextMenu { Text("Share") }"#)), ["no-raw-interactive@6"])
  }

  func testTheTabBarAndTheNavigationStackAreTheApps() {
    XCTAssertClean(
      screen(
        """
        TabView(selection: $router.tab) {
          NavigationStack(path: $router.explore) {
            ExploreScreen(store: explore)
              .navigationDestination(for: Destination.self) { destination(for: $0) }
              .toolbar(.hidden, for: .navigationBar)
          }
          .tabItem { Label(words[0], systemImage: PMIconRole.search.systemName) }
          .tag(Tab.explore)
          .sheet(isPresented: $showing) { BookRoute(store: store) }
        }
        """))
  }

  func testWhatTheSystemDrawsInItsBarsAndMenusIsTheApps() {
    XCTAssertClean(
      screen(
        """
        PMListPage(props: .init(loadStatus: .ready, title: "Trips"))
          .toolbar {
            ToolbarItem(placement: .confirmationAction) { Button("Done") { done() } }
          }
          .swipeActions { Button(role: .destructive) { remove() } label: { Text("Remove") } }
        """))
    // The menu is the finding; the items it holds are the menu's.
    XCTAssertEqual(
      found(screen(#"Text("x").contextMenu { Button("Share") { share() }; Toggle("Pin", isOn: $pinned) }"#)),
      ["no-raw-interactive@6"])
  }

  func testAPreviewIsNotTheApp() {
    XCTAssertClean(
      """
      #Preview("Late") {
        PMBadge(props: .init(children: "Late")).padding().frame(width: 390)
      }

      struct Badge_Previews: PreviewProvider {
        static var previews: some View { Text("x").font(.title).foregroundStyle(.red) }
      }
      """)
  }

  func testAMemberAndTheAppsOwnTypeAreNotPlatformControls() {
    XCTAssertClean(screen(#"PMButton(props: .init(label: "Book", onClick: { book() }))"#))
    XCTAssertEqual(found(screen(#"Link(url: page)"#), declared: ["Link"]), [])
    XCTAssertClean("struct Toggle {\n  let on: Bool\n}\nfunc make() -> Toggle { Toggle(on: true) }")
    XCTAssertClean(screen(#"UI.Button(label: "x")"#))
  }

  func testTheModuleIsReadAcrossItsFiles() {
    let report = check(files: [
      ("Model.swift", "struct Menu {\n  let items: [String]\n}"),
      ("Screen.swift", "let menu = Menu(items: [])"),
    ])
    XCTAssertEqual(report.findings.map(\.value.rule), [])
  }

  // MARK: no-external-icons

  func testAGlyphNamedByItsSymbolIsRefusedWithItsRole() {
    XCTAssertEqual(
      messages(screen(#"Image(systemName: "trash")"#)),
      [#"Unexpected glyph "trash". A glyph is `PMIcon` with a role: "trash" is `.delete` (rung 1)."#])
    XCTAssertEqual(
      messages(screen(#"Label("Explore", systemImage: "magnifyingglass")"#)),
      [
        #"Unexpected glyph "magnifyingglass". Name it by its role, `PMIconRole.search.systemName`, or draw `PMIcon` (rung 1)."#
      ])
    XCTAssertEqual(
      messages(screen(#"Image(systemName: "xmark")"#)),
      [#"Unexpected glyph "xmark". A glyph is `PMIcon` with a role: "xmark" is `.clear` or `.close` (rung 1)."#])
    XCTAssertEqual(
      messages(screen(#"Image(systemName: "tortoise")"#)),
      [
        #"Unexpected glyph "tortoise". A glyph is `PMIcon` with a role (rung 1); a meaning no role has becomes a new role (rung 5)."#
      ])
  }

  func testAGlyphNamedByItsRoleIsLawful() {
    XCTAssertClean(screen("Label(title, systemImage: PMIconRole.calendar.systemName)"))
    XCTAssertClean(screen("PMIcon(props: .init(name: .delete))"))
  }

  func testAnIconSetIsRefused() {
    XCTAssertEqual(found("import SFSafeSymbols\nimport SwiftUI"), ["no-external-icons@1"])
  }

  /// A brand's set at the app's root replaces roles' drawings: the members still draw by role.
  func testABrandSetOfTheAppsOwnDrawingsIsLawful() {
    XCTAssertClean(
      screen(
        """
        PMAppShell(props: .init(sidebar: nav)) { content }
          .pmTheme(theme)
          .pmBrandIcons(
            [.delete: Image("brand-trash"), .rating: Image("brand-star")],
            filled: [.rating: Image("brand-star-fill")])
        """))
  }

  // MARK: no-external-motion

  func testAnAnimationWrittenAtACallSiteIsRefused() {
    XCTAssertEqual(found(screen("Button(\"x\") { withAnimation(.spring) { open.toggle() } }")),
      ["no-raw-interactive@6", "no-external-motion@6"])
    XCTAssertEqual(found(screen(#"Text("x").animation(.easeInOut, value: open)"#)), ["no-external-motion@6"])
    XCTAssertEqual(found(screen(#"Text("x").transition(.opacity)"#)), ["no-external-motion@6"])
    XCTAssertEqual(
      messages(screen(#"Text("x").transition(.move(edge: .bottom))"#)),
      [
        "Unexpected `.transition`: an entrance and exit. `PMDialog`, `PMDrawer`, `PMPopover` and `PMToast` animate their own (rung 1), or keep a one-off in `PMBespoke` (rung 4)."
      ])
    XCTAssertEqual(found("import Lottie"), ["no-external-motion@1"])
  }

  func testCoreMotionIsNoMotionLibrary() {
    XCTAssertClean("import CoreMotion\nimport MapKit\nimport Observation")
  }

  // MARK: no-external-dataviz

  func testAChartFrameworkIsRefused() {
    XCTAssertEqual(found("import Charts"), ["no-external-dataviz@1"])
    XCTAssertEqual(found("import DGCharts"), ["no-external-dataviz@1"])
  }

  // MARK: one-opener

  func testTwoOpenersOnOnePageAreRefused() {
    XCTAssertEqual(
      found(
        screen(
          """
          PMHero(props: .init(title: "Plan the trip"))
          PMPageHeader(props: .init(title: "Trips"))
          """)),
      ["one-opener@7"])
    XCTAssertEqual(
      messages(
        screen(
          """
          PMListPage(props: .init(loadStatus: .ready, title: "Trips"))
          PMPageHeader(props: .init(title: "Trips"))
          PMHero(props: .init(title: "Trips"))
          """)),
      [
        "Unexpected `PMHero` beside `PMPageHeader`: each draws the page's title heading. `PMListPage` draws its PageHeader from its `title`: keep that and drop both here (rung 1)."
      ])
    XCTAssertClean(screen(#"PMPageHeader(props: .init(title: "Trips"))"#))
  }

  // MARK: trailing-icon

  func testATrailingIconThatDoesNotPointOnwardIsAWarning() {
    let source = screen(#"PMButton(props: .init(label: "Delete", trailingIcon: .delete))"#)
    let report = check(SourceFile(path: "Screen.swift", text: source))
    XCTAssertEqual(report.findings.map(\.rule), ["trailing-icon"])
    XCTAssertEqual(report.findings.map(\.severity), [.warning])
    XCTAssertEqual(
      report.findings.map(\.message),
      [
        #"Unexpected trailing icon "delete" on `PMButton`: an icon leads its label. Use `icon` (rung 1). Only collapse, down, expand, forward, next and open-external follow it."#
      ])
    XCTAssertEqual(found(screen(#"PMButton(label: "Delete", trailingIcon: PMIconRole.delete)"#)), ["trailing-icon@6"])
    XCTAssertClean(screen(#"PMButton(props: .init(label: "Open", trailingIcon: .openExternal))"#))
    XCTAssertClean(screen(#"PMButton(props: .init(label: "Next", trailingIcon: .next))"#))
  }

  // MARK: no-undeclared-exceptions

  func testACommentTurnsNoRuleOff() {
    XCTAssertEqual(
      found(screen("// polymorph-lint:disable no-raw-styles\nText(\"x\").padding(12)")),
      ["no-undeclared-exceptions@6", "no-raw-styles@7"])
    XCTAssertEqual(found("// swiftlint:disable polymorph\nlet x = 1"), ["no-undeclared-exceptions@1"])
    XCTAssertClean("// The rules read Polymorph's members; nothing here is disabled.\nlet x = 1")
  }
}
