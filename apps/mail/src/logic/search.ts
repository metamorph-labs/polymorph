import { richTextPlainText } from '@polymorph/engine/rich-text'

import type { Conversation, Message } from '../data/types'
import { hasAttachments, latestAt } from './mailbox'

/**
 * Search over the whole mailbox but the trash. A query is words, and a conversation matches when
 * every word is in its subject, its people or its text. The filters narrow what matches.
 */

export interface SearchFilters {
  /** An address: only conversations that hold a message from it. */
  from: string | null
  labelId: string | null
  attachment: boolean
  /** ISO dates, both inclusive: the newest message falls between them. */
  after: string | null
  before: string | null
}

export const NO_FILTERS: SearchFilters = {
  from: null,
  labelId: null,
  attachment: false,
  after: null,
  before: null,
}

export const isFiltered = (filters: SearchFilters): boolean =>
  filters.from !== null ||
  filters.labelId !== null ||
  filters.attachment ||
  filters.after !== null ||
  filters.before !== null

export interface SearchHit {
  conversation: Conversation
  /** The message whose text holds the query, or the newest one when only the subject does. */
  message: Message
  /** A stretch of that message's text around the first word found. */
  excerpt: string
}

const EXCERPT = 150
const LEAD = 40

/** The words of a query, lower case, with nothing empty. */
export function wordsOf(query: string): string[] {
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter((word) => word !== '')
}

const people = (message: Message): string =>
  [message.from, ...message.to, ...message.cc]
    .map((party) => `${party.name} ${party.email}`)
    .join(' ')

/** The text around the first place any word is found, cut at word edges. */
export function excerptAround(text: string, words: readonly string[]): string {
  const lower = text.toLowerCase()
  const found = words
    .map((word) => lower.indexOf(word))
    .filter((at) => at !== -1)
    .sort((a, b) => a - b)[0]
  const flat = text.replace(/\s+/g, ' ')
  if (found === undefined || found <= LEAD) {
    return flat.length <= EXCERPT ? flat : `${flat.slice(0, EXCERPT).trimEnd()}…`
  }
  const from = flat.indexOf(' ', Math.max(0, found - LEAD)) + 1
  const piece = flat.slice(from, from + EXCERPT)
  return `…${piece.trimEnd()}${from + EXCERPT < flat.length ? '…' : ''}`
}

function passes(conversation: Conversation, filters: SearchFilters): boolean {
  if (conversation.place === 'trash') return false
  if (filters.labelId !== null && !conversation.labels.includes(filters.labelId)) return false
  if (filters.attachment && !hasAttachments(conversation)) return false
  const from = filters.from?.toLowerCase()
  if (
    from !== undefined &&
    !conversation.messages.some((message) => message.from.email.toLowerCase() === from)
  ) {
    return false
  }
  const day = latestAt(conversation).slice(0, 10)
  if (filters.after !== null && day < filters.after) return false
  if (filters.before !== null && day > filters.before) return false
  return true
}

/**
 * The conversations a query and its filters find, newest first. With no words the filters alone
 * decide, and with neither nothing is found.
 */
export function search(
  conversations: readonly Conversation[],
  query: string,
  filters: SearchFilters,
): SearchHit[] {
  const words = wordsOf(query)
  if (words.length === 0 && !isFiltered(filters)) return []
  const hits: SearchHit[] = []
  for (const conversation of conversations) {
    if (!passes(conversation, filters)) continue
    const subject = conversation.subject.toLowerCase()
    const texts = conversation.messages.map((message) => ({
      message,
      text: richTextPlainText(message.body),
    }))
    const everything = `${subject} ${texts
      .map(({ message, text }) => `${people(message)} ${text}`)
      .join(' ')}`.toLowerCase()
    if (!words.every((word) => everything.includes(word))) continue
    const held =
      texts.findLast(({ text }) => words.some((word) => text.toLowerCase().includes(word))) ??
      texts[texts.length - 1]
    if (held === undefined) continue
    hits.push({ conversation, message: held.message, excerpt: excerptAround(held.text, words) })
  }
  return hits.sort((a, b) =>
    latestAt(a.conversation) < latestAt(b.conversation)
      ? 1
      : latestAt(a.conversation) > latestAt(b.conversation)
        ? -1
        : 0,
  )
}

/** The address's query string for a search, with nothing that is unset. */
export function toQueryString(query: string, filters: SearchFilters, page: number): string {
  const params = new URLSearchParams()
  if (query.trim() !== '') params.set('q', query.trim())
  if (filters.from !== null) params.set('from', filters.from)
  if (filters.labelId !== null) params.set('label', filters.labelId)
  if (filters.attachment) params.set('has', 'attachment')
  if (filters.after !== null) params.set('after', filters.after)
  if (filters.before !== null) params.set('before', filters.before)
  if (page > 1) params.set('page', String(page))
  const text = params.toString()
  return text === '' ? '' : `?${text}`
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/
const day = (value: string | null): string | null =>
  value !== null && ISO_DAY.test(value) ? value : null

/** A search read back from an address's query string. */
export function fromQueryString(search: string): {
  query: string
  filters: SearchFilters
  page: number
} {
  const params = new URLSearchParams(search)
  const page = Number.parseInt(params.get('page') ?? '1', 10)
  return {
    query: params.get('q') ?? '',
    filters: {
      from: params.get('from'),
      labelId: params.get('label'),
      attachment: params.get('has') === 'attachment',
      after: day(params.get('after')),
      before: day(params.get('before')),
    },
    page: Number.isFinite(page) && page > 0 ? page : 1,
  }
}
