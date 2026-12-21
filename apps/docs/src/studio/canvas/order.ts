import type { Rect } from '../screen/hit'

/**
 * The canvas's reading order: frames in rows, top to bottom, and each row from left to right, as
 * a page is read. A frame joins a row when its top is above the middle of the row's first frame,
 * so frames laid out in a row whose tops differ a little still read as one row.
 *
 * The keys move through the frames in this order: the right and left arrows to the next and the
 * previous frame, the down and up arrows to the frame of the next or the previous row nearest
 * across, Home and End to the first and the last.
 */

export interface Placed {
  id: string
  box: Rect
}

/** The frames in rows, each row from left to right. */
export function rowsOf(items: readonly Placed[]): Placed[][] {
  const byTop = [...items].sort((a, b) => a.box.y - b.box.y || a.box.x - b.box.x)
  const rows: Placed[][] = []
  let row: Placed[] = []
  let line = -Infinity
  for (const item of byTop) {
    if (row.length > 0 && item.box.y < line) {
      row.push(item)
      continue
    }
    if (row.length > 0) rows.push(row)
    row = [item]
    line = item.box.y + item.box.height / 2
  }
  if (row.length > 0) rows.push(row)
  return rows.map((each) => each.sort((a, b) => a.box.x - b.box.x || a.box.y - b.box.y))
}

/** The frames' ids in reading order. */
export const readingOrder = (items: readonly Placed[]): string[] =>
  rowsOf(items).flatMap((row) => row.map((item) => item.id))

export type Step = 'next' | 'previous' | 'up' | 'down' | 'first' | 'last'

/** The step an arrow key, Home or End asks for, or `null`. */
export function stepFor(key: string): Step | null {
  const steps: Record<string, Step> = {
    ArrowRight: 'next',
    ArrowLeft: 'previous',
    ArrowDown: 'down',
    ArrowUp: 'up',
    Home: 'first',
    End: 'last',
  }
  return steps[key] ?? null
}

const centre = (box: Rect) => box.x + box.width / 2

/**
 * The frame a step goes to from `from`, or `from` itself at either end. With no frame to start
 * from, every step goes to the first frame, and End to the last.
 */
export function stepTo(items: readonly Placed[], from: string | null, step: Step): string | null {
  const rows = rowsOf(items)
  const order = rows.flat()
  if (order.length === 0) return null
  const at = order.findIndex((item) => item.id === from)
  if (step === 'last') return order.at(-1)?.id ?? null
  if (step === 'first' || at === -1) return order[0]?.id ?? null
  if (step === 'next') return order[Math.min(at + 1, order.length - 1)]?.id ?? null
  if (step === 'previous') return order[Math.max(at - 1, 0)]?.id ?? null
  const rowAt = rows.findIndex((row) => row.some((item) => item.id === from))
  const target = rows[rowAt + (step === 'down' ? 1 : -1)]
  const here = order[at]
  if (target === undefined || here === undefined) return from
  const across = centre(here.box)
  let best = target[0]
  for (const item of target) {
    if (
      best === undefined ||
      Math.abs(centre(item.box) - across) < Math.abs(centre(best.box) - across)
    ) {
      best = item
    }
  }
  return best?.id ?? from
}
