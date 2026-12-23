import { newId, type Note, type Operation, type Project } from '@polymorph/project'

import type { Rect } from '../screen/hit'

/**
 * Notes and labels on the canvas, as the core holds them (`Note` in `canvas.json`): a note is a
 * card of text a designer leaves beside the screens, and a label is larger text with no card,
 * such as the name of a flow above its screens. Each change here is the operations of one step.
 *
 * Every place and width is in canvas units, the frames' own CSS pixels at zoom 1.
 */

export type NoteKind = Note['kind']

/** The width a new note or label has. */
export const NEW_WIDTH: Record<NoteKind, number> = { note: 240, label: 480 }

/** The least and most width a note or label may have. */
export const WIDTH_LIMITS = { min: 96, max: 2400 } as const

/** How far an arrow key moves a note, and how far with Shift held. */
export const NUDGE = 8
export const NUDGE_LARGE = 64

/** How far a key changes a note's width, and how far with Shift held. */
export const WIDTH_STEP = 16
export const WIDTH_STEP_LARGE = 64

/** How far a new note is put from one already at its place, so two never hide each other. */
const CASCADE = 24

/** The most characters a note holds. */
export const NOTE_LIMIT = 4000

/** The kind's name in a sentence: "note" or "label". */
export const kindWord = (kind: NoteKind) => (kind === 'note' ? 'note' : 'label')

/** A width kept within the limits, in whole units. */
export const clampWidth = (width: number) =>
  Math.round(Math.min(WIDTH_LIMITS.max, Math.max(WIDTH_LIMITS.min, width)))

/** The first words of a text, on one line, for a name or a step's label. */
export function firstWords(text: string, most = 40): string {
  const line = text.replace(/\s+/g, ' ').trim()
  return line.length > most ? `${line.slice(0, most - 1).trimEnd()}…` : line
}

/** What a note is called to a person: "Note: Ask Ana about the empty state", or "Empty note". */
export function noteName(note: Pick<Note, 'kind' | 'text'>): string {
  const words = firstWords(note.text)
  if (words === '') return note.kind === 'note' ? 'Empty note' : 'Empty label'
  return `${note.kind === 'note' ? 'Note' : 'Label'}: ${words}`
}

/** The notes of the project by id. */
export const notesById = (project: Project) =>
  new Map(project.canvas.notes.map((note) => [note.id, note]))

/**
 * A place for a new note near `at`: `at` itself, or a step down and along from each note already
 * there, so a second note added without moving the canvas is not drawn over the first.
 */
export function freePlace(project: Project, at: { x: number; y: number }) {
  let place = { x: Math.round(at.x), y: Math.round(at.y) }
  const taken = new Set(project.canvas.notes.map((note) => `${note.x},${note.y}`))
  while (taken.has(`${place.x},${place.y}`)) {
    place = { x: place.x + CASCADE, y: place.y + CASCADE }
  }
  return place
}

/** How far from a frame a note about it goes, in canvas units. */
const BESIDE_FRAME = 24

/** About how tall a new note is drawn, in canvas units, for finding it room. */
export const NOTE_HEIGHT = 120

const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

/**
 * Where a new note goes so that it covers no screen: beside `about`, the selected frame, at the
 * first of its sides with room, else at `at`. A note that would land on a frame there goes beside
 * that frame instead. Where every side is taken, it goes under the frame all the same.
 */
export function clearPlace(
  project: Project,
  kind: NoteKind,
  at: { x: number; y: number },
  about: Rect | null = null,
): { x: number; y: number } {
  const size = { width: NEW_WIDTH[kind], height: NOTE_HEIGHT }
  const taken: Rect[] = [
    ...project.canvas.frames,
    ...project.canvas.notes.map((note) => ({ ...note, height: NOTE_HEIGHT })),
  ]
  const frame =
    about ?? project.canvas.frames.find((each) => overlaps({ ...at, ...size }, each)) ?? null
  if (frame === null) return freePlace(project, at)
  const below = { x: frame.x, y: frame.y + frame.height + BESIDE_FRAME }
  const sides = [
    { x: frame.x + frame.width + BESIDE_FRAME, y: frame.y },
    below,
    { x: frame.x - size.width - BESIDE_FRAME, y: frame.y },
  ]
  const clear = sides.find((side) => !taken.some((box) => overlaps({ ...side, ...size }, box)))
  return freePlace(project, clear ?? below)
}

/** A new note or label, with its top start corner at `at`, holding `text`. */
export function newNote(
  kind: NoteKind,
  at: { x: number; y: number },
  text = '',
  id: string = newId('note'),
): Note {
  return { id, x: Math.round(at.x), y: Math.round(at.y), width: NEW_WIDTH[kind], text, kind }
}

/** The step that adds a note to the canvas, drawn over every note before it. */
export function addNote(note: Note): { ops: Operation[]; label: string } {
  return { ops: [{ type: 'note.add', note }], label: `Add a ${kindWord(note.kind)}` }
}

/**
 * The step that moves notes by `dx` and `dy`. A note keeps whole units, and a note that would not
 * move takes no operation.
 */
export function moveNotes(
  project: Project,
  ids: readonly string[],
  dx: number,
  dy: number,
): { ops: Operation[]; label: string } {
  const notes = notesById(project)
  const ops: Operation[] = []
  for (const id of ids) {
    const note = notes.get(id)
    if (note === undefined) continue
    const x = Math.round(note.x + dx)
    const y = Math.round(note.y + dy)
    if (x !== note.x) ops.push({ type: 'note.set', id, field: 'x', value: x })
    if (y !== note.y) ops.push({ type: 'note.set', id, field: 'y', value: y })
  }
  const one = ids.length === 1 ? notes.get(ids[0]!) : undefined
  return { ops, label: one === undefined ? 'Move notes' : `Move the ${kindWord(one.kind)}` }
}

/** The step that sets a note's width, kept within the limits; no operation when it is the same. */
export function setWidth(project: Project, id: string, width: number): Operation[] {
  const note = notesById(project).get(id)
  const next = clampWidth(width)
  return note === undefined || note.width === next
    ? []
    : [{ type: 'note.set', id, field: 'width', value: next }]
}

/** The step that sets a note's text; no operation when it is the same. */
export function setText(project: Project, id: string, text: string): Operation[] {
  const note = notesById(project).get(id)
  const next = text.slice(0, NOTE_LIMIT)
  return note === undefined || note.text === next
    ? []
    : [{ type: 'note.set', id, field: 'text', value: next }]
}

/** The step that makes a note a label, or a label a note. */
export function setKind(project: Project, id: string, kind: NoteKind): Operation[] {
  const note = notesById(project).get(id)
  return note === undefined || note.kind === kind
    ? []
    : [{ type: 'note.set', id, field: 'kind', value: kind }]
}

/**
 * The step that removes notes, with the comment threads pinned to them: a thread on a note that
 * is gone has nothing to show. Undo brings both back. `threads` counts the threads it removes.
 */
export function removeNotes(
  project: Project,
  ids: readonly string[],
): { ops: Operation[]; label: string; threads: number } {
  const notes = notesById(project)
  const gone = ids.filter((id) => notes.has(id))
  const on = project.comments.filter(
    (thread) => 'note' in thread.on && gone.includes(thread.on.note),
  )
  const ops: Operation[] = [
    ...on.map((thread): Operation => ({ type: 'thread.remove', id: thread.id })),
    ...gone.map((id): Operation => ({ type: 'note.remove', id })),
  ]
  const one = gone.length === 1 ? notes.get(gone[0]!) : undefined
  return {
    ops,
    label:
      one === undefined
        ? `Delete ${String(gone.length)} notes`
        : `Delete the ${kindWord(one.kind)}`,
    threads: on.length,
  }
}

/** The step that adds a copy of each note beside it, and the copies' ids in the same order. */
export function duplicateNotes(
  project: Project,
  ids: readonly string[],
): { ops: Operation[]; label: string; copies: string[] } {
  const notes = notesById(project)
  const copies: string[] = []
  const ops: Operation[] = []
  for (const id of ids) {
    const note = notes.get(id)
    if (note === undefined) continue
    const copy = { ...note, id: newId('note'), x: note.x + CASCADE, y: note.y + CASCADE }
    copies.push(copy.id)
    ops.push({ type: 'note.add', note: copy })
  }
  const one = copies.length === 1 ? notes.get(ids.find((id) => notes.has(id))!) : undefined
  return {
    ops,
    label: one === undefined ? 'Duplicate notes' : `Duplicate the ${kindWord(one.kind)}`,
    copies,
  }
}

/** A box on the canvas. */
export interface CanvasBox {
  x: number
  y: number
  width: number
  height: number
}

/** The height a note is taken to have before it has been drawn and measured. */
export const UNMEASURED_HEIGHT = 120

/** Each note's box, with the height it was drawn at where it has been measured. */
export function noteBoxes(
  project: Project,
  heights: ReadonlyMap<string, number> = new Map(),
): Map<string, CanvasBox> {
  return new Map(
    project.canvas.notes.map((note) => [
      note.id,
      {
        x: note.x,
        y: note.y,
        width: note.width,
        height: heights.get(note.id) ?? UNMEASURED_HEIGHT,
      },
    ]),
  )
}

/** The notes a box on the canvas touches: what a drag box on the canvas selects. */
export function notesIn(
  project: Project,
  box: CanvasBox,
  heights: ReadonlyMap<string, number> = new Map(),
): string[] {
  return [...noteBoxes(project, heights)]
    .filter(
      ([, note]) =>
        note.x < box.x + box.width &&
        note.x + note.width > box.x &&
        note.y < box.y + box.height &&
        note.y + note.height > box.y,
    )
    .map(([id]) => id)
}
