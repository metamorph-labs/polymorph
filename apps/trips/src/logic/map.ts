/**
 * The stand-in for a stay's map is a drawing made here, as an SVG document in a data URL, which
 * the Image member takes as its `src`. The stays' pictures are files (`src/art`).
 */

/*
 * The drawing's own size is written on the document as well as its view box. A picture with a
 * view box alone has no size of its own.
 */
const WIDTH = 800
const HEIGHT = 500

export function dataUrl(svg: string): string {
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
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
