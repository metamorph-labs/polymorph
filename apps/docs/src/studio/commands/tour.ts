import type { TourStep } from '@polymorph/react-ui'
import { useSyncExternalStore } from 'react'

import { chordText } from '../shell/keys'
import { SEARCH_USES } from './catalogue'

/**
 * The first-time tour: a few steps that point at the design panel, the canvas, the inspector,
 * the bar's commands with Play among them, and the Help menu. It shows the first time a project is
 * on show in a browser, and the Help menu's "Show the tour" shows it again. Once it has been
 * shown, the browser remembers it under `TOUR_KEY` and it never shows by itself again, whether
 * the designer went through it, skipped it or left the page.
 */

/** The names of the parts the steps point at, which the page puts `Tour.Target`s around. */
export const TOUR_TARGETS = {
  design: 'studio-design-panel',
  canvas: 'studio-canvas',
  inspector: 'studio-inspector',
  commands: 'studio-commands',
  help: 'studio-help',
} as const

/** The steps, in order. */
export function tourSteps(mac?: boolean): TourStep[] {
  const find = chordText(SEARCH_USES.find.keys[0], mac)
  return [
    {
      id: 'design',
      target: TOUR_TARGETS.design,
      side: 'right',
      title: 'Your design system',
      body: 'Choose your colours, type, corners and spacing here. Every screen follows them, so a change here reaches every screen.',
    },
    {
      id: 'canvas',
      target: TOUR_TARGETS.canvas,
      side: 'top',
      title: 'The canvas',
      body: 'Every screen of your project, side by side. Select a frame to arrange it, double-click it to work on its screen, and add a screen here.',
    },
    {
      id: 'inspector',
      target: TOUR_TARGETS.inspector,
      side: 'left',
      title: 'The inspector',
      body: 'Whatever you select shows here, with what you can change on it, such as where a button leads.',
    },
    {
      id: 'play',
      target: TOUR_TARGETS.commands,
      title: 'Play your screens',
      body: 'Play shows your screens as someone would use them, from one press to the next. Comments and Handoff are here too.',
    },
    {
      id: 'find',
      target: TOUR_TARGETS.help,
      title: 'Find any command',
      body: `Press ${find} to find any command by name, and ? to see every key. Help shows this tour again.`,
    },
  ]
}

/** The words the tour's own controls say. */
export const TOUR_MESSAGES = {
  next: 'Next',
  previous: 'Back',
  done: 'Done',
  close: 'Skip the tour',
  position: (position: number, count: number) => `${String(position)} of ${String(count)}`,
}

/** Where the browser remembers that the tour was shown. */
export const TOUR_KEY = 'polymorph-studio:tour'

/** Whether the tour was shown here when the browser could not remember it. */
let shownHere = false

/** The browser's storage, or `null` where the page may not use it. */
function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

/** Whether this browser has shown the tour. */
export function tourSeen(): boolean {
  try {
    return shownHere || storage()?.getItem(TOUR_KEY) !== null
  } catch {
    return shownHere
  }
}

/** Remembers that the tour has been shown. */
export function markTourSeen(): void {
  shownHere = true
  try {
    storage()?.setItem(TOUR_KEY, 'seen')
  } catch {
    // A browser that keeps nothing still does not show the tour twice in one visit.
  }
}

/** Forgets that the tour was shown, for a test that opens Studio as if for the first time. */
export function forgetTour(): void {
  shownHere = false
  try {
    storage()?.removeItem(TOUR_KEY)
  } catch {
    // Nothing was kept.
  }
  set({ open: false, step: 0 })
}

/** Whether the tour is on show, and at which step. */
export interface TourState {
  open: boolean
  step: number
}

let state: TourState = { open: false, step: 0 }
const listeners = new Set<() => void>()

function set(next: TourState) {
  if (next.open === state.open && next.step === state.step) return
  state = next
  for (const listener of listeners) listener()
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

const current = () => state

/** Shows the tour from its first step, and remembers that it was shown. */
export function showTour(): void {
  markTourSeen()
  set({ open: true, step: 0 })
}

/** Moves the tour to a step. */
export const showTourStep = (step: number) => set({ ...state, step })

/** Ends the tour. */
export const endTour = () => set({ ...state, open: false })

/** Whether the tour is on show, and at which step. */
export const useTourState = (): TourState => useSyncExternalStore(subscribe, current, current)
