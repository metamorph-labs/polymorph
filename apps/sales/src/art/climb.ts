/**
 * The sign-in page's picture: revenue adding up through a quarter. Columns of closed deals stand
 * on the floor, a line climbs over them, and a dashed line marks the target it is reaching for.
 * The colours are the theme's, passed in, so the picture changes with the pairing and the mode.
 */

export interface ClimbColours {
  sky: string
  column: string
  columnSoft: string
  line: string
  target: string
  mark: string
  grid: string
}

const WIDTH = 720
const HEIGHT = 900
const FLOOR = 760

export function climbSvg(colours: ClimbColours): string {
  const columns = Array.from({ length: 12 }, (_, index) => {
    const height = 70 + ((index * 53) % 130) + index * 14
    return { x: 66 + index * 50, height }
  })
  let total = 0
  const points = columns.map((column) => {
    total += column.height
    return { x: column.x + 17, y: FLOOR - 60 - total * 0.23 }
  })
  const path = points
    .map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x},${point.y.toFixed(1)}`)
    .join(' ')
  const last = points.at(-1) ?? { x: 0, y: 0 }
  const rules = [200, 340, 480, 620]
    .map(
      (y) =>
        `<line x1="40" x2="${WIDTH - 40}" y1="${y}" y2="${y}" stroke="${colours.grid}" stroke-width="1"/>`,
    )
    .join('')
  const bars = columns
    .map(
      (column, index) =>
        `<rect x="${column.x}" y="${FLOOR - column.height}" width="34" height="${column.height}" rx="5" fill="${index % 3 === 2 ? colours.column : colours.columnSoft}"/>`,
    )
    .join('')
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" preserveAspectRatio="xMidYMid slice">`,
    `<rect width="${WIDTH}" height="${HEIGHT}" fill="${colours.sky}"/>`,
    rules,
    `<line x1="40" x2="${WIDTH - 40}" y1="250" y2="250" stroke="${colours.target}" stroke-width="3" stroke-dasharray="10 9"/>`,
    bars,
    `<line x1="40" x2="${WIDTH - 40}" y1="${FLOOR}" y2="${FLOOR}" stroke="${colours.line}" stroke-width="2"/>`,
    `<path d="${path}" fill="none" stroke="${colours.line}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`,
    `<circle cx="${last.x}" cy="${last.y.toFixed(1)}" r="13" fill="${colours.mark}" stroke="${colours.sky}" stroke-width="5"/>`,
    '</svg>',
  ].join('')
}

export const dataUrl = (svg: string): string => `data:image/svg+xml,${encodeURIComponent(svg)}`
