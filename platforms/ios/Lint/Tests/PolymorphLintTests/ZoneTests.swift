import XCTest

@testable import PolymorphLintRules

/// The `PMBespoke` zone, the declared exceptions and the inventory.
final class ZoneTests: XCTestCase {
  let zoned = screen(
    """
    PMBespoke(
      props: .init(
        children: AnyView(
          ZStack {
            theme.colors.bgSubtle.color
            Circle().fill(.red).frame(width: 40, height: 40)
            PMIcon(props: .init(name: .pinned)).foregroundStyle(theme.colors.accentText.color)
          }
          .onTapGesture { open() }
          .animation(.spring, value: open)
        ),
        reason: "The vocabulary has no map, so the zone draws a place mark "
          + "from the theme."
      ))
    Text("Outside").padding(12)
    """)

  func testAZoneLiftsTheRulesForWhatItHolds() {
    XCTAssertEqual(found(zoned), ["no-raw-styles@20"])
  }

  func testAZoneIsDeclaredWithItsReason() {
    let report = check(SourceFile(path: "Screen.swift", text: zoned))
    XCTAssertEqual(
      report.declared,
      [
        Declared(
          rung: 4, what: "Bespoke", line: 6, column: 1,
          why: "The vocabulary has no map, so the zone draws a place mark from the theme.")
      ])
  }

  func testAStyleOnTheZoneItselfIsAStyleOnAMember() {
    XCTAssertEqual(
      found(screen(#"PMBespoke(reason: "A drawn map.") { Canvas { _, _ in } }.frame(height: 200)"#)),
      ["no-raw-styles@6"])
  }

  func testOneOpenerHoldsInsideAZone() {
    XCTAssertEqual(
      found(
        screen(
          """
          PMPageHeader(props: .init(title: "Trips"))
          PMBespoke(reason: "A campaign.") { PMHero(props: .init(title: "Trips")) }
          """)),
      ["one-opener@7"])
  }

  func testAFileThatDeclaresAZoneMayImportALibrary() {
    let source = """
      import Charts
      import SwiftUI
      import PolymorphUI

      struct Spend: View {
        var body: some View {
          PMBespoke(reason: "A chart no chart member draws.") { Chart { } }
        }
      }
      """
    XCTAssertClean(source)
    XCTAssertEqual(found("import Charts\nstruct Spend {}"), ["no-external-dataviz@1"])
  }

  func testScopesAndPatchesAreDeclaredExceptions() {
    let source = screen(
      """
      PMDensityScope(props: .init(as: .section, children: AnyView(Text("x")), value: .compact))
      PMStack(props: .init(children: AnyView(Text("x")), gap: .s6, patch: .init(gap: .s2)))
      """)
    let report = check(SourceFile(path: "Screen.swift", text: source))
    XCTAssertEqual(report.findings, [])
    XCTAssertEqual(
      report.declared.map { "\($0.rung) \($0.what) \($0.why)" },
      ["2 DensityScope compact", "3 patch .init(gap: .s2)"])
  }

  func testTheInventoryListsEachDeclaredExceptionAndEachUndeclaredOne() {
    let report = check(files: [
      ("Stay.swift", zoned),
      ("Inbox.swift", "// polymorph-lint:disable\nlet x = 1"),
    ])
    XCTAssertEqual(
      inventory(report),
      """
      RUNG    WHERE          WHAT             WHY
      ------  -------------  ---------------  ---
      rung 4  Stay.swift:6   Bespoke          The vocabulary has no map, so the zone draws a place mark from the theme.
      none    Inbox.swift:1  disable comment  a comment that turns no rule off

      1 declared exception(s).
      1 undeclared exception(s).
      """)
  }

  func testEveryMessageCarriesItsAnswerInUnder200Characters() {
    let samples = [
      screen(#"Text("x").foregroundColor(.red).font(.title).padding(12).padding()"#),
      screen(#"Text("x").frame(width: 320).cornerRadius(12).shadow(radius: 4).border(.gray, width: 1)"#),
      screen(#"PMButton(props: .init(label: "x")).frame(maxWidth: .infinity)"#),
      screen(#"Button("x") { }.onTapGesture { }.alert("x", isPresented: $a) { }"#),
      screen(#"Image(systemName: "trash").transition(.opacity).animation(.default, value: a)"#),
      screen(#"PMPageHeader(props: .init(title: "x")); PMHero(props: .init(title: "x"))"#),
      screen(#"PMButton(props: .init(label: "x", trailingIcon: .delete))"#),
      "import Charts\nimport Lottie\nimport SFSafeSymbols\n// polymorph-lint:disable",
    ]
    let all = samples.flatMap { messages($0) }
    XCTAssertGreaterThan(all.count, 15)
    for message in all {
      XCTAssertLessThan(message.count, 200, message)
      XCTAssertTrue(message.contains("(rung "), message)
    }
  }
}
