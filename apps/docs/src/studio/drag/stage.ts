import type { DropSpot, Place, Screen, ScreenElement, SpotReading } from '@polymorph/project'

import type { Rect } from '../screen/hit'

/**
 * Where a drop goes on the stage, from the boxes the screen frame reports (`screen/hit.ts`), and
 * the mark that shows it: a line between two siblings, or a box over an empty element.
 *
 * The spot under the pointer is found the way a design tool finds it. Of the elements under the
 * pointer, the deepest one that holds a lawful spot takes the drop, at its gap nearest the
 * pointer. Near the edge of an element, the gap just before or after it in what holds it is
 * nearer, so a designer can drop beside a container as well as into it. An element whose seats all
 * refuse what is carried is passed over for what holds it, and its reason is kept: the pointer says
 * why it does not go inside. An empty place in a prop (a Card's `trailing` with nothing in it) is
 * not offered under the pointer, because the screen draws nothing where it would be; the keyboard
 * and the layers reach it.
 */

/** A point of the page, in the page's CSS pixels. */
export interface Point {
  x: number
  y: number
}

/** What a mark is drawn as: a line, or a box for an element that holds nothing yet. */
export type SpotMark = { kind: 'line'; rect: Rect; axis: 'x' | 'y' } | { kind: 'box'; rect: Rect }

/** What the pointer is over: a spot, and what to say. */
export interface Located {
  /** The spot the drop goes to, lawful or where the moved nodes are now; `null` for none. */
  spot: DropSpot | null
  /** Why the element under the pointer does not take what is carried, when it does not. */
  refusal: string | null
  /** The element that refuses it, by id. */
  refusedAt: string | null
}

/** What the stage reads to find a spot. */
export interface StageModel {
  screen: Screen
  /** Every node's place, by id. */
  places: ReadonlyMap<string, Place>
  /** Every drawn node's box, by id. */
  boxes: ReadonlyMap<string, Rect>
  /** Every node's depth in the tree. */
  depth: ReadonlyMap<string, number>
  /** The seats with the check's verdict on what is carried. */
  readings: readonly SpotReading[]
  /** The nodes carried from the screen, with what they hold, which the pointer looks through. */
  carried: ReadonlySet<string>
  /** Whether an element's member takes drawn content as children, for what a refusal names. */
  holdsContent: (element: ScreenElement) => boolean
}

/** How near an element's edge, in the page's pixels, its neighbouring gap is chosen. */
export const EDGE = 8

const holds = (rect: Rect, point: Point) =>
  point.x >= rect.x &&
  point.x <= rect.x + rect.width &&
  point.y >= rect.y &&
  point.y <= rect.y + rect.height

const idOf = (value: unknown): string | null =>
  typeof value === 'object' &&
  value !== null &&
  'id' in value &&
  typeof (value as { id: unknown }).id === 'string'
    ? (value as { id: string }).id
    : null

/** The list at a spot, as the screen holds it. */
export function itemsAt(element: ScreenElement, slot: string | undefined): readonly unknown[] {
  if (slot === undefined) return element.children ?? []
  const held = element.props?.[slot]
  if (held === undefined) return []
  return Array.isArray(held) ? held : [held]
}

/** The axis a list runs along: across when its first two drawn items sit side by side. */
function axisOf(boxes: readonly Rect[]): 'x' | 'y' {
  const [first, second] = boxes
  if (first === undefined || second === undefined) return 'y'
  const across = Math.abs(second.x - first.x)
  const down = Math.abs(second.y - first.y)
  return across > down ? 'x' : 'y'
}

/** The mark of a spot, from the boxes of the list's items and of the element that holds it. */
export function markOf(
  model: Pick<StageModel, 'places' | 'boxes'>,
  spot: DropSpot,
): SpotMark | null {
  const parent = model.places.get(spot.parent)?.node as ScreenElement | undefined
  if (parent === undefined || !('component' in parent)) return null
  const items = itemsAt(parent, spot.slot)
  const drawn = items.map((item) => {
    const id = idOf(item)
    return id === null ? undefined : model.boxes.get(id)
  })
  const boxed = drawn.filter((rect): rect is Rect => rect !== undefined)
  if (boxed.length === 0) {
    const box = model.boxes.get(parent.id)
    return box === undefined ? null : { kind: 'box', rect: box }
  }
  const axis = axisOf(boxed)
  const before = drawn.slice(0, spot.index).findLast((rect) => rect !== undefined)
  const after = drawn.slice(spot.index).find((rect) => rect !== undefined)
  const span = (rects: readonly Rect[], along: 'x' | 'y') => {
    const start = Math.min(...rects.map((rect) => (along === 'x' ? rect.x : rect.y)))
    const end = Math.max(
      ...rects.map((rect) => (along === 'x' ? rect.x + rect.width : rect.y + rect.height)),
    )
    return { start, size: end - start }
  }
  const sides = [before, after].filter((rect): rect is Rect => rect !== undefined)
  if (axis === 'y') {
    const y =
      before !== undefined && after !== undefined
        ? (before.y + before.height + after.y) / 2
        : before !== undefined
          ? before.y + before.height
          : (after as Rect).y
    const { start, size } = span(sides, 'x')
    return { kind: 'line', axis, rect: { x: start, y, width: size, height: 0 } }
  }
  const x =
    before !== undefined && after !== undefined
      ? (before.x + before.width + after.x) / 2
      : before !== undefined
        ? before.x + before.width
        : (after as Rect).x
  const { start, size } = span(sides, 'y')
  return { kind: 'line', axis, rect: { x, y: start, width: 0, height: size } }
}

/** How far a point is from a mark: from a line's nearest point, or 0 inside a box. */
function distance(mark: SpotMark, point: Point): number {
  const { rect } = mark
  const dx = Math.max(rect.x - point.x, 0, point.x - (rect.x + rect.width))
  const dy = Math.max(rect.y - point.y, 0, point.y - (rect.y + rect.height))
  return Math.hypot(dx, dy)
}

/** The gaps just before and after a node, in what holds it. */
function besideOf(place: Place): { before: DropSpot; after: DropSpot } | null {
  const parent = place.parent?.id
  if (parent === undefined) return null
  const seat = place.seat
  if (seat.kind === 'children') {
    return { before: { parent, index: seat.index }, after: { parent, index: seat.index + 1 } }
  }
  if (seat.kind === 'prop') {
    return {
      before: { parent, slot: seat.slot, index: seat.index },
      after: { parent, slot: seat.slot, index: seat.index + 1 },
    }
  }
  return null
}

const same = (a: DropSpot, b: DropSpot) =>
  a.parent === b.parent && a.slot === b.slot && a.index === b.index

/** Whether a reading may take the drop: lawful, or where the moved nodes are now. */
const takes = (reading: SpotReading) => reading.verdict !== 'refused'

/**
 * The spot under a point of the page, and why the element there refuses what is carried when it
 * does. `null` when the point is on no element and beside the screen.
 */
export function locate(model: StageModel, point: Point): Located | null {
  const byParent = new Map<string, SpotReading[]>()
  for (const reading of model.readings) {
    const list = byParent.get(reading.spot.parent) ?? []
    list.push(reading)
    byParent.set(reading.spot.parent, list)
  }
  const reading = (spot: DropSpot) =>
    model.readings.find((each) => same(each.spot, spot) && takes(each))

  // The elements under the point, deepest first; what is carried is looked through.
  const chain = [...model.boxes.entries()]
    .filter(([id, rect]) => !model.carried.has(id) && model.places.has(id) && holds(rect, point))
    .sort(([a, ra], [b, rb]) => {
      const depth = (model.depth.get(b) ?? 0) - (model.depth.get(a) ?? 0)
      return depth !== 0 ? depth : ra.width * ra.height - rb.width * rb.height
    })
    .map(([id]) => id)
  if (chain.length === 0) chain.push(model.screen.root.id)

  let refusal: string | null = null
  let refusedAt: string | null = null
  for (const id of chain) {
    const place = model.places.get(id)
    if (place === undefined) continue
    const node = place.node as ScreenElement
    const box = model.boxes.get(id)
    // Near its edge, the gap beside the element is the drop, where what holds it takes it.
    const beside = besideOf(place)
    if (beside !== null && box !== undefined) {
      const axis = axisAlong(model, place)
      const near =
        axis === 'y'
          ? Math.min(point.y - box.y, box.y + box.height - point.y)
          : Math.min(point.x - box.x, box.x + box.width - point.x)
      const edge = Math.min(EDGE, (axis === 'y' ? box.height : box.width) / 4)
      if (near <= edge) {
        const first =
          axis === 'y'
            ? point.y - box.y <= box.y + box.height - point.y
            : point.x - box.x <= box.x + box.width - point.x
        const spot = first ? beside.before : beside.after
        if (reading(spot) !== undefined) return { spot, refusal: null, refusedAt: null }
      }
    }
    const seats = byParent.get(id) ?? []
    if (seats.length === 0) continue
    const lawful = seats.filter(takes)
    // A place in a prop that holds nothing is not drawn: only the element's own children, when
    // it holds none, are a box under the pointer.
    const marked = lawful.flatMap((each) => {
      const mark = markOf(model, each.spot)
      if (mark === null) return []
      if (mark.kind === 'box' && each.spot.slot !== undefined) return []
      return [{ reading: each, mark }]
    })
    if (marked.length > 0) {
      const nearest = marked.reduce((best, each) =>
        distance(each.mark, point) < distance(best.mark, point) ? each : best,
      )
      return { spot: nearest.reading.spot, refusal, refusedAt }
    }
    if (
      lawful.length === 0 &&
      refusal === null &&
      'component' in node &&
      model.holdsContent(node)
    ) {
      refusal = seats.find((each) => each.reason !== undefined)?.reason ?? null
      refusedAt = id
    }
  }
  return { spot: null, refusal, refusedAt }
}

/** The axis of the list a node sits in, from its drawn siblings. */
function axisAlong(model: Pick<StageModel, 'boxes'>, place: Place): 'x' | 'y' {
  const parent = place.parent
  if (parent === null) return 'y'
  const seat = place.seat
  const items =
    seat.kind === 'children'
      ? (parent.children ?? [])
      : seat.kind === 'prop'
        ? itemsAt(parent, seat.slot)
        : []
  const boxes = items
    .map((item) => {
      const id = idOf(item)
      return id === null ? undefined : model.boxes.get(id)
    })
    .filter((rect): rect is Rect => rect !== undefined)
  return axisOf(boxes)
}
