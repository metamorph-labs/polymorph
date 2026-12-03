import type { Page, Thread } from '../data/types'
import { plain } from './body'

/** What happened in the wiki, read from the pages' versions and the comment threads. */

export type EventKind = 'created' | 'edited' | 'commented' | 'resolved'

export interface WikiEvent {
  id: string
  kind: EventKind
  pageId: string
  by: string
  at: string
  /** The change note, or the comment's opening words. */
  detail: string
  /** The version an edit published. */
  version?: number
}

const OPENING = 120

/** Every event, the newest first. */
export function events(pages: Page[], threads: Thread[]): WikiEvent[] {
  const out: WikiEvent[] = []
  for (const page of pages) {
    for (const version of page.versions) {
      out.push({
        id: `${page.id}:v${version.number}`,
        kind: version.number === 1 ? 'created' : 'edited',
        pageId: page.id,
        by: version.by,
        at: version.at,
        detail: version.note,
        version: version.number,
      })
    }
  }
  const held = new Set(pages.map((page) => page.id))
  for (const thread of threads) {
    if (!held.has(thread.pageId)) continue
    for (const comment of thread.comments) {
      const words = plain(comment.body)
      out.push({
        id: `${thread.id}:${comment.id}`,
        kind: 'commented',
        pageId: thread.pageId,
        by: comment.by,
        at: comment.at,
        detail: words.length > OPENING ? `${words.slice(0, OPENING).trimEnd()}…` : words,
      })
    }
    if (thread.resolvedAt !== null && thread.resolvedBy !== null) {
      out.push({
        id: `${thread.id}:resolved`,
        kind: 'resolved',
        pageId: thread.pageId,
        by: thread.resolvedBy,
        at: thread.resolvedAt,
        detail: thread.quote,
      })
    }
  }
  return out.sort((a, b) => b.at.localeCompare(a.at) || a.id.localeCompare(b.id))
}

/** The events of the last `days` days. */
export function since(list: WikiEvent[], now: string, days: number): WikiEvent[] {
  const oldest = new Date(new Date(now).getTime() - days * 86_400_000).toISOString()
  return list.filter((event) => event.at >= oldest)
}
