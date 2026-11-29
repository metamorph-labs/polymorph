// The stays' pictures: one illustration for each scene of a stay, bundled
// with the app as `<stayId>-<index>.webp` and listed with its alt text in
// `pictures.json`. Image loads a picture from a URL, so each reaches it as
// its file's URL: an asset catalog's picture has a name and no URL, so the
// files are in the bundle and not in a catalog. Nothing is downloaded.

import Foundation

struct SceneLibrary: Sendable {
  /// One picture as Image and Lightbox take it.
  struct Picture: Hashable, Sendable {
    /// The file's URL, as text.
    var src: String
    /// What the picture shows, for someone who cannot see it.
    var alt: String
    /// The scene's one word: "courtyard".
    var subject: String
  }

  /// `pictures.json`, as the illustrations' generator writes it.
  private struct Index: Decodable {
    struct Entry: Decodable {
      var stayId: String
      var index: Int
      var subject, alt, webp: String
    }
    var pictures: [Entry]
  }

  /// Each stay's pictures, in the scenes' order.
  private let files: [String: [Picture]]

  /// Reads the list and finds each file with `locate`. A picture whose file
  /// is missing is left out, so a screen never draws a broken frame.
  init(index: Data, locate: (String) -> URL?) {
    let entries = (try? JSONDecoder().decode(Index.self, from: index))?.pictures ?? []
    var files: [String: [Picture]] = [:]
    for entry in entries.sorted(by: { $0.index < $1.index }) {
      guard let file = locate(entry.webp) else { continue }
      files[entry.stayId, default: []].append(
        Picture(src: file.absoluteString, alt: entry.alt, subject: entry.subject))
    }
    self.files = files
  }

  /// The pictures a bundle holds.
  init(bundle: Bundle) {
    let index = bundle.url(forResource: "pictures", withExtension: "json")
      .flatMap { try? Data(contentsOf: $0) }
    self.init(index: index ?? Data()) { name in
      bundle.url(forResource: name, withExtension: nil)
        ?? bundle.url(forResource: name, withExtension: nil, subdirectory: "art")
    }
  }

  func pictures(of stay: Stay) -> [Picture] {
    files[stay.id] ?? []
  }

  /// The first picture of the first stay, which opens the sign-in card.
  func lead(of stays: [Stay]) -> String {
    stays.first.flatMap { pictures(of: $0).first?.src } ?? ""
  }
}
