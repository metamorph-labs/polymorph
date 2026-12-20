import { describe, expect, it } from 'vitest'

import { designShown, withPanel } from './panels'

/** Which panels the page shows, side by side and one at a time. */

describe('the panels', () => {
  it('open and close one by one where two fit side by side', () => {
    const start = { design: true, history: false }
    expect(withPanel(start, 'history', true, false)).toEqual({ design: true, history: true })
    expect(withPanel(start, 'design', false, false)).toEqual({ design: false, history: false })
    expect(designShown({ design: true, history: true }, false)).toBe(true)
  })

  it('take turns where only one fits: opening one closes the other', () => {
    const start = { design: true, history: false }
    const history = withPanel(start, 'history', true, true)
    expect(history).toEqual({ design: false, history: true })
    expect(designShown(history, true)).toBe(false)
    expect(withPanel(history, 'design', true, true)).toEqual({ design: true, history: false })
    // Closing one opens nothing else.
    expect(withPanel(history, 'history', false, true)).toEqual({ design: false, history: false })
    expect(designShown({ design: false, history: false }, true)).toBe(true)
  })
})
