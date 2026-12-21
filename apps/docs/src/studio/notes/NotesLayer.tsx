import { Heading, Text } from '@polymorph/react-ui'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'

import { CanvasLayer } from '../../harness/studio/notes/CanvasLayer'
import { CanvasNote } from '../../harness/studio/notes/CanvasNote'
import type { CanvasLayerProps } from '../canvas/layers'
import { commitText, deleteNotes, duplicate, nudgeNotes, widenNote } from './actions'
import {
  kindWord,
  noteName,
  NUDGE,
  NUDGE_LARGE,
  WIDTH_LIMITS,
  WIDTH_STEP,
  WIDTH_STEP_LARGE,
} from './notes'
import { editNote, selectNotes, setNoteHeight, setShownCentre, useNotesView } from './view'

/**
 * The canvas's notes and labels, drawn over the frames at their canvas places and scaled with the
 * canvas (`CanvasNote`). A press selects a note and Shift adds one; a drag moves the selected
 * notes; a drag of a selected note's end edge sets its width; a double press or Enter edits its
 * text where it is. Every change is one step of undo.
 *
 * Each note is a control a person reaches with Tab. On a note, the arrows move it (with Shift,
 * further), Alt or Option with the left and right arrows narrow and widen it, Enter edits its text,
 * Space selects it (with Shift, adds it), Command or Control with D duplicates it, Delete removes
 * it, and Escape lets the selection go. A key acts on every selected note when the note it is
 * pressed on is one of them.
 */

/** What the keys on a note do, as its description says them. */
const KEYS_SAID =
  'Enter edits the text. The arrow keys move it, with Shift further. Alt or Option with the left and right arrows changes its width. Space selects it. Delete removes it.'

export function NotesLayer(props: CanvasLayerProps) {
  const { project, writable, zoom, origin } = props
  const view = useNotesView()
  const [offset, setOffset] = useState<{ x: number; y: number } | null>(null)
  const [said, setSaid] = useState('')
  const [size, setSize] = useState<{ width: number; height: number } | null>(null)
  // The key last pressed on a note, and the number of the run of presses it belongs to: a run of
  // the same key on the same notes is one step of undo.
  const lastKey = useRef<string | null>(null)
  const run = useRef(0)

  // The middle of the canvas on show, in canvas units, where a new note goes.
  useEffect(() => {
    if (size === null || zoom <= 0) return
    setShownCentre({
      x: (size.width / 2 - origin.x) / zoom,
      y: (size.height / 2 - origin.y) / zoom,
    })
  }, [size, zoom, origin.x, origin.y])

  // A note that is gone, after an undo or a change made outside Studio, leaves the selection.
  const notes = project.canvas.notes
  useEffect(() => {
    const held = new Set(notes.map((note) => note.id))
    const kept = view.selected.filter((id) => held.has(id))
    if (kept.length !== view.selected.length) selectNotes(kept)
    if (view.editing !== null && !held.has(view.editing)) editNote(null)
  }, [notes, view.selected, view.editing])

  const selectedNotes = new Set(view.selected)

  /** The notes a key on `id` acts on: the selection when `id` is in it, or `id` alone. */
  const actedOn = (id: string) => (selectedNotes.has(id) ? view.selected : [id])

  function onKey(id: string, event: KeyboardEvent<HTMLDivElement>) {
    const note = notes.find((each) => each.id === id)
    if (note === undefined) return
    const ids = actedOn(id)
    if (lastKey.current !== `${event.key}:${ids.join(',')}`) run.current += 1
    const thisRun = String(run.current)
    let took = true
    const step = event.shiftKey ? NUDGE_LARGE : NUDGE
    const widthStep = event.shiftKey ? WIDTH_STEP_LARGE : WIDTH_STEP
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    }
    const move = moves[event.key]
    const modified = event.metaKey || event.ctrlKey
    if (event.altKey && !modified && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      const width = note.width + (event.key === 'ArrowRight' ? widthStep : -widthStep)
      if (widenNote(props, id, width, thisRun)) {
        setSaid(`Width ${String(Math.min(WIDTH_LIMITS.max, Math.max(WIDTH_LIMITS.min, width)))}`)
      }
    } else if (move !== undefined && !event.altKey && !modified) {
      if (!selectedNotes.has(id)) selectNotes([id])
      if (nudgeNotes(props, ids, move[0], move[1], thisRun)) {
        setSaid(
          ids.length === 1
            ? `Moved the ${kindWord(note.kind)}`
            : `Moved ${String(ids.length)} notes`,
        )
      }
    } else if ((event.key === 'Enter' || event.key === 'F2') && !modified) {
      if (writable) editNote(id)
    } else if (event.key === ' ' && !modified) {
      if (event.shiftKey) {
        selectNotes(
          selectedNotes.has(id)
            ? view.selected.filter((each) => each !== id)
            : [...view.selected, id],
        )
      } else selectNotes([id])
      setSaid(`Selected: ${noteName(note)}`)
    } else if ((event.key === 'Delete' || event.key === 'Backspace') && !modified) {
      if (deleteNotes(props, ids))
        setSaid(ids.length === 1 ? 'Deleted' : `Deleted ${String(ids.length)} notes`)
    } else if (modified && !event.altKey && event.key.toLowerCase() === 'd') {
      if (duplicate(props, ids)) setSaid('Duplicated')
    } else if (event.key === 'Escape' && view.selected.length > 0) {
      selectNotes([])
      setSaid('Nothing selected')
    } else took = false
    if (!took) return
    event.preventDefault()
    lastKey.current = `${event.key}:${ids.join(',')}`
  }

  return (
    <CanvasLayer name="notes" said={said} onSize={setSize}>
      {notes.map((note) => {
        const selected = selectedNotes.has(note.id)
        const word = kindWord(note.kind)
        return (
          <CanvasNote
            key={note.id}
            kind={note.kind}
            x={note.x}
            y={note.y}
            width={note.width}
            zoom={zoom}
            origin={origin}
            offset={selected ? offset : null}
            minWidth={WIDTH_LIMITS.min}
            maxWidth={WIDTH_LIMITS.max}
            name={noteName(note)}
            roleDescription={word}
            description={KEYS_SAID}
            editorLabel={`Text of the ${word}`}
            selected={selected}
            editing={view.editing === note.id}
            text={note.text}
            onPress={(extend) => {
              lastKey.current = null
              if (extend) {
                selectNotes(
                  selected
                    ? view.selected.filter((id) => id !== note.id)
                    : [...view.selected, note.id],
                )
              } else if (!selected) selectNotes([note.id])
            }}
            onTap={(extend) => {
              if (!extend) selectNotes([note.id])
            }}
            onOpen={() => {
              if (writable) editNote(note.id)
            }}
            onDrag={setOffset}
            onDrop={(dx, dy) => {
              const ids = selected ? view.selected : [note.id]
              nudgeNotes(props, ids, dx, dy)
            }}
            onResize={(width) => widenNote(props, note.id, width)}
            onCommit={(text) => commitText(props, note.id, text)}
            onKeyDown={(event) => onKey(note.id, event)}
            onHeight={(height) => setNoteHeight(note.id, height)}
          >
            {note.kind === 'label' ? (
              <Heading level={3} size="xl">
                {note.text === '' ? 'Empty label' : note.text}
              </Heading>
            ) : (
              <Text size="md" tone={note.text === '' ? 'secondary' : 'primary'}>
                {note.text === '' ? 'Empty note' : note.text}
              </Text>
            )}
          </CanvasNote>
        )
      })}
    </CanvasLayer>
  )
}
