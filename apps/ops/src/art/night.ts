/**
 * The sign-in page's picture, drawn here as an SVG document in a data URL, which the Image member
 * takes as its `src`. It is drawn in colours the caller reads from the theme, so it follows the
 * pairing and the mode.
 */

export interface NightColours {
  sky: string
  ground: string
  line: string
  signal: string
  moon: string
}

const WIDTH = 800
const HEIGHT = 1000

export function dataUrl(svg: string): string {
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

/** A night sky, a rack of servers with their lights, a bird on a wire and a signal line. */
export function nightSvg(colours: NightColours): string {
  const stars = Array.from({ length: 42 }, (_, index) => {
    const x = (index * 197 + 61) % WIDTH
    const y = (index * 131 + 37) % 520
    return `<circle cx="${x}" cy="${y}" r="${index % 5 === 0 ? 3 : 1.6}" fill="${colours.line}"/>`
  })
  const racks = Array.from({ length: 5 }, (_, index) => {
    const x = 90 + index * 130
    const lights = Array.from({ length: 6 }, (_unused, row) => {
      const lit = (index * 3 + row) % 4 !== 0
      return `<rect x="${x + 16}" y="${742 + row * 34}" width="68" height="10" rx="3" fill="${lit ? colours.signal : colours.line}" opacity="${lit ? 0.9 : 0.5}"/>`
    })
    return `<rect x="${x}" y="720" width="100" height="230" rx="8" fill="${colours.ground}" stroke="${colours.line}" stroke-width="2"/>${lights.join('')}`
  })
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" preserveAspectRatio="xMidYMid slice">`,
    `<rect width="${WIDTH}" height="${HEIGHT}" fill="${colours.sky}"/>`,
    ...stars,
    `<circle cx="610" cy="190" r="64" fill="${colours.moon}"/>`,
    `<circle cx="636" cy="170" r="56" fill="${colours.sky}"/>`,
    // The wire and the bird on it.
    `<path d="M0 470 Q 400 540 800 450" fill="none" stroke="${colours.line}" stroke-width="3"/>`,
    `<path d="M300 500 q 26 -44 62 -30 q 22 -18 44 -6 l -20 8 q 12 30 -18 44 l -52 6 l -34 16 z" fill="${colours.moon}"/>`,
    `<circle cx="388" cy="472" r="3.2" fill="${colours.sky}"/>`,
    // The signal: steady, one spike, steady again.
    `<path d="M0 640 H 220 l 30 -8 l 26 14 l 30 -70 l 34 120 l 30 -62 l 24 6 H 800" fill="none" stroke="${colours.signal}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>`,
    `<rect y="950" width="${WIDTH}" height="50" fill="${colours.ground}"/>`,
    ...racks,
    `</svg>`,
  ].join('')
}
