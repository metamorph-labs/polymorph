// A conversation is a tree. Editing an earlier message, retrying and regenerating
// each add a message beside an older one, under the same parent, and both stay.
// The thread a person reads is the path from the first message to the
// conversation's leaf (`apps/research/src/logic/tree.ts`).

import Foundation

public enum Tree {
  private static func message(_ conversation: Conversation, _ id: String?) -> Message? {
    guard let id else { return nil }
    return conversation.messages.first { $0.id == id }
  }

  /// The messages of the branch being read, first to last.
  public static func thread(_ conversation: Conversation) -> [Message] {
    var out: [Message] = []
    var at = message(conversation, conversation.leafId)
    var guardCount = conversation.messages.count
    while let held = at, guardCount > 0 {
      out.append(held)
      at = message(conversation, held.parentId)
      guardCount -= 1
    }
    return out.reversed()
  }

  /// The messages that share a parent with one, in the order they were written, itself included.
  public static func siblings(_ conversation: Conversation, _ message: Message) -> [Message] {
    conversation.messages.filter { $0.parentId == message.parentId }
  }

  /// The last message of the branch under one: at each step, the child written last.
  public static func leafUnder(_ conversation: Conversation, _ id: String) -> String {
    var at = id
    for _ in 0..<conversation.messages.count {
      guard let last = conversation.messages.last(where: { $0.parentId == at }) else { return at }
      at = last.id
    }
    return at
  }

  /// The conversation reading the branch that holds a message.
  public static func showBranch(_ conversation: Conversation, _ id: String) -> Conversation {
    guard message(conversation, id) != nil else { return conversation }
    var next = conversation
    next.leafId = leafUnder(conversation, id)
    return next
  }

  /// The conversation with a message added under its parent, and read to it.
  public static func append(_ conversation: Conversation, _ message: Message) -> Conversation {
    var next = conversation
    next.messages.append(message)
    next.leafId = message.id
    next.updatedAt = message.at
    return next
  }

  /// The conversation with one message replaced by what `change` makes of it.
  public static func amend(
    _ conversation: Conversation, _ id: String, _ change: (Message) -> Message
  ) -> Conversation {
    guard conversation.messages.contains(where: { $0.id == id }) else { return conversation }
    var next = conversation
    next.messages = conversation.messages.map { $0.id == id ? change($0) : $0 }
    return next
  }

  /// Where a message stands among the versions of its turn.
  public struct Standing: Hashable, Sendable {
    public var place: Int
    public var count: Int
    public var previous: String?
    public var next: String?

    public init(place: Int, count: Int, previous: String?, next: String?) {
      self.place = place
      self.count = count
      self.previous = previous
      self.next = next
    }
  }

  public static func standing(_ conversation: Conversation, _ message: Message) -> Standing {
    let all = siblings(conversation, message)
    let index = all.firstIndex { $0.id == message.id } ?? -1
    return Standing(
      place: index + 1,
      count: all.count,
      previous: index - 1 >= 0 && index - 1 < all.count ? all[index - 1].id : nil,
      next: index + 1 >= 0 && index + 1 < all.count ? all[index + 1].id : nil
    )
  }

  /// The person's message a reply answers.
  public static func promptOf(_ conversation: Conversation, _ reply: Message) -> Message? {
    guard let prompt = message(conversation, reply.parentId), prompt.fromPerson else { return nil }
    return prompt
  }

  /// A reply still being written or waiting on an answer, anywhere in the conversation.
  public static func running(_ conversation: Conversation) -> Message? {
    conversation.messages.first { $0.status.running }
  }

  private static let lineBreak = Pattern(#"\s*\n\s*"#)
  private static let command = Pattern(#"^/\w+\s*"#)
  private static let space = Pattern(#"\s+"#)
  private static let stops = Pattern(#"[.?!]+$"#)

  /// A title for a conversation from its first words: one line, cut at a word.
  public static func titleFrom(_ text: String, limit: Int = 40) -> String {
    let line = lineBreak.split(text.trimmed).first ?? ""
    let clean = space.replacing(in: command.replacing(in: line, with: ""), with: " ")
    if clean.count <= limit { return stops.replacing(in: clean, with: "") }
    let cut = String(clean.prefix(limit))
    let space = cut.lastIndex(of: " ").map { cut.distance(from: cut.startIndex, to: $0) } ?? -1
    let kept = space > 20 ? String(cut.prefix(space)) : cut
    return kept.trimmingEnd { " ,;:.".contains($0) } + "…"
  }
}
