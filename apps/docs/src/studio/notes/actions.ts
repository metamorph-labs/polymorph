import type { Note, Project } from '@polymorph/project'
import { toast } from '@polymorph/react-ui'

import { selectedFrames } from '../canvas/selection'
import type { StudioSlotProps } from '../shell/slots'
import {
  addNote,
  clearPlace,
  duplicateNotes,
  freePlace,
  kindWord,
  moveNotes,
  NEW_WIDTH,
  newNote,
  notesById,
  removeNotes,
  setKind,
  setText,
  setWidth,
  type NoteKind,
} from './notes'
import { editNote, notesView, selectNotes, shownCentre } from './view'

/**
 * What a designer does to the canvas's notes, each as one step of undo, from a key, a menu or the
 * inspector. Each returns whether it made a change.
 */

type Slot = Pick<StudioSlotProps, 'project' | 'writable' | 'dispatch'>

/** The view too, for a new note, which goes beside the selected frame. */
type NoteSlot = Slot & { view?: Pick<StudioSlotProps['view'], 'canvasSelection'> }

/** How far right of the right-most frame a note goes while no canvas has been on show. */
const BESIDE = 96

/** How far above the middle of the canvas a new note's top goes, so the note sits about mid-way. */
const ABOVE_MIDDLE = 40

/**
 * Where a new note goes: beside the selected frame, else the middle of the canvas on show, clear of
 * the frames there, else beside the frames.
 */
function placeFor(project: Project, kind: NoteKind, selection: readonly string[]) {
  const centre = shownCentre()
  const about = selectedFrames(project, selection)[0] ?? null
  if (about !== null) return clearPlace(project, kind, about, about)
  if (centre !== null) {
    return clearPlace(project, kind, {
      x: centre.x - NEW_WIDTH[kind] / 2,
      y: centre.y - ABOVE_MIDDLE,
    })
  }
  const frames = project.canvas.frames
  const right = frames.reduce((most, frame) => Math.max(most, frame.x + frame.width), 0)
  const top = frames.reduce((least, frame) => Math.min(least, frame.y), Infinity)
  return freePlace(project, {
    x: frames.length === 0 ? 0 : right + BESIDE,
    y: top === Infinity ? 0 : top,
  })
}

/**
 * Adds a note or a label beside the selected frame or in the middle of the canvas, selects it and starts editing its
 * text, as a sticky note starts on a design board. Returns the note.
 */
export function startNote(slot: NoteSlot, kind: NoteKind): Note | null {
  if (!slot.writable) return null
  const note = newNote(kind, placeFor(slot.project, kind, slot.view?.canvasSelection ?? []))
  const step = addNote(note)
  const result = slot.dispatch(step.ops, { label: step.label })
  if (!result.ok) return null
  editNote(note.id)
  return note
}

/** Writes a note's text where it was edited, ending the edit. */
export function commitText(slot: Slot, id: string, text: string): boolean {
  editNote(null)
  const ops = slot.writable ? setText(slot.project, id, text) : []
  if (ops.length === 0) return false
  const note = notesById(slot.project).get(id)
  return slot.dispatch(ops, { label: `Edit the ${kindWord(note?.kind ?? 'note')}` }).ok
}

/**
 * Moves notes by keys or by a drag. Moves given the same `run` are one step of undo: the layer
 * gives each run of one key on the same notes its own.
 */
export function nudgeNotes(
  slot: Slot,
  ids: readonly string[],
  dx: number,
  dy: number,
  run?: string,
): boolean {
  if (!slot.writable) return false
  const step = moveNotes(slot.project, ids, dx, dy)
  if (step.ops.length === 0) return false
  return slot.dispatch(step.ops, {
    label: step.label,
    ...(run === undefined ? {} : { tag: `notes-move:${[...ids].sort().join(',')}:${run}` }),
  }).ok
}

/** Sets a note's width. Widths given the same `run` are one step of undo, as for a move. */
export function widenNote(slot: Slot, id: string, width: number, run?: string): boolean {
  if (!slot.writable) return false
  const ops = setWidth(slot.project, id, width)
  if (ops.length === 0) return false
  const note = notesById(slot.project).get(id)
  return slot.dispatch(ops, {
    label: `Resize the ${kindWord(note?.kind ?? 'note')}`,
    ...(run === undefined ? {} : { tag: `note-width:${id}:${run}` }),
  }).ok
}

/** Makes a note a label, or a label a note. */
export function changeKind(slot: Slot, id: string, kind: NoteKind): boolean {
  if (!slot.writable) return false
  const ops = setKind(slot.project, id, kind)
  if (ops.length === 0) return false
  return slot.dispatch(ops, { label: kind === 'label' ? 'Make it a label' : 'Make it a note' }).ok
}

/**
 * Deletes notes and the comment threads on them, as one step, and says so when threads went with
 * them, so the person knows what an undo brings back.
 */
export function deleteNotes(slot: Slot, ids: readonly string[]): boolean {
  if (!slot.writable || ids.length === 0) return false
  const step = removeNotes(slot.project, ids)
  if (step.ops.length === 0) return false
  if (!slot.dispatch(step.ops, { label: step.label }).ok) return false
  const left = notesView().selected.filter((id) => !ids.includes(id))
  selectNotes(left)
  if (step.threads > 0) {
    toast({
      tone: 'info',
      title:
        step.threads === 1
          ? 'Its comment thread was deleted with it'
          : `Its ${String(step.threads)} comment threads were deleted with it`,
      description: 'Undo brings them back.',
    })
  }
  return true
}

/** Adds a copy of each note beside it and selects the copies. */
export function duplicate(slot: Slot, ids: readonly string[]): boolean {
  if (!slot.writable || ids.length === 0) return false
  const step = duplicateNotes(slot.project, ids)
  if (step.ops.length === 0) return false
  if (!slot.dispatch(step.ops, { label: step.label }).ok) return false
  selectNotes(step.copies)
  return true
}
