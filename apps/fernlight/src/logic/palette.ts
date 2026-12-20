/**
 * A picture's palette, measured from its pixels: the few colours that cover most of it. The
 * pixels are grouped into coarse cells of colour, and the fullest cells that differ enough from
 * each other are the palette, lightest first.
 */

const hex = (value: number) => Math.round(value).toString(16).padStart(2, '0').toUpperCase()

/** A colour as hex, from its three channels. */
export const toHex = (r: number, g: number, b: number): string => `#${hex(r)}${hex(g)}${hex(b)}`

/** The three channels of a hex colour, or null when the text is not one. */
export function channels(colour: string): [number, number, number] | null {
  const match = /^#([0-9a-f]{6})$/i.exec(colour.trim())
  const digits = match?.[1]
  if (digits === undefined) return null
  const value = parseInt(digits, 16)
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255]
}

/** How light a colour looks, from 0 to 255. */
export const lightness = (r: number, g: number, b: number): number =>
  0.2126 * r + 0.7152 * g + 0.0722 * b

interface Cell {
  r: number
  g: number
  b: number
  count: number
}

/** How far apart two colours must be to both be in a palette. */
const APART = 48

/**
 * The palette of a run of RGBA pixels: up to `size` colours as hex, lightest first. Pixels that
 * are mostly clear are left out. A picture with no pixels has no palette.
 */
export function paletteOf(pixels: Uint8ClampedArray | readonly number[], size = 5): string[] {
  const cells = new Map<number, Cell>()
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    const r = pixels[i] ?? 0
    const g = pixels[i + 1] ?? 0
    const b = pixels[i + 2] ?? 0
    if ((pixels[i + 3] ?? 0) < 128) continue
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4)
    const cell = cells.get(key)
    if (cell === undefined) cells.set(key, { r, g, b, count: 1 })
    else {
      cell.r += r
      cell.g += g
      cell.b += b
      cell.count += 1
    }
  }
  const ranked = [...cells.values()]
    .map((cell) => ({
      r: cell.r / cell.count,
      g: cell.g / cell.count,
      b: cell.b / cell.count,
      count: cell.count,
    }))
    .sort((a, b) => b.count - a.count)
  const chosen: Cell[] = []
  for (const cell of ranked) {
    if (chosen.length === size) break
    const near = chosen.some(
      (held) => Math.hypot(held.r - cell.r, held.g - cell.g, held.b - cell.b) < APART,
    )
    if (!near) chosen.push(cell)
  }
  return chosen
    .sort((a, b) => lightness(b.r, b.g, b.b) - lightness(a.r, a.g, a.b))
    .map((cell) => toHex(cell.r, cell.g, cell.b))
}

/** A small picture of one flat colour, as an address an Image can draw. */
export function swatchUrl(colour: string): string {
  const fill = channels(colour) === null ? 'none' : colour
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48"><rect width="48" height="48" fill="${fill}"/></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}
