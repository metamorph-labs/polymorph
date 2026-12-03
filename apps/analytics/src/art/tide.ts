/**
 * The sign-in page's picture: a tide table drawn as a chart. Bands of water rise from the foot,
 * a line of readings crosses them, and one reading is marked. The colours are the theme's, passed
 * in, so the picture changes with the pairing and the mode.
 */

export interface TideColours {
  sky: string
  deep: string
  mid: string
  shallow: string
  line: string
  mark: string
  grid: string
}

const WIDTH = 720
const HEIGHT = 900

/** A wave across the picture at a height, as a closed path down to the foot. */
function band(level: number, swell: number, shift: number): string {
  const points: string[] = []
  for (let x = 0; x <= WIDTH; x += 24) {
    const y =
      level + Math.sin((x + shift) / 86) * swell + Math.sin((x + shift * 2) / 37) * swell * 0.3
    points.push(`${x},${y.toFixed(1)}`)
  }
  return `M0,${HEIGHT} L${points.join(' L')} L${WIDTH},${HEIGHT} Z`
}

export function tideSvg(colours: TideColours): string {
  const readings = Array.from({ length: 13 }, (_, index) => {
    const x = 60 + index * 50
    const y = 380 - Math.sin(index / 1.9) * 120 - index * 9
    return { x, y }
  })
  const path = readings
    .map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x},${point.y.toFixed(1)}`)
    .join(' ')
  const marked = readings[9] ?? { x: 0, y: 0 }
  const grid = [180, 300, 420, 540]
    .map(
      (y) =>
        `<line x1="40" x2="${WIDTH - 40}" y1="${y}" y2="${y}" stroke="${colours.grid}" stroke-width="1"/>`,
    )
    .join('')
  const dots = readings
    .map(
      (point) =>
        `<circle cx="${point.x}" cy="${point.y.toFixed(1)}" r="5" fill="${colours.sky}" stroke="${colours.line}" stroke-width="3"/>`,
    )
    .join('')
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" preserveAspectRatio="xMidYMid slice">`,
    `<rect width="${WIDTH}" height="${HEIGHT}" fill="${colours.sky}"/>`,
    grid,
    `<path d="${band(560, 26, 0)}" fill="${colours.shallow}"/>`,
    `<path d="${band(660, 22, 140)}" fill="${colours.mid}"/>`,
    `<path d="${band(760, 18, 300)}" fill="${colours.deep}"/>`,
    `<path d="${path}" fill="none" stroke="${colours.line}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`,
    dots,
    `<line x1="${marked.x}" x2="${marked.x}" y1="${marked.y}" y2="${HEIGHT}" stroke="${colours.mark}" stroke-width="2" stroke-dasharray="6 8"/>`,
    `<circle cx="${marked.x}" cy="${marked.y.toFixed(1)}" r="11" fill="${colours.mark}"/>`,
    '</svg>',
  ].join('')
}

export const dataUrl = (svg: string): string => `data:image/svg+xml,${encodeURIComponent(svg)}`
