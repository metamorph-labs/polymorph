import type { CommentThread, Project } from '@polymorph/project'

import type { Rect } from '../screen/hit'
import { framesFor, inPlace, onNote, onStage } from './threads'

/**
 * Where each comment's pin is drawn. A pin on a screen sits inside the top end corner of what the
 * thread is on: its element, or its screen's frame. A pin on a note sits on the note's top end
 * corner. Pins that would share a point are set side by side.
 *
 * Places are measured from the left, as the canvas and the frame's layout measure them.
 */

export interface PinPlace {
  thread: CommentThread
  /** The frame it is drawn on, for a pin on the canvas over a frame. */
  frame?: string
  x: number
  y: number
  place: 'inside' | 'centred'
  /** Its place among the pins at the same point. */
  index: number
}

/** The threads whose pins are drawn: the open ones, and the one open in the panel. */
export const pinnedThreads = (project: Project, shown: string | null) =>
  project.comments.filter((thread) => !thread.resolved || thread.id === shown)

/** Numbers each pin among those at its point, in the order the threads are listed. */
function spread(pins: Omit<PinPlace, 'index'>[]): PinPlace[] {
  const at = new Map<string, number>()
  return pins.map((pin) => {
    const key = `${String(Math.round(pin.x))},${String(Math.round(pin.y))},${pin.place}`
    const index = at.get(key) ?? 0
    at.set(key, index + 1)
    return { ...pin, index }
  })
}

/**
 * The box an element was last seen at in a frame, by frame and element: a frame drawn as a still
 * picture reports no element, and its pins stay where they were last seen rather than jump to the
 * frame's corner.
 */
const seen = new Map<string, Rect>()

/** The box of an element in a layout, or of the placement that draws it. */
function elementBox(boxes: ReadonlyMap<string, Rect>, element: string): Rect | undefined {
  return boxes.get(element) ?? boxes.get(element.split('/')[0]!)
}

/** The pins on the canvas, in canvas units. */
export function canvasPins(
  project: Project,
  threads: readonly CommentThread[],
  frameBoxes: ReadonlyMap<string, Rect>,
  elementBoxes: (frame: string) => ReadonlyMap<string, Rect> | null,
): PinPlace[] {
  const pins: Omit<PinPlace, 'index'>[] = []
  for (const thread of threads) {
    const on = thread.on
    if (onNote(on)) {
      const note = project.canvas.notes.find((each) => each.id === on.note)
      if (note !== undefined) {
        pins.push({ thread, x: note.x + note.width, y: note.y, place: 'centred' })
      }
      continue
    }
    const placed = inPlace(project, on)
    for (const frame of framesFor(project, on)) {
      const box = frameBoxes.get(frame.id) ?? frame
      let target: Rect = box
      if (on.element !== undefined && placed) {
        const key = `${frame.id}|${on.element}`
        const live = elementBoxes(frame.id)
        const found = live === null ? undefined : elementBox(live, on.element)
        if (found !== undefined) seen.set(key, found)
        target = found ?? seen.get(key) ?? box
      }
      pins.push({
        thread,
        frame: frame.id,
        x: target.x + target.width,
        y: target.y,
        place: 'inside',
      })
    }
  }
  return spread(pins)
}

/**
 * The pins over the screen on show, in the page's own pixels: the threads on the screen, in the
 * state on show or in none.
 */
export function stagePins(
  project: Project,
  threads: readonly CommentThread[],
  screen: string,
  state: string | null,
  width: number,
  boxes: ReadonlyMap<string, Rect>,
): PinPlace[] {
  const pins: Omit<PinPlace, 'index'>[] = []
  for (const thread of threads) {
    const on = thread.on
    if (!onStage(project, on, screen, state) || onNote(on)) continue
    const box =
      on.element === undefined || !inPlace(project, on) ? undefined : elementBox(boxes, on.element)
    pins.push(
      box === undefined
        ? { thread, x: width, y: 0, place: 'inside' }
        : { thread, x: box.x + box.width, y: box.y, place: 'inside' },
    )
  }
  return spread(pins)
}
