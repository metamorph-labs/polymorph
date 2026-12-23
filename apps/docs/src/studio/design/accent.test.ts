import { CHROMA_BUDGETS } from '@polymorph/theme'
import { describe, expect, it } from 'vitest'

import { REGISTRY } from '../../registry'
import { oklchOf } from '@polymorph/theme'

import { smallProject } from '../storage/project.fixture'
import { accentChange, brandChange, COLOURED_STRENGTH, unpinBrand } from './accent'
import { tryChange } from './edit'

/** Setting the accent colour from the simple controls. */

/** A brand colour a person types, as its code. */
const hex = (digits: string) => `#${digits}`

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

describe('a brand colour', () => {
  const project = smallProject()
  const palette = project.palettes.neutral!
  const pairing = { system: 'plain', palette: 'neutral' }
  const brand = (colour: string) => {
    const hue = oklchOf(colour)?.h ?? null
    return brandChange(palette, colour, hue === null ? null : Math.round(hue) % 360, (ops) => {
      return tryChange(project, pairing, ops).ok
    })
  }

  it.each([hex('ffd400'), hex('0a7c66'), hex('e01e5a'), hex('111111')])(
    'is kept exactly in light and dark where words on it stay readable: %s',
    (colour) => {
      const made = brand(colour)
      expect(made?.fit).toBe('both')
      expect(made?.ops).toContainEqual(
        expect.objectContaining({
          path: ['pins'],
          value: {
            light: expect.objectContaining({ 'accent.bg': colour }),
            dark: expect.objectContaining({ 'accent.bg': colour }),
          },
        }),
      )
    },
  )

  it('gives the nearest readable shade where it is not, by its hue and with no pin', () => {
    const made = brand(hex('ff5a5f'))
    expect(made?.fit).toBe('hue')
    expect(made?.ops.map((op) => ('path' in op ? op.path : null))).toEqual([
      ['accentHue'],
      ['chromaBudget'],
    ])
  })

  it('has no answer for a grey words cannot be read on, which has no hue to follow', () => {
    expect(brand(hex('808080'))).toBeNull()
  })

  it('comes off with the shades it brought, and leaves the designer’s own pins', () => {
    const pins = { light: { 'accent.bg': hex('0a7c66'), 'text.muted': hex('666666') } }
    expect(unpinBrand({ name: 'neutral', pins } as never)).toEqual([
      {
        type: 'palette.set',
        name: 'neutral',
        path: ['pins'],
        value: { light: { 'text.muted': hex('666666') } },
      },
    ])
    expect(unpinBrand({ name: 'neutral' } as never)).toEqual([])
  })
})
