import type { Box } from './flows'

/**
 * The path an arrow takes on the canvas: out of the element's side that faces where it goes, out
 * of its frame, through the space between the frames, and into the side of the frame it ends at
 * that faces it. Between the two frames it runs in straight lines that turn at right angles and
 * go around every frame on the way, as a connector in a diagram tool does.
 *
 * The way around is the shortest on a grid made of the frames' edges, with a cost for each turn,
 * so a path turns as little as it can (`routeBetween`). Everything here is in canvas units.
 */

export interface Point {
  x: number
  y: number
}

export type Side = 'left' | 'right' | 'top' | 'bottom'

/** How far outside a frame a path turns, and how far from a frame's edge it keeps. */
export const ROUTE_MARGIN = 32
const CLEARANCE = 16
/** What a turn costs, in canvas units of length. */
const TURN_COST = 48
/** Past this many frames, only those near the two ends are gone around. */
const MANY_FRAMES = 80
/** How far beyond the two ends a frame is still gone around, when there are many. */
const NEAR = 1200

const right = (box: Box) => box.x + box.width
const bottom = (box: Box) => box.y + box.height
const centre = (box: Box): Point => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 })

/**
 * The side of `from` an arrow leaves by to reach `to`: the side facing the larger gap between the
 * two boxes. Boxes that overlap, and a box to itself, leave by the right.
 */
export function exitSide(from: Box, to: Box): Side {
  const gaps: [Side, number][] = [
    ['right', to.x - right(from)],
    ['left', from.x - right(to)],
    ['bottom', to.y - bottom(from)],
    ['top', from.y - bottom(to)],
  ]
  let best: [Side, number] = ['right', 0]
  for (const gap of gaps) if (gap[1] > best[1]) best = gap
  return best[0]
}

const OPPOSITE: Record<Side, Side> = { left: 'right', right: 'left', top: 'bottom', bottom: 'top' }

/** The middle of a box's side. */
function sideMiddle(box: Box, side: Side): Point {
  const middle = centre(box)
  if (side === 'left') return { x: box.x, y: middle.y }
  if (side === 'right') return { x: right(box), y: middle.y }
  if (side === 'top') return { x: middle.x, y: box.y }
  return { x: middle.x, y: bottom(box) }
}

/** A point moved `distance` away from a box across its side. */
function outward(point: Point, side: Side, distance: number): Point {
  if (side === 'left') return { x: point.x - distance, y: point.y }
  if (side === 'right') return { x: point.x + distance, y: point.y }
  if (side === 'top') return { x: point.x, y: point.y - distance }
  return { x: point.x, y: point.y + distance }
}

const clamp = (value: number, low: number, high: number) =>
  low > high ? (low + high) / 2 : Math.min(high, Math.max(low, value))

/** Where on a side of `box` a path that comes from `toward` meets it: across from it, kept off the corners. */
function entryPoint(box: Box, side: Side, toward: Point): Point {
  const inset = Math.min(ROUTE_MARGIN, box.width / 4, box.height / 4)
  if (side === 'left' || side === 'right') {
    return {
      x: side === 'left' ? box.x : right(box),
      y: clamp(toward.y, box.y + inset, bottom(box) - inset),
    }
  }
  return {
    x: clamp(toward.x, box.x + inset, right(box) - inset),
    y: side === 'top' ? box.y : bottom(box),
  }
}

/** Whether a point is inside a box, off its edge. */
const inside = (point: Point, box: Box) =>
  point.x > box.x && point.x < right(box) && point.y > box.y && point.y < bottom(box)

/** Whether a straight, level or upright segment runs through a box, off its edge. */
function crosses(a: Point, b: Point, box: Box): boolean {
  if (a.y === b.y) {
    if (a.y <= box.y || a.y >= bottom(box)) return false
    return Math.max(a.x, b.x) > box.x && Math.min(a.x, b.x) < right(box)
  }
  if (a.x <= box.x || a.x >= right(box)) return false
  return Math.max(a.y, b.y) > box.y && Math.min(a.y, b.y) < bottom(box)
}

/** Whether two boxes share any area. */
const overlaps = (a: Box, b: Box) =>
  a.x < right(b) && right(a) > b.x && a.y < bottom(b) && bottom(a) > b.y

const grow = (box: Box, by: number): Box => ({
  x: box.x - by,
  y: box.y - by,
  width: box.width + by * 2,
  height: box.height + by * 2,
})

/** Takes out each point a path goes straight through. */
export function simplify(points: readonly Point[]): Point[] {
  const out: Point[] = []
  for (const point of points) {
    const last = out[out.length - 1]
    if (last !== undefined && last.x === point.x && last.y === point.y) continue
    const before = out[out.length - 2]
    if (
      before !== undefined &&
      last !== undefined &&
      ((before.x === last.x && last.x === point.x) || (before.y === last.y && last.y === point.y))
    ) {
      out[out.length - 1] = point
      continue
    }
    out.push(point)
  }
  return out
}

/** The grid's open places, cheapest first: a binary heap. */
class Open {
  private keys: number[] = []
  private costs: number[] = []
  get size() {
    return this.keys.length
  }
  private swap(a: number, b: number) {
    const keys = this.keys
    const costs = this.costs
    ;[keys[a], keys[b]] = [keys[b] as number, keys[a] as number]
    ;[costs[a], costs[b]] = [costs[b] as number, costs[a] as number]
  }
  private cost(at: number) {
    return this.costs[at] as number
  }
  push(key: number, cost: number) {
    this.keys.push(key)
    this.costs.push(cost)
    let at = this.keys.length - 1
    while (at > 0) {
      const up = (at - 1) >> 1
      if (this.cost(up) <= this.cost(at)) break
      this.swap(at, up)
      at = up
    }
  }
  pop(): number {
    const top = this.keys[0] as number
    const last = this.keys.length - 1
    this.swap(0, last)
    this.keys.pop()
    this.costs.pop()
    let at = 0
    for (;;) {
      const left = at * 2 + 1
      const rightChild = left + 1
      let least = at
      if (left < this.keys.length && this.cost(left) < this.cost(least)) least = left
      if (rightChild < this.keys.length && this.cost(rightChild) < this.cost(least))
        least = rightChild
      if (least === at) break
      this.swap(at, least)
      at = least
    }
    return top
  }
}

/** The four ways a path moves on the grid. */
const MOVES = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const

/**
 * The shortest path from `start` to `end` in level and upright lines that goes around every
 * frame, with a cost for each turn, or `null` when the frames close every way. Both ends are
 * outside the frames' clearance.
 */
export function routeBetween(start: Point, end: Point, frames: readonly Box[]): Point[] | null {
  let near = frames
  if (frames.length > MANY_FRAMES) {
    const reach = grow(
      {
        x: Math.min(start.x, end.x),
        y: Math.min(start.y, end.y),
        width: Math.abs(start.x - end.x),
        height: Math.abs(start.y - end.y),
      },
      NEAR,
    )
    near = frames.filter((frame) => overlaps(frame, reach))
  }
  const walls = near.map((frame) => grow(frame, CLEARANCE))
  const lines = (pick: (box: Box) => number[], a: number, b: number) =>
    [...new Set([a, b, ...walls.flatMap(pick)])].sort((one, two) => one - two)
  const xs = lines(
    (wall) => [wall.x - ROUTE_MARGIN / 2, right(wall) + ROUTE_MARGIN / 2],
    start.x,
    end.x,
  )
  const ys = lines(
    (wall) => [wall.y - ROUTE_MARGIN / 2, bottom(wall) + ROUTE_MARGIN / 2],
    start.y,
    end.y,
  )
  const width = xs.length
  const at = (key: number): Point => ({
    x: xs[Math.floor(key / 4) % width] as number,
    y: ys[Math.floor(Math.floor(key / 4) / width)] as number,
  })
  const keyOf = (column: number, row: number, move: number) => (row * width + column) * 4 + move
  const startColumn = xs.indexOf(start.x)
  const startRow = ys.indexOf(start.y)
  const endColumn = xs.indexOf(end.x)
  const endRow = ys.indexOf(end.y)
  const blocked = (point: Point) => walls.some((wall) => inside(point, wall))

  const best = new Map<number, number>()
  const cameFrom = new Map<number, number>()
  const open = new Open()
  const guess = (point: Point) => Math.abs(point.x - end.x) + Math.abs(point.y - end.y)
  for (let move = 0; move < 4; move += 1) {
    const key = keyOf(startColumn, startRow, move)
    best.set(key, 0)
    open.push(key, guess(start))
  }
  while (open.size > 0) {
    const key = open.pop()
    const cell = Math.floor(key / 4)
    const move = key % 4
    const column = cell % width
    const row = Math.floor(cell / width)
    const cost = best.get(key) as number
    if (column === endColumn && row === endRow) {
      const path: Point[] = [at(key)]
      let back = cameFrom.get(key)
      while (back !== undefined) {
        path.push(at(back))
        back = cameFrom.get(back)
      }
      return simplify(path.reverse())
    }
    const here = at(key)
    for (let next = 0; next < 4; next += 1) {
      const [dx, dy] = MOVES[next] as readonly [number, number]
      const nextColumn = column + dx
      const nextRow = row + dy
      if (nextColumn < 0 || nextColumn >= width || nextRow < 0 || nextRow >= ys.length) continue
      const there = { x: xs[nextColumn] as number, y: ys[nextRow] as number }
      const isEnd = nextColumn === endColumn && nextRow === endRow
      if (!isEnd && blocked(there)) continue
      if (walls.some((wall) => crosses(here, there, wall))) continue
      const step = Math.abs(there.x - here.x) + Math.abs(there.y - here.y)
      const nextCost = cost + step + (next === move ? 0 : TURN_COST)
      const nextKey = keyOf(nextColumn, nextRow, next)
      if (nextCost >= (best.get(nextKey) ?? Infinity)) continue
      best.set(nextKey, nextCost)
      cameFrom.set(nextKey, key)
      open.push(nextKey, nextCost + guess(there))
    }
  }
  return null
}

/** What an arrow is drawn from: where it starts, the frame around that, and the frame it ends at. */
export interface ArrowEnds {
  /** The element's box, or the frame's own box when the frame shows no elements. */
  start: Box
  /** The frame the arrow leaves. */
  from: Box
  /** The frame the arrow ends at. */
  to: Box
  /** Every frame on the canvas, which the path goes around. */
  frames: readonly Box[]
}

/**
 * The points of an arrow's path, from the element's side to the edge of the frame it ends at. An
 * arrow into the frame it leaves, for another state shown there, goes out of its side and comes
 * back in at the top.
 */
export function arrowPath({ start, from, to, frames }: ArrowEnds): Point[] {
  const same =
    from.x === to.x && from.y === to.y && from.width === to.width && from.height === to.height
  const side = same ? 'right' : exitSide(from, to)
  const enter: Side = same ? 'top' : OPPOSITE[side]
  const first = sideMiddle(start, side)
  // Out of the frame it leaves, along the way it faces.
  const edge = sideMiddle(from, side)
  const out =
    side === 'left' || side === 'right'
      ? { x: outward(edge, side, ROUTE_MARGIN).x, y: first.y }
      : { x: first.x, y: outward(edge, side, ROUTE_MARGIN).y }
  const last = entryPoint(to, enter, same ? { x: right(to), y: to.y } : out)
  const before = outward(last, enter, ROUTE_MARGIN)
  const between = routeBetween(out, before, frames) ?? [out, { x: out.x, y: before.y }, before]
  return simplify([first, ...between, last])
}

/**
 * An SVG path through the points, with its corners rounded by `radius` or less where the lines
 * around a corner are short.
 */
export function roundedPath(points: readonly Point[], radius: number): string {
  if (points.length === 0) return ''
  const first = points[0] as Point
  let path = `M ${String(first.x)} ${String(first.y)}`
  for (let index = 1; index < points.length; index += 1) {
    const point = points[index] as Point
    const next = points[index + 1]
    if (next === undefined) {
      path += ` L ${String(point.x)} ${String(point.y)}`
      break
    }
    const previous = points[index - 1] as Point
    const into = Math.hypot(point.x - previous.x, point.y - previous.y)
    const outOf = Math.hypot(next.x - point.x, next.y - point.y)
    const round = Math.min(radius, into / 2, outOf / 2)
    const enterAt = {
      x: point.x - ((point.x - previous.x) / (into || 1)) * round,
      y: point.y - ((point.y - previous.y) / (into || 1)) * round,
    }
    const leaveAt = {
      x: point.x + ((next.x - point.x) / (outOf || 1)) * round,
      y: point.y + ((next.y - point.y) / (outOf || 1)) * round,
    }
    path += ` L ${String(enterAt.x)} ${String(enterAt.y)} Q ${String(point.x)} ${String(point.y)} ${String(leaveAt.x)} ${String(leaveAt.y)}`
  }
  return path
}

/** The three corners of an arrowhead of `size` at the end of a path, pointing the way it ends. */
export function arrowhead(points: readonly Point[], size: number): Point[] {
  const tip = points[points.length - 1]
  const from = points[points.length - 2]
  if (tip === undefined || from === undefined) return []
  const length = Math.hypot(tip.x - from.x, tip.y - from.y) || 1
  const ux = (tip.x - from.x) / length
  const uy = (tip.y - from.y) / length
  const back = { x: tip.x - ux * size, y: tip.y - uy * size }
  const half = size * 0.55
  return [
    tip,
    { x: back.x - uy * half, y: back.y + ux * half },
    { x: back.x + uy * half, y: back.y - ux * half },
  ]
}
