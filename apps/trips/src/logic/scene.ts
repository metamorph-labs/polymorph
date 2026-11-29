import type { Scene } from '../data/types'

/**
 * A stay's picture, drawn in code from its scene: a sky that runs from the first colour to the
 * second, a sun, and ground and a building in the third. The subject's letters decide where the
 * shapes sit, so each scene is a different picture and the same scene is always the same one.
 * The result is an SVG document as a data URL, which the Image member takes as its `src`.
 */

/*
 * The drawing's own size is written on the document as well as its view box. A picture with a
 * view box alone has no size of its own, and Lightbox draws a picture at its own size.
 */
const WIDTH = 800
const HEIGHT = 500

/** A small whole number from a subject's letters. */
function seed(subject: string): number {
  let sum = 0
  for (const letter of subject) sum = (sum * 31 + letter.charCodeAt(0)) % 9973
  return sum
}

export function dataUrl(svg: string): string {
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

export function sceneSvg(scene: Scene): string {
  const [sky = 'gray', glow = 'white', ground = 'black'] = scene.colours
  const at = seed(scene.subject)
  const sunX = 140 + (at % 520)
  const sunY = 90 + (at % 90)
  const horizon = 300 + (at % 60)
  const houseX = 120 + ((at * 7) % 420)
  const houseWidth = 150 + (at % 90)
  const houseHeight = 90 + ((at * 3) % 70)
  const hill = horizon - 70 - (at % 50)
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH * 2}" height="${HEIGHT * 2}" viewBox="0 0 ${WIDTH} ${HEIGHT}" preserveAspectRatio="xMidYMid slice">`,
    `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">`,
    `<stop offset="0" stop-color="${sky}"/><stop offset="1" stop-color="${glow}"/>`,
    `</linearGradient></defs>`,
    `<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#sky)"/>`,
    `<circle cx="${sunX}" cy="${sunY}" r="46" fill="${glow}" opacity="0.85"/>`,
    `<path d="M0 ${horizon} Q ${WIDTH / 4} ${hill} ${WIDTH / 2} ${horizon - 20} T ${WIDTH} ${horizon - 30} V ${HEIGHT} H 0 Z" fill="${ground}" opacity="0.55"/>`,
    `<rect x="0" y="${horizon + 40}" width="${WIDTH}" height="${HEIGHT - horizon - 40}" fill="${ground}"/>`,
    `<rect x="${houseX}" y="${horizon + 40 - houseHeight}" width="${houseWidth}" height="${houseHeight}" fill="${ground}"/>`,
    `<path d="M${houseX - 14} ${horizon + 40 - houseHeight} L ${houseX + houseWidth / 2} ${horizon - houseHeight - 16} L ${houseX + houseWidth + 14} ${horizon + 40 - houseHeight} Z" fill="${ground}"/>`,
    `<rect x="${houseX + 24}" y="${horizon + 64 - houseHeight}" width="34" height="34" fill="${glow}" opacity="0.9"/>`,
    `<rect x="${houseX + houseWidth - 58}" y="${horizon + 64 - houseHeight}" width="34" height="34" fill="${glow}" opacity="0.9"/>`,
    `</svg>`,
  ].join('')
}

/** A scene as an image address. */
export function sceneImage(scene: Scene): string {
  return dataUrl(sceneSvg(scene))
}

export interface MapColours {
  land: string
  street: string
  water: string
  pin: string
}

/**
 * The stand-in for the map: streets on a grid, a strip of water and a pin, drawn in the colours
 * the caller reads from the theme. The coordinates decide the grid's offset, so two stays differ.
 * It is a drawing, not a map: no library, no tiles, no network.
 */
export function mapSvg(latitude: number, longitude: number, colours: MapColours): string {
  const shiftX = Math.abs(Math.round(longitude * 10)) % 80
  const shiftY = Math.abs(Math.round(latitude * 10)) % 60
  const streets: string[] = []
  for (let x = shiftX; x < WIDTH; x += 80) {
    streets.push(`<rect x="${x}" y="0" width="10" height="${HEIGHT}" fill="${colours.street}"/>`)
  }
  for (let y = shiftY; y < HEIGHT; y += 60) {
    streets.push(`<rect x="0" y="${y}" width="${WIDTH}" height="8" fill="${colours.street}"/>`)
  }
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH * 2}" height="${HEIGHT * 2}" viewBox="0 0 ${WIDTH} ${HEIGHT}" preserveAspectRatio="xMidYMid slice">`,
    `<rect width="${WIDTH}" height="${HEIGHT}" fill="${colours.land}"/>`,
    ...streets,
    `<path d="M0 ${HEIGHT - 90} Q ${WIDTH / 3} ${HEIGHT - 150} ${WIDTH / 2} ${HEIGHT - 80} T ${WIDTH} ${HEIGHT - 110} V ${HEIGHT} H 0 Z" fill="${colours.water}"/>`,
    `<circle cx="${WIDTH / 2}" cy="${HEIGHT / 2 - 20}" r="26" fill="${colours.pin}"/>`,
    `<path d="M${WIDTH / 2 - 22} ${HEIGHT / 2 - 8} L ${WIDTH / 2} ${HEIGHT / 2 + 40} L ${WIDTH / 2 + 22} ${HEIGHT / 2 - 8} Z" fill="${colours.pin}"/>`,
    `<circle cx="${WIDTH / 2}" cy="${HEIGHT / 2 - 20}" r="9" fill="${colours.land}"/>`,
    `</svg>`,
  ].join('')
}
