import { useSyncExternalStore } from 'react'

/**
 * What a designer is doing with the canvas's notes, apart from the project: which notes are
 * selected, which one's text is being edited, where the middle of the canvas on show is (where a
 * new note goes) and how tall each note was drawn. None of it is saved or undone.
 *
 * It is a store of its own so the notes need no field of the page's view store. The page may
 * hold the canvas's selection in its view store instead; then `selectNotes` and `useNotesView`
 * are the two places to point at it, and every other part of the notes keeps working.
 */

export interface NotesView {
  /** The selected notes' ids, in the order they were selected. */
  selected: readonly string[]
  /** The note whose text is being edited where it is drawn, or `null`. */
  editing: string | null
}

const START: NotesView = { selected: [], editing: null }

let view: NotesView = START
const listeners = new Set<() => void>()

function set(change: Partial<NotesView>) {
  const next = { ...view, ...change }
  const same =
    next.editing === view.editing &&
    next.selected.length === view.selected.length &&
    next.selected.every((id, index) => id === view.selected[index])
  if (same) return
  view = next
  for (const listener of listeners) listener()
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** The notes' view, read by a part that draws again when it changes. */
export function useNotesView(): NotesView {
  return useSyncExternalStore(
    subscribe,
    () => view,
    () => view,
  )
}

/** The notes' view as it is now, for a command that runs outside a drawing. */
export const notesView = (): NotesView => view

/** Selects these notes, and ends an edit of any other. */
export function selectNotes(ids: readonly string[]): void {
  set({
    selected: ids,
    editing: view.editing !== null && ids.includes(view.editing) ? view.editing : null,
  })
}

/** Starts editing a note's text where it is drawn, selecting it, or ends the edit (`null`). */
export function editNote(id: string | null): void {
  set(id === null ? { editing: null } : { selected: [id], editing: id })
}

/** Back to nothing selected and nothing edited, as a newly opened project starts. */
export function resetNotesView(): void {
  set(START)
  centre = null
  heights.clear()
}

/* Where the canvas on show is and how tall each note was drawn: read when they are needed, never
   drawn from, so they notify no one. */

let centre: { x: number; y: number } | null = null
const heights = new Map<string, number>()

/** The middle of the canvas on show, in canvas units, as the notes layer last measured it. */
export const shownCentre = () => centre

export function setShownCentre(next: { x: number; y: number }) {
  centre = next
}

/** How tall each note was last drawn, in canvas units. */
export const noteHeights = (): ReadonlyMap<string, number> => heights

export function setNoteHeight(id: string, height: number) {
  heights.set(id, height)
}
