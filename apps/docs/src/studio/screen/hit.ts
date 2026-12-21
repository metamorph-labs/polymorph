import type { FrameRect } from '../../screen/protocol'

/**
 * Where each element of the screen on show is drawn, and which one is under the pointer, from the
 * `layout` the screen frame reports (`screen/layout.ts`): each drawn element's box, by its lasting
 * id, in the frame page's CSS pixels.
 *
 * An element inside a placed block is drawn with the id `<placement id>/<element id>`. Each such
 * box counts toward its placement, whose box holds them all, and is kept by its address too. A
 * press selects the placement first; once it or an element inside it is selected, a press reaches
 * the elements inside it (`reachable`).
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

/**
 * The box of each node of the screen, by its lasting id or its address: a placed block's is all of
 * the boxes inside it, through blocks placed in blocks.
 */
export function boxesOf(layout: Readonly<Record<string, Rect>>): Map<string, Rect> {
  const boxes = new Map<string, Rect>()
  const add = (id: string, rect: Rect) => {
    const held = boxes.get(id)
    boxes.set(id, held === undefined ? rect : union(held, rect))
  }
  for (const [id, rect] of Object.entries(layout)) {
    add(id, rect)
    const parts = id.split('/')
    for (let end = 1; end < parts.length; end += 1) add(parts.slice(0, end).join('/'), rect)
  }
  return boxes
}

/**
 * The depths of the nodes a press may select: the screen's own, and the elements of each placed
 * block the selection is in. A block is entered by selecting it or an element inside it, so a
 * first press selects a placement, and the next reaches inside. `all` holds every node's depth,
 * block elements by address (`depths(screen, project)`).
 */
export function reachable(
  all: ReadonlyMap<string, number>,
  selection: readonly string[],
): Map<string, number> {
  const entered = (prefix: string) =>
    selection.some((id) => id === prefix || id.startsWith(`${prefix}/`))
  const reach = new Map<string, number>()
  for (const [id, depth] of all) {
    const cut = id.lastIndexOf('/')
    if (cut === -1 || entered(id.slice(0, cut))) reach.set(id, depth)
  }
  return reach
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
