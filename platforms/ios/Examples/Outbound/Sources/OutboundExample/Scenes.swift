// The stays' pictures. `data.json` holds no photograph: each stay names its
// scenes, a subject and three colours, and the app draws each as a picture, a
// sky, a sun and two bands of ground, into a PNG file in its caches. Image
// loads a picture from a URL, so a scene reaches it as that file's URL.
// Nothing is downloaded.

import CoreGraphics
import Foundation
import ImageIO
import UniformTypeIdentifiers

struct SceneLibrary: Sendable {
  /// Each stay's pictures, as file URLs in text, in the scenes' order.
  private let files: [String: [String]]

  /// Draws every stay's scenes into `directory`.
  init(stays: [Stay], directory: URL) {
    try? FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
    var files: [String: [String]] = [:]
    for stay in stays {
      files[stay.id] = stay.scenes.enumerated().compactMap { index, scene in
        let file = directory.appendingPathComponent("\(stay.id)-\(index).png")
        guard let image = Self.draw(scene), Self.write(image, to: file) else { return nil }
        return file.absoluteString
      }
    }
    self.files = files
  }

  /// The app's own directory for the pictures.
  static var caches: URL {
    let base =
      FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask).first
      ?? FileManager.default.temporaryDirectory
    return base.appendingPathComponent("OutboundScenes", isDirectory: true)
  }

  func pictures(of stay: Stay) -> [String] {
    files[stay.id] ?? []
  }

  /// The first picture of the first stay, which opens the sign-in card.
  func lead(of stays: [Stay]) -> String {
    stays.first.flatMap { pictures(of: $0).first } ?? ""
  }

  /// What a scene's picture is named: "The Tile House: courtyard".
  static func alt(_ scene: Stay.Scene, of stay: Stay) -> String {
    "\(stay.name): \(scene.subject)"
  }

  // MARK: Drawing

  static let size = CGSize(width: 900, height: 600)

  /// `#RRGGBB` as a colour; anything else is mid grey.
  static func colour(_ hex: String) -> CGColor {
    let digits = hex.hasPrefix("#") ? String(hex.dropFirst()) : hex
    guard digits.count == 6, let value = UInt32(digits, radix: 16) else {
      return CGColor(red: 0.5, green: 0.5, blue: 0.5, alpha: 1)
    }
    return CGColor(
      red: CGFloat((value >> 16) & 0xFF) / 255, green: CGFloat((value >> 8) & 0xFF) / 255,
      blue: CGFloat(value & 0xFF) / 255, alpha: 1)
  }

  /// A number from 0 to 1 that a subject always gives, so a scene's picture
  /// is the same at every launch.
  static func seed(_ subject: String, _ salt: UInt32) -> CGFloat {
    var hash: UInt32 = 2_166_136_261 &+ salt
    for byte in subject.utf8 { hash = (hash ^ UInt32(byte)) &* 16_777_619 }
    return CGFloat(hash % 1000) / 1000
  }

  static func draw(_ scene: Stay.Scene) -> CGImage? {
    let width = Int(size.width)
    let height = Int(size.height)
    guard scene.colours.count >= 3,
      let context = CGContext(
        data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: 0,
        space: CGColorSpaceCreateDeviceRGB(),
        bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)
    else { return nil }
    let sky = colour(scene.colours[0])
    let light = colour(scene.colours[1])
    let ground = colour(scene.colours[2])

    // The sky: the first colour at the top into the second at the horizon.
    if let gradient = CGGradient(
      colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: [light, sky] as CFArray,
      locations: [0, 1])
    {
      context.drawLinearGradient(
        gradient, start: CGPoint(x: 0, y: size.height * 0.3), end: CGPoint(x: 0, y: size.height),
        options: [.drawsBeforeStartLocation, .drawsAfterEndLocation])
    }

    // The sun, where the subject puts it.
    let sun = CGPoint(
      x: size.width * (0.2 + 0.6 * seed(scene.subject, 1)),
      y: size.height * (0.58 + 0.2 * seed(scene.subject, 2)))
    let radius = size.height * (0.08 + 0.06 * seed(scene.subject, 3))
    context.setFillColor(light.copy(alpha: 0.9) ?? light)
    context.fillEllipse(
      in: CGRect(x: sun.x - radius, y: sun.y - radius, width: radius * 2, height: radius * 2))

    // Two bands of ground: a far ridge in the third colour, washed, and a near one, solid.
    for (band, alpha) in [(0, 0.55), (1, 1.0)] {
      let base = size.height * (band == 0 ? 0.42 : 0.26)
      let swing = size.height * 0.12
      let path = CGMutablePath()
      path.move(to: CGPoint(x: 0, y: 0))
      path.addLine(to: CGPoint(x: 0, y: base))
      let steps = 6
      for step in 1...steps {
        let x = size.width * CGFloat(step) / CGFloat(steps)
        let lift = seed(scene.subject, UInt32(10 * (band + 1) + step)) - 0.5
        let previous = size.width * (CGFloat(step) - 0.5) / CGFloat(steps)
        path.addQuadCurve(
          to: CGPoint(x: x, y: base + swing * lift),
          control: CGPoint(x: previous, y: base + swing * (lift + 0.6)))
      }
      path.addLine(to: CGPoint(x: size.width, y: 0))
      path.closeSubpath()
      context.addPath(path)
      context.setFillColor(ground.copy(alpha: alpha) ?? ground)
      context.fillPath()
    }
    return context.makeImage()
  }

  static func write(_ image: CGImage, to file: URL) -> Bool {
    guard
      let destination = CGImageDestinationCreateWithURL(
        file as CFURL, UTType.png.identifier as CFString, 1, nil)
    else { return false }
    CGImageDestinationAddImage(destination, image, nil)
    return CGImageDestinationFinalize(destination)
  }
}
