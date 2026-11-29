#if os(macOS)
  import AppKit
  import PolymorphTokens
  import SwiftUI
  import XCTest

  @testable import PolymorphUI

  /// What the theme's entry point hands the system's own controls
  /// (`docs/native.md`, An app's frame): `.pmTheme` sets the tint, which the
  /// tab bar, the navigation bar's buttons and a confirmation dialog take.
  @MainActor
  final class ThemeChromeTests: XCTestCase {
    /// The tint under `.pmTheme` is the pairing's `accent.text`, in each mode.
    func testThePairingSetsTheSystemsTint() throws {
      for scheme in [ColorScheme.light, .dark] {
        let theme = PMTheme.default
        let tinted = try pixel(Rectangle().fill(.tint).pmTheme(theme), scheme)
        let accent = try pixel(Rectangle().fill(theme.colors.accentText.color), scheme)
        XCTAssertEqual(tinted, accent, "\(scheme): the tint is not the pairing's accent text")
      }
    }

    /// The colour of a view drawn on a square of four points, at its centre.
    private func pixel(_ view: some View, _ scheme: ColorScheme) throws -> [UInt8] {
      let renderer = ImageRenderer(
        content: view.frame(width: 4, height: 4).environment(\.colorScheme, scheme))
      renderer.scale = 1
      let image = try XCTUnwrap(renderer.cgImage)
      var bytes = [UInt8](repeating: 0, count: 4)
      let context = try XCTUnwrap(
        CGContext(
          data: &bytes, width: 1, height: 1, bitsPerComponent: 8, bytesPerRow: 4,
          space: CGColorSpace(name: CGColorSpace.sRGB)!,
          bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue))
      context.draw(image, in: CGRect(x: -2, y: -2, width: 4, height: 4))
      return bytes
    }
  }
#endif
