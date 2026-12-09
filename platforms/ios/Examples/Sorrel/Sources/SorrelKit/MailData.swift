// The mailbox's records, as the web app's `src/data/types.ts` names them, and
// the seed the app starts from. `Resources/data.json` holds the seed of each
// stand-in account with every instant as whole minutes from the moment the
// app reads it, and the out-of-office days as whole days from today, so the
// mail is always as fresh as the launch. The stored mailbox holds the same
// records with their instants as dates.

import Foundation
import PolymorphUI

/// The two addresses one person reads in one mailbox.
public enum AccountId: String, Codable, CaseIterable, Hashable, Sendable {
  case work, personal
}

public struct Account: Codable, Hashable, Sendable {
  public var id: AccountId
  /// The word the product uses for the address: "Work".
  public var label: String
  public var email: String
}

/// A stand-in account the sign-in screen offers.
public struct Persona: Codable, Hashable, Sendable, Identifiable {
  public var id: String
  public var name: String
  public var role: String
  public var accounts: [String: Account]

  public func account(_ id: AccountId) -> Account {
    accounts[id.rawValue] ?? Account(id: id, label: id.rawValue, email: "")
  }
}

/// Where a conversation rests. Sent, drafts, starred, snoozed and scheduled are views, not places.
public enum Place: String, Codable, CaseIterable, Hashable, Sendable {
  case inbox, archive, trash
}

/// A badge tone a label wears.
public enum LabelTone: String, Codable, CaseIterable, Hashable, Sendable {
  case neutral, accent, info, success, warning, danger

  var badge: PMBadgeTone {
    switch self {
    case .neutral: .neutral
    case .accent: .accent
    case .info: .info
    case .success: .success
    case .warning: .warning
    case .danger: .danger
    }
  }
}

public struct MailLabel: Codable, Hashable, Sendable, Identifiable {
  public var id: String
  public var name: String
  public var tone: LabelTone
}

/// Someone a message is from or to. The address identifies them.
public struct Party: Codable, Hashable, Sendable {
  public var name: String
  public var email: String
}

public enum AttachmentKind: String, Codable, CaseIterable, Hashable, Sendable {
  case picture, pdf, sheet, document, archive, calendar
}

public struct Attachment: Codable, Hashable, Sendable, Identifiable {
  public var id: String
  public var name: String
  public var kind: AttachmentKind
  /// Bytes.
  public var size: Double
  /// For a picture: its drawing in the asset catalog.
  public var art: String?
  /// For a picture: what it shows.
  public var alt: String?
}

/// `received` came from someone else, `sent` left the outbox, `sending` waits out the undo
/// window and `scheduled` waits for `sendAt`.
public enum MessageState: String, Codable, Hashable, Sendable {
  case received, sent, sending, scheduled
}

/// The message a message answers, quoted under its body.
public struct Quote: Codable, Hashable, Sendable {
  public var from: Party
  public var at: Date
  public var body: PMJSONValue
}

public struct Message: Codable, Hashable, Sendable, Identifiable {
  public var id: String
  public var from: Party
  public var to: [Party]
  public var cc: [Party]
  /// When it was sent or received. For `scheduled`, when it was written.
  public var at: Date
  /// A rich-text document (`polymorph-rich-text/1`).
  public var body: PMJSONValue
  public var quoted: Quote?
  public var attachments: [Attachment]
  public var read: Bool
  public var state: MessageState
  /// For `scheduled`: when it leaves.
  public var sendAt: Date?
}

public struct Conversation: Codable, Hashable, Sendable, Identifiable {
  public var id: String
  public var account: AccountId
  public var subject: String
  public var messages: [Message]
  public var labels: [String]
  public var starred: Bool
  public var place: Place
  /// While it is in the future the conversation is out of the inbox.
  public var snoozedUntil: Date?
  /// It came back from a snooze and has not been opened since.
  public var returned: Bool?
  /// The seeded conversation whose messages fail to load until the person tries again.
  public var fails: Bool?
}

public enum DraftMode: String, Codable, Hashable, Sendable {
  case new, reply, replyAll, forward
}

public struct Draft: Codable, Hashable, Sendable, Identifiable {
  public var id: String
  public var mode: DraftMode
  /// The conversation a reply or a forward belongs to.
  public var conversationId: String?
  /// The message it answers or forwards.
  public var messageId: String?
  public var account: AccountId
  public var to: [Party]
  public var cc: [Party]
  public var subject: String
  public var body: PMJSONValue
  public var attachments: [Attachment]
  public var savedAt: Date
}

public enum ContactKind: String, Codable, CaseIterable, Hashable, Sendable {
  case work, personal
}

public struct Contact: Codable, Hashable, Sendable, Identifiable {
  public var id: String
  public var name: String
  public var email: String
  public var company: String
  public var role: String
  public var phone: String
  public var notes: String
  public var favourite: Bool
  public var kind: ContactKind
}

public enum FilterField: String, Codable, CaseIterable, Hashable, Sendable {
  case from, subject, body
}

public enum FilterAction: String, Codable, CaseIterable, Hashable, Sendable {
  case label, star, archive, read
}

public struct MailFilter: Codable, Hashable, Sendable, Identifiable {
  public var id: String
  public var name: String
  public var field: FilterField
  /// The text the field holds, compared without case.
  public var contains: String
  public var action: FilterAction
  /// For `label`: the label it applies.
  public var labelId: String?
  public var enabled: Bool
}

public struct OutOfOffice: Codable, Hashable, Sendable {
  public var on: Bool
  /// The first and the last day away, each the start of its day.
  public var start: Date
  public var end: Date
  public var subject: String
  public var message: String

  enum CodingKeys: String, CodingKey { case on, start, end, subject, message }

  public init(on: Bool, start: Date, end: Date, subject: String, message: String) {
    self.on = on
    self.start = start
    self.end = end
    self.subject = subject
    self.message = message
  }

  /// In the seed the days are whole days from today, and the words name them as `{away}` and
  /// `{back}`; in the stored mailbox they are dates and the words are whole.
  public init(from decoder: any Decoder) throws {
    let container = try decoder.container(keyedBy: CodingKeys.self)
    on = try container.decode(Bool.self, forKey: .on)
    subject = try container.decode(String.self, forKey: .subject)
    message = try container.decode(String.self, forKey: .message)
    if let clock = decoder.userInfo[.seedClock] as? MailClock {
      start = clock.day(try container.decode(Int.self, forKey: .start))
      end = clock.day(try container.decode(Int.self, forKey: .end))
      let away = "\(clock.longDay(start)) to \(clock.longDay(end))"
      let back = clock.longDay(clock.calendar.date(byAdding: .day, value: 7, to: start) ?? end)
      subject = subject.replacingOccurrences(of: "{back}", with: back)
      message = message.replacingOccurrences(of: "{away}", with: away)
        .replacingOccurrences(of: "{back}", with: back)
    } else {
      start = try container.decode(Date.self, forKey: .start)
      end = try container.decode(Date.self, forKey: .end)
    }
  }
}

public enum AfterArchive: String, Codable, CaseIterable, Hashable, Sendable {
  case next, previous, list
}

public enum DensityChoice: String, Codable, CaseIterable, Hashable, Sendable {
  case system, compact, standard, comfortable
}

public struct Preferences: Codable, Hashable, Sendable {
  public var name: String
  /// Seconds a sent message waits before it leaves: 5, 10 or 20.
  public var undoSeconds: Int
  public var markReadOnOpen: Bool
  public var afterArchive: AfterArchive
  /// Whether the scripted correspondents answer.
  public var liveReplies: Bool
  public var density: DensityChoice
  /// A rich-text document for each account, by its id.
  public var signatures: [String: PMJSONValue]
  public var outOfOffice: OutOfOffice

  public func signature(_ account: AccountId) -> PMJSONValue {
    signatures[account.rawValue] ?? RichText.empty
  }
}

/// A message that arrives during the session: into a seeded conversation, or as a new one.
public struct Arrival: Codable, Hashable, Sendable {
  public var conversationId: String?
  public var account: AccountId
  public var subject: String
  public var from: Party
  public var body: PMJSONValue
  public var attachments: [Attachment]
  public var labels: [String]
}

/// Everything one stand-in account's mailbox starts from.
public struct Seed: Codable, Hashable, Sendable {
  public var labels: [MailLabel]
  public var contacts: [Contact]
  public var conversations: [Conversation]
  public var drafts: [Draft]
  public var filters: [MailFilter]
  public var preferences: Preferences
  /// In the order they arrive.
  public var arrivals: [Arrival]
  /// Lines a scripted correspondent answers with.
  public var replies: [String]
}

/// The bundled seed file.
public struct SeedFile: Codable, Sendable {
  public struct Product: Codable, Hashable, Sendable {
    public var name: String
    public var tagline: String
  }

  public var product: Product
  public var personas: [Persona]
  public var seeds: [String: Seed]

  /// The file, its instants resolved against `clock`. A seeded message after the first of its
  /// conversation quotes the one before it, as the web seed writes it.
  public static func decode(_ data: Data, clock: MailClock) throws -> SeedFile {
    let decoder = JSONDecoder()
    decoder.userInfo[.seedClock] = clock
    decoder.dateDecodingStrategy = .custom { decoder in
      let minutes = try decoder.singleValueContainer().decode(Double.self)
      return clock.now.addingTimeInterval(minutes * 60)
    }
    var file = try decoder.decode(SeedFile.self, from: data)
    for (key, var seed) in file.seeds {
      seed.conversations = seed.conversations.map { conversation in
        var conversation = conversation
        for index in conversation.messages.indices.dropFirst() {
          let before = conversation.messages[index - 1]
          conversation.messages[index].quoted = Quote(
            from: before.from, at: before.at, body: before.body)
        }
        return conversation
      }
      file.seeds[key] = seed
    }
    return file
  }

  public func seed(for persona: String) -> Seed? { seeds[persona] }
  public func persona(_ id: String) -> Persona? { personas.first { $0.id == id } }
}

extension CodingUserInfoKey {
  /// The clock a seed's day offsets are resolved against.
  static let seedClock = CodingUserInfoKey(rawValue: "sorrel.seedClock")!
}
