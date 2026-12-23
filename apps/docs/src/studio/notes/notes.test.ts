import { applyAll, type Note, type Operation, type Project } from '@polymorph/project'
import { describe, expect, it } from 'vitest'

import { REGISTRY } from '../../registry'
import { smallProject } from '../storage/project.fixture'
import {
  addNote,
  clearPlace,
  clampWidth,
  duplicateNotes,
  firstWords,
  freePlace,
  moveNotes,
  newNote,
  noteName,
  notesIn,
  removeNotes,
  setKind,
  setText,
  setWidth,
  UNMEASURED_HEIGHT,
  WIDTH_LIMITS,
} from './notes'

/**
 * Notes and labels on the canvas as steps the core takes: each change is the operations of one
 * step, a change that changes nothing is none, and deleting a note deletes the threads pinned to
 * it, so the core never holds a thread on a note that is gone.
 */

/** The project after the operations, or the faults the core finds. */
function after(project: Project, ops: readonly Operation[]): Project {
  const result = applyAll(project, ops, { registry: REGISTRY })
  if (!result.ok) throw new Error(result.faults.map((fault) => fault.message).join('; '))
  return result.project
}

const FIRST = 'nte_first000'

describe('words', () => {
  it('names a note by its first words, and an empty one by its kind', () => {
    expect(noteName({ kind: 'note', text: 'First run only.' })).toBe('Note: First run only.')
    expect(noteName({ kind: 'label', text: '  Sign\nup  ' })).toBe('Label: Sign up')
    expect(noteName({ kind: 'note', text: '' })).toBe('Empty note')
    expect(noteName({ kind: 'label', text: ' ' })).toBe('Empty label')
  })

  it('cuts a long text at a word count with an ellipsis', () => {
    const cut = firstWords('a'.repeat(100), 40)
    expect(cut).toHaveLength(40)
    expect(cut.endsWith('…')).toBe(true)
  })

  it('keeps a width within the limits, in whole units', () => {
    expect(clampWidth(10)).toBe(WIDTH_LIMITS.min)
    expect(clampWidth(99_999)).toBe(WIDTH_LIMITS.max)
    expect(clampWidth(300.6)).toBe(301)
  })
})

describe('adding', () => {
  it('adds a note the core accepts, at whole units', () => {
    const project = smallProject()
    const note = newNote('note', { x: 10.4, y: 20.6 }, 'Hello')
    const step = addNote(note)
    expect(step.label).toBe('Add a note')
    const next = after(project, step.ops)
    expect(next.canvas.notes.at(-1)).toEqual({ ...note, x: 10, y: 21 })
  })

  it('gives a label a wider first width than a note', () => {
    expect(newNote('label', { x: 0, y: 0 }).width).toBeGreaterThan(
      newNote('note', { x: 0, y: 0 }).width,
    )
    expect(addNote(newNote('label', { x: 0, y: 0 })).label).toBe('Add a label')
  })

  it('places a second note at the same spot a step down and along', () => {
    const project = smallProject()
    expect(freePlace(project, { x: 0, y: 900 })).toEqual({ x: 24, y: 924 })
    expect(freePlace(project, { x: 5, y: 5 })).toEqual({ x: 5, y: 5 })
  })
})

describe('a place that covers no screen', () => {
  const frame = { x: 0, y: 0, width: 1000, height: 800 }
  const board = (frames: object[]): Project => {
    const project = smallProject()
    const [first] = project.canvas.frames
    return {
      ...project,
      canvas: {
        ...project.canvas,
        frames: frames.map((box, at) => ({ ...first!, id: `frm_board00${String(at)}`, ...box })),
        notes: [],
      },
    }
  }

  it('is the middle of the canvas where no frame is', () => {
    expect(clearPlace(board([frame]), 'note', { x: 3000, y: 40 })).toEqual({ x: 3000, y: 40 })
  })

  it('is beside the frame it would land on, or the selected one', () => {
    const beside = { x: 1024, y: 0 }
    expect(clearPlace(board([frame]), 'note', { x: 300, y: 300 })).toEqual(beside)
    expect(clearPlace(board([frame]), 'note', { x: 9000, y: 0 }, frame)).toEqual(beside)
  })

  it('is under the frame where another frame is beside it', () => {
    const next = { ...frame, x: 1100 }
    expect(clearPlace(board([frame, next]), 'note', { x: 300, y: 300 })).toEqual({ x: 0, y: 824 })
  })
})

describe('changing', () => {
  it('moves notes by whole units and leaves an axis that does not change', () => {
    const project = smallProject()
    const step = moveNotes(project, [FIRST], 8.2, 0)
    expect(step.ops).toEqual([{ type: 'note.set', id: FIRST, field: 'x', value: 8 }])
    expect(step.label).toBe('Move the note')
    expect(after(project, step.ops).canvas.notes[0]).toMatchObject({ x: 8, y: 900 })
    expect(moveNotes(project, ['nte_nothing0'], 8, 8).ops).toEqual([])
  })

  it('sets the width within the limits, and nothing when it is the same', () => {
    const project = smallProject()
    expect(setWidth(project, FIRST, 320)).toEqual([])
    expect(setWidth(project, FIRST, 1)).toEqual([
      { type: 'note.set', id: FIRST, field: 'width', value: WIDTH_LIMITS.min },
    ])
  })

  it('sets the text and the kind, and nothing when they are the same', () => {
    const project = smallProject()
    expect(setText(project, FIRST, 'First run only.')).toEqual([])
    const next = after(project, [
      ...setText(project, FIRST, 'Every run'),
      ...setKind(project, FIRST, 'label'),
    ])
    expect(next.canvas.notes[0]).toMatchObject({ text: 'Every run', kind: 'label' })
    expect(setKind(next, FIRST, 'label')).toEqual([])
  })
})

describe('deleting and duplicating', () => {
  it('deletes a note with the thread pinned to it, and undo is the reverse', () => {
    const project = smallProject()
    const thread = {
      id: 'thr_onnote00',
      on: { note: FIRST },
      resolved: false,
      comments: [{ id: 'cmt_onnote00', author: 'Ada', at: '2026-12-20T10:00:00.000Z', text: 'Hm' }],
    }
    const pinned = after(project, [{ type: 'thread.add', thread }])
    const step = removeNotes(pinned, [FIRST])
    expect(step.threads).toBe(1)
    expect(step.label).toBe('Delete the note')
    const next = after(pinned, step.ops)
    expect(next.canvas.notes).toEqual([])
    expect(next.comments.map((each) => each.id)).toEqual(['thr_start000'])
  })

  it('names a delete of several notes by their count', () => {
    const project = after(smallProject(), addNote(newNote('label', { x: 0, y: 0 })).ops)
    const ids = project.canvas.notes.map((note) => note.id)
    const step = removeNotes(project, ids)
    expect(step.label).toBe('Delete 2 notes')
    expect(after(project, step.ops).canvas.notes).toEqual([])
  })

  it('duplicates a note beside itself with a new id', () => {
    const project = smallProject()
    const step = duplicateNotes(project, [FIRST])
    expect(step.copies).toHaveLength(1)
    const next = after(project, step.ops)
    const copy = next.canvas.notes.find((note) => note.id === step.copies[0])
    expect(copy).toMatchObject({ x: 24, y: 924, text: 'First run only.', kind: 'note' })
    expect(copy?.id).not.toBe(FIRST)
  })
})

describe('boxes', () => {
  it('selects the notes a box touches, with a measured height where there is one', () => {
    const project = smallProject()
    const note = project.canvas.notes[0] as Note
    const below = { x: 0, y: note.y + UNMEASURED_HEIGHT + 10, width: 50, height: 50 }
    expect(notesIn(project, below)).toEqual([])
    expect(notesIn(project, below, new Map([[FIRST, UNMEASURED_HEIGHT + 20]]))).toEqual([FIRST])
    expect(notesIn(project, { x: 300, y: 880, width: 40, height: 40 })).toEqual([FIRST])
  })
})
