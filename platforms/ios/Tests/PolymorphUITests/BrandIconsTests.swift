import CoreGraphics
import PolymorphTokens
import SwiftUI
import XCTest

@testable import PolymorphUI

#if os(macOS)
  import AppKit
#endif

/// A brand's drawings (`PMBrandIcons`): the icon gateway draws the brand's
/// drawing for a role the set names, fitted to the frame the role's SF Symbol
/// takes, and the symbol for every other role. The drawings here are made in
/// code, a solid square and a square solid on its left half, because a test
/// target has no asset catalog; a square shows exactly which frame it fills.
@MainActor
final class BrandIconsTests: XCTestCase {
  private let theme = PMTheme.default

  /// The icon's box, in points, at `.md`.
  private var box: CGFloat { theme.icon.size[.md] }

  /// A role in the set draws the brand's drawing, which fills the 20-unit live
  /// area the symbol takes inside the box and nothing outside it.
  func testARoleInTheSetDrawsTheBrandsDrawing() throws {
    let drawn = try render(PMIconView(.delete).pmBrandIcons([.delete: Self.square]))
    let house = try render(PMIconView(.delete))
    XCTAssertNotEqual(drawn.bytes, house.bytes, "the brand's role drew its symbol")

    let clear = box * PMGeometry.iconClearance * drawn.scale
    let side = CGFloat(drawn.width)
    // The ink is the foreground's alpha: the default foreground is the platform's translucent label colour.
    let ink = drawn.alpha(drawn.width / 2, drawn.width / 2)
    XCTAssertGreaterThan(ink, 0, "the middle of the box is not drawn")
    for (x, y) in [(clear + 1, clear + 1), (side - clear - 2, side - clear - 2), (clear + 1, side - clear - 2)] {
      XCTAssertEqual(drawn.alpha(Int(x), Int(y)), ink, "(\(x), \(y)) inside the live area is not drawn")
    }
    for (x, y) in [(clear - 2, side / 2), (side / 2, clear - 2), (side - clear + 1, side / 2)] {
      XCTAssertEqual(drawn.alpha(Int(x), Int(y)), 0, "(\(x), \(y)) in the clearance is drawn")
    }
  }

  /// Two sets with the same drawings are equal, so a root whose body runs again with the same
  /// drawings writes an equal environment value, and no view that reads it is evaluated again.
  func testSetsWithTheSameDrawingsAreEqual() {
    XCTAssertEqual(
      PMBrandIcons([.delete: Self.square], filled: [.delete: Self.half]),
      PMBrandIcons([.delete: Self.square], filled: [.delete: Self.half]))
    XCTAssertNotEqual(PMBrandIcons([.delete: Self.square]), PMBrandIcons([.delete: Self.half]))
    XCTAssertNotEqual(PMBrandIcons([.delete: Self.square]), PMBrandIcons())
  }

  /// A role the set does not name draws its symbol, exactly as with no set.
  func testARoleOutsideTheSetDrawsItsSymbol() throws {
    let drawn = try render(PMIconView(.search).pmBrandIcons([.delete: Self.square]))
    let house = try render(PMIconView(.search))
    XCTAssertEqual(drawn.bytes, house.bytes, "a role the set does not name changed")
  }

  /// The drawing takes the foreground style of where it sits, as a template.
  func testTheDrawingTakesTheForeground() throws {
    let danger = theme.colors.dangerText.color
    let drawn = try render(
      PMIconView(.delete).foregroundStyle(danger).pmBrandIcons([.delete: Self.square]))
    let fill = try render(Rectangle().fill(danger).frame(width: box, height: box))
    let middle = drawn.width / 2
    XCTAssertEqual(drawn.pixel(middle, middle), fill.pixel(middle, middle), "the drawing is not in the foreground")
  }

  /// The `fill` variant, which Rating sets, draws the role's filled drawing.
  func testTheFillVariantDrawsTheFilledDrawing() throws {
    let filled = try render(
      PMIconView(.rating).symbolVariant(.fill)
        .pmBrandIcons([.rating: Self.square], filled: [.rating: Self.half]))
    let half = try render(PMIconView(.rating).pmBrandIcons([.rating: Self.half]))
    XCTAssertEqual(filled.bytes, half.bytes, "the fill variant did not draw the filled drawing")
  }

  /// A filled drawing for a role the set does not name is not drawn.
  func testAFilledDrawingAloneIsNotDrawn() throws {
    // The symbol is rendered once before the two that are compared. In a run of the whole suite on
    // a loaded machine, the first render of the filled symbol has differed from the next.
    _ = try render(PMIconView(.rating).symbolVariant(.fill))
    let house = try render(PMIconView(.rating).symbolVariant(.fill))
    let drawn = try render(
      PMIconView(.rating).symbolVariant(.fill).pmBrandIcons([:], filled: [.rating: Self.half]))
    XCTAssertEqual(drawn.bytes, house.bytes)
  }

  /// Rating draws a brand's star only with its filled drawing, so a filled
  /// mark and an empty one differ in shape.
  func testRatingKeepsItsStarWithoutAFilledDrawing() throws {
    let rating = PMRating(props: PMRatingProps(label: "Rating", value: 3, readOnly: true))
    let house = try render(rating, width: box * 8)
    let unpaired = try render(rating.pmBrandIcons([.rating: Self.square]), width: box * 8)
    XCTAssertEqual(unpaired.bytes, house.bytes, "a brand's star without its filled drawing was drawn")
    let paired = try render(
      rating.pmBrandIcons([.rating: Self.square], filled: [.rating: Self.half]), width: box * 8)
    XCTAssertNotEqual(paired.bytes, house.bytes, "a brand's star with its filled drawing was not drawn")
  }

  /// A run of text and a system bar's image take the brand's drawing too.
  func testARunOfTextDrawsTheBrandsDrawing() throws {
    let brand = PMBrandIcons([.openExternal: Self.square])
    let drawn = try render(Text.pmIcon(.openExternal, brand), width: box * 2)
    let house = try render(Text.pmIcon(.openExternal, PMBrandIcons()), width: box * 2)
    XCTAssertNotEqual(drawn.bytes, house.bytes, "the run drew its symbol")
    let other = try render(Text.pmIcon(.copy, brand), width: box * 2)
    let otherHouse = try render(Text.pmIcon(.copy, PMBrandIcons()), width: box * 2)
    XCTAssertEqual(other.bytes, otherHouse.bytes, "a run of a role the set does not name changed")
  }

  #if os(macOS)
    /// The drawing is hidden from accessibility as the symbol is, though an
    /// image from an asset catalog is named by its asset's name.
    func testTheDrawingIsHiddenFromAccessibility() throws {
      // SwiftUI publishes accessibility nodes once an assistive client asks;
      // this turns them on in the test process (`IdentityTests`).
      _ = NSApplication.shared.perform(
        NSSelectorFromString("accessibilitySetValue:forAttribute:"),
        with: NSNumber(value: true), with: "AXEnhancedUserInterface" as NSString)
      let named = Image(Self.picture { _, _ in true }, scale: 1, label: Text(verbatim: "brand-trash"))
      XCTAssertFalse(exposed(named.resizable()).isEmpty, "the probe finds no named image")
      XCTAssertEqual(exposed(PMIconView(.delete).pmBrandIcons([.delete: named])), [])
    }

    /// The elements a view exposes, hosted in a window at the icon's box.
    private func exposed(_ view: some View) -> [NSObject] {
      let host = NSHostingView(rootView: view.frame(width: box, height: box).pmTheme(theme))
      host.frame = CGRect(x: 0, y: 0, width: box, height: box)
      let window = NSWindow(
        contentRect: host.frame, styleMask: [.borderless], backing: .buffered, defer: false)
      window.contentView = host
      host.layoutSubtreeIfNeeded()
      // A turn of the run loop, in which SwiftUI publishes the nodes.
      RunLoop.main.run(until: Date().addingTimeInterval(0.05))
      return (host.accessibilityChildren() ?? []).compactMap { $0 as? NSObject }
    }
  #endif

  // MARK: Drawing and reading

  /// A square image `side` pixels across, opaque where `covered` says.
  private static func image(side: Int = 24, covered: (Int, Int) -> Bool) -> Image {
    Image(decorative: picture(side: side, covered: covered), scale: 1)
  }

  /// The picture `image` draws.
  private static func picture(side: Int = 24, covered: (Int, Int) -> Bool) -> CGImage {
    var bytes = [UInt8](repeating: 0, count: side * side * 4)
    for y in 0..<side {
      for x in 0..<side where covered(x, y) {
        bytes.replaceSubrange((y * side + x) * 4..<(y * side + x) * 4 + 4, with: [0, 0, 0, 255])
      }
    }
    let provider = CGDataProvider(data: Data(bytes) as CFData)!
    return CGImage(
      width: side, height: side, bitsPerComponent: 8, bitsPerPixel: 32, bytesPerRow: side * 4,
      space: CGColorSpace(name: CGColorSpace.sRGB)!,
      bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.premultipliedLast.rawValue),
      provider: provider, decode: nil, shouldInterpolate: false, intent: .defaultIntent)!
  }

  /// A solid square.
  private static let square = image { _, _ in true }

  /// A square solid on its left half.
  private static let half = image { x, _ in x < 12 }

  /// The pixels of a render, RGBA, premultiplied, rows from the top.
  private struct Pixels {
    let bytes: [UInt8]
    let width: Int
    let scale: CGFloat

    func alpha(_ x: Int, _ y: Int) -> UInt8 { bytes[(y * width + x) * 4 + 3] }
    func pixel(_ x: Int, _ y: Int) -> [UInt8] { Array(bytes[(y * width + x) * 4..<(y * width + x) * 4 + 4]) }
  }

  /// `view` under the default pairing in light mode, on a clear canvas `width`
  /// points wide (the icon's box by default) and the box tall, at two pixels a point.
  private func render(_ view: some View, width: CGFloat? = nil) throws -> Pixels {
    let size = CGSize(width: width ?? box, height: box)
    let renderer = ImageRenderer(
      content: view.frame(width: size.width, height: size.height)
        .pmTheme(theme)
        .environment(\.colorScheme, .light))
    renderer.scale = 2
    let image = try XCTUnwrap(renderer.cgImage)
    let width = image.width
    let height = image.height
    var bytes = [UInt8](repeating: 0, count: width * height * 4)
    let context = try XCTUnwrap(
      CGContext(
        data: &bytes, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width * 4,
        space: CGColorSpace(name: CGColorSpace.sRGB)!,
        bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue))
    context.draw(image, in: CGRect(x: 0, y: 0, width: width, height: height))
    return Pixels(bytes: bytes, width: width, scale: 2)
  }
}
