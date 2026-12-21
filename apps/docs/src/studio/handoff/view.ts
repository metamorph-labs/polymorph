import { useSyncExternalStore } from 'react'

import { isTarget, type HandoffTarget } from './targets'

/**
 * What a person is doing with the handoff, apart from the project: whether the Handoff panel is
 * open, which of its tabs is on show, the framework its code is shown in and, while it hands off
 * several screens, the one on show. None of it is saved or undone.
 *
 * It is a store of its own so the handoff needs no field of the page's view store. The page that
 * draws the panel at the end edge reads `open` to show it and calls `closeHandoff` from the
 * panel's fold control; the bar's Handoff command and Shift with D call `toggleHandoff`.
 *
 * The framework is the developer's choice, not the project's, so it is kept in this browser
 * (`localStorage`) and a person who reads React finds React the next time.
 */

export type HandoffTab = 'code' | 'health' | 'guide'

export interface HandoffView {
  open: boolean
  tab: HandoffTab
  target: HandoffTarget
  /** The screen whose code is on show while several are handed off, by id, or `null` for the first. */
  screen: string | null
}

/** Where the framework a person last chose is kept in this browser. */
export const TARGET_KEY = 'polymorph-studio:handoff-target'

function storedTarget(): HandoffTarget {
  try {
    const stored = globalThis.localStorage?.getItem(TARGET_KEY)
    return isTarget(stored) ? stored : 'react'
  } catch {
    // A browser that refuses storage, such as one in a private mode, starts with React.
    return 'react'
  }
}

let view: HandoffView | null = null
const listeners = new Set<() => void>()

const current = (): HandoffView => {
  view ??= { open: false, tab: 'code', target: storedTarget(), screen: null }
  return view
}

function set(change: Partial<HandoffView>) {
  const was = current()
  const next = { ...was, ...change }
  if ((Object.keys(next) as (keyof HandoffView)[]).every((key) => next[key] === was[key])) return
  view = next
  for (const listener of listeners) listener()
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useHandoffView(): HandoffView {
  return useSyncExternalStore(subscribe, current, current)
}

/** The handoff's view as it is now, for a command that runs outside a drawing. */
export const handoffView = (): HandoffView => current()

/** Opens the panel, at a tab or at the one it was on. */
export function openHandoff(tab?: HandoffTab): void {
  set({ open: true, ...(tab === undefined ? {} : { tab }) })
}

export function closeHandoff(): void {
  set({ open: false })
}

/** Opens the panel when it is closed and closes it when it is open. */
export function toggleHandoff(): void {
  set({ open: !current().open })
}

export function showHandoffTab(tab: HandoffTab): void {
  set({ tab })
}

/** Shows the code in another framework, and keeps the choice in this browser. */
export function chooseTarget(target: HandoffTarget): void {
  set({ target })
  try {
    globalThis.localStorage?.setItem(TARGET_KEY, target)
  } catch {
    // Kept for this visit only where the browser refuses storage.
  }
}

/** Shows one of several screens' code. */
export function showHandoffScreen(screen: string | null): void {
  set({ screen })
}

/** Back to the panel closed on its first tab, as a newly opened project starts; the framework stays. */
export function resetHandoffView(): void {
  set({ open: false, tab: 'code', screen: null })
}
