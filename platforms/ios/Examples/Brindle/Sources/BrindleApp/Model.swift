// The wiki's records, as the web app's `data/types.ts` declares them. The
// same types read the bundled seed and the session file: the seed writes a
// moment as minutes from the start of today and a day as days from today,
// which `Clock` resolves while decoding, and the session file writes a moment
// as ISO 8601 text and a day as its ISO text.

import Foundation
import PolymorphUI

/// Someone who works at Marlow Transit.
struct Person: Codable, Hashable, Identifiable, Sendable {
  var id: String
  var name: String
  var role: String
  var team: String
  var place: String
  var bio: String
  var joined: Day

  var firstName: String { String(name.split(separator: " ").first ?? Substring(name)) }
}

/// A set of pages with one subject and one tree.
struct Space: Codable, Hashable, Identifiable, Sendable {
  var id: String
  var name: String
  var summary: String
  /// An icon role's name.
  var icon: String

  var role: PMIconRole { PMIconRole(rawValue: icon) ?? .folder }
}

/// Something a page cites: another page, or a document the wiki does not hold.
struct Source: Codable, Hashable, Identifiable, Sendable {
  var id: String
  var title: String
  /// Where the source is kept, in a few words: "Finance drive".
  var origin: String
  /// The passage the page rests on.
  var snippet: String
  /// The address of the source when it is a page of the wiki: `/pages/<id>`.
  var href: String?
}

/// A page as it was published once.
struct Version: Codable, Hashable, Sendable {
  /// Counted from 1.
  var number: Int
  var by: String
  var at: Date
  /// What the author said they changed.
  var note: String
  var title: String
  var body: Doc
}

struct Page: Codable, Hashable, Identifiable, Sendable {
  var id: String
  var spaceId: String
  /// The page it sits under, or `nil` at the top of its space.
  var parentId: String?
  /// Its place among the pages with the same parent, lowest first.
  var order: Int
  var title: String
  var body: Doc
  var sources: [Source]
  /// Every published version, oldest first. The last one is what the page shows.
  var versions: [Version]
  var createdBy: String
  var createdAt: Date
  var updatedBy: String
  var updatedAt: Date
  /// When someone last said the page is still right.
  var reviewedAt: Date
  /// When it was moved to the archive, or `nil` while it is live.
  var archivedAt: Date?
  /// Seeded on one page: its first load in a launch fails.
  var flaky: Bool?

  var isLive: Bool { archivedAt == nil }
  var latest: Int { versions.last?.number ?? 1 }
}

struct Comment: Codable, Hashable, Identifiable, Sendable {
  var id: String
  var by: String
  var at: Date
  var body: Doc
  var edited: Bool
}

/// A conversation about some words of a page. Its id is the annotation's id in the page's body.
struct Thread: Codable, Hashable, Identifiable, Sendable {
  var id: String
  var pageId: String
  /// The words it was started on, kept so the thread still reads when the words are gone.
  var quote: String
  var resolvedBy: String?
  var resolvedAt: Date?
  var comments: [Comment]

  var isOpen: Bool { resolvedAt == nil }
}

struct Template: Codable, Hashable, Identifiable, Sendable {
  var id: String
  var name: String
  var summary: String
  var icon: String
  /// The headings it starts a page with.
  var outline: [String]
  var title: String
  var body: Doc

  var role: PMIconRole { PMIconRole(rawValue: icon) ?? .document }
}

/// A page being written that is not published yet. The person writes it in
/// the app's markup (`Markup`), so the draft keeps that text.
struct Draft: Codable, Hashable, Sendable {
  var title: String
  var text: String
  var sources: [Source]
  var savedAt: Date
  /// Where a page that does not exist yet will go.
  var spaceId: String?
  var parentId: String?

  init(
    title: String, text: String, sources: [Source], savedAt: Date, spaceId: String? = nil,
    parentId: String? = nil
  ) {
    self.title = title
    self.text = text
    self.sources = sources
    self.savedAt = savedAt
    self.spaceId = spaceId
    self.parentId = parentId
  }

  private enum Keys: String, CodingKey {
    case title, text, body, sources, savedAt, spaceId, parentId
  }

  /// The seed writes a draft's words as a document, and the session as text.
  init(from decoder: Decoder) throws {
    let held = try decoder.container(keyedBy: Keys.self)
    title = try held.decode(String.self, forKey: .title)
    sources = try held.decode([Source].self, forKey: .sources)
    savedAt = try held.decode(Date.self, forKey: .savedAt)
    spaceId = try held.decodeIfPresent(String.self, forKey: .spaceId)
    parentId = try held.decodeIfPresent(String.self, forKey: .parentId)
    if let text = try held.decodeIfPresent(String.self, forKey: .text) {
      self.text = text
    } else {
      let body = try held.decode(Doc.self, forKey: .body)
      text = Markup.write(body, sources: sources)
    }
  }

  func encode(to encoder: Encoder) throws {
    var held = encoder.container(keyedBy: Keys.self)
    try held.encode(title, forKey: .title)
    try held.encode(text, forKey: .text)
    try held.encode(sources, forKey: .sources)
    try held.encode(savedAt, forKey: .savedAt)
    try held.encodeIfPresent(spaceId, forKey: .spaceId)
    try held.encodeIfPresent(parentId, forKey: .parentId)
  }
}

enum StartPage: String, Codable, CaseIterable, Sendable {
  case home, activity, space
}

struct Preferences: Codable, Hashable, Sendable {
  /// `system` leaves the density to the theme; else `compact`, `standard` or `comfortable`.
  var density = "system"
  /// `md` or `sm`: the size of a page's words.
  var textSize = "md"
  var showContents = true
  var showResolved = false
  var toolbar = "fixed"
  var startPage: StartPage = .home
  var homeSpace = "handbook"
  var followOnEdit = true
  var followOnComment = true
  var notifyMentions = true
  var weeklyDigest = false
  var reviewMonths = 12
}

/// What belongs to one account.
struct Account: Codable, Hashable, Sendable {
  var personId: String
  var starred: [String]
  var following: [String]
  /// By page id, or `new` for a page that does not exist yet.
  var drafts: [String: Draft]
  var recentSearches: [String]
  var preferences: Preferences

  static func empty(_ personId: String) -> Account {
    Account(
      personId: personId, starred: [], following: [], drafts: [:], recentSearches: [],
      preferences: Preferences())
  }
}

/// The seeded wiki.
struct Seed: Codable, Sendable {
  var people: [Person]
  var spaces: [Space]
  var pages: [Page]
  var threads: [Thread]
  var templates: [Template]
  var accounts: [Account]
  /// The accounts the sign-in screen offers.
  var accountIds: [String]

  /// Reads the bundled seed against `clock`'s today.
  static func decode(_ data: Data, clock: Clock) throws -> Seed {
    try clock.decoder().decode(Seed.self, from: data)
  }
}

/// A calendar day, kept as its ISO text ("2026-12-09"), which sorts as the
/// days do. The seed writes it as days from today.
struct Day: Codable, Hashable, Comparable, Sendable {
  var iso: String

  init(_ iso: String) {
    self.iso = iso
  }

  init(from decoder: Decoder) throws {
    let value = try decoder.singleValueContainer()
    if let offset = try? value.decode(Int.self) {
      guard let clock = decoder.userInfo[Clock.key] as? Clock else {
        throw DecodingError.dataCorruptedError(
          in: value, debugDescription: "A day offset needs the clock to resolve it.")
      }
      iso = clock.day(offset).iso
    } else {
      iso = try value.decode(String.self)
    }
  }

  func encode(to encoder: Encoder) throws {
    var value = encoder.singleValueContainer()
    try value.encode(iso)
  }

  static func < (lhs: Day, rhs: Day) -> Bool { lhs.iso < rhs.iso }
}
