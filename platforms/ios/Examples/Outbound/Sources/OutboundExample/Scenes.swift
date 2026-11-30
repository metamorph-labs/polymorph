// The stays' pictures: one illustration for each scene of a stay, an image set
// `<stayId>-<index>` in the app's asset catalog, listed with its words in
// `pictures.json`. A picture reaches Image, Carousel and Lightbox by its name,
// which the root's `PMImageLoader.assets()` draws. Nothing is downloaded.

import Foundation
import PolymorphUI

struct SceneLibrary: Sendable {
  /// One picture as Image and Lightbox take it.
  struct Picture: Hashable, Sendable {
    /// The image set's name.
    var src: String
    /// What the picture shows, for someone who cannot see it.
    var alt: String
    /// The scene's one word: "courtyard".
    var subject: String
  }

  /// `pictures.json`.
  private struct Index: Decodable {
    struct Entry: Decodable {
      var stayId: String
      var index: Int
      var subject, alt: String
    }
    var pictures: [Entry]
  }

  /// Each stay's pictures, in the scenes' order.
  private let files: [String: [Picture]]

  /// Reads the list and keeps each picture `holds` says the app has, so a
  /// screen never draws a broken frame.
  init(index: Data, holds: (String) -> Bool) {
    let entries = (try? JSONDecoder().decode(Index.self, from: index))?.pictures ?? []
    var files: [String: [Picture]] = [:]
    for entry in entries.sorted(by: { $0.index < $1.index }) {
      let name = "\(entry.stayId)-\(entry.index)"
      guard holds(name) else { continue }
      files[entry.stayId, default: []].append(
        Picture(src: name, alt: entry.alt, subject: entry.subject))
    }
    self.files = files
  }

  /// The pictures a bundle's asset catalog holds.
  @MainActor
  init(bundle: Bundle) {
    let index = bundle.url(forResource: "pictures", withExtension: "json")
      .flatMap { try? Data(contentsOf: $0) }
    let catalog = PMImageLoader.assets(in: bundle)
    self.init(index: index ?? Data()) { catalog.image($0) != nil }
  }

  func pictures(of stay: Stay) -> [Picture] {
    files[stay.id] ?? []
  }

  /// The first picture of the first stay, which opens the sign-in card.
  func lead(of stays: [Stay]) -> String {
    stays.first.flatMap { pictures(of: $0).first?.src } ?? ""
  }
}
