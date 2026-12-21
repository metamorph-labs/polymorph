import { describe, expect, it } from 'vitest'

import { FRAME_VISIONS } from './protocol'
import { VISION_MATRICES, visionFilterId, visionFilters } from './vision'

/** The colour visions a frame draws, as SVG colour matrices. */

describe('the colour vision filters', () => {
  it('keeps white white and black black in every vision', () => {
    for (const vision of FRAME_VISIONS) {
      const matrix = VISION_MATRICES[vision]
      expect(matrix).toHaveLength(9)
      for (let row = 0; row < 3; row += 1) {
        const sum = matrix[row * 3]! + matrix[row * 3 + 1]! + matrix[row * 3 + 2]!
        expect(sum).toBeCloseTo(1, 3)
      }
    }
  })

  it('draws every colour as a grey in achromatopsia', () => {
    const matrix = VISION_MATRICES.achromatopsia
    expect(matrix.slice(0, 3)).toEqual(matrix.slice(3, 6))
    expect(matrix.slice(0, 3)).toEqual(matrix.slice(6, 9))
  })

  it('writes one filter for each vision, in linear light, in a drawing nobody reads', () => {
    const svg = visionFilters()
    expect(svg).toContain('aria-hidden="true"')
    for (const vision of FRAME_VISIONS) {
      expect(svg).toContain(`id="${visionFilterId(vision)}"`)
    }
    expect(svg.match(/color-interpolation-filters="linearRGB"/g)).toHaveLength(FRAME_VISIONS.length)
    // Each matrix is four rows of five: the three colours, and alpha as it is.
    for (const [, values] of svg.matchAll(/values="([^"]+)"/g)) {
      const numbers = values!.trim().split(/\s+/).map(Number)
      expect(numbers).toHaveLength(20)
      expect(numbers.slice(15)).toEqual([0, 0, 0, 1, 0])
    }
  })
})
