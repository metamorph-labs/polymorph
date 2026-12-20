// What Fernlight holds: the team, the photo library, the show, and each
// account's preferences. The types and their fields are the web app's
// (`apps/fernlight/src/data/types.ts`); an instant is a `Date`.

import Foundation
import PolymorphUI

struct Person: Codable, Hashable, Identifiable, Sendable {
  var id: String
  var name: String
  var role: String
  var bio: String
  var joined: Date

  var firstName: String { name.split(separator: " ").first.map(String.init) ?? name }
}

/// Where a picture's bytes are.
enum Source: Codable, Hashable, Sendable {
  /// A seeded drawing: an image set of the asset catalog.
  case art(String)
  /// A file kept on this phone, by its id in the app's folder of added files.
  case blob(String)
  /// A file the library lists and no longer has.
  case missing

  private enum Keys: String, CodingKey { case kind, key, id }

  init(from decoder: Decoder) throws {
    let box = try decoder.container(keyedBy: Keys.self)
    switch try box.decode(String.self, forKey: .kind) {
    case "art": self = .art(try box.decode(String.self, forKey: .key))
    case "blob": self = .blob(try box.decode(String.self, forKey: .id))
    default: self = .missing
    }
  }

  func encode(to encoder: Encoder) throws {
    var box = encoder.container(keyedBy: Keys.self)
    switch self {
    case .art(let key):
      try box.encode("art", forKey: .kind)
      try box.encode(key, forKey: .key)
    case .blob(let id):
      try box.encode("blob", forKey: .kind)
      try box.encode(id, forKey: .id)
    case .missing:
      try box.encode("missing", forKey: .kind)
    }
  }
}

struct Version: Codable, Hashable, Identifiable, Sendable {
  var id: String
  var source: Source
  var width: Int
  var height: Int
  var bytes: Int
  /// The file's media type, such as `image/png`.
  var type: String
  /// Five colours, as hex, from the picture.
  var palette: [String]
  var at: Date
  var by: String
  /// What made this version: "Original", "Cropped to 16:9".
  var note: String
}

struct Picture: Codable, Hashable, Identifiable, Sendable {
  var id: String
  var name: String
  var alt: String
  var albumId: String?
  var tags: [String]
  var starred: Bool
  var addedBy: String
  var addedAt: Date
  var takenAt: Date
  /// When the picture was moved to Recently deleted, or nil.
  var deletedAt: Date?
  /// Oldest first. The last is the picture as it is now.
  var versions: [Version]

  var current: Version { versions[versions.count - 1] }
  var isDeleted: Bool { deletedAt != nil }
  var isLost: Bool { current.source == .missing }
}

struct Album: Codable, Hashable, Identifiable, Sendable {
  var id: String
  var name: String
  var description: String
  /// The album's accent, as hex.
  var accent: String
  var coverId: String?
  var createdBy: String
  var createdAt: Date
}

enum EpisodeState: String, Codable, CaseIterable, Hashable, Sendable {
  case draft, scheduled, published
}

struct Chapter: Codable, Hashable, Identifiable, Sendable {
  var id: String
  var title: String
  /// Seconds from the start of the episode.
  var start: Double
  /// Seconds.
  var duration: Double
}

struct Line: Codable, Hashable, Identifiable, Sendable {
  var id: String
  var speaker: String
  var start: Double
  var end: Double
  var text: String
}

/// Where a recording's sound is.
enum Sound: Codable, Hashable, Sendable {
  /// Synthesised on the phone from a seed.
  case synth(seed: UInt32, seconds: Double)
  /// A recording kept on this phone, by its id in the app's folder of added files.
  case blob(id: String, seconds: Double, bytes: Int)

  var seconds: Double {
    switch self {
    case .synth(_, let seconds), .blob(_, let seconds, _): seconds
    }
  }

  private enum Keys: String, CodingKey { case kind, seed, seconds, id, bytes }

  init(from decoder: Decoder) throws {
    let box = try decoder.container(keyedBy: Keys.self)
    let seconds = try box.decode(Double.self, forKey: .seconds)
    if try box.decode(String.self, forKey: .kind) == "synth" {
      self = .synth(seed: try box.decode(UInt32.self, forKey: .seed), seconds: seconds)
    } else {
      self = .blob(
        id: try box.decode(String.self, forKey: .id), seconds: seconds,
        bytes: try box.decodeIfPresent(Int.self, forKey: .bytes) ?? 0)
    }
  }

  func encode(to encoder: Encoder) throws {
    var box = encoder.container(keyedBy: Keys.self)
    switch self {
    case .synth(let seed, let seconds):
      try box.encode("synth", forKey: .kind)
      try box.encode(seed, forKey: .seed)
      try box.encode(seconds, forKey: .seconds)
    case .blob(let id, let seconds, let bytes):
      try box.encode("blob", forKey: .kind)
      try box.encode(id, forKey: .id)
      try box.encode(seconds, forKey: .seconds)
      try box.encode(bytes, forKey: .bytes)
    }
  }
}

/// The part of a take's sound it keeps, in seconds.
struct Trim: Codable, Hashable, Sendable {
  var start: Double
  var end: Double
}

struct Take: Codable, Hashable, Identifiable, Sendable {
  var id: String
  var name: String
  var by: String
  var at: Date
  var sound: Sound
  /// The part of the sound the take keeps, or nil for all of it.
  var trim: Trim?

  /// How long the take plays for: its trimmed part, or all of it.
  var seconds: Double {
    guard let trim else { return sound.seconds }
    return max(0, trim.end - trim.start)
  }
}

struct Attachment: Codable, Hashable, Identifiable, Sendable {
  var id: String
  var name: String
  var bytes: Int
}

enum ChecklistStep: String, Codable, CaseIterable, Hashable, Sendable {
  case script, recorded, edited, notes, cover, approved
}

struct Episode: Codable, Hashable, Identifiable, Sendable {
  var id: String
  var number: Int
  var title: String
  var summary: String
  var state: EpisodeState
  /// When a scheduled episode goes out.
  var publishAt: Date?
  var publishedAt: Date?
  var hostId: String
  var guests: [String]
  var coverId: String?
  /// The episode's sound: the id of one of its takes, or nil.
  var audioTakeId: String?
  var chapters: [Chapter]
  /// The show notes, as the rich-text document the web stores.
  var notes: PMJSONValue
  var transcript: [Line]
  var takes: [Take]
  var files: [Attachment]
  var done: [ChecklistStep]
  var updatedAt: Date
  /// How many times the episode was played, for a published one.
  var plays: Int

  /// The take the episode plays, or nil when it has chosen none.
  var audio: Take? { takes.first { $0.id == audioTakeId } }
  /// The episode's length in seconds. An episode with no audio has none.
  var seconds: Double { audio?.seconds ?? 0 }
}

enum Ratio: String, Codable, CaseIterable, Hashable, Sendable {
  case free
  case square = "1:1"
  case classic = "4:3"
  case film = "3:2"
  case wide = "16:9"
  case portrait = "4:5"

  /// Width over height, or nil for the picture's own shape.
  var value: Double? {
    switch self {
    case .free: nil
    case .square: 1
    case .classic: 4.0 / 3
    case .film: 3.0 / 2
    case .wide: 16.0 / 9
    case .portrait: 4.0 / 5
    }
  }
}

struct Preferences: Codable, Hashable, Sendable {
  /// `system`, `compact`, `standard` or `comfortable`.
  var density: String
  /// The crop the editor opens with.
  var ratio: Ratio
  /// The longest edge of an edited picture, in pixels.
  var exportSize: Int
  /// The largest file the library takes, in megabytes.
  var maxMegabytes: Int
  /// Pictures on one page of the library.
  var pageSize: Int
  /// Whether the transcript keeps the line being spoken in view.
  var follow: Bool
  /// Whether moving pictures to Recently deleted asks first.
  var confirmDelete: Bool
}

struct Account: Codable, Hashable, Sendable {
  var personId: String
  var preferences: Preferences
}

enum Verb: String, Codable, Hashable, Sendable {
  case added, edited, deleted, restored, starred, moved, album, published, scheduled, drafted
  case recorded, episode
}

struct Activity: Codable, Hashable, Identifiable, Sendable {
  var id: String
  var at: Date
  var by: String
  var verb: Verb
  /// What the act was on, in words: a picture's or an episode's name, or a count.
  var subject: String
  /// Where the subject is, as the web's address, when it still has one.
  var href: String?
}

struct ShowInfo: Codable, Hashable, Sendable {
  var name: String
  var tagline: String
}

/// The studio a first launch finds, read from the bundled `data.json`.
struct Seed: Codable, Sendable {
  var show: ShowInfo
  var defaultAccent: String
  var lostPicture: String
  var flakyEpisode: String
  var preferences: Preferences
  var people: [Person]
  var pictures: [Picture]
  var albums: [Album]
  var episodes: [Episode]
  var accounts: [Account]
  var activity: [Activity]

  /// The seed with every offset resolved against `now`: a `…Ago` number is
  /// minutes before it, and `joinedDaysAgo` days before it.
  static func decode(_ data: Data, now: Date) throws -> Seed {
    let raw = try JSONSerialization.jsonObject(with: data)
    let resolved = resolve(raw, now: now)
    let json = try JSONSerialization.data(withJSONObject: resolved)
    return try JSONDecoder().decode(Seed.self, from: json)
  }

  private static func resolve(_ value: Any, now: Date) -> Any {
    if let list = value as? [Any] { return list.map { resolve($0, now: now) } }
    guard let object = value as? [String: Any] else { return value }
    var out: [String: Any] = [:]
    for (key, item) in object {
      if key == "joinedDaysAgo", let days = item as? Double {
        out["joined"] = now.addingTimeInterval(-days * 86_400).timeIntervalSinceReferenceDate
      } else if key.hasSuffix("Ago") {
        let name = String(key.dropLast(3))
        if let minutes = item as? Double {
          out[name] = now.addingTimeInterval(-minutes * 60).timeIntervalSinceReferenceDate
        }
      } else {
        out[key] = resolve(item, now: now)
      }
    }
    return out
  }
}
