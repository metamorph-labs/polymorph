import type { KeyCommand } from '../shell/commands'
import { typingIn } from '../shell/keys'
import { startNote } from './actions'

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
    return startNote(slot, key === 'n' ? 'note' : 'label') !== null
  },
}
