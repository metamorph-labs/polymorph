import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { converter } from 'culori'
import { describe, expect, it } from 'vitest'

import { admissionWarnings, admitTheme, paletteJsonSchema } from './admit'
import { WASH_MIN_DELTA_L } from './color/role-map'
import { emitDart } from './emit-dart'
import { emitKotlin } from './emit-kotlin'
import { emitSwift } from './emit-swift'
import { emitTokenDocument } from './emit-tokens'
import { cssVarName } from './css-vars'
import { GRADIENT_PINS, PIN_ROLES, pinnedColor, VISIBLE_NEUTRAL_TINT, type PinRole } from './seeds'
import { parsePalette, parseSystem, type Palette } from './systems'
import { MODES } from './theme'

/**
 * A brand's own colours: the pins beyond the accent family, and the warning
 * for neutrals nobody chose.
 *
 * The fixture is the worked example of `docs/theming.md`, the palette
 * `design/examples/damson/palette.json`: a cream page in light mode and a deep
 * plum one in dark mode, each stated by value. It is paired here with a
 * shipped system, as a product that brings only its colours pairs it.
 */

const read = (path: string): unknown =>
  JSON.parse(readFileSync(resolve(process.cwd(), path), 'utf8'))

const DAMSON = read('design/examples/damson/palette.json') as Palette & {
  pins: Record<'light' | 'dark', Partial<Record<PinRole, string>>>
}
const JOURNAL = { ...(read('design/systems/journal.json') as object), defaultPalette: 'damson' }

const lightness = (value: string): number => {
  const parsed = converter('oklch')(value)
  if (!parsed) throw new Error(`cannot parse ${value}`)
  return parsed.l
}

/** The damson palette with one mode's pins changed. */
function damsonWith(mode: 'light' | 'dark', pins: Record<string, string | undefined>): unknown {
  return { ...DAMSON, pins: { ...DAMSON.pins, [mode]: { ...DAMSON.pins[mode], ...pins } } }
}

function admitted(palette: unknown = DAMSON) {
  const admission = admitTheme({ system: JOURNAL, palette })
  if (!admission.lawful) {
    throw new Error(admission.faults.map((fault) => fault.message).join('\n'))
  }
  return admission
}

describe('the damson palette: a cream page and a deep-plum dark mode, pinned', () => {
  it('is lawful on every shipped system', () => {
    const systems = ['plain', 'journal', 'pop', 'terminal', 'glassmorphic', 'harbor', 'flint']
    for (const name of systems) {
      const system = {
        ...(read(`design/systems/${name}.json`) as object),
        defaultPalette: 'damson',
      }
      const admission = admitTheme({ system, palette: DAMSON })
      expect(
        admission.faults.map((fault) => fault.message),
        name,
      ).toEqual([])
    }
  })

  it('resolves every pinned role to its exact value, in light and in dark', () => {
    const { resolved } = admitted()
    for (const mode of MODES) {
      const pins = Object.entries(DAMSON.pins[mode]) as [PinRole, string][]
      expect(pins.length).toBeGreaterThan(10)
      for (const [role, value] of pins) {
        expect(resolved.color[mode][role], `${mode} ${role}`).toBe(pinnedColor(value))
      }
    }
    expect(resolved.color.light['bg.app']).toBe('#f7f1e3')
    expect(resolved.color.dark['bg.app']).toBe('#1e0f1f')
    expect(resolved.color.dark['border.default']).toBe('rgb(246 236 223 / 0.14)')
  })

  it('writes the pins into the stylesheet, each mode under its own selector', () => {
    const { css } = admitted()
    expect(css).toContain(`${cssVarName('bg.app')}: #f7f1e3`)
    expect(css).toContain(`${cssVarName('bg.app')}: #1e0f1f`)
    expect(css).toContain(`${cssVarName('text.primary')}: #2b1b2e`)
    expect(css).toContain(`${cssVarName('text.primary')}: #f6ecdf`)
    expect(css).toContain(`${cssVarName('border.default')}: rgb(246 236 223 / 0.14)`)
  })

  it('carries the pins to the token document and the SwiftUI, Compose and Flutter sources', () => {
    const theme = admitted().resolved
    const doc = emitTokenDocument(theme, { platform: 'ios' })
    expect(doc.mode.light.color['bg.app']).toMatchObject({ r: 247, g: 241, b: 227 })
    expect(doc.mode.dark.color['bg.app']).toMatchObject({ r: 30, g: 15, b: 31 })
    expect(doc.mode.dark.color['border.default']).toMatchObject({
      r: 246,
      g: 236,
      b: 223,
      alpha: 0.14,
    })
    for (const [source, cream, plum] of [
      [emitSwift(theme), 'PMRGBA(247, 241, 227)', 'PMRGBA(30, 15, 31)'],
      [emitKotlin(theme), 'PMRgba(247, 241, 227, 1f)', 'PMRgba(30, 15, 31, 1f)'],
      [emitDart(theme), 'PMRgba(247, 241, 227, 1.0)', 'PMRgba(30, 15, 31, 1.0)'],
    ] as const) {
      expect(source).toContain(cream)
      expect(source).toContain(plum)
    }
  })

  it('earns no warning, because it states its neutral hue', () => {
    expect(admitted().warnings).toEqual([])
  })
})

describe('a pinned surface or text colour is held to the contrast law', () => {
  it('refuses pinned text too pale for the pinned page, with the measured value and both pins named', () => {
    const admission = admitTheme({
      system: JOURNAL,
      palette: damsonWith('light', { 'text.primary': '#b9aebb' }),
    })
    expect(admission.lawful).toBe(false)
    const fault = admission.faults.find((entry) =>
      entry.message.includes('text.primary on bg.app reached'),
    )
    expect(fault?.law).toBe('contrast')
    expect(fault?.message).toMatch(
      /reached Lc \d+\.\d, floor is 75, and \d\.\d\d:1, floor is 4\.5:1/,
    )
    expect(fault?.message).toContain('The palette pins text.primary and bg.app in light mode.')
  })

  it('refuses a pinned page that derived text cannot be read on, naming the pinned page', () => {
    // A mid-grey page: no nudge of the derived text reaches its floor.
    const admission = admitTheme({
      system: JOURNAL,
      palette: {
        name: 'slab',
        accentHue: 250,
        neutralHue: 250,
        neutralTint: 0.004,
        chromaBudget: 'medium',
        pins: { light: { 'bg.app': '#8a8a8a' } },
      },
    })
    expect(admission.lawful).toBe(false)
    const fault = admission.faults.find((entry) => entry.message.includes(' on bg.app reached'))
    expect(fault?.message).toContain('The palette pins bg.app in light mode.')
  })

  it('refuses a pinned hairline that cannot be told from the pinned page, in ΔL', () => {
    const admission = admitTheme({
      system: JOURNAL,
      palette: damsonWith('light', { 'border.default': '#f5efe1' }),
    })
    const fault = admission.faults.find((entry) =>
      entry.message.includes('border.default on bg.app reached'),
    )
    expect(fault?.message).toMatch(/reached ΔL 0\.\d+, floor is 0\.04/)
    expect(fault?.message).toContain('The palette pins border.default and bg.app in light mode.')
  })

  it('takes a surface and a text colour as an opaque #rrggbb, and a border with an alpha', () => {
    for (const [role, value] of [
      ['bg.app', 'rgb(247 241 227 / 0.9)'],
      ['text.primary', 'rgb(43 27 46 / 0.8)'],
      ['bg.surface', 'cream'],
    ] as const) {
      const admission = admitTheme({
        system: JOURNAL,
        palette: damsonWith('light', { [role]: value }),
      })
      expect(admission.faults[0]?.message, role).toBe(
        `palette.pins.light.${role}: a pinned surface or text colour is an opaque #rrggbb colour`,
      )
    }
    expect(
      admitTheme({
        system: JOURNAL,
        palette: damsonWith('light', { 'border.default': '#e2d6bf80' }),
      }).faults[0]?.message,
    ).toMatch(
      /^palette\.pins\.light\.border\.default: a pinned border is #rrggbb, or rgb\(r g b \/ a\)/,
    )
  })

  it('refuses a role a palette may not pin', () => {
    const admission = admitTheme({
      system: JOURNAL,
      palette: damsonWith('light', { 'danger.solid': '#aa0000' }),
    })
    expect(admission.lawful).toBe(false)
    expect(admission.faults[0]?.law).toBe('schema')
  })
})

describe('a role the palette leaves derived follows the pinned one it is chosen against', () => {
  it('places every wash past the pinned surfaces: darker in light mode, lighter in dark mode', () => {
    const { resolved } = admitted()
    const washes = ['accent.subtle', 'neutral.subtle', 'danger.subtle', 'selection.bg'] as const
    const surfaces = ['bg.app', 'bg.surface', 'bg.raised', 'bg.overlay'] as const
    for (const wash of washes) {
      for (const surface of surfaces) {
        const light =
          lightness(resolved.color.light[surface]) - lightness(resolved.color.light[wash])
        const dark = lightness(resolved.color.dark[wash]) - lightness(resolved.color.dark[surface])
        expect(light, `light ${wash} on ${surface}`).toBeGreaterThanOrEqual(WASH_MIN_DELTA_L)
        expect(dark, `dark ${wash} on ${surface}`).toBeGreaterThanOrEqual(WASH_MIN_DELTA_L)
      }
    }
  })

  it('draws the link’s resting underline in a pinned link colour', () => {
    const { resolved } = admitted(damsonWith('light', { 'accent.text': '#7a2a66' }))
    expect(resolved.color.light['accent.text']).toBe('#7a2a66')
    expect(resolved.color.light['accent.underline']).toMatch(/^rgb\(122 42 102 \/ 0\.\d+\)$/)
  })

  it('keeps text it derives legible on a page it did not choose', () => {
    // Only the pages are pinned: every text role and edge is derived, and
    // every pairing still holds.
    const palette = {
      name: 'pages-only',
      accentHue: 338,
      neutralHue: 85,
      neutralTint: 0.012,
      chromaBudget: 'medium',
      pins: { light: { 'bg.app': '#f7f1e3' }, dark: { 'bg.app': '#1e0f1f' } },
    }
    const admission = admitTheme({ system: JOURNAL, palette })
    expect(admission.faults.map((fault) => fault.message)).toEqual([])
  })
})

describe('the schema a guest author’s editor reads', () => {
  it('lists every pinnable role and the gradient stop, per mode', () => {
    const schema = JSON.stringify(paletteJsonSchema())
    for (const role of [...PIN_ROLES, ...GRADIENT_PINS]) expect(schema, role).toContain(`"${role}"`)
  })
})

describe('neutrals nobody chose', () => {
  const journal = parseSystem(JOURNAL)
  const pop = parseSystem({ ...(read('design/systems/pop.json') as object) })
  const plum = (fields: Partial<Palette>): Palette =>
    parsePalette({
      name: 'plum',
      accentHue: 338,
      neutralTint: 0.012,
      chromaBudget: 'medium',
      ...fields,
    })

  it('warns when neutralHue is unset under a tint a reader sees, naming both fields and the hue', () => {
    const admission = admitTheme({
      system: JOURNAL,
      palette: { name: 'plum', accentHue: 338, neutralTint: 0.012, chromaBudget: 'medium' },
    })
    expect(admission.lawful).toBe(true)
    expect(admission.warnings).toHaveLength(1)
    const [warning] = admission.warnings
    expect(warning?.about).toBe('neutralHue')
    expect(warning?.message).toContain('leaves neutralHue unset')
    expect(warning?.message).toContain('take accentHue 338')
    expect(warning?.message).toContain('neutralTint is 0.012')
    expect(warning?.message).toContain('set neutralTint to 0')
  })

  it('does not warn once the palette states the hue, the accent’s own included', () => {
    expect(admissionWarnings(journal, plum({ neutralHue: 85 }))).toEqual([])
    expect(admissionWarnings(journal, plum({ neutralHue: 338 }))).toEqual([])
  })

  it('does not warn under a tint no reader sees, on a system that does not tint its surfaces', () => {
    expect(admissionWarnings(journal, plum({ neutralTint: 0 }))).toEqual([])
    expect(admissionWarnings(journal, plum({ neutralTint: VISIBLE_NEUTRAL_TINT - 0.001 }))).toEqual(
      [],
    )
    expect(admissionWarnings(journal, plum({ neutralTint: VISIBLE_NEUTRAL_TINT }))).toHaveLength(1)
  })

  it('warns on a system that tints its surfaces, whatever the tint', () => {
    const [warning] = admissionWarnings(pop, plum({ neutralTint: 0 }))
    expect(warning?.message).toContain('"pop" tints its surfaces (colorStrategy tinted)')
    // The ink budget has no chroma to tint a surface with.
    expect(admissionWarnings(pop, plum({ neutralTint: 0, chromaBudget: 'none' }))).toEqual([])
  })

  it('comes with a refusal too, so a refused palette says both', () => {
    const admission = admitTheme({
      system: JOURNAL,
      palette: {
        name: 'plum',
        accentHue: 338,
        neutralTint: 0.012,
        chromaBudget: 'medium',
        pins: { light: { 'bg.app': '#f7f1e3', 'text.primary': '#b9aebb' } },
      },
    })
    expect(admission.lawful).toBe(false)
    expect(admission.warnings).toHaveLength(1)
  })
})
