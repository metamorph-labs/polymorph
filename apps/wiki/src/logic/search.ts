import type { Page } from '../data/types'
import { plain } from './body'
import { isLive } from './tree'

/** Search over every live page: which pages hold the words, where, and in what order they come. */

export type Within = 'any' | 'week' | 'month' | 'quarter' | 'year'
export type SortBy = 'relevance' | 'updated' | 'title'

export interface Query {
  text: string
  spaceId: string | null
  /** A person who wrote any version of the page. */
  authorId: string | null
  within: Within
  sort: SortBy
}

export interface Hit {
  page: Page
  /** The stretch of the page's text around the first match, or its opening when the title matched. */
  excerpt: string
  score: number
}

const DAYS: Record<Within, number> = { any: Infinity, week: 7, month: 30, quarter: 90, year: 365 }
const DAY_MS = 86_400_000
const EXCERPT = 220
const LEAD = 60

/** The words of a query, lower case, without the empty ones. */
export function terms(text: string): string[] {
  return text
    .toLowerCase()
    .split(/\s+/)
    .filter((word) => word !== '')
}

/** The people who wrote any version of a page, the latest first, each once. */
export function contributors(page: Page): string[] {
  const out: string[] = []
  for (const version of [...page.versions].reverse()) {
    if (!out.includes(version.by)) out.push(version.by)
  }
  return out
}

function excerptAt(text: string, at: number): string {
  if (text.length <= EXCERPT) return text
  let start = Math.max(0, at - LEAD)
  if (start > 0) {
    const space = text.indexOf(' ', start)
    start = space === -1 || space > at ? start : space + 1
  }
  let end = Math.min(text.length, start + EXCERPT)
  if (end < text.length) {
    const space = text.lastIndexOf(' ', end)
    end = space <= start ? end : space
  }
  return `${start > 0 ? '…' : ''}${text.slice(start, end)}${end < text.length ? '…' : ''}`
}

const count = (text: string, word: string): number => text.split(word).length - 1

/** The live pages that hold every word of the query and pass its filters, in the query's order. */
export function search(pages: Page[], query: Query, now: string): Hit[] {
  const words = terms(query.text)
  const oldest = new Date(now).getTime() - DAYS[query.within] * DAY_MS
  const hits: Hit[] = []
  for (const page of pages) {
    if (!isLive(page)) continue
    if (query.spaceId !== null && page.spaceId !== query.spaceId) continue
    if (query.authorId !== null && !contributors(page).includes(query.authorId)) continue
    if (new Date(page.updatedAt).getTime() < oldest) continue
    const text = plain(page.body)
    const title = page.title.toLowerCase()
    const lower = text.toLowerCase()
    if (!words.every((word) => title.includes(word) || lower.includes(word))) continue
    let score = 0
    let first = -1
    for (const word of words) {
      if (title.includes(word)) score += 12
      score += Math.min(8, count(lower, word))
      const at = lower.indexOf(word)
      if (at !== -1 && (first === -1 || at < first)) first = at
    }
    hits.push({ page, excerpt: excerptAt(text, Math.max(0, first)), score })
  }
  const byUpdated = (a: Hit, b: Hit) => b.page.updatedAt.localeCompare(a.page.updatedAt)
  if (query.sort === 'title') return hits.sort((a, b) => a.page.title.localeCompare(b.page.title))
  if (query.sort === 'updated' || words.length === 0) return hits.sort(byUpdated)
  return hits.sort((a, b) => b.score - a.score || byUpdated(a, b))
}

/** One page of a list, with how many pages the list makes. A page past the end reads as the last. */
export function pageOf<Item>(
  items: Item[],
  page: number,
  size: number,
): { items: Item[]; page: number; pageCount: number } {
  const pageCount = Math.max(1, Math.ceil(items.length / size))
  const at = Math.min(Math.max(1, page), pageCount)
  return { items: items.slice((at - 1) * size, at * size), page: at, pageCount }
}

export const NO_FILTERS: Omit<Query, 'text'> = {
  spaceId: null,
  authorId: null,
  within: 'any',
  sort: 'relevance',
}

const WITHIN: readonly Within[] = ['any', 'week', 'month', 'quarter', 'year']
const SORTS: readonly SortBy[] = ['relevance', 'updated', 'title']

export const isFiltered = (query: Query): boolean =>
  query.spaceId !== null || query.authorId !== null || query.within !== 'any'

/** The query and the page of results an address's query string names. */
export function fromQueryString(search: string): { query: Query; page: number } {
  const params = new URLSearchParams(search)
  const within = params.get('within') as Within
  const sort = params.get('sort') as SortBy
  const page = Number(params.get('page'))
  return {
    query: {
      text: (params.get('q') ?? '').trim(),
      spaceId: params.get('space'),
      authorId: params.get('author'),
      within: WITHIN.includes(within) ? within : 'any',
      sort: SORTS.includes(sort) ? sort : 'relevance',
    },
    page: Number.isInteger(page) && page > 0 ? page : 1,
  }
}

/** The query string that names a query and a page of its results. What is at its default is left out. */
export function toQueryString(query: Query, page = 1): string {
  const params = new URLSearchParams()
  if (query.text.trim() !== '') params.set('q', query.text.trim())
  if (query.spaceId !== null) params.set('space', query.spaceId)
  if (query.authorId !== null) params.set('author', query.authorId)
  if (query.within !== 'any') params.set('within', query.within)
  if (query.sort !== 'relevance') params.set('sort', query.sort)
  if (page > 1) params.set('page', String(page))
  const text = params.toString()
  return text === '' ? '' : `?${text}`
}
