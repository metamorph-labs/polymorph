// The sign-in page's picture (`apps/analytics/src/art/tide.ts`): a tide table
// drawn as a chart. Bands of water rise from the foot, a line of readings
// crosses them, and one reading is marked. It is drawn in the pairing's
// colours, in the mode on screen, so it follows the theme as the web's does,
// and handed to Image through the app's image loader under the name `tide`.

import PolymorphTokens
import PolymorphUI
import SwiftUI

#if canImport(UIKit)
  import UIKit
#endif

enum TidePicture {
  static let name = "tide"
  private static let width: CGFloat = 720
  private static let height: CGFloat = 450

  /// The loader that draws the picture for `tide` and finds no other.
  @MainActor
  static func loader(_ theme: PMTheme, dark: Bool) -> PMImageLoader {
    #if canImport(UIKit)
      let image = draw(theme, dark: dark)
      return PMImageLoader { src in src == name ? Image(uiImage: image) : nil }
    #else
      return PMImageLoader { _ in nil }
    #endif
  }

  #if canImport(UIKit)
    private static func draw(_ theme: PMTheme, dark: Bool) -> UIImage {
      let traits = UITraitCollection(userInterfaceStyle: dark ? .dark : .light)
      let colors = theme.colors
      func paint(_ value: UIColor) -> CGColor { value.resolvedColor(with: traits).cgColor }
      let sky = paint(colors.bgSubtle.uiColor)
      let deep = paint(colors.accentBg.uiColor)
      let mid = paint(colors.accentSubtleActive.uiColor)
      let shallow = paint(colors.accentSubtle.uiColor)
      let line = paint(colors.textPrimary.uiColor)
      let grid = paint(colors.borderDefault.uiColor)

      let format = UIGraphicsImageRendererFormat()
      format.scale = 2
      return UIGraphicsImageRenderer(size: CGSize(width: width, height: height), format: format).image {
        drawing in
        let context = drawing.cgContext
        context.setFillColor(sky)
        context.fill(CGRect(x: 0, y: 0, width: width, height: height))

        context.setStrokeColor(grid)
        context.setLineWidth(1)
        for y in [90.0, 170, 250] {
          context.move(to: CGPoint(x: 40, y: y))
          context.addLine(to: CGPoint(x: width - 40, y: y))
        }
        context.strokePath()

        for (level, swell, shift, colour) in [
          (300.0, 20.0, 0.0, shallow), (360, 17, 140, mid), (415, 14, 300, deep),
        ] {
          context.setFillColor(colour)
          context.addPath(band(level: level, swell: swell, shift: shift))
          context.fillPath()
        }

        let readings = (0..<13).map { index in
          let i = Double(index)
          return CGPoint(x: 60 + i * 50, y: 220 - sin(i / 1.9) * 80 - i * 6)
        }
        context.setStrokeColor(line)
        context.setLineWidth(4)
        context.setLineCap(.round)
        context.setLineJoin(.round)
        context.addLines(between: readings)
        context.strokePath()

        context.setLineWidth(3)
        for point in readings {
          let dot = CGRect(x: point.x - 5, y: point.y - 5, width: 10, height: 10)
          context.setFillColor(sky)
          context.fillEllipse(in: dot)
          context.strokeEllipse(in: dot)
        }

        let marked = readings[9]
        context.setStrokeColor(deep)
        context.setLineWidth(2)
        context.setLineDash(phase: 0, lengths: [6, 8])
        context.move(to: marked)
        context.addLine(to: CGPoint(x: marked.x, y: height))
        context.strokePath()
        context.setLineDash(phase: 0, lengths: [])
        context.setFillColor(deep)
        context.fillEllipse(in: CGRect(x: marked.x - 11, y: marked.y - 11, width: 22, height: 22))
      }
    }

    /// A wave across the picture at a height, as a closed path down to the foot.
    private static func band(level: Double, swell: Double, shift: Double) -> CGPath {
      let path = CGMutablePath()
      path.move(to: CGPoint(x: 0, y: height))
      var x = 0.0
      while x <= width {
        let y = level + sin((x + shift) / 86) * swell + sin((x + shift * 2) / 37) * swell * 0.3
        path.addLine(to: CGPoint(x: x, y: y))
        x += 24
      }
      path.addLine(to: CGPoint(x: width, y: height))
      path.closeSubpath()
      return path
    }
  #endif
}
