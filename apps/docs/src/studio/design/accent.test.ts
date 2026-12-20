import { CHROMA_BUDGETS } from '@polymorph/theme'
import { describe, expect, it } from 'vitest'

import { REGISTRY } from '../../registry'
import { accentChange, COLOURED_STRENGTH } from './accent'

/** Setting the accent colour from the simple controls. */

describe('the accent colour', () => {
  it('raises a strength of None to the one most house palettes with colour have', () => {
    const counts = new Map<string, number>()
    for (const palette of REGISTRY.theme.palettes) {
      if (palette.chromaBudget === 'none') continue
      counts.set(palette.chromaBudget, (counts.get(palette.chromaBudget) ?? 0) + 1)
    }
    const most = Math.max(...counts.values())
    expect(counts.get(COLOURED_STRENGTH)).toBe(most)
    expect(CHROMA_BUDGETS.indexOf(COLOURED_STRENGTH)).toBeGreaterThan(CHROMA_BUDGETS.indexOf('ink'))
  })

  it('sets the hue alone, or the hue and the strength in one step whose label says both', () => {
    expect(accentChange({ name: 'brand' }, 250, false)).toEqual({
      ops: [{ type: 'palette.set', name: 'brand', path: ['accentHue'], value: 250 }],
      label: 'Accent colour: Blue, 250°',
    })
    expect(accentChange({ name: 'brand' }, 250, true)).toEqual({
      ops: [
        { type: 'palette.set', name: 'brand', path: ['accentHue'], value: 250 },
        { type: 'palette.set', name: 'brand', path: ['chromaBudget'], value: COLOURED_STRENGTH },
      ],
      label: 'Accent colour: Blue, 250°, and colour strength: Medium',
    })
  })
})
