import type { Palette, ReadabilityFault, System } from '@polymorph/project'
import { describe, expect, it } from 'vitest'

import neutral from '../../../../../design/palettes/neutral.json'
import plain from '../../../../../design/systems/plain.json'
import { advancedSpots, faultsByCategory, placeFaults, SIMPLE_SPOTS } from './spots'

/**
 * Where the design panel shows each fault: beside the control of the first field the fault names
 * that a simple control changes, at a pin when the fault names one, and at the top when it names
 * no field the panel draws.
 */

const system = {
  ...(plain as System),
  overrides: {
    exceptions: [
      { component: 'button', family: 'radius', class: 'control', step: 'pill', because: 'Brand.' },
    ],
  },
} as System
// Placing a fault reads which roles a palette pins, not the colours it pins them to.
const palette = { ...(neutral as Palette), pins: { light: { 'text.muted': 'pinned' } } }
const spots = [...SIMPLE_SPOTS, ...advancedSpots(system, palette)]

const fault = (
  controls: ReadabilityFault['controls'],
  kind: ReadabilityFault['kind'] = 'contrast',
) => ({
  kind,
  message: `${kind} fault`,
  controls,
})

describe('placing faults', () => {
  it('puts a contrast fault beside the first simple control it names', () => {
    const placed = placeFaults(
      [
        fault([
          { document: 'palette', name: 'neutral', path: ['accentHue'] },
          { document: 'palette', name: 'neutral', path: ['chromaBudget'] },
          { document: 'system', name: 'plain', path: ['axes', 'contrastTemperament'] },
        ]),
      ],
      spots,
    )
    expect([...placed.bySpot.keys()]).toEqual(['accent'])
  })

  it('puts a fault that names a pin at the pin, before any simple control', () => {
    const placed = placeFaults(
      [
        fault([
          { document: 'palette', name: 'neutral', path: ['pins', 'light', 'text.muted'] },
          { document: 'system', name: 'plain', path: ['axes', 'contrastTemperament'] },
        ]),
      ],
      spots,
    )
    expect([...placed.bySpot.keys()]).toEqual(['pin:light:text.muted'])
  })

  it('reaches a field inside a control’s and a group of fields around it', () => {
    const placed = placeFaults(
      [
        fault(
          [{ document: 'system', name: 'plain', path: ['overrides', 'focus', 'offset'] }],
          'schema',
        ),
        fault(
          [
            { document: 'system', name: 'plain', path: ['axes', 'depth'] },
            { document: 'system', name: 'plain', path: ['overrides', 'shadow'] },
          ],
          'coherence',
        ),
        fault([{ document: 'system', name: 'plain', path: ['overrides', 'shadow'] }], 'coherence'),
        fault(
          [{ document: 'system', name: 'plain', path: ['overrides', 'exceptions', 0] }],
          'exception',
        ),
      ],
      spots,
    )
    expect([...placed.bySpot.keys()]).toEqual([
      'focus-offset',
      'depth',
      'shadow-throw',
      'exception:0',
    ])
  })

  it('keeps a fault that names no field the panel draws for the top of the panel', () => {
    const placed = placeFaults(
      [
        fault([], 'resolve'),
        fault(
          [
            { document: 'system', name: 'plain', path: ['axes'] },
            { document: 'palette', name: 'neutral', path: [] },
          ],
          'resolve',
        ),
      ],
      spots,
    )
    expect(placed.bySpot.size).toBe(0)
    expect(placed.unplaced).toHaveLength(2)
  })

  it('counts the faults each category of More controls holds', () => {
    const placed = placeFaults(
      [
        fault([{ document: 'palette', name: 'neutral', path: ['pins', 'light', 'text.muted'] }]),
        fault(
          [{ document: 'system', name: 'plain', path: ['overrides', 'radius', 'md'] }],
          'schema',
        ),
        fault([{ document: 'palette', name: 'neutral', path: ['accentHue'] }]),
      ],
      spots,
    )
    expect(Object.fromEntries(faultsByCategory(placed, spots))).toEqual({ colour: 1, corners: 1 })
  })
})

describe('the spots of More controls', () => {
  it('has one spot for each pin and each member exception, and none twice', () => {
    const ids = spots.map((spot) => spot.id)
    expect(ids).toContain('pin:light:text.muted')
    expect(ids).toContain('exception:0')
    expect(new Set(ids).size).toBe(ids.length)
  })
})
