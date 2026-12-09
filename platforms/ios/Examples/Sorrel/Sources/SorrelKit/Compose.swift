// What writing a message needs, as the web app's `src/logic/compose.ts`
// writes it: who a reply goes to, what a draft starts as, whether an address
// is one, and the message a draft becomes when it is sent. Then the moments
// the product offers for a snooze or a later send (`src/logic/when.ts`).

import Foundation
import PolymorphUI

public enum Compose {
  /// Whether a string is an address a message can go to.
  public static func isAddress(_ text: String) -> Bool {
    let clean = text.trimmingCharacters(in: .whitespaces)
    return clean.range(
      of: #"^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$"#, options: .regularExpression) != nil
  }

  private static func same(_ a: String, _ b: String) -> Bool { a.lowercased() == b.lowercased() }

  /// The party an address names: the contact that has it, else the address under its own name.
  public static func party(_ email: String, contacts: [Contact]) -> Party {
    let clean = email.trimmingCharacters(in: .whitespaces)
    let contact = contacts.first { same($0.email, clean) }
    return Party(name: contact?.name ?? clean, email: contact?.email ?? clean)
  }

  /// The parties with no address twice. The first of each stays.
  public static func distinct(_ parties: [Party]) -> [Party] {
    var seen: [String] = []
    return parties.filter { party in
      let key = party.email.lowercased()
      if seen.contains(key) { return false }
      seen.append(key)
      return true
    }
  }

  /// A conversation's subject as an answer of one kind carries it.
  public static func subject(_ subject: String, for mode: DraftMode) -> String {
    guard mode != .new else { return subject }
    let prefix = mode == .forward ? "Fwd" : "Re"
    let trimmed = subject.trimmingCharacters(in: .whitespaces)
    return trimmed.lowercased().hasPrefix("\(prefix.lowercased()):") ? subject : "\(prefix): \(subject)"
  }

  /// Who a reply to `message` goes to. A reply to the person's own message goes to whom it went.
  public static func recipients(of message: Message, mode: DraftMode, mine: [String])
    -> (to: [Party], cc: [Party])
  {
    let notMe = { (party: Party) in !mine.contains { same($0, party.email) } }
    if mode == .forward || mode == .new { return ([], []) }
    let to = Mailbox.isMine(message) ? message.to : [message.from]
    if mode == .reply { return (distinct(to), []) }
    let others = Mailbox.isMine(message) ? [] : message.to.filter(notMe)
    let everyone = distinct(to + others)
    let cc = distinct(message.cc.filter(notMe)).filter { party in
      !everyone.contains { same($0.email, party.email) }
    }
    return (everyone, cc)
  }

  /// A signature under an empty first line, which is where the person writes.
  public static func withSignature(_ signature: PMJSONValue) -> String {
    let words = RichText.plainText(signature)
    return words.isEmpty ? "" : "\n\n\(words)"
  }

  /// A draft that answers or forwards the newest message of a conversation, or one message of it.
  public static func draft(
    answering conversation: Conversation, mode: DraftMode, id: String, at: Date, mine: [String],
    messageId: String? = nil
  ) -> Draft {
    let message =
      conversation.messages.first { $0.id == messageId } ?? Mailbox.latest(conversation)
    let people = message.map { recipients(of: $0, mode: mode, mine: mine) } ?? (to: [], cc: [])
    return Draft(
      id: id, mode: mode, conversationId: conversation.id, messageId: message?.id,
      account: conversation.account, to: people.to, cc: people.cc,
      subject: subject(conversation.subject, for: mode),
      // An answer starts empty, so the caret is where the person writes.
      body: RichText.empty,
      // A forward carries the files on. A reply does not, because its reader has them.
      attachments: mode == .forward ? (message?.attachments ?? []) : [], savedAt: at)
  }

  /// An empty draft of a new message, to some people when the person asked to write to them.
  public static func blank(
    id: String, at: Date, account: AccountId, signature: PMJSONValue, to: [Party] = []
  ) -> Draft {
    Draft(
      id: id, mode: .new, conversationId: nil, messageId: nil, account: account, to: to, cc: [],
      subject: "", body: RichText.document(withSignature(signature)), attachments: [],
      savedAt: at)
  }

  /// Whether a draft holds nothing the person wrote, so it may be dropped without asking.
  public static func isUntouched(_ draft: Draft, signature: PMJSONValue) -> Bool {
    let started = draft.mode == .new ? withSignature(signature) : ""
    let text = RichText.plainText(draft.body)
    return draft.to.isEmpty && draft.cc.isEmpty && (draft.mode != .new || draft.subject.isEmpty)
      && (draft.mode == .forward || draft.attachments.isEmpty)
      && text.trimmingCharacters(in: .whitespacesAndNewlines)
        == started.trimmingCharacters(in: .whitespacesAndNewlines)
  }

  public enum Problem: String, Hashable, Sendable {
    case noRecipient, noSubject
  }

  /// What stops a draft from being sent, or nil.
  public static func problem(_ draft: Draft) -> Problem? {
    if draft.to.count + draft.cc.count == 0 { return .noRecipient }
    if draft.subject.trimmingCharacters(in: .whitespaces).isEmpty { return .noSubject }
    return nil
  }

  /// The message a draft becomes. It waits out the undo window as `sending`, or for `sendAt` as
  /// `scheduled`. A reply quotes the message it answers.
  public static func message(
    from draft: Draft, sender: Party, at: Date, answering: Message?, sendAt: Date? = nil
  ) -> Message {
    Message(
      id: "m-\(draft.id)", from: sender, to: draft.to, cc: draft.cc, at: at, body: draft.body,
      quoted: answering.map { Quote(from: $0.from, at: $0.at, body: $0.body) },
      attachments: draft.attachments, read: true, state: sendAt == nil ? .sending : .scheduled,
      sendAt: sendAt)
  }
}

/// A moment the product offers for a snooze or a later send.
public struct Preset: Hashable, Sendable {
  public enum Kind: String, Hashable, Sendable { case laterToday, tomorrow, weekend, nextWeek }
  public var kind: Kind
  public var at: Date
}

public enum When {
  static let morning = 8
  static let evening = 18

  /// The presets still ahead of `now`, in the device's own day: later today (in three hours, or
  /// this evening), tomorrow morning, Saturday morning and Monday morning.
  public static func presets(_ clock: MailClock) -> [Preset] {
    let calendar = clock.calendar
    let now = clock.now
    var list: [Preset] = []
    let inThree = now.addingTimeInterval(3 * 3600)
    let later = calendar.date(
      from: calendar.dateComponents([.year, .month, .day, .hour], from: inThree)) ?? inThree
    if calendar.isDate(later, inSameDayAs: now), calendar.component(.hour, from: later) <= evening {
      list.append(Preset(kind: .laterToday, at: later))
    }
    func at(_ days: Int) -> Date {
      let day = clock.day(days)
      return calendar.date(bySettingHour: morning, minute: 0, second: 0, of: day) ?? day
    }
    list.append(Preset(kind: .tomorrow, at: at(1)))
    // Weekdays count from Sunday as 1, as Foundation does.
    let weekday = calendar.component(.weekday, from: now) - 1
    let toSaturday = (6 - weekday + 7) % 7
    if toSaturday > 1 { list.append(Preset(kind: .weekend, at: at(toSaturday))) }
    let toMonday = (1 - weekday + 7) % 7 == 0 ? 7 : (1 - weekday + 7) % 7
    if toMonday > 1 { list.append(Preset(kind: .nextWeek, at: at(toMonday))) }
    return list
  }

  /// A date and a time of day as a moment, or nil when it is not ahead of `now`.
  public static func moment(_ date: PMCalendarDate?, _ time: PMTime?, clock: MailClock)
    -> Date?
  {
    guard let date, let time else { return nil }
    let day = clock.date(date)
    guard
      let moment = clock.calendar.date(
        bySettingHour: Int(time.hour), minute: Int(time.minute), second: 0, of: day),
      moment > clock.now
    else { return nil }
    return moment
  }
}
