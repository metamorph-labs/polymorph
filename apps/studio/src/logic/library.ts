import type { Picture, Version } from '../data/types'

/** The library's reading of its pictures: which ones a query holds, in what order, on which page. */

export type View = 'all' | 'starred' | 'deleted'
export type Sort = 'newest' | 'oldest' | 'name' | 'largest'

/** The album value that means "in no album". */
export const UNSORTED = 'unsorted'

export interface Query {
  text: string
  /** An album's id, `UNSORTED`, or null for every album. */
  album: string | null
  /** A picture must carry every one of these. */
  tags: string[]
  view: View
  sort: Sort
}

export const EVERYTHING: Query = { text: '', album: null, tags: [], view: 'all', sort: 'newest' }

/** The picture as it is now: its last version. */
export function currentOf(picture: Picture): Version {
  const last = picture.versions[picture.versions.length - 1]
  if (last === undefined) throw new Error(`library: picture ${picture.id} has no version`)
  return last
}

const fold = (text: string) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')

/** Whether a picture answers a query's text: every word is in its name, its tags or its description. */
export function matchesText(picture: Picture, text: string): boolean {
  const words = fold(text).split(/\s+/).filter(Boolean)
  if (words.length === 0) return true
  const hay = fold([picture.name, picture.alt, ...picture.tags].join(' '))
  return words.every((word) => hay.includes(word))
}

export function matches(picture: Picture, query: Query): boolean {
  const deleted = picture.deletedAt !== null
  if (query.view === 'deleted') {
    if (!deleted) return false
  } else if (deleted) return false
  if (query.view === 'starred' && !picture.starred) return false
  if (query.album === UNSORTED && picture.albumId !== null) return false
  if (query.album !== null && query.album !== UNSORTED && picture.albumId !== query.album) {
    return false
  }
  if (!query.tags.every((tag) => picture.tags.includes(tag))) return false
  return matchesText(picture, query.text)
}

const ORDER: Record<Sort, (a: Picture, b: Picture) => number> = {
  newest: (a, b) => b.addedAt.localeCompare(a.addedAt),
  oldest: (a, b) => a.addedAt.localeCompare(b.addedAt),
  name: (a, b) => a.name.localeCompare(b.name, 'en'),
  largest: (a, b) => currentOf(b).bytes - currentOf(a).bytes,
}

/** The pictures a query holds, in its order. A tie keeps the newest first. */
export function find(pictures: readonly Picture[], query: Query): Picture[] {
  return pictures
    .filter((picture) => matches(picture, query))
    .sort((a, b) => ORDER[query.sort](a, b) || ORDER.newest(a, b) || a.id.localeCompare(b.id))
}

/** Whether a query narrows the library at all. The view and the order do not. */
export const isNarrowed = (query: Query): boolean =>
  query.text.trim() !== '' || query.album !== null || query.tags.length > 0

export interface Page<T> {
  items: T[]
  /** The page shown, from 1. A page past the end is the last one. */
  page: number
  pageCount: number
}

export function pageOf<T>(list: readonly T[], page: number, size: number): Page<T> {
  const pageCount = Math.max(1, Math.ceil(list.length / size))
  const shown = Math.min(pageCount, Math.max(1, Math.floor(page) || 1))
  return { items: list.slice((shown - 1) * size, shown * size), page: shown, pageCount }
}

/** Every tag the live pictures carry, most used first. */
export function tagsOf(pictures: readonly Picture[]): { tag: string; count: number }[] {
  const counts = new Map<string, number>()
  for (const picture of pictures) {
    if (picture.deletedAt !== null) continue
    for (const tag of picture.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1)
  }
  return [...counts]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))
}

/** The pictures before and after one in a list, or null at an end. */
export function neighbours<T extends { id: string }>(
  list: readonly T[],
  id: string,
): { previous: T | null; next: T | null; index: number } {
  const index = list.findIndex((item) => item.id === id)
  if (index === -1) return { previous: null, next: null, index }
  return { previous: list[index - 1] ?? null, next: list[index + 1] ?? null, index }
}

/** The bytes every version of every picture takes, deleted ones included. */
export const bytesOf = (pictures: readonly Picture[]): number =>
  pictures.reduce(
    (sum, picture) => sum + picture.versions.reduce((held, version) => held + version.bytes, 0),
    0,
  )

/** A tag as the library keeps it: lower case, single spaces, no leading `#`. */
export const cleanTag = (raw: string): string =>
  raw.trim().replace(/^#+/, '').replace(/\s+/g, ' ').toLowerCase()

/** A name no picture in `taken` has: the name, or the name with the first free number. */
export function freeName(name: string, taken: readonly string[]): string {
  if (!taken.includes(name)) return name
  let count = 2
  while (taken.includes(`${name} (${count})`)) count += 1
  return `${name} (${count})`
}

/** A file's name without its extension, as a picture's first name. */
export function nameFromFile(file: string): string {
  const base = file
    .replace(/\.[a-z0-9]{1,5}$/i, '')
    .replace(/[_-]+/g, ' ')
    .trim()
  return base === '' ? file : base
}
