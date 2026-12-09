// The studio's files on the phone. Pictures a person adds and edits they save
// are kept in `fernlight-added/` in Application Support, and so are takes they
// record. Seeded pictures are the asset catalog's drawings; seeded sounds are
// made from their seeds when first played and kept in the caches folder, as
// are the trimmed parts of takes and the drawings drawn as pictures for the
// editor, which opens pixels, not vectors.
//
// A picture's `src`, as Image and Lightbox take it, is the drawing's name in
// the asset catalog, or the `file:` URL of a file kept here; the loader the
// root installs reads either. A missing file is an empty `src`, which Image
// draws as failed.

import CoreGraphics
import Foundation
import ImageIO
import PolymorphUI
import SwiftUI
import UniformTypeIdentifiers

#if canImport(UIKit)
  import UIKit
#endif

struct Media: Sendable {
  /// Where added files are kept.
  let added: URL
  /// Where sounds and pictures made from seeds are kept.
  let made: URL

  static let standard: Media = {
    let manager = FileManager.default
    let support =
      (try? manager.url(
        for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true))
      ?? manager.temporaryDirectory
    let caches =
      (try? manager.url(
        for: .cachesDirectory, in: .userDomainMask, appropriateFor: nil, create: true))
      ?? manager.temporaryDirectory
    return Media(
      added: support.appendingPathComponent("fernlight-added"),
      made: caches.appendingPathComponent("fernlight-made"))
  }()

  /// A folder of its own for a test.
  static func temporary() -> Media {
    let base = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    return Media(
      added: base.appendingPathComponent("added"), made: base.appendingPathComponent("made"))
  }

  private func ensure(_ folder: URL) {
    try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
  }

  // MARK: Kept files

  func url(of id: String) -> URL { added.appendingPathComponent(id) }

  func has(_ id: String) -> Bool { FileManager.default.fileExists(atPath: url(of: id).path) }

  /// Keeps bytes under an id.
  @discardableResult
  func keep(_ data: Data, as id: String) -> Bool {
    ensure(added)
    return (try? data.write(to: url(of: id), options: .atomic)) != nil
  }

  func remove(_ id: String) {
    try? FileManager.default.removeItem(at: url(of: id))
  }

  /// Every added file removed.
  func clear() {
    try? FileManager.default.removeItem(at: added)
  }

  /// The bytes the added files take.
  var bytesKept: Int {
    let names = (try? FileManager.default.contentsOfDirectory(atPath: added.path)) ?? []
    return names.reduce(0) { sum, name in
      let size =
        (try? FileManager.default.attributesOfItem(atPath: added.appendingPathComponent(name).path)[
          .size]) as? Int
      return sum + (size ?? 0)
    }
  }

  // MARK: Pictures

  /// What Image and Lightbox are given for a version.
  func src(of version: Version) -> String {
    switch version.source {
    case .art(let key): key
    case .blob(let id): has(id) ? url(of: id).absoluteString : ""
    case .missing: ""
    }
  }

  /// The `src` of a swatch: a flat square of one colour a picture holds.
  /// The vocabulary draws no colour an app names, so a palette is shown as
  /// pictures, as the web app does.
  static func swatch(_ hex: String) -> String { "swatch:\(hex)" }

  #if canImport(UIKit)
    /// A swatch as a picture: eight by eight pixels of one colour, made from
    /// their bytes, as the palette is read from a picture's bytes.
    private static func swatchPicture(_ hex: String) -> UIImage? {
      guard let rgb = Palette.rgb(hex) else { return nil }
      let side = 8
      let pixel: [UInt8] = [UInt8(rgb.0), UInt8(rgb.1), UInt8(rgb.2), 255]
      let pixels = [[UInt8]](repeating: pixel, count: side * side).flatMap { $0 }
      guard let provider = CGDataProvider(data: Data(pixels) as CFData),
        let image = CGImage(
          width: side, height: side, bitsPerComponent: 8, bitsPerPixel: 32, bytesPerRow: side * 4,
          space: CGColorSpace(name: CGColorSpace.sRGB) ?? CGColorSpaceCreateDeviceRGB(),
          bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.premultipliedLast.rawValue),
          provider: provider, decode: nil, shouldInterpolate: false, intent: .defaultIntent)
      else { return nil }
      return UIImage(cgImage: image)
    }
  #endif

  /// The loader the root installs: a drawing by its name, a kept file by its
  /// URL, a swatch by its colour.
  static func loader() -> PMImageLoader {
    PMImageLoader { src in
      #if canImport(UIKit)
        if src.hasPrefix("swatch:"), let picture = swatchPicture(String(src.dropFirst(7))) {
          return Image(uiImage: picture)
        }
        if src.hasPrefix("file:"), let url = URL(string: src) {
          return UIImage(contentsOfFile: url.path).map { Image(uiImage: $0) }
        }
        return UIImage(named: src).map { Image(uiImage: $0) }
      #else
        return nil
      #endif
    }
  }

  /// A version as a picture file the editor opens: a kept file as it is, a
  /// drawing drawn at its size. Nil when there is no file.
  @MainActor
  func editable(_ version: Version) -> URL? {
    switch version.source {
    case .missing: return nil
    case .blob(let id): return has(id) ? url(of: id) : nil
    case .art(let key):
      ensure(made)
      let file = made.appendingPathComponent("\(key)-\(version.width)x\(version.height).png")
      if FileManager.default.fileExists(atPath: file.path) { return file }
      #if canImport(UIKit)
        guard let drawing = UIImage(named: key) else { return nil }
        let size = CGSize(width: version.width, height: version.height)
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        let picture = UIGraphicsImageRenderer(size: size, format: format).image { _ in
          drawing.draw(in: CGRect(origin: .zero, size: size))
        }
        guard let data = picture.pngData(), (try? data.write(to: file)) != nil else { return nil }
        return file
      #else
        return nil
      #endif
    }
  }

  // MARK: Sounds

  /// A take's sound as a WAV file the player loads, made when first asked
  /// for: synthesised from its seed, or a kept recording, cut to its trim.
  func sound(of take: Take) -> URL? {
    ensure(made)
    let trimmed = take.trim.map { "-\(Int($0.start))-\(Int($0.end))" } ?? ""
    switch take.sound {
    case .synth(let seed, let seconds):
      let file = made.appendingPathComponent("synth-\(seed)-\(Int(seconds))\(trimmed).wav")
      if FileManager.default.fileExists(atPath: file.path) { return file }
      var samples = Synth.render(seed: seed, seconds: seconds)
      if let trim = take.trim { samples = Synth.slice(samples, start: trim.start, end: trim.end) }
      return (try? Synth.wav(samples).write(to: file)) != nil ? file : nil
    case .blob(let id, _, _):
      guard has(id) else { return nil }
      guard let trim = take.trim else { return url(of: id) }
      let file = made.appendingPathComponent("\(id)\(trimmed).wav")
      if FileManager.default.fileExists(atPath: file.path) { return file }
      guard let data = try? Data(contentsOf: url(of: id)), let decoded = Synth.decode(data) else {
        return nil
      }
      let samples = Synth.slice(
        decoded.samples, rate: decoded.rate, start: trim.start, end: trim.end)
      return (try? Synth.wav(samples, rate: decoded.rate).write(to: file)) != nil ? file : nil
    }
  }
}

/// A picture file read on the phone: its size, its type and its palette, or why it was refused.
struct ReadPicture: Sendable {
  var width: Int
  var height: Int
  var type: String
  var palette: [String]

  enum Refusal: Error, Sendable { case type, decode }

  /// Reads bytes as a picture. Nil type means the bytes are no picture at all.
  static func read(_ data: Data) -> Result<ReadPicture, Refusal> {
    guard let source = CGImageSourceCreateWithData(data as CFData, nil),
      let kind = CGImageSourceGetType(source) as String?
    else { return .failure(.type) }
    guard let image = CGImageSourceCreateImageAtIndex(source, 0, nil) else {
      return .failure(.decode)
    }
    let type = UTType(kind)?.preferredMIMEType ?? "image/png"
    return .success(
      ReadPicture(width: image.width, height: image.height, type: type, palette: palette(of: image))
    )
  }

  /// The palette of a picture, measured from its pixels at a small size.
  static func palette(of image: CGImage) -> [String] {
    let side = 64
    let scale = Double(side) / Double(max(image.width, image.height))
    let width = max(1, Int(Double(image.width) * scale))
    let height = max(1, Int(Double(image.height) * scale))
    var pixels = [UInt8](repeating: 0, count: width * height * 4)
    let drawn = pixels.withUnsafeMutableBytes { buffer -> Bool in
      guard
        let context = CGContext(
          data: buffer.baseAddress, width: width, height: height, bitsPerComponent: 8,
          bytesPerRow: width * 4, space: CGColorSpaceCreateDeviceRGB(),
          bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)
      else { return false }
      context.draw(image, in: CGRect(x: 0, y: 0, width: width, height: height))
      return true
    }
    return drawn ? Palette.of(rgba: pixels) : []
  }
}
