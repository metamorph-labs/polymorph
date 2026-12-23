import { describe, expect, it } from 'vitest'

import { EDGE, edgeScroll } from './edge-scroll'

/** How far a drag held near an edge scrolls what is under it. */
describe('scrolling at an edge', () => {
  const at = (y: number, seconds = 0.1) => edgeScroll(y, 100, 700, seconds)

  it('scrolls up near the top, down near the bottom, and not between them', () => {
    expect(at(105)).toBeLessThan(0)
    expect(at(695)).toBeGreaterThan(0)
    expect(at(100 + EDGE)).toBeCloseTo(0)
    expect(at(400)).toBe(0)
  })

  it('scrolls faster the nearer the edge, and in step with the time', () => {
    expect(at(698)).toBeGreaterThan(at(680))
    expect(at(690, 0.2)).toBeCloseTo(at(690, 0.1) * 2)
  })

  it('does nothing outside the box, and leaves a short one a middle that is still', () => {
    expect(at(90)).toBe(0)
    expect(at(710)).toBe(0)
    expect(edgeScroll(130, 100, 160, 0.1)).toBe(0)
  })
})
