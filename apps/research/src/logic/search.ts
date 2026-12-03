import type { Cite, Conversation, Message, Source } from '../data/types'

/**
 * Finding words. The assistant's general answer searches a project's sources for the passages
 * that share the most words with a question, and History searches every conversation's words.
 */

const STOP = new Set(
  (
    'a an and are as at be been but by can could did do does for from had has have how i if in into ' +
    'is it its me my of on or our should so than that the their them then there these they this to ' +
    'us was we were what when where which who why will with would you your about tell say says said ' +
    'show give find please any all some more most much many not no yes'
  ).split(' '),
)

/** A word reduced to the form it is matched in: lower case, with a plural or a tense ending cut. */
export function stem(word: string): string {
  const lower = word.toLowerCase()
  if (lower.length > 5 && lower.endsWith('ing')) return lower.slice(0, -3)
  if (lower.length > 4 && lower.endsWith('ies')) return `${lower.slice(0, -3)}y`
  if (lower.length > 4 && lower.endsWith('ed')) return lower.slice(0, -2)
  if (lower.length > 3 && lower.endsWith('es')) return lower.slice(0, -2)
  if (lower.length > 3 && lower.endsWith('s') && !lower.endsWith('ss')) return lower.slice(0, -1)
  return lower
}

const WORD = /[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu

/** The words of a text as they were written. */
export function words(text: string): string[] {
  return text.match(WORD) ?? []
}

/** The words of a question that carry its meaning, stemmed, each once. */
export function terms(text: string): string[] {
  const out: string[] = []
  for (const word of words(text)) {
    const lower = word.toLowerCase()
    if (STOP.has(lower) || lower.length < 3) continue
    const stemmed = stem(lower)
    if (!out.includes(stemmed)) out.push(stemmed)
  }
  return out
}

/**
 * Where a text holds the words of a question: the start and end of each whole word that shares a
 * stem with one of them. Whole words, so `four` is not marked inside `fourteen`.
 */
export function marks(text: string, question: string): [number, number][] {
  const asked = new Set(terms(question))
  const out: [number, number][] = []
  for (const match of text.matchAll(/[\p{L}\p{N}]+/gu)) {
    if (asked.has(stem(match[0].toLowerCase())))
      out.push([match.index, match.index + match[0].length])
  }
  return out
}

export interface Passage extends Cite {
  /** How many of the question's terms the paragraph holds. */
  score: number
  /** The words of the paragraph that matched, as they are written there. */
  matched: string[]
}

/**
 * The paragraphs of the sources that best answer a question, best first. A paragraph scores one
 * for each term it holds, and a term in the source's title adds a half. At most two paragraphs of
 * one source are kept, so an answer rests on more than one source when it can.
 */
export function passages(sources: Source[], question: string, limit = 3): Passage[] {
  const asked = terms(question)
  if (asked.length === 0) return []
  const found: Passage[] = []
  for (const source of sources) {
    const inTitle = new Set(words(source.title).map(stem))
    source.paragraphs.forEach((paragraph, index) => {
      const matched: string[] = []
      const seen = new Set<string>()
      for (const word of words(paragraph)) {
        const stemmed = stem(word)
        if (asked.includes(stemmed) && !seen.has(stemmed)) {
          seen.add(stemmed)
          matched.push(word)
        }
      }
      if (matched.length === 0) return
      const bonus = asked.filter((term) => inTitle.has(term)).length * 0.5
      found.push({ sourceId: source.id, paragraph: index, score: matched.length + bonus, matched })
    })
  }
  found.sort(
    (first, second) =>
      second.score - first.score ||
      first.sourceId.localeCompare(second.sourceId) ||
      first.paragraph - second.paragraph,
  )
  const perSource = new Map<string, number>()
  const out: Passage[] = []
  for (const passage of found) {
    const count = perSource.get(passage.sourceId) ?? 0
    if (count >= 2) continue
    perSource.set(passage.sourceId, count + 1)
    out.push(passage)
    if (out.length === limit) break
  }
  return out
}

/** Everything a message says, as one text: a person's words, or a reply's prose. */
export function spoken(message: Message): string {
  if (message.role === 'user') return message.text
  return message.parts
    .map((part) => (part.type === 'text' ? part.text : ''))
    .filter((text) => text !== '')
    .join('\n\n')
}

export interface ConversationHit {
  conversation: Conversation
  /** A line that holds the words: from a message, or empty when only the title matched. */
  excerpt: string
}

/**
 * The conversations that hold every word of a query, in their title or in any message. The words
 * are matched as written, without case, so the marks a list draws are the letters that matched.
 */
export function findConversations(conversations: Conversation[], query: string): ConversationHit[] {
  const asked = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (asked.length === 0)
    return conversations.map((conversation) => ({ conversation, excerpt: '' }))
  const out: ConversationHit[] = []
  for (const conversation of conversations) {
    const texts = conversation.messages.map(spoken)
    const all = [conversation.title, ...texts].join('\n').toLowerCase()
    if (!asked.every((word) => all.includes(word))) continue
    let excerpt = ''
    for (const text of texts) {
      const lower = text.toLowerCase()
      const at = asked.map((word) => lower.indexOf(word)).find((index) => index >= 0)
      if (at === undefined) continue
      const start = Math.max(0, text.lastIndexOf(' ', Math.max(0, at - 40)))
      const flat = text
        .slice(start, start + 140)
        // The marks of the reply's markdown are not words a person said.
        .replace(/\*\*|`|\[\d+\]|^#+\s/gm, '')
        .replace(/\s+/g, ' ')
        .trim()
      excerpt = `${start > 0 ? '…' : ''}${flat}${start + 140 < text.length ? '…' : ''}`
      break
    }
    out.push({ conversation, excerpt })
  }
  return out
}
