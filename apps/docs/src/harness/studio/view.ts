/**
 * The canvas's view: where its content sits on screen and at what scale. A point of the canvas
 * at `(cx, cy)` is drawn at `(x + cx * zoom, y + cy * zoom)` in the viewport's own pixels.
 *
 * The functions are pure, so `Canvas.tsx` holds only the events that call them.
 */
export interface CanvasView {
  /** Where the canvas's origin is drawn, in the viewport's pixels from its left edge. */
  x: number
  /** Where the canvas's origin is drawn, in the viewport's pixels from its top edge. */
  y: number
  /** How many screen pixels one canvas pixel takes. */
  zoom: number
}

/** A point in the viewport's own pixels, from its top left corner. */
export interface ViewPoint {
  x: number
  y: number
}

export const ZOOM_MIN = 0.1
export const ZOOM_MAX = 4

/**
 * The zooms the keys step through. A browser's own zoom steps through fixed values too, so each
 * press lands on a whole percentage a person can read and return to.
 */
export const ZOOM_STEPS: readonly number[] = [
  0.1, 0.25, 0.33, 0.5, 0.67, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4,
]

/** The view a canvas opens at: its origin at the viewport's top left corner, at full size. */
export const START_VIEW: CanvasView = { x: 0, y: 0, zoom: 1 }

export function clampZoom(zoom: number): number {
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom))
}

/**
 * The view at another zoom with the canvas point under `origin` kept where it is, so the content
 * grows or shrinks around the pointer or the viewport's centre and not around its corner.
 */
export function zoomAt(view: CanvasView, zoom: number, origin: ViewPoint): CanvasView {
  const next = clampZoom(zoom)
  const ratio = next / view.zoom
  return {
    x: origin.x - (origin.x - view.x) * ratio,
    y: origin.y - (origin.y - view.y) * ratio,
    zoom: next,
  }
}

/**
 * The next zoom step above the current zoom (`direction` 1) or below it (-1). A zoom between two
 * steps, which the wheel leaves, goes to the nearer step in the direction asked.
 */
export function stepZoom(zoom: number, direction: 1 | -1): number {
  const near = 0.001
  if (direction === 1) return ZOOM_STEPS.find((step) => step > zoom + near) ?? ZOOM_MAX
  return [...ZOOM_STEPS].reverse().find((step) => step < zoom - near) ?? ZOOM_MIN
}

/** How much one pixel of wheel travel changes the zoom, as a share of the zoom. */
const WHEEL_ZOOM_RATE = 0.01

/** The pixels a wheel step of one line travels, as the browsers count a line. */
const LINE = 16

/**
 * A wheel event's travel in pixels. A wheel reports in pixels, lines or pages
 * (`WheelEvent.deltaMode` 0, 1 or 2); `page` is the viewport's height.
 */
export function wheelPixels(delta: number, mode: number, page: number): number {
  if (mode === 1) return delta * LINE
  if (mode === 2) return delta * page
  return delta
}

/**
 * The zoom after a wheel's travel. A trackpad's pinch arrives as a wheel with the control key
 * held, in small steps, and a mouse wheel in large ones, so the change is a share of the zoom per
 * pixel and both feel even. Travel down zooms out.
 */
export function wheelZoom(zoom: number, pixels: number): number {
  return clampZoom(zoom * Math.exp(-pixels * WHEEL_ZOOM_RATE))
}

/** The view moved by a distance in the viewport's pixels. */
export function panBy(view: CanvasView, dx: number, dy: number): CanvasView {
  return { ...view, x: view.x + dx, y: view.y + dy }
}

/** The zoom as a whole percentage, as the canvas shows it. */
export function zoomPercent(zoom: number): number {
  return Math.round(zoom * 100)
}
