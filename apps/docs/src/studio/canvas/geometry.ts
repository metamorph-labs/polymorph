import type { Frame, Group, Project } from '@polymorph/project'

import { clampZoom, type CanvasView } from '../../harness/studio/view'
import type { Rect } from '../screen/hit'

/**
 * Where things are on the canvas. A box on the canvas is in canvas units, the frames' own CSS
 * pixels at zoom 1; a point of the viewport is in the canvas's own pixels, from its top left
 * corner. The view says how one becomes the other (`harness/studio/view.ts`): a canvas point `p`
 * is drawn at `view + p × zoom`.
 */

export interface Size {
  width: number
  height: number
}

export interface Point {
  x: number
  y: number
}

/** A frame's box on the canvas: its window, at its place. */
export const frameBox = (frame: Pick<Frame, 'x' | 'y' | 'width' | 'height'>): Rect => ({
  x: frame.x,
  y: frame.y,
  width: frame.width,
  height: frame.height,
})

/** A box of the canvas as the viewport draws it. */
export const onScreen = (box: Rect, view: CanvasView): Rect => ({
  x: view.x + box.x * view.zoom,
  y: view.y + box.y * view.zoom,
  width: box.width * view.zoom,
  height: box.height * view.zoom,
})

/** The point of the canvas under a point of the viewport. */
export const onCanvas = (point: Point, view: CanvasView): Point => ({
  x: (point.x - view.x) / view.zoom,
  y: (point.y - view.y) / view.zoom,
})

/** The part of the canvas the viewport shows, grown by `margin` of its size on every side. */
export function shownArea(view: CanvasView, size: Size, margin = 0): Rect {
  const width = size.width / view.zoom
  const height = size.height / view.zoom
  return {
    x: -view.x / view.zoom - width * margin,
    y: -view.y / view.zoom - height * margin,
    width: width * (1 + 2 * margin),
    height: height * (1 + 2 * margin),
  }
}

/** Whether two boxes share any area. */
export const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

/** The area two boxes share. */
export function sharedArea(a: Rect, b: Rect): number {
  const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)
  const height = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y)
  return width > 0 && height > 0 ? width * height : 0
}

/** Whether a box holds a point, edges included. */
export const holds = (box: Rect, point: Point) =>
  point.x >= box.x &&
  point.x <= box.x + box.width &&
  point.y >= box.y &&
  point.y <= box.y + box.height

/** The smallest box that holds every box, or `null` for none. */
export function bounds(boxes: Iterable<Rect>): Rect | null {
  let left = Infinity
  let top = Infinity
  let right = -Infinity
  let bottom = -Infinity
  for (const box of boxes) {
    left = Math.min(left, box.x)
    top = Math.min(top, box.y)
    right = Math.max(right, box.x + box.width)
    bottom = Math.max(bottom, box.y + box.height)
  }
  return left === Infinity ? null : { x: left, y: top, width: right - left, height: bottom - top }
}

/** A box grown by `by` on every side. */
export const grown = (box: Rect, by: number): Rect => ({
  x: box.x - by,
  y: box.y - by,
  width: box.width + by * 2,
  height: box.height + by * 2,
})

/** The box from one point to another, whichever way the drag went. */
export const between = (a: Point, b: Point): Rect => ({
  x: Math.min(a.x, b.x),
  y: Math.min(a.y, b.y),
  width: Math.abs(a.x - b.x),
  height: Math.abs(a.y - b.y),
})

/** The fraction of the viewport a fitted view leaves around what it fits, on each side. */
const FIT_MARGIN = 0.04

/**
 * The view that shows the whole of `box` in a viewport of `size`, centred, at most at full size,
 * and never smaller than the least zoom.
 */
export function fitView(box: Rect | null, size: Size): CanvasView {
  if (box === null || size.width <= 0 || size.height <= 0) return { x: 0, y: 0, zoom: 1 }
  const room = 1 - FIT_MARGIN * 2
  const zoom = clampZoom(
    Math.min(
      1,
      (size.width * room) / Math.max(box.width, 1),
      (size.height * room) / Math.max(box.height, 1),
    ),
  )
  // At the least zoom a large box is still larger than the viewport, and it is shown from its top
  // left corner, where a person starts to read it.
  const at = (start: number, length: number, room: number) =>
    length * zoom > room
      ? Math.min(size.width, size.height) * FIT_MARGIN - start * zoom
      : room / 2 - (start + length / 2) * zoom
  return { x: at(box.x, box.width, size.width), y: at(box.y, box.height, size.height), zoom }
}

/**
 * The view that brings `box` into the viewport with the least move, at the same zoom, with a
 * margin round it. A box larger than the viewport is shown from its top left corner.
 */
export function revealView(view: CanvasView, box: Rect, size: Size): CanvasView {
  const shown = onScreen(box, view)
  const margin = Math.min(size.width, size.height) * FIT_MARGIN
  const shift = (start: number, length: number, room: number) => {
    if (length + margin * 2 > room) return margin - start
    if (start < margin) return margin - start
    if (start + length > room - margin) return room - margin - (start + length)
    return 0
  }
  return {
    ...view,
    x: view.x + shift(shown.x, shown.width, size.width),
    y: view.y + shift(shown.y, shown.height, size.height),
  }
}

/** The frames a group holds, in the canvas's order. */
export const framesInGroup = (project: Project, group: Group): Frame[] =>
  project.canvas.frames.filter((frame) => group.frames.includes(frame.id))
