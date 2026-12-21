import { useSyncExternalStore } from 'react'

/**
 * The name a person's comments are signed with. It is asked once, before their first comment, and
 * kept in this browser, never in the project: a project is shared, and each person who opens it
 * signs with their own name.
 */

/** The browser storage key the name is kept under. */
export const AUTHOR_KEY = 'polymorph-studio:author'

/** The longest name, in characters. */
export const AUTHOR_LIMIT = 60

const listeners = new Set<() => void>()

/** The name given in this page, for a browser whose storage is off. */
let held = ''

/** The name this browser keeps, or `''` before one is given or where storage is off. */
export function readAuthor(): string {
  try {
    return localStorage.getItem(AUTHOR_KEY)?.trim().slice(0, AUTHOR_LIMIT) ?? ''
  } catch {
    return ''
  }
}

/**
 * Keeps the name for the comments to come. Where the browser keeps nothing, the name lasts as
 * long as the page.
 */
export function keepAuthor(name: string): void {
  const next = name.trim().slice(0, AUTHOR_LIMIT)
  held = next
  try {
    if (next === '') localStorage.removeItem(AUTHOR_KEY)
    else localStorage.setItem(AUTHOR_KEY, next)
  } catch {
    /* storage is off: the name is kept for this page only */
  }
  for (const listener of listeners) listener()
}

const current = () => readAuthor() || held

function subscribe(listener: () => void) {
  listeners.add(listener)
  // A name given in another tab reaches this one.
  const onStorage = (event: StorageEvent) => {
    if (event.key === AUTHOR_KEY) listener()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

/** The name comments are signed with, or `''` while none has been given. */
export function useAuthor(): string {
  return useSyncExternalStore(subscribe, current, () => '')
}
