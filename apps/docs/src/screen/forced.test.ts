import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import {
  composeTheme,
  emitThemeCSS,
  parsePalette,
  parseSystem,
  resolveTheme,
} from '@polymorph/engine'
import { describe, expect, it } from 'vitest'

import { forcedColour, forcedSheet, forcedTokens } from './forced'

/**
 * Forced colours as the frame shows them: every colour token of a shipped pairing's sheet takes a
 * system colour by its role, every shadow is removed, and every other token is left as it is.
 */

const DESIGN = join(import.meta.dirname, '../../../../design')
const read = (folder: string) =>
  readdirSync(join(DESIGN, folder))
    .filter((name) => name.endsWith('.json'))
    .map((name) => JSON.parse(readFileSync(join(DESIGN, folder, name), 'utf8')) as unknown)

const SYSTEMS = read('systems').map((system) => parseSystem(system))
const PALETTES = read('palettes').map((palette) => parsePalette(palette))
const plain = SYSTEMS.find((system) => system.name === 'plain')!
const neutral = PALETTES.find((palette) => palette.name === 'neutral')!

/** Each shipped system with the neutral palette, and each shipped palette with the plain system. */
const SHEETS = [
  ...SYSTEMS.map((system) => [system.name, neutral] as const),
  ...PALETTES.map((palette) => [plain.name, palette] as const),
].map(([name, palette]) => {
  const system = SYSTEMS.find((each) => each.name === name)!
  return {
    name: `${system.name}/${palette.name}`,
    css: emitThemeCSS(resolveTheme(composeTheme(system, palette))),
  }
})

const SYSTEM_COLOURS = new Set([
  'Canvas',
  'CanvasText',
  'LinkText',
  'GrayText',
  'Highlight',
  'ButtonFace',
  'ButtonText',
  'transparent',
  'none',
  'color-mix(in srgb, Canvas 50%, transparent)',
])

/** A value that names a colour, which a token for a size, a font or a duration never does. */
const COLOUR = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|color-mix)\(/i

describe('forced colours over the shipped pairings', () => {
  it('gives every colour token of every sheet a system colour, and leaves the rest', () => {
    expect(SHEETS.length).toBeGreaterThan(10)
    for (const { name, css } of SHEETS) {
      const forced = forcedTokens(css)
      for (const [, token, value] of css.matchAll(/(--pm-[a-z0-9-]+)\s*:\s*([^;{}]*)/g)) {
        if (COLOUR.test(value!)) expect(forced.has(token!), `${name} ${token!}`).toBe(true)
      }
      for (const [token, colour] of forced) {
        expect(SYSTEM_COLOURS.has(colour), `${name} ${token}: ${colour}`).toBe(true)
        expect(token).not.toMatch(/^--pm-(?:space|radius|text-[a-z]+-size|motion|font)-/)
      }
    }
  })

  it('gives each role the colour forced colours give it', () => {
    expect(forcedColour('--pm-bg-app')).toBe('Canvas')
    expect(forcedColour('--pm-bg-surface')).toBe('Canvas')
    expect(forcedColour('--pm-text-primary')).toBe('CanvasText')
    expect(forcedColour('--pm-text-disabled')).toBe('GrayText')
    expect(forcedColour('--pm-border-subtle')).toBe('CanvasText')
    expect(forcedColour('--pm-accent-text')).toBe('LinkText')
    expect(forcedColour('--pm-accent-solid')).toBe('ButtonFace')
    expect(forcedColour('--pm-accent-contrast')).toBe('ButtonText')
    expect(forcedColour('--pm-border-focus-solid')).toBe('Highlight')
    expect(forcedColour('--pm-shadow-raised')).toBe('none')
  })

  it('writes a sheet that applies only while the page says so, in the preview’s scheme', () => {
    const sheet = forcedSheet(SHEETS[0]!.css, 'dark')
    expect(sheet).toContain(':where(html[data-pm-colors="forced"])')
    expect(sheet).toContain('color-scheme: dark !important')
    expect(sheet).toContain('box-shadow: none !important')
    expect(sheet).toMatch(/--pm-bg-app: Canvas !important;/)
  })
})
