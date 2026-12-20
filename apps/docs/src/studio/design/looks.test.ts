import type { Palette, System } from '@polymorph/project'
import type { ProposeAnswer } from '@polymorph/project/propose'
import { describe, expect, it } from 'vitest'

import azure from '../../../../../design/palettes/azure.json'
import neutral from '../../../../../design/palettes/neutral.json'
import plain from '../../../../../design/systems/plain.json'
import { REGISTRY } from '../../registry'
import { contrasting, lookOps, lookWords, type Look } from './looks'
import { hueName, hueWords, tintWords } from './words'

/**
 * The three looks: the house systems the second and third start from, the group of operations
 * that makes the pairing being edited a look, and a look in words.
 */

describe('the house systems the other two looks start from', () => {
  it('are two designed systems other than the first, far from it and from each other', () => {
    const designed = REGISTRY.theme.systems.filter((system) => system.kind === 'designed')
    for (const base of designed.map((system) => system.name)) {
      const picked = contrasting(base)
      expect(picked).toHaveLength(2)
      expect(picked).not.toContain(base)
      expect(new Set(picked).size).toBe(2)
      for (const name of picked) {
        expect(designed.some((system) => system.name === name)).toBe(true)
      }
    }
  })

  it('are the same for the same first system', () => {
    expect(contrasting('plain')).toEqual(contrasting('plain'))
  })
})

describe('using a look', () => {
  const look: Look = {
    answer: {} as ProposeAnswer,
    system: { ...(plain as System), name: 'ledger', defaultPalette: 'ledger' },
    palette: { ...(azure as Palette), name: 'ledger', moreContrast: 'ink-hc' } as Palette,
  }
  const system = { ...(plain as System), name: 'brand' }
  const palette = { ...(neutral as Palette), name: 'brand-colours', moreContrast: 'brand-strong' }

  it('replaces both documents, keeping the names, the default palette and the partner', () => {
    const [setSystem, setPalette] = lookOps(look, system, palette)
    expect(setSystem).toMatchObject({ type: 'system.set', name: 'brand', path: [] })
    expect(setSystem && 'value' in setSystem && setSystem.value).toMatchObject({
      name: 'brand',
      defaultPalette: 'brand-colours',
    })
    expect(setPalette).toMatchObject({ type: 'palette.set', name: 'brand-colours', path: [] })
    expect(setPalette && 'value' in setPalette && setPalette.value).toMatchObject({
      name: 'brand-colours',
      moreContrast: 'brand-strong',
      accentHue: look.palette.accentHue,
    })
  })

  it('says the look in words', () => {
    expect(lookWords(look)).toMatch(
      /^Corners: \w+ · Spacing: \w+ · Type: \w+ · Depth: \w+ · Accent: /,
    )
  })
})

describe('a hue in words', () => {
  it('names the colour and the angle', () => {
    expect(hueName(29)).toBe('Red')
    expect(hueName(250)).toBe('Blue')
    expect(hueName(359)).toBe('Pink')
    expect(hueWords(142.4)).toBe('Green, 142°')
    expect(tintWords(0, 0.03)).toBe('None')
    expect(tintWords(0.015, 0.03)).toBe('50%')
  })
})
