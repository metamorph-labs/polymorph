import { readMotionEnvironment } from '../motion/environment'
import { resolveBinding, type Transition } from '../motion/patterns'

/**
 * What a SortableList and a Board share to move a held item with a pointer, the keys or a press
 * (`attachSortable` in `sortable.ts`, `attachBoard` in `board.ts`): the tolerances of the hand,
 * the region a drag scrolls, how fast it scrolls near an edge, the spring the items move on,
 * and the pointer capture that keeps a drag on its handle.
 */

/**
 * How far, in CSS pixels, a mouse moves before a press becomes a drag. A hand's press drifts by
 * a pixel or two, and a press that drifted would otherwise drag the row instead of lifting it.
 * The same tolerance as AppShell's rail handle.
 */
export const SLOP = 4

/**
 * How far, in CSS pixels, a finger or a pen moves before a press becomes a drag or a swipe. A tap
 * on glass drifts further than a mouse's press, so a tap that drifted four pixels would
 * otherwise be a drag. A List row's swipe (`swipe-actions.ts`) decides its axis at the same
 * distance.
 */
export const TOUCH_SLOP = 8

/** The slop of a pointer of `type`, a `PointerEvent`'s `pointerType`: a finger's and a pen's, or a mouse's. */
export function slopOf(type: string): number {
  return type === 'touch' || type === 'pen' ? TOUCH_SLOP : SLOP
}

/**
 * The band, in CSS pixels, at each edge of the scrolling region in which a drag scrolls it, and
 * the most it scrolls in one frame, which it reaches at the region's edge. They are tolerances of
 * the hand, not design measures, and no theme tunes them.
 */
export const EDGE = 48
export const MOST_PER_FRAME = 16

/** The nearest box that scrolls `element` on the block axis, or the document's. */
export function blockScroller(element: HTMLElement): HTMLElement {
  for (let box = element.parentElement; box !== null; box = box.parentElement) {
    const overflow = getComputedStyle(box).overflowY
    if ((overflow === 'auto' || overflow === 'scroll') && box.scrollHeight > box.clientHeight) {
      return box
    }
  }
  return (
    (element.ownerDocument.scrollingElement as HTMLElement | null) ?? element.ownerDocument.body
  )
}

/** The part of the viewport the scroller shows, on the block axis. */
export function shownBand(scroller: HTMLElement): { top: number; bottom: number } {
  const view = scroller.ownerDocument.defaultView
  const height = view?.innerHeight ?? 0
  if (scroller === scroller.ownerDocument.scrollingElement) return { top: 0, bottom: height }
  const box = scroller.getBoundingClientRect()
  return { top: Math.max(0, box.top), bottom: Math.min(height, box.bottom) }
}

/**
 * How fast a drag at `at` scrolls a region that shows `from` to `to` on one axis: from −1 at
 * the start edge to 1 at the end edge, rising across the `EDGE` band inside each, and 0 between
 * the bands.
 */
export function edgeSpeed(at: number, from: number, to: number): number {
  if (at < from + EDGE) return -Math.min(1, (from + EDGE - at) / EDGE)
  if (at > to - EDGE) return Math.min(1, (at - (to - EDGE)) / EDGE)
  return 0
}

/**
 * The spring every item moves on, `sortablelist.reflow`, for the motion `element` is drawn in.
 * At the `none` temperament and under reduced motion it is no motion, and an item is drawn at
 * its place at once.
 */
export function reflowSpring(element: HTMLElement): Transition {
  const motion = resolveBinding('sortablelist.reflow', readMotionEnvironment(element))
  return motion.kind === 'spring' ? motion.transition : { duration: 0 }
}

/**
 * Captures the pointer on the handle, so the drag follows it outside the list. A pointer that
 * lifted before the press was heard cannot be captured; the press goes on either way.
 */
export function capturePointer(handle: Element, pointerId: number): void {
  try {
    handle.setPointerCapture(pointerId)
  } catch {
    /* an inactive pointer: nothing to capture */
  }
}
