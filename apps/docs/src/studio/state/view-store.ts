/**
 * Studio's view: what a person is looking at, apart from the project. The selection, the canvas's
 * place and zoom, which panels are open, and how the preview shows a screen: on which device, in
 * which mode and direction, in which state. None of it is in the project's files or its history,
 * so looking around never makes a change to save or to undo.
 *
 * The selection holds lasting ids, never places in a tree, so a selected element stays selected
 * when it moves.
 */

import type { Pairing } from '@polymorph/project'

/** Where the canvas's content is drawn and at what scale (`harness/studio/view.ts`). */
export interface CanvasPlace {
  x: number
  y: number
  zoom: number
}

/** A device the preview draws a screen at: a named one, or a width in CSS pixels. */
export type Device = 'phone' | 'tablet' | 'desktop' | number

/** The width of each named device, in CSS pixels. */
export const DEVICE_WIDTHS = { phone: 390, tablet: 834, desktop: 1280 } as const

/** The width a device draws at. */
export const deviceWidth = (device: Device): number =>
  typeof device === 'number' ? device : DEVICE_WIDTHS[device]

/** What the system sheet shows: the members it lists, the modes and state it draws, the one open. */
export interface SheetView {
  /** The words a member's name or purpose holds. */
  query: string
  /** The category listed, as the registry's tier, or `null` for every category. */
  category: string | null
  /** The modes each member is drawn in. */
  modes: 'both' | 'light' | 'dark'
  /** The state each member is drawn in: at rest, or hover, focus, pressed, disabled or error. */
  state: 'rest' | 'hover' | 'focus' | 'pressed' | 'disabled' | 'error'
  /** The member whose tokens and exceptions are open, by name, or `null`. */
  member: string | null
}

/** The sheet as it opens: every member, both modes, at rest. */
export const SHEET_START: SheetView = {
  query: '',
  category: null,
  modes: 'both',
  state: 'rest',
  member: null,
}

export interface StudioView {
  /** The lasting ids of what is selected: screens, elements, frames. */
  selection: readonly string[]
  canvas: CanvasPlace
  /** Which of Studio's panels are open. */
  panels: { design: boolean; history: boolean }
  /** What the space under the bar shows: the project's screens or its system sheet. */
  area: 'screens' | 'sheet'
  /** What the system sheet shows. */
  sheet: SheetView
  /** The device the preview draws at. */
  device: Device
  /** The mode the preview shows a screen in. */
  mode: 'light' | 'dark'
  /** The direction of text the preview shows a screen in. */
  dir: 'ltr' | 'rtl'
  /** The screen on show, by id, or `null` for the project's first. */
  screen: string | null
  /** The state of the screen on show, by id, or `null` for its first. */
  state: string | null
  /** The system and palette the design panel edits, or `null` for the project's main pairing. */
  pairing: Pairing | null
}

export const START: StudioView = {
  selection: [],
  canvas: { x: 0, y: 0, zoom: 1 },
  panels: { design: true, history: false },
  area: 'screens',
  sheet: SHEET_START,
  device: 'desktop',
  mode: 'light',
  dir: 'ltr',
  screen: null,
  state: null,
  pairing: null,
}

export interface ViewStore {
  subscribe(listener: () => void): () => void
  getSnapshot(): StudioView
  /** Changes some of the view. A change that leaves every field as it was notifies no one. */
  set(change: Partial<StudioView>): void
  /** The view a newly opened project starts with: nothing selected, the first screen on show. */
  reset(): void
}

/** Whether a change leaves the view as it was. */
function same(view: StudioView, change: Partial<StudioView>): boolean {
  return (Object.keys(change) as (keyof StudioView)[]).every((key) => {
    const value = change[key]
    const held = view[key]
    if (Array.isArray(value) && Array.isArray(held)) {
      return value.length === held.length && value.every((item, index) => item === held[index])
    }
    if (typeof value === 'object' && value !== null && typeof held === 'object' && held !== null) {
      const fields = Object.keys(value) as (keyof typeof value)[]
      return fields.every((field) => value[field] === held[field])
    }
    return value === held
  })
}

/** A new view store, at the start view or at `initial`. */
export function createViewStore(initial: Partial<StudioView> = {}): ViewStore {
  let view: StudioView = { ...START, ...initial }
  const listeners = new Set<() => void>()
  const notify = () => {
    for (const listener of listeners) listener()
  }
  return {
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    getSnapshot: () => view,
    set(change) {
      if (same(view, change)) return
      view = { ...view, ...change }
      notify()
    },
    reset() {
      view = { ...view, selection: [], screen: null, state: null, pairing: null }
      notify()
    },
  }
}
