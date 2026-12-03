import { describe, expect, it } from 'vitest'

import { bytesText, clockText, countText, lengthText, ratioText, sizeText } from './format'

describe('how Fernlight writes numbers', () => {
  it('writes a size in the unit a person reads', () => {
    expect(bytesText(812)).toBe('812 B')
    expect(bytesText(27_400)).toBe('27 KB')
    expect(bytesText(2_440_000)).toBe('2.4 MB')
    expect(bytesText(3_000_000_000)).toBe('3 GB')
  })

  it('writes a moment as a clock and a length in words', () => {
    expect(clockText(0)).toBe('0:00')
    expect(clockText(75.4)).toBe('1:15')
    expect(clockText(-4)).toBe('0:00')
    expect(lengthText(48)).toBe('48 seconds')
    expect(lengthText(1)).toBe('1 second')
  })

  it('groups a count and names a picture’s size and shape', () => {
    expect(countText(28061)).toBe('28,061')
    expect(sizeText(1600, 900)).toBe('1600 × 900')
    expect(ratioText(1600, 900)).toBe('16:9')
    expect(ratioText(1200, 1200)).toBe('1:1')
  })
})
