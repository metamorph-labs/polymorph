import { useSyncExternalStore } from 'react'

/**
 * Whether the command search is open, held apart from the view so the Help menu, the keys and the
 * search itself open and close it. One page draws the search (`CommandSearch`).
 */

let open = false
const listeners = new Set<() => void>()

function set(next: boolean) {
  if (open === next) return
  open = next
  for (const listener of listeners) listener()
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Opens the command search. */
export const openSearch = () => set(true)

/** Closes the command search. */
export const closeSearch = () => set(false)

/** Whether the command search is open. */
export const searchOpen = () => open

/** Whether the command search is open, for a part that draws with it. */
export const useSearchOpen = (): boolean => useSyncExternalStore(subscribe, searchOpen, searchOpen)
