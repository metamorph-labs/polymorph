import { describe, expect, it } from 'vitest'

import { channels, lightness, paletteOf, swatchUrl, toHex } from './palette'

const fill = (count: number, r: number, g: number, b: number, a = 255): number[] =>
  Array.from({ length: count }, () => [r, g, b, a]).flat()

describe('a picture’s palette', () => {
  it('writes and reads a colour as hex', () => {
    const hex = toHex(255, 0, 128)
    expect(hex).toMatch(/^#[0-9A-F]{6}$/)
    expect(channels(hex)).toEqual([255, 0, 128])
    expect(channels(hex.toLowerCase())).toEqual([255, 0, 128])
    expect(channels('red')).toBeNull()
  })

  it('names the colours a picture is mostly made of, the lightest first', () => {
    const pixels = [...fill(60, 20, 40, 200), ...fill(30, 240, 230, 60), ...fill(10, 10, 10, 10)]
    const yellow = toHex(240, 230, 60)
    const blue = toHex(20, 40, 200)
    expect(paletteOf(pixels, 3)).toEqual([yellow, blue, toHex(10, 10, 10)])
    // The two commonest colours are kept when there is room for two only.
    expect(paletteOf(pixels, 2)).toEqual([yellow, blue])
  })

  it('leaves out pixels that are see-through, and has nothing to say about none', () => {
    expect(paletteOf(fill(40, 200, 0, 0, 0))).toEqual([])
    expect(paletteOf([])).toEqual([])
  })

  it('orders light above dark', () => {
    expect(lightness(255, 255, 255)).toBeGreaterThan(lightness(0, 0, 0))
  })

  it('draws a swatch as a picture of the one colour', () => {
    const colour = toHex(51, 102, 153)
    expect(decodeURIComponent(swatchUrl(colour))).toContain(`fill="${colour}"`)
    expect(decodeURIComponent(swatchUrl('javascript:1'))).toContain('fill="none"')
  })
})
