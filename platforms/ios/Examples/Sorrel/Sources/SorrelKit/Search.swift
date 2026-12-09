// Search over the whole mailbox but the trash, as the web app's
// `src/logic/search.ts` writes it. A query is words, and a conversation
// matches when every word is in its subject, its people or its text. The
// filters narrow what matches.

import Foundation

public struct SearchFilters: Hashable, Sendable {
  /// An address: only conversations that hold a message from it.
  public var from: String?
  public var labelId: String?
  public var attachment = false
  /// Both days included: the newest message falls between them.
  public var after: Date?
  public var before: Date?

  public init(
    from: String? = nil, labelId: String? = nil, attachment: Bool = false, after: Date? = nil,
    before: Date? = nil
  ) {
    self.from = from
    self.labelId = labelId
    self.attachment = attachment
    self.after = after
    self.before = before
  }

  public var isFiltered: Bool {
    from != nil || labelId != nil || attachment || after != nil || before != nil
  }
}

public struct SearchHit: Hashable, Sendable {
  public var conversation: Conversation
  /// The message whose text holds the query, or the newest one when only the subject does.
  public var message: Message
  /// A stretch of that message's text around the first word found.
  public var excerpt: String
}

public enum Search {
  static let excerptLength = 150
  static let lead = 40

  /// The words of a query, lower case, with nothing empty.
  public static func words(_ query: String) -> [String] {
    query.lowercased().split(whereSeparator: \.isWhitespace).map(String.init)
  }

  /// The text around the first place any word is found, cut at word edges.
  public static func excerpt(_ text: String, around words: [String]) -> String {
    let flat = text.split(whereSeparator: \.isWhitespace).joined(separator: " ")
    let lower = flat.lowercased()
    let found = words.compactMap { lower.range(of: $0)?.lowerBound }
      .map { lower.distance(from: lower.startIndex, to: $0) }.min()
    guard let found, found > lead else {
      return flat.count <= excerptLength ? flat : "\(flat.prefix(excerptLength).trimmingCharacters(in: .whitespaces))…"
    }
    let chars = Array(flat)
    var from = max(0, found - lead)
    while from < chars.count, chars[from] != " " { from += 1 }
    from = min(chars.count, from + 1)
    let end = min(chars.count, from + excerptLength)
    let piece = String(chars[from..<end]).trimmingCharacters(in: .whitespaces)
    return "…\(piece)\(end < chars.count ? "…" : "")"
  }

  private static func passes(_ conversation: Conversation, _ filters: SearchFilters, clock: MailClock)
    -> Bool
  {
    if conversation.place == .trash { return false }
    if let label = filters.labelId, !conversation.labels.contains(label) { return false }
    if filters.attachment, !Mailbox.hasAttachments(conversation) { return false }
    if let from = filters.from?.lowercased(),
      !conversation.messages.contains(where: { $0.from.email.lowercased() == from })
    {
      return false
    }
    let day = clock.calendar.startOfDay(for: Mailbox.latestAt(conversation))
    if let after = filters.after, day < clock.calendar.startOfDay(for: after) { return false }
    if let before = filters.before, day > clock.calendar.startOfDay(for: before) { return false }
    return true
  }

  private static func people(_ message: Message) -> String {
    ([message.from] + message.to + message.cc).map { "\($0.name) \($0.email)" }
      .joined(separator: " ")
  }

  /// The conversations a query and its filters find, newest first. With no words the filters
  /// alone decide, and with neither nothing is found.
  public static func search(
    _ conversations: [Conversation], query: String, filters: SearchFilters, clock: MailClock
  ) -> [SearchHit] {
    let words = words(query)
    if words.isEmpty, !filters.isFiltered { return [] }
    var hits: [SearchHit] = []
    for conversation in conversations where passes(conversation, filters, clock: clock) {
      let texts = conversation.messages.map { ($0, RichText.plainText($0.body)) }
      let everything =
        ([conversation.subject] + texts.map { "\(people($0.0)) \($0.1)" }).joined(separator: " ")
        .lowercased()
      guard words.allSatisfy({ everything.contains($0) }) else { continue }
      let held =
        texts.last { pair in words.contains { pair.1.lowercased().contains($0) } } ?? texts.last
      guard let held else { continue }
      hits.append(
        SearchHit(conversation: conversation, message: held.0, excerpt: excerpt(held.1, around: words)))
    }
    return hits.sorted { Mailbox.latestAt($0.conversation) > Mailbox.latestAt($1.conversation) }
  }
}
