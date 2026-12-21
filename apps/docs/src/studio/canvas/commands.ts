import type { ThreadTarget } from '@polymorph/project'

import { commentKeys } from '../comments/commands'
import { FOLLOW_KEYS } from '../flows/FollowArrows'
import { HANDOFF_KEYS } from '../handoff/command'
import { NOTE_KEYS } from '../notes/commands'
import { pictureKeys } from '../pictures/commands'
import type { StudioSlotProps } from '../shell/slots'
import {
  described,
  HANDOFF_USES,
  VIEW_USES,
  type DescribedCommand,
  type KeyCommand,
} from '../shell/commands'
import { typingIn, type KeyUse } from '../shell/keys'
import { VIEW_KEYS } from '../views/commands'
import {
  duplicateFrames,
  groupFrames,
  nudgeFrames,
  removeFromCanvas,
  ungroupFrames,
} from './arrange'
import { arrange, sayOnCanvas } from './run'
import { groupOf, only, selectedFrames } from './selection'
import { canvasSpace } from './space'
import { count } from './words'

/**
 * The keys the page takes while the canvas is on show, in place of the screen's (`shell/commands.ts`
 * lists those). The page asks each command in turn for a key pressed anywhere but a dialog or a
 * field being typed in, and the first that takes the key ends the search. The keys that move among
 * the frames work while the canvas has focus, and are the canvas's own (`CanvasArea.tsx`); what
 * they do is written in `CANVAS_OWN_KEYS`.
 *
 * A part of Studio with keys of its own on the canvas adds a command to `CANVAS_COMMANDS` through
 * `described`, which names what each of its keys does for the Keys dialog and the command search.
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

/** Whether the canvas is on show. */
const onShow = (slot: StudioSlotProps) => slot.view.area === 'canvas'

/** Whether something is selected on the canvas on show, and this tab may change the canvas. */
const changeable = (slot: StudioSlotProps) =>
  onShow(slot) && slot.writable && slot.view.canvasSelection.length > 0

/** Whether frames are selected on the canvas on show, counting a group's. */
const framesSelected = (slot: StudioSlotProps, least = 1) =>
  onShow(slot) && selectedFrames(slot.project, slot.view.canvasSelection).length >= least

/** What the canvas's keys for what is selected do. */
export const REMOVE_USES: readonly KeyUse[] = [
  {
    id: 'canvas-remove',
    label: 'Take what is selected off the canvas',
    keys: [{ key: 'Delete' }, { key: 'Backspace' }],
    place: 'canvas',
    words: ['delete', 'remove', 'frames', 'arrows'],
    offer: changeable,
  },
]

export const ARRANGE_USES: readonly KeyUse[] = [
  {
    id: 'canvas-duplicate',
    label: 'Duplicate the selected frames',
    keys: [{ key: 'd', mod: true }],
    place: 'canvas',
    words: ['copy', 'clone', 'frame'],
    offer: (slot) => slot.writable && framesSelected(slot),
  },
  {
    id: 'canvas-group',
    label: 'Group the selected frames',
    keys: [{ key: 'g', mod: true }],
    place: 'canvas',
    words: ['frames', 'together', 'section'],
    offer: (slot) => slot.writable && framesSelected(slot),
  },
  {
    id: 'canvas-ungroup',
    label: 'Ungroup the selected frames',
    keys: [{ key: 'g', mod: true, shift: true }],
    place: 'canvas',
    words: ['frames', 'apart', 'section'],
    offer: (slot) =>
      onShow(slot) &&
      slot.writable &&
      selectedFrames(slot.project, slot.view.canvasSelection).some(
        (frame) => groupOf(slot.project, frame.id) !== undefined,
      ),
  },
  {
    id: 'canvas-all',
    label: 'Select every frame',
    keys: [{ key: 'a', mod: true }],
    place: 'canvas',
    words: ['all', 'everything'],
    offer: (slot) => onShow(slot) && slot.project.canvas.frames.length > 0,
  },
]

export const NUDGE_USES: readonly KeyUse[] = [
  {
    id: 'canvas-nudge',
    label: 'Move the selected frames a grid step',
    keys: [{ key: 'arrows', alt: true }],
    place: 'canvas',
    words: ['nudge', 'position'],
  },
  {
    id: 'canvas-nudge-far',
    label: 'Move them eight grid steps',
    keys: [{ key: 'arrows', alt: true, shift: true }],
    place: 'canvas',
    words: ['nudge', 'position', 'further'],
  },
]

export const CLEAR_USES: readonly KeyUse[] = [
  {
    id: 'canvas-clear',
    label: 'Select nothing',
    keys: [{ key: 'Escape' }],
    place: 'canvas',
    words: ['deselect', 'clear', 'none'],
    offer: (slot) => onShow(slot) && slot.view.canvasSelection.length > 0,
  },
]

export const NOTE_USES: readonly KeyUse[] = [
  {
    id: 'note',
    label: 'Add a note',
    keys: [{ key: 'n' }],
    place: 'canvas',
    words: ['sticky', 'text', 'annotation'],
    offer: (slot) => onShow(slot) && slot.writable,
  },
  {
    id: 'label',
    label: 'Add a label',
    keys: [{ key: 't' }],
    place: 'canvas',
    words: ['text', 'title', 'heading', 'name'],
    offer: (slot) => onShow(slot) && slot.writable,
  },
]

export const COMMENT_USES: readonly KeyUse[] = [
  {
    id: 'comment',
    label: 'Comment on what is selected',
    keys: [{ key: 'c' }],
    place: 'canvas',
    words: ['feedback', 'note', 'review', 'thread'],
    offer: (slot) => onShow(slot) && slot.writable && canvasTarget(slot) !== null,
  },
]

export const PICTURE_USES: readonly KeyUse[] = [
  {
    id: 'pictures',
    label: 'Save the selected frames as a picture, or several as a PDF',
    keys: [{ key: 'e', mod: true, shift: true }],
    place: 'canvas',
    words: ['export', 'png', 'image', 'pdf', 'download'],
    offer: (slot) => framesSelected(slot),
  },
]

export const FOLLOW_USES: readonly KeyUse[] = [
  {
    id: 'follow-leave',
    label: 'List the arrows that leave the selected frame',
    keys: [{ key: 'f' }],
    place: 'canvas',
    words: ['flow', 'go to', 'next', 'prototype', 'link'],
    offer: (slot) => onShow(slot) && only(slot.view.canvasSelection, 'frame') !== null,
  },
  {
    id: 'follow-arrive',
    label: 'List the arrows that arrive at the selected frame',
    keys: [{ key: 'f', shift: true }],
    place: 'canvas',
    words: ['flow', 'go to', 'back', 'prototype', 'link'],
    offer: (slot) => onShow(slot) && only(slot.view.canvasSelection, 'frame') !== null,
  },
]

export const CANVAS_COMMANDS: readonly DescribedCommand[] = [
  described(REMOVE_KEYS, REMOVE_USES),
  described(SELECTION_KEYS, ARRANGE_USES),
  described(NUDGE_KEYS, NUDGE_USES),
  described(CLEAR_KEYS, CLEAR_USES),
  described(NOTE_KEYS, NOTE_USES),
  described(commentKeys(canvasTarget), COMMENT_USES),
  described(
    pictureKeys((slot) =>
      selectedFrames(slot.project, slot.view.canvasSelection).map((frame) => frame.id),
    ),
    PICTURE_USES,
  ),
  described(FOLLOW_KEYS, FOLLOW_USES),
  described(HANDOFF_KEYS, HANDOFF_USES),
  described(VIEW_KEYS, VIEW_USES),
]

/**
 * What the keys the canvas takes while it has focus do (`CanvasArea.tsx`, and the view's own in
 * `harness/studio/Canvas.tsx`). They are listed in the Keys dialog and not offered by the search,
 * since each acts where focus is on the canvas.
 */
export const CANVAS_OWN_KEYS: readonly KeyUse[] = [
  {
    id: 'canvas-step',
    label: 'Move between frames, in reading order',
    keys: [{ key: 'arrows' }],
    place: 'canvas',
    words: ['next', 'previous', 'select', 'frame'],
  },
  {
    id: 'canvas-step-more',
    label: 'Select more frames',
    keys: [{ key: 'arrows', shift: true }],
    place: 'canvas',
    words: ['extend', 'several'],
  },
  {
    id: 'canvas-first',
    label: 'Go to the first frame',
    keys: [{ key: 'Home' }],
    place: 'canvas',
  },
  {
    id: 'canvas-last',
    label: 'Go to the last frame',
    keys: [{ key: 'End' }],
    place: 'canvas',
  },
  {
    id: 'canvas-open',
    label: 'Open the frame’s screen',
    keys: [{ key: 'Enter' }],
    place: 'canvas',
    words: ['edit', 'enter', 'go into'],
  },
  {
    id: 'canvas-fit',
    label: 'See every frame',
    keys: [{ key: '1', shift: true }],
    place: 'canvas',
    words: ['zoom', 'fit', 'everything', 'overview'],
  },
  {
    id: 'canvas-fit-selection',
    label: 'Zoom to what is selected',
    keys: [{ key: '2', shift: true }],
    place: 'canvas',
    words: ['zoom', 'fit', 'focus'],
  },
  {
    id: 'canvas-menu',
    label: 'Open the frame’s menu',
    keys: [{ key: 'ContextMenu' }, { key: 'F10', shift: true }],
    place: 'canvas',
    words: ['more', 'actions', 'right click'],
  },
  {
    id: 'canvas-zoom-in',
    label: 'Zoom in',
    keys: [{ key: '+', shift: 'either' }, { key: '=' }],
    place: 'canvas',
    words: ['bigger', 'closer', 'magnify'],
  },
  {
    id: 'canvas-zoom-out',
    label: 'Zoom out',
    keys: [{ key: '-' }],
    place: 'canvas',
    words: ['smaller', 'further'],
  },
  {
    id: 'canvas-zoom-actual',
    label: 'Zoom to 100%',
    keys: [{ key: '0' }],
    place: 'canvas',
    words: ['actual size', 'reset', 'hundred'],
  },
]
