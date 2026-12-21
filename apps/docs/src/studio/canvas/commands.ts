import type { ThreadTarget } from '@polymorph/project'

import { commentKeys } from '../comments/commands'
import { FOLLOW_KEYS } from '../flows/FollowArrows'
import { HANDOFF_KEYS } from '../handoff/command'
import { NOTE_KEYS } from '../notes/commands'
import { pictureKeys } from '../pictures/commands'
import type { StudioSlotProps } from '../shell/slots'
import type { KeyCommand } from '../shell/commands'
import { typingIn } from '../shell/keys'
import {
  duplicateFrames,
  groupFrames,
  nudgeFrames,
  removeFromCanvas,
  ungroupFrames,
} from './arrange'
import { arrange, sayOnCanvas } from './run'
import { only, selectedFrames } from './selection'
import { canvasSpace } from './space'
import { count } from './words'
import { VIEW_KEYS } from '../views/commands'

/**
 * The keys the page takes while the canvas is on show, in place of the screen's (`shell/commands.ts`
 * lists those). The page asks each command in turn for a key pressed anywhere but a dialog or a
 * field being typed in, and the first that takes the key ends the search. The keys that move among
 * the frames work while the canvas has focus, and are the canvas's own (`CanvasArea.tsx`).
 *
 * A part of Studio with keys of its own on the canvas adds a command to `CANVAS_COMMANDS`.
 */

/** Whether focus is on the page itself or on the canvas, where the canvas's keys are meant. */
const onTheCanvas = (target: EventTarget | null) =>
  !(target instanceof HTMLElement) ||
  target === document.body ||
  target.getAttribute('aria-roledescription') === 'canvas'

/** Whether focus is in a control that has its own use for the key. */
const inOwnControl = (target: EventTarget | null) =>
  target instanceof Element &&
  target.closest(
    '[role="listbox"], [role="menu"], [role="slider"], [role="grid"], [role="tree"], [role="toolbar"]',
  ) !== null

const ARROWS: Record<string, { x: -1 | 0 | 1; y: -1 | 0 | 1 }> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
}

/** How many grid steps Shift moves a frame with Option or Alt and an arrow. */
const LARGE_NUDGE = 8

/** Delete or Backspace takes the selected frames, groups and arrows off the canvas. */
export const REMOVE_KEYS: KeyCommand = {
  id: 'canvas-remove',
  run(keys, target, slot) {
    if (keys.key !== 'Delete' && keys.key !== 'Backspace') return false
    if (keys.metaKey || keys.ctrlKey || keys.altKey || typingIn(target)) return false
    const change = removeFromCanvas(slot.project, slot.view.canvasSelection)
    if (!change.ok) return false
    arrange(slot, change)
    return true
  },
}

/** Command or Control with D duplicates; with G groups; with Shift and G ungroups; with A selects every frame. */
export const SELECTION_KEYS: KeyCommand = {
  id: 'canvas-selection',
  run(keys, target, slot) {
    if (!(keys.metaKey || keys.ctrlKey) || keys.altKey || typingIn(target)) return false
    const key = keys.key.toLowerCase()
    const { project, view } = slot
    if (key === 'd' && !keys.shiftKey) {
      arrange(slot, duplicateFrames(project, view.canvasSelection, canvasSpace(project)))
      return true
    }
    if (key === 'g') {
      arrange(
        slot,
        keys.shiftKey
          ? ungroupFrames(project, view.canvasSelection)
          : groupFrames(project, view.canvasSelection),
      )
      return true
    }
    if (key === 'a' && !keys.shiftKey && onTheCanvas(target)) {
      const all = project.canvas.frames.map((frame) => frame.id)
      slot.setView({ canvasSelection: all })
      sayOnCanvas(slot, `${count(all.length, 'frame')} selected.`)
      return true
    }
    return false
  },
}

/** Option or Alt with an arrow moves the selected frames a grid step, eight with Shift. */
export const NUDGE_KEYS: KeyCommand = {
  id: 'canvas-nudge',
  run(keys, target, slot) {
    const way = ARROWS[keys.key]
    if (way === undefined || !keys.altKey || keys.metaKey || keys.ctrlKey) return false
    if (typingIn(target) || inOwnControl(target)) return false
    const { project, view } = slot
    if (view.canvasSelection.length === 0) return false
    const change = nudgeFrames(
      project,
      view.canvasSelection,
      way,
      keys.shiftKey ? LARGE_NUDGE : 1,
      canvasSpace(project),
    )
    arrange(slot, change, { quiet: true, tag: `canvas-nudge:${view.canvasSelection.join(',')}` })
    return true
  },
}

/** Escape clears the canvas's selection. */
export const CLEAR_KEYS: KeyCommand = {
  id: 'canvas-clear',
  run(keys, target, slot) {
    if (keys.key !== 'Escape' || keys.metaKey || keys.ctrlKey || keys.altKey) return false
    if (typingIn(target) || inOwnControl(target)) return false
    if (slot.view.canvasSelection.length === 0) return false
    slot.setView({ canvasSelection: [] })
    sayOnCanvas(slot, 'Nothing selected.')
    return true
  },
}

/** What a comment started on the canvas is pinned to: one note, or one frame's screen in its state. */
function canvasTarget(slot: StudioSlotProps): ThreadTarget | null {
  const { project, view } = slot
  const note = only(view.canvasSelection, 'note')
  if (note !== null) return { note }
  const id = only(view.canvasSelection, 'frame')
  const frame = project.canvas.frames.find((each) => each.id === id)
  if (frame === undefined) return null
  return { screen: frame.screen, ...(frame.state === undefined ? {} : { state: frame.state }) }
}

export const CANVAS_COMMANDS: readonly KeyCommand[] = [
  REMOVE_KEYS,
  SELECTION_KEYS,
  NUDGE_KEYS,
  CLEAR_KEYS,
  NOTE_KEYS,
  commentKeys(canvasTarget),
  pictureKeys((slot) =>
    selectedFrames(slot.project, slot.view.canvasSelection).map((frame) => frame.id),
  ),
  FOLLOW_KEYS,
  HANDOFF_KEYS,
  VIEW_KEYS,
]
