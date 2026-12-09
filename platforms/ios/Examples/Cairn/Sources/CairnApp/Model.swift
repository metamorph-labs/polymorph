// The workspace's records, as the web app's `data/types.ts` declares them.
// The same types read the bundled seed and the session file: the seed writes
// a day as a whole number of days from today and a moment as minutes from the
// start of today, which `Clock` resolves while decoding, and the session file
// writes a day as its ISO text and a moment as an ISO 8601 time.

import Foundation
import PolymorphUI

/// The six places an issue can be, in the order the board draws them.
enum Status: String, Codable, CaseIterable, Hashable, Sendable {
  case backlog, todo
  case inProgress = "in-progress"
  case inReview = "in-review"
  case done, cancelled

  /// The statuses that still ask for work.
  static let open: [Status] = [.backlog, .todo, .inProgress, .inReview]

  var isOpen: Bool { Status.open.contains(self) }
  var isClosed: Bool { self == .done || self == .cancelled }
}

/// Most pressing first, which is the order a sort by priority uses.
enum Priority: String, Codable, CaseIterable, Hashable, Sendable {
  case urgent, high, medium, low, none
}

struct Person: Codable, Hashable, Identifiable, Sendable {
  var id: String
  var name: String
  var role: String
  var team: String
  var email: String
  /// Where they work from.
  var place: String
  /// One line about what they look after.
  var about: String

  var firstName: String { String(name.split(separator: " ").first ?? Substring(name)) }
}

/// One product area of a project. An area with `children` is a branch of the tree.
struct Component: Codable, Hashable, Sendable {
  var id: String
  var name: String
  var children: [Component]?
}

struct Project: Codable, Hashable, Identifiable, Sendable {
  var id: String
  /// The prefix of its issues' keys: `MOB`.
  var key: String
  var name: String
  var summary: String
  var leadId: String
  var memberIds: [String]
  var components: [Component]
  var startedOn: Day
}

struct Cycle: Codable, Hashable, Identifiable, Sendable {
  var id: String
  var number: Int
  var name: String
  /// Both days are inside the cycle.
  var start: Day
  var end: Day
}

/// One entry of an issue's history.
struct Activity: Codable, Hashable, Identifiable, Sendable {
  enum Kind: String, Codable, Sendable {
    case created, commented, changed
  }

  var id: String
  var at: Date
  var actorId: String
  var kind: Kind
  /// The field changed, for `changed`: `status`, `priority`, `assignee`, `labels`, `estimate`,
  /// `due`, `title`, `description`, `parent`, `cycle` or `component`.
  var field: String?
  /// The value before and after, as a person reads it. Empty for "none".
  var from: String?
  var to: String?
}

struct Reply: Codable, Hashable, Identifiable, Sendable {
  var id: String
  var authorId: String
  var at: Date
  /// A rich-text document (`@polymorph/engine/rich-text`).
  var body: PMJSONValue
  var edited: Bool
}

struct Comment: Codable, Hashable, Identifiable, Sendable {
  var id: String
  var authorId: String
  var at: Date
  var body: PMJSONValue
  var edited: Bool
  var replies: [Reply]
}

struct Issue: Codable, Hashable, Identifiable, Sendable {
  /// The key a person reads: `MOB-142`.
  var id: String
  var projectId: String
  var number: Int
  var title: String
  /// A rich-text document.
  var description: PMJSONValue
  var status: Status
  var priority: Priority
  var assigneeId: String?
  var reporterId: String
  var labels: [String]
  /// Points, or `nil` when nobody has estimated it.
  var estimate: Int?
  var due: Day?
  var parentId: String?
  var cycleId: String?
  var componentId: String?
  var createdAt: Date
  var updatedAt: Date
  var completedAt: Date?
  var activity: [Activity]
  var comments: [Comment]
  /// The issue whose first load fails, so the failed state can be seen.
  var flaky: Bool
}

enum DueFilter: String, Codable, CaseIterable, Sendable {
  case overdue, week, none
}

/// What the issue list is narrowed by. `nil` and the empty text narrow nothing.
struct Filters: Codable, Hashable, Sendable {
  var query = ""
  var projectId: String?
  /// A status's raw value, or `open` for every status that still asks for work.
  var status: String?
  var priority: Priority?
  /// A person's id, `me`, `unassigned`, or `nil` for anyone.
  var assigneeId: String?
  var label: String?
  var cycleId: String?
  var due: DueFilter?

  static let none = Filters()

  /// How many filters narrow the list. The search text counts as one.
  var count: Int {
    (query.trimmingCharacters(in: .whitespaces).isEmpty ? 0 : 1)
      + [projectId, status, priority?.rawValue, assigneeId, label, cycleId, due?.rawValue]
      .compactMap { $0 }.count
  }

  var isFiltered: Bool { count > 0 }
}

enum SortKey: String, Codable, CaseIterable, Sendable {
  case id, title, status, priority, assignee, estimate, due, updated
}

struct Sort: Codable, Hashable, Sendable {
  enum Direction: String, Codable, Sendable { case asc, desc }

  var key: SortKey
  var direction: Direction

  /// What changed last, first.
  static let standard = Sort(key: .updated, direction: .desc)
}

/// A saved filter, with a name.
struct SavedView: Codable, Hashable, Identifiable, Sendable {
  var id: String
  var name: String
  var filters: Filters
  var sort: Sort
}

struct Notice: Codable, Hashable, Identifiable, Sendable {
  enum Kind: String, Codable, CaseIterable, Sendable {
    case assigned, mentioned, commented, status
  }

  var id: String
  /// Whose inbox it is in.
  var personId: String
  var at: Date
  var kind: Kind
  var issueId: String
  var actorId: String
  /// What happened, after the actor's name: "assigned this to you".
  var summary: String
  var read: Bool
}

/// The seeded workspace.
struct Seed: Codable, Sendable {
  var people: [Person]
  /// The accounts the sign-in screen offers.
  var accountIds: [String]
  var projects: [Project]
  var cycles: [Cycle]
  var issues: [Issue]
  var views: [SavedView]
  var notifications: [Notice]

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
