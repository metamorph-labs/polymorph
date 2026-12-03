import type { AuditEvent } from '../data/types'

/**
 * The audit trail as a cursor-paged list returns it: a window of events after a cursor, and the
 * cursors on either side. The trail has no page numbers and the window holds no total, because a
 * trail grows at its head while it is read and a numbered page would shift under the reader.
 */

export interface AuditFilter {
  actorId: string | null
  /** The part of an action before its dot: `deploy`, `token`. */
  kind: string | null
  query: string
}

export function filterAudit(events: readonly AuditEvent[], filter: AuditFilter): AuditEvent[] {
  const query = filter.query.trim().toLowerCase()
  return events.filter(
    (event) =>
      (filter.actorId === null || event.actorId === filter.actorId) &&
      (filter.kind === null || event.action.startsWith(`${filter.kind}.`)) &&
      (query === '' ||
        event.target.toLowerCase().includes(query) ||
        event.action.toLowerCase().includes(query)),
  )
}

export interface AuditWindow {
  events: AuditEvent[]
  /** The id to pass as `before` for the newer window, or null at the head. */
  previous: string | null
  /** The id to pass as `after` for the older window, or null at the end. */
  next: string | null
  /** The place of the window's first event, from 1. */
  first: number
}

export type Cursor = { after: string } | { before: string } | null

/** A window of `size` events, newest first: from the head, after an event or before one. */
export function auditWindow(
  events: readonly AuditEvent[],
  cursor: Cursor,
  size: number,
): AuditWindow {
  let start = 0
  if (cursor !== null && 'after' in cursor) {
    const at = events.findIndex((event) => event.id === cursor.after)
    start = at < 0 ? 0 : at + 1
  } else if (cursor !== null) {
    const at = events.findIndex((event) => event.id === cursor.before)
    start = at < 0 ? 0 : Math.max(0, at - size)
  }
  const window = events.slice(start, start + size)
  const last = window[window.length - 1]
  return {
    events: window,
    previous: start > 0 ? (window[0]?.id ?? null) : null,
    next: last !== undefined && start + size < events.length ? last.id : null,
    first: start + 1,
  }
}
