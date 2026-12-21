import type { Rect } from '../screen/hit'

/**
 * Lining a dragged frame up on the frames around it, as a design tool does: an edge or the middle
 * of the dragged box that comes within reach of an edge or the middle of another frame moves onto
 * it, on each axis apart, and a guide is drawn along the line it meets. Lining up comes before the
 * grid, because frames placed by hand are rarely on it, and the grid holds where nothing is near.
 */

/** A line a dragged frame lines up on, in canvas units: down at `at` across, or across at `at` down. */
export interface Guide {
  axis: 'x' | 'y'
  at: number
}

/** The starts, middles and ends of a box along one axis. */
const lines = (box: Rect, axis: 'x' | 'y'): number[] =>
  axis === 'x'
    ? [box.x, box.x + box.width / 2, box.x + box.width]
    : [box.y, box.y + box.height / 2, box.y + box.height]

/**
 * The nearest line of `others` to any line of `moving` along an axis, when it is within `reach`:
 * how far `moving` goes to meet it, and where the line is.
 */
function nearest(
  moving: Rect,
  others: readonly Rect[],
  axis: 'x' | 'y',
  reach: number,
): { by: number; at: number } | null {
  let best: { by: number; at: number } | null = null
  for (const other of others) {
    for (const at of lines(other, axis)) {
      for (const own of lines(moving, axis)) {
        const by = at - own
        if (Math.abs(by) > reach) continue
        if (best === null || Math.abs(by) < Math.abs(best.by)) best = { by, at }
      }
    }
  }
  return best
}

/**
 * How far to move a dragged box further so it lines up with the boxes around it, on each axis
 * where one is within `reach` (canvas units), and the guides to draw. An axis with nothing near
 * moves by nothing and draws no guide.
 */
export function lineUp(
  moving: Rect,
  others: readonly Rect[],
  reach: number,
): { dx: number; dy: number; guides: Guide[]; x: boolean; y: boolean } {
  const across = nearest(moving, others, 'x', reach)
  const down = nearest(moving, others, 'y', reach)
  const guides: Guide[] = []
  if (across !== null) guides.push({ axis: 'x', at: across.at })
  if (down !== null) guides.push({ axis: 'y', at: down.at })
  return {
    dx: across?.by ?? 0,
    dy: down?.by ?? 0,
    guides,
    x: across !== null,
    y: down !== null,
  }
}
