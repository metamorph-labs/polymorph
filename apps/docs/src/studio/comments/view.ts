import type { ThreadTarget } from '@polymorph/project'
import { useSyncExternalStore } from 'react'

/**
 * What a designer is doing with the comments, apart from the project: whether the Comments panel
 * is open, which thread is open in it, the place a new comment is being written for, and whether
 * the list shows the open threads or the resolved ones. None of it is saved or undone.
 *
 * It is a store of its own so the comments need no field of the page's view store. The page that
 * draws the Comments panel at the end edge reads `open` to show it, and calls `closeComments`
 * from the panel's fold control. A pin and the C key open the panel through `openComments`.
 */

export interface CommentsView {
  /** Whether the Comments panel is open. */
  open: boolean
  /** The thread open in the panel, or `null` for the list. */
  thread: string | null
  /** The place a new comment is being written for, or `null`. */
  draft: ThreadTarget | null
  /** Which threads the list shows. */
  show: 'open' | 'resolved'
}

const START: CommentsView = { open: false, thread: null, draft: null, show: 'open' }

let view: CommentsView = START
const listeners = new Set<() => void>()

function set(change: Partial<CommentsView>) {
  const next = { ...view, ...change }
  if ((Object.keys(next) as (keyof CommentsView)[]).every((key) => next[key] === view[key])) return
  view = next
  for (const listener of listeners) listener()
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useCommentsView(): CommentsView {
  return useSyncExternalStore(
    subscribe,
    () => view,
    () => view,
  )
}

/** The comments' view as it is now, for a command that runs outside a drawing. */
export const commentsView = (): CommentsView => view

/** Opens the panel: at a thread, at a new comment for a place, or as it was. */
export function openComments(at: { thread?: string; draft?: ThreadTarget } = {}): void {
  set({
    open: true,
    ...(at.thread === undefined ? {} : { thread: at.thread, draft: null }),
    ...(at.draft === undefined ? {} : { draft: at.draft, thread: null }),
  })
}

export function closeComments(): void {
  set({ open: false, draft: null })
}

/** Opens a thread in the panel, or goes back to the list (`null`). */
export function showThread(thread: string | null): void {
  set({ thread, draft: null })
}

/** Starts a new comment for a place, or drops the one being written (`null`). */
export function draftFor(draft: ThreadTarget | null): void {
  set({ draft, thread: null })
}

export function showList(show: CommentsView['show']): void {
  set({ show, thread: null })
}

/** Back to the panel closed with nothing open, as a newly opened project starts. */
export function resetCommentsView(): void {
  set(START)
}
