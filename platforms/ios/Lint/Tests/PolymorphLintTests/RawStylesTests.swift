import XCTest

@testable import PolymorphLintRules

/// `no-raw-styles`: a colour, a font or a length written in application code, and a style put on
/// a member. A value read from the theme or a variable is not checked.
final class RawStylesTests: XCTestCase {
  func testAColourSwiftUINamesIsRefused() {
    XCTAssertEqual(found(screen(#"Text("Late").foregroundColor(.red)"#)), ["no-raw-styles@6"])
    XCTAssertEqual(found(screen(#"Text("Late").foregroundStyle(Color.orange)"#)), ["no-raw-styles@6"])
    XCTAssertEqual(found(screen(#"Text("Note").foregroundStyle(.secondary)"#)), ["no-raw-styles@6"])
    XCTAssertEqual(found(screen(#"Circle().fill(.blue.opacity(0.4))"#)), ["no-raw-styles@6"])
    XCTAssertEqual(
      found(screen(#"Rectangle().shadow(color: .black.opacity(0.2), radius: 4)"#)),
      ["no-raw-styles@6", "no-raw-styles@6"])
    XCTAssertEqual(
      found(screen(#"LinearGradient(colors: [.pink, .purple], startPoint: .top, endPoint: .bottom)"#)),
      ["no-raw-styles@6", "no-raw-styles@6"])
  }

  func testAColourMadeInApplicationCodeIsRefused() {
    XCTAssertEqual(
      found(screen(#"Text("x").foregroundStyle(Color(red: 0.2, green: 0.3, blue: 0.9))"#)),
      ["no-raw-styles@6"])
    XCTAssertEqual(found(screen(#"Text("x").background(Color("Brand"))"#)), ["no-raw-styles@6"])
    XCTAssertEqual(found(screen(#"Text("x").background(Color(uiColor: .systemRed))"#)), ["no-raw-styles@6"])
    XCTAssertEqual(found("let brand = UIColor.systemTeal"), ["no-raw-styles@1"])
    XCTAssertEqual(found("let brand = #colorLiteral(red: 1, green: 0, blue: 0, alpha: 1)"), ["no-raw-styles@1"])
    XCTAssertEqual(
      found("extension Color {\n  static let brand = Color(red: 0.1, green: 0.2, blue: 0.3)\n}"),
      ["no-raw-styles@2"])
  }

  func testAColourTheThemeHoldsIsLawful() {
    XCTAssertClean(
      screen(
        """
        Text("x")
          .foregroundStyle(theme.colors.textPrimary.color)
          .background(theme.colors.bgSubtle.color, in: .rect(cornerRadius: theme.radius.md))
          .tint(theme.colors.accentText.color)
        """))
    XCTAssertClean(screen(#"Text("x").background(Color.clear)"#))
    XCTAssertClean(screen(#"Text("x").foregroundStyle(tone)"#))
  }

  func testAColourInACommentOrAStringIsNotCode() {
    XCTAssertClean(
      screen(
        """
        // A red badge would be Color.red, which the pairing owns.
        Text("Color.red and .padding(12) in words")
        """))
  }

  func testAFontThePlatformNamesIsRefused() {
    XCTAssertEqual(found(screen(#"Text("£118").font(.title)"#)), ["no-raw-styles@6"])
    XCTAssertEqual(found(screen(#"Text("£118").font(.system(size: 28, weight: .bold))"#)), ["no-raw-styles@6"])
    XCTAssertEqual(found(screen(#"Text("x").font(Font.custom("Inter", size: 15))"#)), ["no-raw-styles@6"])
    XCTAssertEqual(found(screen(#"Text("x").bold()"#)), ["no-raw-styles@6"])
    XCTAssertEqual(found(screen(#"Text("x").fontWeight(.semibold)"#)), ["no-raw-styles@6"])
    XCTAssertEqual(found(screen(#"Text("x").textCase(.uppercase)"#)), ["no-raw-styles@6"])
    XCTAssertEqual(found(screen(#"Text("x").lineSpacing(4)"#)), ["no-raw-styles@6"])
    XCTAssertEqual(found(screen(#"Text("x").dynamicTypeSize(...DynamicTypeSize.xxLarge)"#)), ["no-raw-styles@6"])
    XCTAssertEqual(found("let headline = Font.headline"), ["no-raw-styles@1"])
  }

  func testOneReportForOneFont() {
    // `.bold()` inside a refused `.font` is the same decision.
    XCTAssertEqual(found(screen(#"Text("x").font(.body.bold())"#)), ["no-raw-styles@6"])
  }

  func testAFontTheThemeHoldsIsLawful() {
    XCTAssertClean(screen(#"Text("x").pmTextStyle(theme.text.md)"#))
    XCTAssertClean(screen(#"Text("x").font(.custom(theme.fonts.body.family, size: style.size))"#))
    XCTAssertEqual(found(screen(#"Text("x").font(.custom(theme.fonts.body.family, size: 15))"#)), ["no-raw-styles@6"])
    XCTAssertClean(screen(#"Text("x").font(theme.text.lg.font)"#))
    XCTAssertClean(screen(#"Text("x").fontWeight(weight)"#))
  }

  func testALengthWrittenOutIsRefused() {
    XCTAssertEqual(found(screen(#"Text("x").padding(12)"#)), ["no-raw-styles@6"])
    XCTAssertEqual(found(screen(#"Text("x").padding(.horizontal, 16)"#)), ["no-raw-styles@6"])
    XCTAssertEqual(found(screen(#"RoundedRectangle(cornerRadius: 8).frame(width: 320, height: 12)"#)),
      ["no-raw-styles@6", "no-raw-styles@6", "no-raw-styles@6"])
    XCTAssertEqual(found(screen(#"VStack(alignment: .leading, spacing: 12) { Text("x") }"#)), ["no-raw-styles@6"])
    XCTAssertEqual(found(screen(#"Text("x").offset(x: -4)"#)), ["no-raw-styles@6"])
    XCTAssertEqual(found(screen(#"Text("x").cornerRadius(CGFloat(10))"#)), ["no-raw-styles@6"])
    XCTAssertEqual(found(screen(#"Image("map").clipShape(.rect(cornerRadius: 12))"#)), ["no-raw-styles@6"])
    XCTAssertEqual(
      found(screen("LazyVGrid(columns: [GridItem(.fixed(80)), GridItem(.flexible(minimum: 100), spacing: 8)]) { }")),
      ["no-raw-styles@6", "no-raw-styles@6", "no-raw-styles@6"])
    XCTAssertEqual(found(screen(#"Text("x").padding(EdgeInsets(top: 4, leading: 8, bottom: 4, trailing: 8))"#)),
      ["no-raw-styles@6", "no-raw-styles@6", "no-raw-styles@6", "no-raw-styles@6"])
    XCTAssertEqual(found(screen("Spacer(minLength: 24)")), ["no-raw-styles@6"])
  }

  func testSwiftUIsOwnInsetIsRefused() {
    XCTAssertEqual(found(screen(#"Text("x").padding()"#)), ["no-raw-styles@6"])
    XCTAssertEqual(found(screen(#"Text("x").padding(.horizontal)"#)), ["no-raw-styles@6"])
    XCTAssertEqual(found(screen(#"Text("x").padding([.top, .bottom])"#)), ["no-raw-styles@6"])
  }

  func testALengthTheThemeHoldsZeroAndInfinityAreLawful() {
    XCTAssertClean(
      screen(
        """
        let space = theme.defaultDensity.space
        VStack(spacing: 0) {
          Text("x")
            .padding(.horizontal, space.s4)
            .frame(maxWidth: .infinity, minHeight: theme.defaultDensity.hitTarget, alignment: .leading)
            .offset(x: side / 2)
          Spacer(minLength: 0)
        }
        .aspectRatio(2, contentMode: .fit)
        """))
  }

  func testAStyleOnAMemberIsRefusedWhateverItIsGiven() {
    XCTAssertEqual(
      found(screen(#"PMButton(props: .init(label: "Book", onClick: {})).frame(maxWidth: .infinity)"#)),
      ["no-raw-styles@6"])
    XCTAssertEqual(
      found(
        screen(
          """
          PMCard(props: .init(children: AnyView(Text(verbatim: "x"))))
            .padding(theme.defaultDensity.space.s4)
            .shadow(radius: 4)
          """)),
      ["no-raw-styles@7", "no-raw-styles@8"])
    XCTAssertEqual(found(screen(#"PMText(props: .init(children: AnyView(Text(verbatim: "x")))).font(.title)"#)),
      ["no-raw-styles@6"])
    // A member's initialiser may take its props as arguments: the rule reads the name, not the shape.
    XCTAssertEqual(found(screen(#"PMStack(gap: .s4) { Text("x") }.background(.yellow)"#)), ["no-raw-styles@6"])
    XCTAssertEqual(
      messages(screen(#"PMImage(props: .init(src: url)).cornerRadius(12)"#)),
      [
        "Unexpected `.cornerRadius` on `PMImage`: a member draws itself from the theme. Use its props (rung 1), place it with `PMStack` or `PMInline` (rung 1), or `PMBespoke` (rung 4)."
      ])
  }

  func testWhatIsNotAStyleIsLawfulOnAMember() {
    XCTAssertClean(
      screen(
        """
        PMButton(props: .init(label: "Book", onClick: {}))
          .accessibilityIdentifier("book")
          .task { await load() }
          .id(model.id)
        """))
  }

  func testAContainerAroundAMemberIsReadAsAPlainView() {
    XCTAssertClean(screen(#"Group { PMButton(props: .init(label: "x")) }.padding(theme.defaultDensity.space.s4)"#))
  }

  func testAChainAcrossADirectiveIsOneChain() {
    XCTAssertEqual(
      found(
        screen(
          """
          PMCard(props: .init())
            #if os(iOS)
              .padding(theme.defaultDensity.space.s2)
            #endif
          """)),
      ["no-raw-styles@8"])
  }

  func testAViewModifiersOwnContentIsNotAMember() {
    XCTAssertClean(
      """
      struct PageChrome: ViewModifier {
        @Environment(\\.pmTheme) private var theme
        func body(content: Content) -> some View {
          content.background(theme.colors.bgApp.color)
        }
      }
      """)
  }
}
