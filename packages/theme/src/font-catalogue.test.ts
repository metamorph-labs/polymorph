import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { TYPE_PERSONALITIES } from './axes'
import { fontFallbackClass } from './derive'
import { catalogueFont, FONT_CATALOGUE, FONT_MOODS } from './font-catalogue'
import { WEB_FONT_METRICS } from './font-metrics.gen'
import { FONT_ROLES, fontSlot, type Seeds } from './seeds'
import { parseSystem, type System } from './systems'

/**
 * The font catalogue's law. A proposal reads a family's name, its fallback class and its
 * personality from the catalogue, so every family a house system names is in it, with the class
 * the house system's stack falls back to, and every word of type names at least one family.
 */

const SYSTEMS: System[] = readdirSync(resolve(process.cwd(), 'design/systems'))
  .filter((file) => file.endsWith('.json'))
  .sort()
  .map((file) =>
    parseSystem(JSON.parse(readFileSync(resolve(process.cwd(), 'design/systems', file), 'utf8'))),
  )

describe('the font catalogue', () => {
  it('lists each family once', () => {
    const families = FONT_CATALOGUE.map((entry) => entry.family)
    expect(new Set(families).size).toBe(families.length)
  })

  it('lists every family a house system names, with the class its stack falls back to', () => {
    for (const system of SYSTEMS) {
      for (const role of FONT_ROLES) {
        const family = fontSlot(system.fonts, role).family
        const entry = catalogueFont(family)
        expect(entry, `${system.name} ${role}: ${family}`).toBeDefined()
        const seeds = { fonts: system.fonts } as Seeds
        expect(entry?.fallback, `${system.name} ${role}: ${family}`).toBe(
          fontFallbackClass(system.axes, seeds, role),
        )
      }
    }
  })

  it('names a family for every word of type, and a face for every personality', () => {
    for (const mood of FONT_MOODS) {
      expect(
        FONT_CATALOGUE.some((entry) => entry.moods.includes(mood)),
        mood,
      ).toBe(true)
    }
    for (const personality of TYPE_PERSONALITIES) {
      expect(
        FONT_CATALOGUE.some((entry) => entry.personality === personality),
        personality,
      ).toBe(true)
    }
  })

  it('has the metrics of every family, so each gets a fallback face', () => {
    for (const entry of FONT_CATALOGUE) {
      expect(WEB_FONT_METRICS[entry.family], entry.family).toBeDefined()
    }
  })

  it('falls back to mono for a mono face and to serif for an editorial one', () => {
    for (const entry of FONT_CATALOGUE) {
      if (entry.personality === 'mono') expect(entry.fallback, entry.family).toBe('mono')
      if (entry.personality === 'editorial') expect(entry.fallback, entry.family).toBe('serif')
    }
  })
})
