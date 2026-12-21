import type { KeyCommand } from '../shell/commands'
import { typingIn } from '../shell/keys'
import { readOnCanvas } from '../canvas/run'
import { startNote } from './actions'
import { NEW_WIDTH } from './notes'

/**
 * The keys that add a note or a label to the canvas: N adds a note, T a label, each in the middle
 * of the canvas on show with its text ready to type. They work while the canvas is on show and
 * the person is not typing, with no modifier held, so the browser's own keys stay its own.
 */

/** Whether the canvas is on show: its notes layer is drawn. */
export const canvasShown = () => document.querySelector('[data-canvas-layer="notes"]') !== null

export const NOTE_KEYS: KeyCommand = {
  id: 'notes',
  run(keys, target, slot) {
    if (keys.metaKey || keys.ctrlKey || keys.altKey || keys.shiftKey) return false
    const key = keys.key.toLowerCase()
    if (key !== 'n' && key !== 't') return false
    if (typingIn(target) || !canvasShown() || !slot.writable) return false
    const kind = key === 'n' ? 'note' : 'label'
    const note = startNote(slot, kind)
    if (note === null) return false
    // A note is written where it is drawn, so the canvas comes close enough to read it.
    readOnCanvas(
      slot,
      { x: note.x, y: note.y, width: NEW_WIDTH[kind], height: NOTE_HEIGHT },
      READ_ZOOM,
    )
    return true
  },
}

/** The zoom a new note is written at, at the least: its text at three quarters of its size. */
const READ_ZOOM = 0.75

/** About how tall a new note is drawn, in canvas units, for bringing it into view. */
const NOTE_HEIGHT = 120
