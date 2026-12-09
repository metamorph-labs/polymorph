// Finding words. Fern's general answer searches a project's sources for the
// passages that share the most words with a question, the library filters its
// sources, and History searches every conversation's words. The rules are the
// web app's (`apps/research/src/logic/search.ts`).

import Foundation

public enum Search {
  private static let stop: Set<String> = Set(
    ("a an and are as at be been but by can could did do does for from had has have how i if in into "
      + "is it its me my of on or our should so than that the their them then there these they this to "
      + "us was we were what when where which who why will with would you your about tell say says said "
      + "show give find please any all some more most much many not no yes").split(separator: " ")
      .map(String.init)
  )

  private static let word = Pattern(#"[\p{L}\p{N}][\p{L}\p{N}'’-]*"#)
  private static let plain = Pattern(#"[\p{L}\p{N}]+"#)
  private static let space = Pattern(#"\s+"#)
  private static let markup = Pattern(#"\*\*|`|\[\d+]"#)
  private static let heading = Pattern(#"(?m)^#+\s"#)

  /// A word reduced to the form it is matched in: lower case, with a plural or a tense ending cut.
  public static func stem(_ word: String) -> String {
    let lower = word.lowercased()
    let count = lower.count
    if count > 5 && lower.hasSuffix("ing") { return String(lower.dropLast(3)) }
    if count > 4 && lower.hasSuffix("ies") { return String(lower.dropLast(3)) + "y" }
    if count > 4 && lower.hasSuffix("ed") { return String(lower.dropLast(2)) }
    if count > 3 && lower.hasSuffix("es") { return String(lower.dropLast(2)) }
    if count > 3 && lower.hasSuffix("s") && !lower.hasSuffix("ss") {
      return String(lower.dropLast(1))
    }
    return lower
  }

  public static func words(_ text: String) -> [String] {
    word.matches(in: text).map(\.value)
  }

  /// The words of a question that carry its meaning, stemmed, each once.
  public static func terms(_ text: String) -> [String] {
    var out: [String] = []
    for word in words(text) {
      let lower = word.lowercased()
      if stop.contains(lower) || lower.count < 3 { continue }
      let stemmed = stem(lower)
      if !out.contains(stemmed) { out.append(stemmed) }
    }
    return out
  }

  /// Where a text holds the words of a question: the range of each whole word that shares a stem.
  public static func marks(_ text: String, _ question: String) -> [Range<String.Index>] {
    let asked = Set(terms(question))
    return plain.matches(in: text).filter { asked.contains(stem($0.value.lowercased())) }.map(
      \.range)
  }

  public struct Passage: Hashable, Sendable {
    public var sourceId: String
    public var paragraph: Int
    public var score: Double
    public var matched: [String]

    public init(sourceId: String, paragraph: Int, score: Double, matched: [String]) {
      self.sourceId = sourceId
      self.paragraph = paragraph
      self.score = score
      self.matched = matched
    }

    public var cite: Cite { Cite(sourceId: sourceId, paragraph: paragraph) }
  }

  /// The paragraphs of the sources that best answer a question, best first. A paragraph scores
  /// one for each term it holds, and a term in the source's title adds a half. At most two
  /// paragraphs of one source are kept.
  public static func passages(_ sources: [Source], _ question: String, limit: Int = 3) -> [Passage]
  {
    let asked = terms(question)
    if asked.isEmpty { return [] }
    let wanted = Set(asked)
    var found: [Passage] = []
    for source in sources {
      let inTitle = Set(words(source.title).map(stem))
      for (index, paragraph) in source.paragraphs.enumerated() {
        var matched: [String] = []
        var seen: Set<String> = []
        for word in words(paragraph) {
          let stemmed = stem(word)
          if wanted.contains(stemmed) && seen.insert(stemmed).inserted { matched.append(word) }
        }
        if matched.isEmpty { continue }
        let bonus = Double(asked.filter { inTitle.contains($0) }.count) * 0.5
        found.append(
          Passage(
            sourceId: source.id, paragraph: index, score: Double(matched.count) + bonus,
            matched: matched))
      }
    }
    let ranked = found.stableSorted { left, right in
      if left.score != right.score { return left.score > right.score }
      if left.sourceId != right.sourceId { return left.sourceId < right.sourceId }
      return left.paragraph < right.paragraph
    }
    var perSource: [String: Int] = [:]
    var out: [Passage] = []
    for passage in ranked {
      let count = perSource[passage.sourceId] ?? 0
      if count >= 2 { continue }
      perSource[passage.sourceId] = count + 1
      out.append(passage)
      if out.count == limit { break }
    }
    return out
  }

  /// A conversation that holds every word of a query, and a line that holds them.
  public struct ConversationHit: Hashable, Sendable {
    public var conversation: Conversation
    public var excerpt: String

    public init(conversation: Conversation, excerpt: String) {
      self.conversation = conversation
      self.excerpt = excerpt
    }
  }

  private static func queryWords(_ query: String) -> [String] {
    space.split(query.lowercased()).filter { !$0.isEmpty }
  }

  /// The conversations that hold every word of a query, in their title or in any message.
  public static func conversations(_ conversations: [Conversation], _ query: String)
    -> [ConversationHit]
  {
    let asked = queryWords(query)
    if asked.isEmpty { return conversations.map { ConversationHit(conversation: $0, excerpt: "") } }
    var out: [ConversationHit] = []
    for conversation in conversations {
      let texts = conversation.messages.map(\.spoken)
      let all = ([conversation.title] + texts).joined(separator: "\n").lowercased()
      if !asked.allSatisfy({ all.contains($0) }) { continue }
      var excerpt = ""
      for text in texts {
        let lower = text.lowercased()
        let places = asked.map { term in
          lower.range(of: term).map { lower.distance(from: lower.startIndex, to: $0.lowerBound) }
        }
        guard let at = places.compactMap({ $0 }).first else { continue }
        let chars = Array(text)
        let start = max(0, lastSpace(in: chars, from: max(0, at - 40)))
        let end = min(chars.count, start + 140)
        var flat = String(chars[start..<end])
        flat = markup.replacing(in: flat, with: "")
        flat = heading.replacing(in: flat, with: "")
        flat = space.replacing(in: flat, with: " ").trimmed
        excerpt = (start > 0 ? "…" : "") + flat + (start + 140 < chars.count ? "…" : "")
        break
      }
      out.append(ConversationHit(conversation: conversation, excerpt: excerpt))
    }
    return out
  }

  /// The last space at or before a place, or -1 when there is none.
  private static func lastSpace(in chars: [Character], from: Int) -> Int {
    var index = min(from, chars.count - 1)
    while index >= 0 {
      if chars[index] == " " { return index }
      index -= 1
    }
    return -1
  }

  /// The sources whose title, author or text hold every word of a filter.
  public static func sources(_ sources: [Source], _ query: String) -> [Source] {
    let asked = queryWords(query)
    if asked.isEmpty { return sources }
    return sources.filter { source in
      let all = ([source.title, source.author, source.origin] + source.paragraphs).joined(
        separator: "\n"
      ).lowercased()
      return asked.allSatisfy { all.contains($0) }
    }
  }
}
