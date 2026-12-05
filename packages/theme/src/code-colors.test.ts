import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { converter } from 'culori'
import { describe, expect, it } from 'vitest'

import { admitTheme, auditResolvedTheme } from './admit'
import { apcaLc, wcagRatio } from './color/contrast'
import { cssVarName } from './css-vars'
import { CODE_SURFACES, LAWFUL_PAIRINGS, LC_FLOORS, TEXT_MIN_RATIO } from './pairings'
import { resolveTheme } from './resolve-theme'
import { CODE_COLORS, CODE_TOKEN_KINDS, isColorRole, STATUS_TONES } from './roles'
import { composeTheme, parsePalette, parseSystem } from './systems'
import { MODES } from './theme'

/**
 * The code colours (`CODE_COLORS` in `roles.ts`): each kind of code token is
 * drawn in a colour role the pairing already derives, and the contrast law
 * holds that role on every surface code is drawn on.
 */

const DESIGN = (dir: string) => resolve(__dirname, '../../../design', dir)

function load<T>(dir: string, parse: (raw: unknown) => T): T[] {
  return readdirSync(DESIGN(dir))
    .filter((file) => file.endsWith('.json'))
    .sort()
    .map((file) => parse(JSON.parse(readFileSync(resolve(DESIGN(dir), file), 'utf8'))))
}

const toOklch = converter('oklch')

/** A resolved colour, as the OKLCH the measures take. */
function oklch(value: string): { mode: 'oklch'; l: number; c: number; h: number; alpha: number } {
  const parsed = toOklch(value)
  if (!parsed) throw new Error(`cannot parse ${value}`)
  return { mode: 'oklch', l: parsed.l, c: parsed.c, h: parsed.h ?? 0, alpha: parsed.alpha ?? 1 }
}

const SYSTEMS = load('systems', parseSystem)
const PALETTES = load('palettes', parsePalette)

/** The floor a kind is read at: muted for a comment, secondary for the rest. */
const floorOf = (kind: string) =>
  kind === 'comment' ? LC_FLOORS.mutedText : LC_FLOORS.secondaryText

describe('the code colours', () => {
  it('give every kind a colour role the theme derives', () => {
    expect(Object.keys(CODE_COLORS).sort()).toEqual([...CODE_TOKEN_KINDS].sort())
    for (const kind of CODE_TOKEN_KINDS) expect(isColorRole(CODE_COLORS[kind]), kind).toBe(true)
  })

  it('draw each kind a reader looks for in its own status hue, and none in the accent', () => {
    // The accent may sit beside a status hue (a blue brand beside info), which
    // would draw two kinds alike. The four status hues are kept apart by every
    // palette, so the four looked-for kinds take one each.
    const hued = (['keyword', 'string', 'number', 'function'] as const).map(
      (kind) => CODE_COLORS[kind],
    )
    expect(hued.map((role) => role.split('.')[0]).sort()).toEqual([...STATUS_TONES].sort())
    expect(hued.every((role) => role.endsWith('.text'))).toBe(true)
    expect(Object.values(CODE_COLORS).some((role) => role.startsWith('accent.'))).toBe(false)
  })

  it('are held to their text floor on every code surface', () => {
    for (const kind of CODE_TOKEN_KINDS) {
      for (const background of CODE_SURFACES) {
        const held = LAWFUL_PAIRINGS.find(
          (pair) =>
            pair.kind === 'text' &&
            pair.foreground === CODE_COLORS[kind] &&
            pair.background === background,
        )
        expect(held, `${kind} on ${background}`).toBeDefined()
        expect(held?.minLc, `${kind} on ${background}`).toBeGreaterThanOrEqual(floorOf(kind))
        expect(held?.minRatio, `${kind} on ${background}`).toBe(TEXT_MIN_RATIO)
      }
    }
  })

  // The colour engine enforces every pair in `LAWFUL_PAIRINGS` when it resolves
  // a pairing, and `laws.test.ts` audits the result. This measures the code
  // pairs directly, so a change that drops them from the table still fails here.
  for (const system of SYSTEMS) {
    for (const palette of PALETTES) {
      const theme = resolveTheme(composeTheme(system, palette))
      it(`read on every code surface in ${theme.name}, in both modes`, () => {
        for (const mode of MODES) {
          const colors = theme.color[mode]
          for (const kind of CODE_TOKEN_KINDS) {
            for (const background of CODE_SURFACES) {
              const where = `${theme.name} ${mode}: ${kind} on ${background}`
              const foreground = oklch(colors[CODE_COLORS[kind]])
              const behind = oklch(colors[background])
              expect(Math.abs(apcaLc(foreground, behind)), where).toBeGreaterThanOrEqual(
                floorOf(kind),
              )
              expect(wcagRatio(foreground, behind), where).toBeGreaterThanOrEqual(TEXT_MIN_RATIO)
            }
          }
        }
      })
    }
  }
})

describe('the code colours in a more-contrast partner', () => {
  const SYSTEM = {
    name: 'harrow-desk',
    axes: {
      geometry: 'soft',
      depth: 'elevated',
      density: 'comfortable',
      contrastTemperament: 'soft',
      typePersonality: 'humanist',
      colorStrategy: 'tinted',
      motionTemperament: 'standard',
      ornament: 'minimal',
    },
    fonts: {
      body: { family: 'Public Sans Variable' },
      display: { family: 'Fraunces Variable' },
      mono: { family: 'IBM Plex Mono' },
    },
    defaultPalette: 'harrow-fern',
    defaultMode: 'light',
  }
  const PALETTE = {
    name: 'harrow-fern',
    accentHue: 142,
    neutralTint: 0.012,
    chromaBudget: 'medium',
    moreContrast: 'harrow-fern-strong',
  }
  const STRONG = { ...PALETTE, name: 'harrow-fern-strong', chromaBudget: 'high' }
  delete (STRONG as { moreContrast?: string }).moreContrast

  it('ride under the more-contrast query with the partner’s values', () => {
    const admission = admitTheme({ system: SYSTEM, palette: PALETTE, moreContrast: STRONG })
    expect(admission.faults).toEqual([])
    if (!admission.lawful) return
    const strong = admitTheme({ system: SYSTEM, palette: STRONG })
    if (!strong.lawful) throw new Error('expected the partner to be lawful alone')

    const query = admission.css.indexOf('@media (prefers-contrast: more)')
    expect(query).toBeGreaterThan(0)
    const below = admission.css.slice(query)
    for (const kind of CODE_TOKEN_KINDS) {
      const role = CODE_COLORS[kind]
      expect(below, kind).toContain(`${cssVarName(role)}: ${strong.resolved.color.light[role]};`)
    }
  })

  it('are audited like every text pair, so a string unreadable on a removed line is a fault', () => {
    // The audit admission runs on the partner as on the palette. A removed
    // line's wash as dark as the string colour fails only where the two meet.
    const theme = resolveTheme(composeTheme(parseSystem(SYSTEM), parsePalette(STRONG)))
    const doctored = {
      ...theme,
      color: {
        ...theme.color,
        light: { ...theme.color.light, 'danger.subtle': theme.color.light['success.text'] },
      },
    }
    const faults = auditResolvedTheme(doctored).map((fault) => fault.message)
    expect(
      faults.some((message) => message.includes('success.text') && message.includes('danger.subtle')),
      faults.join('\n'),
    ).toBe(true)
  })
})
