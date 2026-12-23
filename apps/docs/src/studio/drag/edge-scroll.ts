/**
 * Scrolling while something is dragged. A list longer than its panel has no way to a row out of
 * view while the pointer is held, so a drag held near the top or the bottom edge of what scrolls
 * under it scrolls it, faster the nearer the edge. It scrolls only once the drag has rested there
 * for a moment, so a drop on the first or the last row in view lands on that row.
 */

/** How near an edge the pointer is, in CSS pixels, for what is under it to scroll. */
export const EDGE = 32

/** How long a drag is held near an edge before it scrolls, in milliseconds. */
export const REST = 300

/** The most it scrolls in a second, in CSS pixels, at the edge itself. */
const MOST = 900

/** How far to scroll in `seconds` with the pointer at `y` over a box from `top` to `bottom`. */
export function edgeScroll(y: number, top: number, bottom: number, seconds: number): number {
  if (y < top || y > bottom) return 0
  const edge = Math.min(EDGE, (bottom - top) / 4)
  const near = y - top < edge ? -(edge - (y - top)) : bottom - y < edge ? edge - (bottom - y) : 0
  return (near / edge) * MOST * seconds
}

/** What scrolls up and down under a point: the nearest such box that has more to show. */
function scrollerAt(x: number, y: number): Element | null {
  let element = document.elementFromPoint(x, y)
  while (element !== null) {
    if (element.scrollHeight > element.clientHeight) {
      const { overflowY } = getComputedStyle(element)
      if (overflowY === 'auto' || overflowY === 'scroll') return element
    }
    element = element.parentElement
  }
  return null
}

/**
 * Scrolls what is under the pointer until it is stopped. `at` says where the pointer is, and
 * `onScroll` hears each move of what is under it, because the pointer is then over another row.
 */
export function startEdgeScroll(
  at: () => { x: number; y: number } | null,
  onScroll: () => void,
): () => void {
  let last = performance.now()
  let frame = 0
  // A scroll position is whole pixels in some browsers, so what is left over is carried on.
  let left = 0
  // When the pointer came near the edge it is near, and which edge that is.
  let since = 0
  let side = 0
  const tick = (now: number) => {
    const seconds = Math.min(0.05, (now - last) / 1000)
    last = now
    const point = at()
    const scroller = point === null ? null : scrollerAt(point.x, point.y)
    if (point === null || scroller === null) {
      side = 0
      left = 0
    } else {
      const box = scroller.getBoundingClientRect()
      const step = edgeScroll(point.y, box.top, box.bottom, seconds)
      if (Math.sign(step) !== side) {
        side = Math.sign(step)
        since = now
        left = 0
      }
      if (side !== 0 && now - since >= REST) left += step
      const whole = Math.trunc(left)
      if (whole !== 0) {
        left -= whole
        const before = scroller.scrollTop
        scroller.scrollTop = before + whole
        if (scroller.scrollTop !== before) onScroll()
      }
    }
    frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
  return () => cancelAnimationFrame(frame)
}
