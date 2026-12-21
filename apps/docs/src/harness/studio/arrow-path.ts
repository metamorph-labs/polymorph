/**
 * The shapes an arrow is drawn with: a path through its points with rounded corners, and its head.
 * Plain geometry in the drawing's own units; where the points come from is the caller's
 * (`studio/flows/route.ts` routes Studio's flow arrows).
 */

export interface Point {
  x: number
  y: number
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
