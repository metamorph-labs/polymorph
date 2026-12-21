import { toast } from '@polymorph/react-ui'

import type { Rect } from '../screen/hit'
import type { StudioSlotProps } from '../shell/slots'
import type { Arranged } from './arrange'

/**
 * How a change to the canvas is made and said. A change is one dispatch, one step of undo, named
 * by its label; what it makes becomes the canvas's selection; and the words for it go to the
 * canvas's live region, which `CanvasArea` draws, wherever the change was asked from: the
 * canvas, the page's keys, the inspector or the start panel.
 *
 * The canvas hears what to say and what to show from the rest of the page through `hearCanvas`,
 * one listener for each page, which is known by its `setView`.
 */

/**
 * What the rest of the page asks of the canvas: to say words, or to bring boxes into view, in
 * canvas units. A box is asked for, not a frame, because a frame added in the same step is not
 * drawn yet.
 */
export type CanvasRequest =
  | { kind: 'say'; words: string }
  | { kind: 'show'; boxes: Rect[] }
  | { kind: 'read'; box: Rect; zoom: number }

type Listener = (request: CanvasRequest) => void

const listeners = new WeakMap<StudioSlotProps['setView'], Set<Listener>>()

/** Hears what the canvas is asked, for the page whose view `setView` sets. */
export function hearCanvas(setView: StudioSlotProps['setView'], listener: Listener): () => void {
  const held = listeners.get(setView) ?? new Set<Listener>()
  held.add(listener)
  listeners.set(setView, held)
  return () => held.delete(listener)
}

const ask = (slot: Pick<StudioSlotProps, 'setView'>, request: CanvasRequest) => {
  for (const listener of listeners.get(slot.setView) ?? []) listener(request)
}

/** Says words in the canvas's live region. */
export const sayOnCanvas = (slot: Pick<StudioSlotProps, 'setView'>, words: string) =>
  ask(slot, { kind: 'say', words })

/** Moves the canvas, if it is on show, so that the boxes of frames are in view. */
export const showOnCanvas = (slot: Pick<StudioSlotProps, 'setView'>, boxes: Rect[]) =>
  ask(slot, { kind: 'show', boxes })

/**
 * Moves the canvas, if it is on show, so that a box is in view at `zoom` at least: a note just
 * added, whose text is too small to read at the zoom that shows every frame.
 */
export const readOnCanvas = (slot: Pick<StudioSlotProps, 'setView'>, box: Rect, zoom: number) =>
  ask(slot, { kind: 'read', box, zoom })

/** The boxes of the frames a change adds. */
export const addedBoxes = (change: Arranged): Rect[] =>
  change.ok
    ? change.ops.flatMap((op) =>
        op.type === 'frame.add'
          ? [{ x: op.frame.x, y: op.frame.y, width: op.frame.width, height: op.frame.height }]
          : [],
      )
    : []

/**
 * Makes a change to the canvas, or says why it makes none: in a toast when `quiet` is not set,
 * as for a command a designer asked for by name. The frames it adds are brought into view.
 * Returns whether it was made.
 */
export function arrange(
  slot: StudioSlotProps,
  change: Arranged,
  { quiet = false, tag }: { quiet?: boolean; tag?: string } = {},
): boolean {
  if (!change.ok) {
    if (!quiet) toast({ tone: 'info', title: change.reason })
    return false
  }
  if (!slot.writable) {
    toast({ tone: 'info', title: 'This tab only reads the project' })
    return false
  }
  const result = slot.dispatch(change.ops, {
    label: change.label,
    ...(tag === undefined ? {} : { tag }),
  })
  if (!result.ok) {
    toast({
      tone: 'danger',
      title: 'That change couldn’t be made',
      description: result.faults.map((fault) => fault.message).join(' '),
    })
    return false
  }
  if (change.select !== undefined) slot.setView({ canvasSelection: change.select })
  const added = addedBoxes(change)
  if (added.length > 0) showOnCanvas(slot, added)
  sayOnCanvas(slot, `${change.label}.`)
  return true
}
