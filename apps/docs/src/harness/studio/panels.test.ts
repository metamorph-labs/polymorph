import { describe, expect, it } from 'vitest'

import { PANEL_WIDTH, twoPanelsFit } from './panels'

/** The rule `StudioLayout` measures the space under the bar by. */

describe('two panels side by side', () => {
  it('fit from the width of two default panels and three margins', () => {
    const step = 96
    const margin = 12
    const least = 2 * PANEL_WIDTH * step + 3 * margin
    expect(twoPanelsFit(least, step, margin)).toBe(true)
    expect(twoPanelsFit(least - 1, step, margin)).toBe(false)
    expect(twoPanelsFit(390, step, margin)).toBe(false)
    expect(twoPanelsFit(1440, step, margin)).toBe(true)
  })

  it('follow the spacing steps, so a denser step lets two fit in less room', () => {
    expect(twoPanelsFit(600, 80, 8)).toBe(true)
    expect(twoPanelsFit(600, 96, 12)).toBe(false)
  })
})
