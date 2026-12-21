import type { FrameRect } from '../../screen/protocol'

/**
 * Where each element of the screen on show is drawn, and which one is under the pointer, from the
 * `layout` the screen frame reports (`screen/layout.ts`): each drawn element's box, by its lasting
 * id, in the frame page's CSS pixels.
 *
 * An element inside a placed block is drawn with the id `<placement id>/<element id>`. Studio
 * edits a block where it is defined, not where it is placed, so each such box counts toward its
 * placement, and the placement is what a press selects.
 */

export type Rect = FrameRect

/** The box that holds both. */
function union(a: Rect, b: Rect): Rect {
  const left = Math.min(a.x, b.x)
  const top = Math.min(a.y, b.y)
  const right = Math.max(a.x + a.width, b.x + b.width)
  const bottom = Math.max(a.y + a.height, b.y + b.height)
  return { x: left, y: top, width: right - left, height: bottom - top }
}

/** The box of each node of the screen, by its lasting id: a placed block's is all of its boxes. */
export function boxesOf(layout: Readonly<Record<string, Rect>>): Map<string, Rect> {
  const boxes = new Map<string, Rect>()
  for (const [id, rect] of Object.entries(layout)) {
    const node = id.includes('/') ? id.slice(0, id.indexOf('/')) : id
    const held = boxes.get(node)
    boxes.set(node, held === undefined ? rect : union(held, rect))
  }
  return boxes
}

const holds = (rect: Rect, x: number, y: number) =>
  x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height

/**
 * The node under a point of the page: of the boxes that hold it, the deepest node's, by `depth`
 * (the screen's tree). Two at the same depth, as overlapping siblings may be, give the smaller box,
 * then the later one in the document, which is drawn over the other. `null` where no node of the
 * screen is drawn.
 */
export function nodeAt(
  boxes: ReadonlyMap<string, Rect>,
  depth: ReadonlyMap<string, number>,
  x: number,
  y: number,
): string | null {
  let best: { id: string; depth: number; area: number; order: number } | null = null
  let order = 0
  for (const [id, rect] of boxes) {
    order += 1
    const level = depth.get(id)
    if (level === undefined || !holds(rect, x, y)) continue
    const area = rect.width * rect.height
    const better =
      best === null ||
      level > best.depth ||
      (level === best.depth && (area < best.area || (area === best.area && order > best.order)))
    if (better) best = { id, depth: level, area, order }
  }
  return best?.id ?? null
}
