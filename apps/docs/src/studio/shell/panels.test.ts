import { describe, expect, it } from 'vitest'

import { designShown, endOpen, inspectorShown, withPanel } from './panels'

/** Which panels the page shows, side by side and one at a time. */

describe('the panels', () => {
  it('open and close one by one where two fit side by side', () => {
    const start = { design: true, history: false, inspector: true }
    expect(withPanel(start, 'history', true, false)).toEqual({ ...start, history: true })
    expect(withPanel(start, 'design', false, false)).toEqual({ ...start, design: false })
    expect(designShown({ ...start, history: true }, false)).toBe(true)
  })

  it('take turns where only one fits: opening one closes the other', () => {
    const start = { design: true, history: false, inspector: true }
    const history = withPanel(start, 'history', true, true)
    expect(history).toEqual({ design: false, history: true, inspector: true })
    expect(designShown(history, true)).toBe(false)
    expect(withPanel(history, 'design', true, true)).toEqual(start)
    // Closing one opens nothing else.
    expect(withPanel(history, 'history', false, true)).toEqual({ ...history, history: false })
    expect(designShown({ ...start, design: false }, true)).toBe(true)
  })

  it('show the inspector at the end edge while the history is closed and two panels fit', () => {
    const start = { design: true, history: false, inspector: true }
    expect(inspectorShown(start, false, 'screens')).toBe(true)
    // The canvas has an inspector of its own, of what is selected on it.
    expect(inspectorShown(start, false, 'canvas')).toBe(true)
    expect(endOpen(start, false, 'screens')).toBe(true)
    // The history takes the inspector's place.
    expect(inspectorShown({ ...start, history: true }, false, 'screens')).toBe(false)
    expect(endOpen({ ...start, history: true }, false, 'screens')).toBe(true)
    // A folded inspector is drawn, and the screen does not keep room for it.
    expect(inspectorShown({ ...start, inspector: false }, false, 'screens')).toBe(true)
    expect(endOpen({ ...start, inspector: false }, false, 'screens')).toBe(false)
    // Over the system sheet, and where one panel fits, there is no inspector at the end edge.
    expect(inspectorShown(start, false, 'sheet')).toBe(false)
    expect(inspectorShown(start, true, 'screens')).toBe(false)
    expect(withPanel(start, 'inspector', false, true)).toEqual({ ...start, inspector: false })
  })
})
