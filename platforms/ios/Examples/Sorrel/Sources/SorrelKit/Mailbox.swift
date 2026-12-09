// The mailbox's rules, as the web app's `src/logic/mailbox.ts` writes them:
// which conversations a view holds and in what order, what a row says about
// one, and what each act does to it. Every function is pure and takes the
// moment it reads the clock at, so a test gives the moment it wants.

import Foundation
import PolymorphUI

/// A folder of the Mailboxes screen. Drafts holds drafts, not conversations.
public enum Folder: String, CaseIterable, Hashable, Sendable {
  case inbox, starred, snoozed, drafts, scheduled, sent, archive, trash, all

  var icon: PMIconRole {
    switch self {
    case .inbox: .inbox
    case .starred: .favorite
    case .snoozed: .time
    case .drafts: .edit
    case .scheduled: .calendar
    case .sent: .send
    case .archive: .archive
    case .trash: .delete
    case .all: .mail
    }
  }
}

/// What a conversation list shows: a folder, or every conversation with a label.
public enum MailView: Hashable, Sendable {
  case folder(Folder)
  case label(String)
}

/// Whose mail the lists show.
public enum AccountFilter: String, Codable, CaseIterable, Hashable, Sendable {
  case all, work, personal

  func admits(_ account: AccountId) -> Bool {
    self == .all || rawValue == account.rawValue
  }
}

/// What one act does to a conversation.
public enum Change: Hashable, Sendable {
  case move(Place)
  case read(Bool)
  case star(Bool)
  case snooze(Date?)
  case label(String, on: Bool)
}

public enum Mailbox {
  static let snippetLength = 70

  /// Whether the person wrote the message.
  public static func isMine(_ message: Message) -> Bool { message.state != .received }

  /// The messages that have left or arrived: everything but one that waits for its time.
  public static func delivered(_ conversation: Conversation) -> [Message] {
    conversation.messages.filter { $0.state != .scheduled }
  }

  /// The message a row is about: the newest delivered one, or the last when all wait.
  public static func latest(_ conversation: Conversation) -> Message? {
    delivered(conversation).last ?? conversation.messages.last
  }

  public static func latestAt(_ conversation: Conversation) -> Date {
    latest(conversation)?.at ?? .distantPast
  }

  public static func isUnread(_ conversation: Conversation) -> Bool {
    conversation.messages.contains { $0.state == .received && !$0.read }
  }

  public static func isSnoozed(_ conversation: Conversation, now: Date) -> Bool {
    (conversation.snoozedUntil.map { $0 > now }) ?? false
  }

  public static func hasScheduled(_ conversation: Conversation) -> Bool {
    conversation.messages.contains { $0.state == .scheduled }
  }

  public static func hasAttachments(_ conversation: Conversation) -> Bool {
    conversation.messages.contains { !$0.attachments.isEmpty }
  }

  /// Whether a folder holds a conversation at `now`.
  public static func inFolder(_ conversation: Conversation, _ folder: Folder, now: Date) -> Bool {
    let trashed = conversation.place == .trash
    switch folder {
    case .inbox: return conversation.place == .inbox && !isSnoozed(conversation, now: now)
    case .starred: return conversation.starred && !trashed
    case .snoozed: return isSnoozed(conversation, now: now) && !trashed
    case .scheduled: return hasScheduled(conversation) && !trashed
    case .sent:
      return !trashed && conversation.messages.contains { $0.state == .sent || $0.state == .sending }
    case .archive: return conversation.place == .archive
    case .trash: return trashed
    case .all: return !trashed
    case .drafts: return false
    }
  }

  /// The conversations a view holds, newest first.
  public static func conversations(
    _ all: [Conversation], in view: MailView, now: Date, account: AccountFilter = .all
  ) -> [Conversation] {
    all.filter { account.admits($0.account) }
      .filter { conversation in
        switch view {
        case .folder(let folder): inFolder(conversation, folder, now: now)
        case .label(let id): conversation.labels.contains(id) && conversation.place != .trash
        }
      }
      .sorted { latestAt($0) > latestAt($1) }
  }

  /// How many conversations a view holds that have an unread message.
  public static func unread(
    _ all: [Conversation], in view: MailView, now: Date, account: AccountFilter = .all
  ) -> Int {
    conversations(all, in: view, now: now, account: account).filter(isUnread).count
  }

  private static func firstName(_ name: String) -> String {
    name.split(separator: " ").first.map(String.init) ?? name
  }

  /// Who a conversation is with: a full name for one person, first names for several.
  public static func correspondents(_ conversation: Conversation, me: String, meWord: String)
    -> String
  {
    var names: [String] = []
    for message in conversation.messages {
      let name = isMine(message) ? me : message.from.name
      if !names.contains(name) { names.append(name) }
    }
    if names.count == 1, let only = names.first {
      guard only == me else { return only }
      let to = conversation.messages.first?.to.map(\.name) ?? []
      return to.isEmpty ? meWord : "To \(to.joined(separator: ", "))"
    }
    return names.map { $0 == me ? meWord : firstName($0) }.joined(separator: ", ")
  }

  /// One line of the newest message's words.
  public static func snippet(_ conversation: Conversation) -> String {
    latest(conversation).map { RichText.excerpt($0.body, length: snippetLength) } ?? ""
  }

  /// The person a row's avatar shows: the newest sender who is not the person, else the first
  /// addressee.
  public static func face(_ conversation: Conversation) -> Party? {
    conversation.messages.last { !isMine($0) }?.from ?? conversation.messages.first?.to.first
  }

  /// A conversation after one act. A move ends a snooze, because the person has dealt with it.
  public static func change(_ conversation: Conversation, _ act: Change) -> Conversation {
    var next = conversation
    switch act {
    case .move(let place):
      next.snoozedUntil = nil
      next.returned = nil
      next.place = place
    case .read(let read):
      if read { next.returned = nil }
      next.messages = markRead(conversation.messages, read)
    case .star(let starred):
      next.starred = starred
    case .snooze(let until):
      next.snoozedUntil = nil
      next.returned = nil
      if let until {
        next.place = .inbox
        next.snoozedUntil = until
      }
    case .label(let id, let on):
      next.labels.removeAll { $0 == id }
      if on { next.labels.append(id) }
    }
    return next
  }

  /// Read marks every received message. Unread marks the newest received one, which a row shows.
  private static func markRead(_ messages: [Message], _ read: Bool) -> [Message] {
    if read {
      return messages.map { message in
        var message = message
        message.read = true
        return message
      }
    }
    guard let last = messages.lastIndex(where: { $0.state == .received }) else { return messages }
    var messages = messages
    messages[last].read = false
    return messages
  }

  /// Whether a filter's condition holds for a message with a subject.
  public static func matches(_ filter: MailFilter, subject: String, message: Message) -> Bool {
    let needle = filter.contains.trimmingCharacters(in: .whitespaces).lowercased()
    guard filter.enabled, !needle.isEmpty else { return false }
    let hay: String
    switch filter.field {
    case .from: hay = "\(message.from.name) \(message.from.email)"
    case .subject: hay = subject
    case .body: hay = RichText.plainText(message.body)
    }
    return hay.lowercased().contains(needle)
  }

  /// A conversation after every filter that matches its newest received message has acted.
  public static func applyFilters(_ conversation: Conversation, _ filters: [MailFilter])
    -> Conversation
  {
    guard let message = conversation.messages.last(where: { $0.state == .received }) else {
      return conversation
    }
    return filters.filter { matches($0, subject: conversation.subject, message: message) }
      .reduce(conversation) { held, filter in
        switch filter.action {
        case .label:
          return filter.labelId.map { change(held, .label($0, on: true)) } ?? held
        case .star: return change(held, .star(true))
        case .archive: return held.place == .inbox ? change(held, .move(.archive)) : held
        case .read: return change(held, .read(true))
        }
      }
  }

  /// The conversations after a message arrives at `at`: into the conversation it names, which
  /// returns to the inbox, or as a new one. The filters act on the result.
  public static func arrive(
    _ all: [Conversation], _ arrival: Arrival, at: Date, id: String, me: Party,
    filters: [MailFilter]
  ) -> [Conversation] {
    var message = Message(
      id: "m-\(id)", from: arrival.from, to: [me], cc: [], at: at, body: arrival.body,
      quoted: nil, attachments: arrival.attachments, read: false, state: .received, sendAt: nil)
    guard let index = all.firstIndex(where: { $0.id == arrival.conversationId }) else {
      let made = Conversation(
        id: "c-\(id)", account: arrival.account, subject: arrival.subject, messages: [message],
        labels: arrival.labels, starred: false, place: .inbox, snoozedUntil: nil, returned: nil,
        fails: nil)
      return [applyFilters(made, filters)] + all
    }
    var target = all[index]
    if let previous = latest(target) {
      message.quoted = Quote(from: previous.from, at: previous.at, body: previous.body)
    }
    target.snoozedUntil = nil
    target.place = target.place == .trash ? .trash : .inbox
    target.messages.append(message)
    var next = all
    next[index] = applyFilters(target, filters)
    return next
  }

  /// The conversations at `now`: a snooze that has ended returns its conversation to the inbox,
  /// and a scheduled message whose time has come is sent.
  public static func settle(_ all: [Conversation], now: Date) -> [Conversation] {
    all.map { conversation in
      var held = conversation
      if let until = held.snoozedUntil, until <= now {
        held.snoozedUntil = nil
        held.returned = true
      }
      for index in held.messages.indices {
        let message = held.messages[index]
        if message.state == .scheduled, let sendAt = message.sendAt, sendAt <= now {
          held.messages[index].state = .sent
          held.messages[index].at = sendAt
          held.messages[index].sendAt = nil
        }
      }
      return held
    }
  }

  /// The conversation after the one at `id` in a list, or before it, for moving on after an act.
  public static func neighbour(_ ids: [String], of id: String, _ direction: AfterArchive)
    -> String?
  {
    guard let at = ids.firstIndex(of: id), direction != .list else { return nil }
    let step = direction == .next ? 1 : -1
    for candidate in [at + step, at - step] where ids.indices.contains(candidate) {
      return ids[candidate]
    }
    return nil
  }
}
