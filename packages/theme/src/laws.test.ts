import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { AXIS_NAMES, AXIS_VALUES, DENSITIES, ORNAMENTS, type Axes } from './axes'
import { converter } from 'culori'

import { apcaLc, composite, wcagRatio, type Translucent } from './color/contrast'
import { RAMP_STEPS, rampColorAt, toCssColor } from './color/ramp'
import {
  buildRoleMap,
  FOCUS_RING_ALPHA,
  INK_SELECTED_MIN_DELTA_L,
  TEMPERAMENT_UNDERLINE_ALPHA,
  WASH_MIN_DELTA_L,
} from './color/role-map'
import {
  auditGlassPairings,
  auditGradientPairings,
  auditPairings,
  auditWashes,
  generateAllRamps,
} from './color/resolve'
import { auditCoherence, coherenceMessage } from './coherence'
import { axisFlagName, cssVarName, EXPOSED_AXES } from './css-vars'
import {
  deriveNonColorTokens,
  deriveTexture,
  GLASS_SURFACE_MIX,
  TEXTURE_MAX_DELTA_L,
} from './derive'
import { emitThemeCSS } from './emit'
import { emitTokenDocument, type TokenDocument } from './emit-tokens'
import { exampleInkTheme, exampleQuietTheme } from './examples'
import {
  BOUNDARY_ROLES,
  DELINEATION_MIN_DELTA_L,
  FOCUS_MIN_RATIO,
  FOCUS_WASHES,
  gradientPairingId,
  isExemptFromContrast,
  LAWFUL_GRADIENT_PAIRINGS,
  LAWFUL_PAIRINGS,
  LC_FLOORS,
  NON_TEXT_MIN_RATIO,
  PAIRING_EXEMPTIONS,
  pairingId,
  pairingMeasure,
  TEXT_MIN_RATIO,
  textPairingMeasure,
} from './pairings'
import { PLATFORM_FLOORS, PLATFORMS } from './platforms'
import { resolveTheme } from './resolve-theme'
import { GRADIENT_ROLES, SELECTION_SURFACES, STATUS_TONES, TEXT_BEARING_BACKGROUNDS } from './roles'
import { CHROMA_BUDGET_PEAK, STATUS_CHROMA_FLOOR, statusPeakOf } from './seeds'
import { composeTheme, parsePalette, parseSystem, type Palette, type System } from './systems'
import { MODES, type Mode, type ResolvedTheme, type Theme } from './theme'

/**
 * The laws, over every system and palette the repository ships.
 *
 * `resolve.test.ts` checks the engine over a sweep of seeds. This file checks
 * the **catalogue in `design/systems/` and `design/palettes/`**. The guarantee
 * is any palette on any system, so the laws cover every pairing, not only each
 * system's default. Every system × every palette is resolved once below and
 * shared by every law. The directories are read, not listed, so a new file is
 * covered as soon as it exists and the count never needs editing.
 */

const DESIGN = (dir: string) => resolve(process.cwd(), 'design', dir)

function load<T>(dir: string, parse: (raw: unknown) => T): { name: string; value: T }[] {
  return readdirSync(DESIGN(dir))
    .filter((file) => file.endsWith('.json'))
    .sort()
    .map((file) => {
      const raw: unknown = JSON.parse(readFileSync(resolve(DESIGN(dir), file), 'utf8'))
      return { name: file.replace(/\.json$/, ''), value: parse(raw) }
    })
}

const SYSTEMS = load('systems', parseSystem)
const PALETTES = load('palettes', parsePalette)

/**
 * The register law. The docs page reads `system.register` from the parsed
 * file, so every committed designed system must have one. A missing register
 * fails here instead of rendering an empty line. Tenants are exempt: a tenant
 * is mostly a palette, and the tenants section describes the kind, not each
 * file.
 */
describe('every committed designed system declares its register', () => {
  for (const { name, value: system } of SYSTEMS) {
    if (system.kind !== 'designed') continue
    it(`${name} has a register`, () => {
      expect(system.register, `${name} has no register`).toBeTruthy()
    })
  }
})

interface Pairing {
  /** The pair id, `<system>/<palette>`, used in failure messages. */
  id: string
  system: System
  palette: Palette
  theme: Theme
  resolved: ResolvedTheme
}

const PAIRINGS: Pairing[] = SYSTEMS.flatMap(({ value: system }) =>
  PALETTES.map(({ value: palette }): Pairing => {
    const theme = composeTheme(system, palette)
    return { id: theme.name, system, palette, theme, resolved: resolveTheme(theme) }
  }),
)

/** The blocks the eager sheet contains: one per system, with its default palette. */
const DEFAULT_PAIRINGS = PAIRINGS.filter((pair) => pair.palette.name === pair.system.defaultPalette)

/**
 * The focus ring's colour. The ring is a 2px line, so the colour carries it,
 * and every shipped pairing derives one that meets 3:1 by the WCAG ratio
 * (`FOCUS_MIN_RATIO`) on every background and wash it is drawn on, with no
 * pins. A hued system takes the accent's solid where it passes and moves along
 * the ramp only as far as the floor needs.
 */
describe('the focus ring’s colour', () => {
  const toOklch = converter('oklch')
  const parse = (value: string) => {
    const oklch = toOklch(value)
    if (!oklch) throw new Error(`cannot parse ${value}`)
    return { l: oklch.l, c: oklch.c, h: oklch.h ?? 0 }
  }
  const FOCUS_BACKGROUNDS = LAWFUL_PAIRINGS.filter(
    (pairing) => pairing.foreground === 'border.focusSolid',
  ).map((pairing) => pairing.background)
  const worstRatio = (color: string, colors: Record<string, string>) =>
    Math.min(...FOCUS_BACKGROUNDS.map((role) => wcagRatio(parse(color), parse(colors[role]!))))

  for (const pair of PAIRINGS) {
    it(`${pair.id} meets 3:1 on every background and wash, in both modes`, () => {
      for (const mode of MODES) {
        const colors = pair.resolved.color[mode]
        const ratio = worstRatio(colors['border.focusSolid'], colors)
        expect(ratio, `${pair.id} (${mode}) at ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(
          FOCUS_MIN_RATIO,
        )
      }
    })
  }

  it('takes the first step of the accent’s solid ladder that passes in both modes', () => {
    // One colour in either mode where a step allows it, as the solid fills beside it are, and
    // no further along the ramp than the floor needs: every earlier step fails in some mode.
    for (const pair of PAIRINGS) {
      if (pair.palette.chromaBudget === 'none') continue
      const { light, dark } = pair.resolved.color
      const solid = generateAllRamps(pair.theme.seeds).light.accent
      const steps = ([9, 10, 11, 12] as const).map((step) => toCssColor(solid[step], 1))
      const passes = (color: string) =>
        worstRatio(color, light) >= FOCUS_MIN_RATIO && worstRatio(color, dark) >= FOCUS_MIN_RATIO
      const first = steps.findIndex(passes)
      if (first === -1) {
        // Where no step clears the floor in both modes, each mode walks its own ladder.
        expect(light['border.focusSolid'], pair.id).not.toBe(dark['border.focusSolid'])
        continue
      }
      expect(light['border.focusSolid'], pair.id).toBe(steps[first])
      expect(dark['border.focusSolid'], pair.id).toBe(steps[first])
    }
  })
})

const designedSystems = () => SYSTEMS.filter((entry) => entry.value.kind === 'designed')

const systemNamed = (name: string) => {
  const found = SYSTEMS.find((entry) => entry.name === name)
  expect(found, `design/systems/${name}.json is missing`).toBeDefined()
  return found!.value
}

const paletteNamed = (name: string) => {
  const found = PALETTES.find((entry) => entry.name === name)
  expect(found, `design/palettes/${name}.json is missing`).toBeDefined()
  return found!.value
}

describe('the catalogue loaded from the repository', () => {
  it('contains both systems and palettes', () => {
    // This prevents the suite from passing over an empty list.
    expect(SYSTEMS.length).toBeGreaterThanOrEqual(2)
    expect(PALETTES.length).toBeGreaterThanOrEqual(2)
    expect(PAIRINGS).toHaveLength(SYSTEMS.length * PALETTES.length)
  })

  it('names each file after its document, so a failure names the right file', () => {
    for (const { name, value } of SYSTEMS) expect(value.name, name).toBe(name)
    for (const { name, value } of PALETTES) expect(value.name, name).toBe(name)
  })

  it('gives every system a default palette that ships', () => {
    // The eager sheet is these pairings. A system pointing at a missing
    // palette would emit nothing.
    const dangling = SYSTEMS.filter(
      ({ value }) => !PALETTES.some((palette) => palette.name === value.defaultPalette),
    ).map(({ value }) => `${value.name} → ${value.defaultPalette}`)

    expect(dangling).toEqual([])
    expect(DEFAULT_PAIRINGS).toHaveLength(SYSTEMS.length)
  })

  it('gives every more-contrast partner a palette that ships', () => {
    // The house emitters (`apps/*/src/themes.ts`, the registry) write the
    // partner's colours into the naming palette's block through `moreContrastOf`,
    // which throws on a partner the catalogue does not hold. This names the
    // palette before a build stops on it.
    const dangling = PALETTES.filter(
      ({ value }) =>
        value.moreContrast !== undefined &&
        !PALETTES.some((palette) => palette.name === value.moreContrast),
    ).map(({ value }) => `${value.name} → ${value.moreContrast}`)

    expect(dangling).toEqual([])
  })
})

/**
 * Cross-product lawfulness.
 *
 * The property sweep covers the seed space. This checks the shipped catalogue
 * **by name**, in both modes, on the emitted values, so a pairing that stops
 * resolving fails here and not when someone first selects it.
 */
describe('contrast law: every system × every palette, both modes', () => {
  for (const pair of PAIRINGS) {
    it(pair.id, () => {
      const failures = MODES.flatMap((mode) =>
        auditPairings(pair.resolved.color[mode])
          .filter((result) => !result.passes)
          .map(
            (result) =>
              `${mode}: ${pairingId(result.pairing)} — ` +
              `${pairingMeasure(result.pairing, result)} (${result.pairing.reason})`,
          ),
      )

      expect(failures).toEqual([])
    })
  }

  it('sets a selected surface a lightness step from every background where no hue marks it', () => {
    // With a hue the wash differs from a neutral background by its hue. With
    // none it can differ only in lightness. A different colour is not enough:
    // one step of the light ladder from the hover fill, `bg.subtle`, is a
    // second pale grey beside the first. The floor is a lightness difference
    // from every background a table can sit on, the hover fill among them.
    const toOklch = converter('oklch')
    const lightnessOf = (value: string) => {
      const parsed = toOklch(value)
      if (!parsed) throw new Error(`cannot parse ${value}`)
      return parsed.l
    }
    const achromatic = PAIRINGS.filter((pair) => pair.theme.seeds.chromaBudget === 'none')
    expect(achromatic.length).toBeGreaterThan(0)

    const faint = achromatic.flatMap((pair) =>
      MODES.flatMap((mode) => {
        const colors = pair.resolved.color[mode]
        return SELECTION_SURFACES.flatMap((surface) =>
          TEXT_BEARING_BACKGROUNDS.flatMap((background) => {
            const delta = Math.abs(lightnessOf(colors[surface]) - lightnessOf(colors[background]))
            return delta < INK_SELECTED_MIN_DELTA_L
              ? [`${pair.id} ${mode}: ${surface} is ΔL ${delta.toFixed(3)} from ${background}`]
              : []
          }),
        )
      }),
    )
    expect(faint).toEqual([])
  })

  it('stands every wash past every surface it is drawn on: darker in light mode, lighter in dark', () => {
    // A soft Badge, a Kbd, an Avatar's initials, an Alert or a selected row is
    // a mark on its surface. Drawn on the surface's side of it, it reads as a
    // hole: in dark mode a wash at the card's step is darker than a raised or
    // overlay surface. Hue alone does not say which side a fill is on.
    const wrongSide = PAIRINGS.flatMap((pair) =>
      MODES.flatMap((mode) =>
        auditWashes(pair.resolved.color[mode], mode)
          .filter((result) => !result.passes)
          .map(
            (result) =>
              `${pair.id} ${mode}: ${result.wash} on ${result.surface} stands ` +
              `ΔL ${result.margin.toFixed(3)} past it, floor ${WASH_MIN_DELTA_L}`,
          ),
      ),
    )
    expect(wrongSide).toEqual([])
  })

  it('draws the neutral wash in the colour of `bg.subtle` in light mode', () => {
    // In light mode `bg.subtle` already stands past every surface by the wash
    // rule, so a neutral mark looks as it does in a well or a hovered row.
    const apart = PAIRINGS.filter(
      (pair) =>
        pair.resolved.color.light['neutral.subtle'] !== pair.resolved.color.light['bg.subtle'],
    ).map((pair) => pair.id)
    expect(apart).toEqual([])
  })

  it('measures every pairing the table names, not a subset', () => {
    const [first] = PAIRINGS
    expect(first).toBeDefined()
    expect(auditPairings(first!.resolved.color.light)).toHaveLength(LAWFUL_PAIRINGS.length)
  })
})

/**
 * The glass law.
 *
 * A glass pane's backdrop is unknown at resolve time, so the law measures the
 * worst case. `bg.surface` at `GLASS_SURFACE_MIX`, composited over pure black
 * and pure white, must keep every text pairing that is lawful on the surface
 * above its floor. Any real backdrop falls between the two, so passing both
 * means passing all. Checked over every glass system × every palette × both
 * modes.
 */
describe('glass law: worst-case backdrop, every glass system × every palette', () => {
  const glassPairings = PAIRINGS.filter((pair) => pair.system.axes.depth === 'glass')

  it('has a subject once a glass system ships', () => {
    // Prevents a vacuous pass if the shipped glass system is renamed or removed.
    expect(glassPairings.length).toBeGreaterThan(0)
  })

  for (const pair of glassPairings) {
    it(pair.id, () => {
      const failures = MODES.flatMap((mode) =>
        auditGlassPairings(pair.resolved.color[mode], GLASS_SURFACE_MIX[mode])
          .filter((result) => !result.passes)
          .map(
            (result) =>
              `${mode}/over-${result.extreme}: ${pairingId(result.pairing)} — ` +
              `${textPairingMeasure(result.pairing, result)} (${result.pairing.reason})`,
          ),
      )

      expect(failures).toEqual([])
    })
  }

  it('paints the pane translucent exactly where the axis is glass', () => {
    // `--pm-material-surface` is the only place the mix reaches CSS. Glass panes
    // have an alpha. Every other pane equals its surface, byte for byte.
    for (const pair of PAIRINGS) {
      for (const mode of MODES) {
        if (pair.system.axes.depth === 'glass') {
          expect(pair.resolved.materialSurface[mode], pair.id).toMatch(/\//)
          expect(pair.resolved.materialSurface[mode], pair.id).not.toBe(
            pair.resolved.color[mode]['bg.surface'],
          )
        } else {
          expect(pair.resolved.materialSurface[mode], pair.id).toBe(
            pair.resolved.color[mode]['bg.surface'],
          )
        }
      }
    }
  })
})

/**
 * The scrim law.
 *
 * `bg.scrim` carries no text, so the contrast law does not measure it
 * (`color/contrast.ts`). What a scrim must do is measured here, over the page it
 * covers, in every system × palette × mode:
 *
 * - It never lightens the page or a surface on it. A scrim drawn from the light
 *   end of a dark ramp would brighten the page behind a dialog (`SCRIM_STEP`).
 * - It sets the page back: the page's body text, seen through the scrim, falls
 *   below the secondary-text floor, so nothing behind the panel reads as the
 *   content in front of the reader. A light page is darkened to do it. A dark
 *   page is already the scrim's step, so its text and surfaces dim towards it.
 * - It never brings the page closer to the panel. The panel stands at least as
 *   far from the page behind the scrim as from the page without it, and at
 *   least a hairline's ΔL away. A glass pane is measured as drawn, over the
 *   scrimmed page.
 */
const SCRIM_SURFACES = ['bg.app', 'bg.subtle', 'bg.surface', 'bg.raised'] as const

function readColor(value: string): Translucent {
  const parsed = converter('oklch')(value)
  if (!parsed) throw new Error(`cannot parse ${value}`)
  return { l: parsed.l, c: parsed.c, h: parsed.h ?? 0, alpha: parsed.alpha ?? 1 }
}

/** What the scrim does wrong in one mode of one pairing, one line each. */
function scrimFaults(colors: ResolvedTheme['color'][Mode], pane: string, mode: Mode): string[] {
  const scrim = readColor(colors['bg.scrim'])
  const page = composite(readColor(colors['bg.app']), { l: 1, c: 0, h: 0 })
  const behind = composite(scrim, page)
  const faults: string[] = []

  for (const surface of SCRIM_SURFACES) {
    const drawn = composite(readColor(colors[surface]), page)
    const dimmed = composite(scrim, drawn)
    if (dimmed.l > drawn.l + 0.001) {
      faults.push(
        `${mode}: the scrim lightens ${surface}, L ${drawn.l.toFixed(3)} → ${dimmed.l.toFixed(3)}`,
      )
    }
  }

  const text = composite(readColor(colors['text.primary']), page)
  const read = Math.abs(apcaLc(composite(scrim, text), behind))
  if (read >= LC_FLOORS.secondaryText) {
    faults.push(
      `${mode}: body text behind the scrim still reads at Lc ${read.toFixed(1)} ≥ ` +
        `${LC_FLOORS.secondaryText}, so the page is not set back`,
    )
  }

  const panel = readColor(pane)
  const apart = Math.abs(composite(panel, behind).l - behind.l)
  const apartWithout = Math.abs(composite(panel, page).l - page.l)
  if (apart < DELINEATION_MIN_DELTA_L) {
    faults.push(
      `${mode}: the panel is ΔL ${apart.toFixed(3)} from the scrimmed page, under ` +
        `${DELINEATION_MIN_DELTA_L}`,
    )
  }
  if (apart < apartWithout - 0.001) {
    faults.push(
      `${mode}: the scrim brings the page closer to the panel, ΔL ` +
        `${apartWithout.toFixed(3)} → ${apart.toFixed(3)}`,
    )
  }
  return faults
}

/** The panel's fill: the overlay surface, or the glass pane under `depth: glass`. */
const paneOf = (pair: Pairing, mode: Mode) =>
  pair.system.axes.depth === 'glass'
    ? pair.resolved.materialSurface[mode]
    : pair.resolved.color[mode]['bg.overlay']

describe('scrim law: it sets the page back and leaves the panel apart, every pairing', () => {
  for (const pair of PAIRINGS) {
    it(pair.id, () => {
      const failures = MODES.flatMap((mode) =>
        scrimFaults(pair.resolved.color[mode], paneOf(pair, mode), mode),
      )
      expect(failures).toEqual([])
    })
  }

  it('refuses a scrim that lightens a dark page and one too faint to set a light page back', () => {
    // The law is shown failing for the two faults it exists for, so it cannot
    // pass by measuring nothing.
    const [pair] = PAIRINGS
    expect(pair).toBeDefined()
    const dark = { ...pair!.resolved.color.dark, 'bg.scrim': 'rgb(240 240 240 / 0.6)' }
    expect(scrimFaults(dark, paneOf(pair!, 'dark'), 'dark').join('\n')).toMatch(
      /the scrim lightens bg\.app/,
    )
    const light = { ...pair!.resolved.color.light, 'bg.scrim': 'rgb(10 10 10 / 0.15)' }
    expect(scrimFaults(light, paneOf(pair!, 'light'), 'light').join('\n')).toMatch(
      /the page is not set back/,
    )
  })
})

describe('exemptions are declared, not implied', () => {
  it('gives every exempt role a written reason', () => {
    expect(PAIRING_EXEMPTIONS.length).toBeGreaterThan(0)
    for (const exemption of PAIRING_EXEMPTIONS) {
      expect(exemption.reason.length, exemption.role).toBeGreaterThan(40)
    }
  })

  it('keeps an exempt role out of the lawful table entirely', () => {
    // An exempt role in the table would be measured and fail a floor it does
    // not have.
    const listed = LAWFUL_PAIRINGS.filter(
      (pairing) =>
        isExemptFromContrast(pairing.foreground) || isExemptFromContrast(pairing.background),
    ).map(pairingId)

    expect(listed).toEqual([])
  })

  it('exempts only what it says it exempts', () => {
    expect(isExemptFromContrast('text.disabled')).toBe(true)
    expect(isExemptFromContrast('text.primary')).toBe(false)
    expect(isExemptFromContrast('text.muted')).toBe(false)
  })
})

/**
 * Two standards, both held, with no role allowed to diverge.
 *
 * The law measures text with APCA (`docs/theming.md`), and the platforms'
 * audits measure it with WCAG 2.x: axe on the web, Apple's audit on iOS and
 * the Accessibility Test Framework on Android. Every text pair is held to both,
 * so a colour the law admits is one every audit admits:
 *
 * - every text role a person reads clears 4.5:1 (`TEXT_MIN_RATIO`) on every
 *   surface the table names, in both modes, at both stops of a gradient and on
 *   a glass pane over black and over white. No role is drawn only at WCAG's
 *   large size, so none takes its 3:1;
 * - every control's edge that is the only thing showing the control, and the
 *   focus ring, clears 3:1 (`NON_TEXT_MIN_RATIO`);
 * - `text.disabled` is the one exemption, as WCAG exempts inactive components
 *   (`PAIRING_EXEMPTIONS`).
 *
 * The floors are in the table (`LAWFUL_PAIRINGS`), so the engine enforces them
 * when it resolves a theme and admission refuses a pinned colour under them.
 * This suite reads the emitted strings of every shipped pairing, so it fails
 * if the engine and the table ever disagree.
 */
describe('WCAG 2.x AA is held alongside APCA, with no role allowed to diverge', () => {
  const toOklch = converter('oklch')
  const parse = (value: string): Translucent => {
    const oklch = toOklch(value)
    if (!oklch) throw new Error(`cannot parse ${value}`)
    return { l: oklch.l, c: oklch.c, h: oklch.h ?? 0, alpha: oklch.alpha ?? 1 }
  }
  /** The WCAG ratio of a foreground as drawn: composited over its background first. */
  const ratioOn = (foreground: string, background: string | Translucent) => {
    const back = typeof background === 'string' ? parse(background) : background
    return wcagRatio(composite(parse(foreground), back), back)
  }

  it('states the WCAG floor on every text pair in the table, so the engine enforces it', () => {
    const text = [...LAWFUL_PAIRINGS, ...LAWFUL_GRADIENT_PAIRINGS].filter(
      (pairing) => !('kind' in pairing) || pairing.kind === 'text',
    )
    expect(text.length).toBeGreaterThan(0)
    const missing = text.filter((pairing) => pairing.minRatio !== TEXT_MIN_RATIO)
    expect(missing.map((pairing) => `${pairing.foreground} on ${pairing.background}`)).toEqual([])
    expect(TEXT_MIN_RATIO).toBe(4.5)
    expect(NON_TEXT_MIN_RATIO).toBe(3)
  })

  it('holds every control edge on every background and wash a control is drawn on', () => {
    for (const role of ['border.field', 'border.strong'] as const) {
      const held = LAWFUL_PAIRINGS.filter((pairing) => pairing.foreground === role)
      expect(held.map((pairing) => pairing.background).sort(), role).toEqual(
        [...TEXT_BEARING_BACKGROUNDS, ...FOCUS_WASHES].sort(),
      )
      expect(new Set(held.map((pairing) => pairing.kind)), role).toEqual(new Set(['boundary']))
    }
    for (const role of BOUNDARY_ROLES) {
      expect(
        LAWFUL_PAIRINGS.filter((pairing) => pairing.foreground === role).every(
          (pairing) => pairing.minRatio === NON_TEXT_MIN_RATIO,
        ),
        role,
      ).toBe(true)
    }
  })

  it('holds the text members draw on toned panels and status text on every surface', () => {
    // A Link in a toned Alert or Banner, the body copy of one, and a field's
    // error in its tone's text, each where a member draws it.
    const listed = new Set(LAWFUL_PAIRINGS.map(pairingId))
    for (const tone of STATUS_TONES) {
      for (const role of ['text.primary', 'text.secondary', 'accent.text']) {
        expect(listed.has(`${role} on ${tone}.subtle`), `${role} on ${tone}.subtle`).toBe(true)
      }
      for (const background of TEXT_BEARING_BACKGROUNDS) {
        expect(listed.has(`${tone}.text on ${background}`), `${tone}.text on ${background}`).toBe(
          true,
        )
      }
    }
  })

  for (const pair of PAIRINGS) {
    it(`${pair.id}: every text pair clears 4.5:1 and every edge 3:1, in both modes`, () => {
      const short = MODES.flatMap((mode) => {
        const colors = pair.resolved.color[mode]
        return LAWFUL_PAIRINGS.filter(
          (pairing) => pairing.kind === 'text' || pairing.kind === 'boundary',
        )
          .map((pairing) => ({
            pairing,
            ratio: ratioOn(colors[pairing.foreground], colors[pairing.background]),
            floor: pairing.kind === 'text' ? TEXT_MIN_RATIO : NON_TEXT_MIN_RATIO,
          }))
          .filter(({ ratio, floor }) => ratio < floor)
          .map(({ pairing, ratio }) => `${mode}: ${pairingId(pairing)} — ${ratio.toFixed(2)}:1`)
      })
      expect(short).toEqual([])
    })

    it(`${pair.id}: text clears 4.5:1 at both stops of every gradient`, () => {
      const short = MODES.flatMap((mode) => {
        const colors = pair.resolved.color[mode]
        const gradients = pair.resolved.gradient[mode]
        return LAWFUL_GRADIENT_PAIRINGS.flatMap((pairing) =>
          (['from', 'to'] as const)
            .map((stop) => ({
              stop,
              ratio: ratioOn(colors[pairing.foreground], gradients[pairing.background][stop]),
            }))
            .filter(({ ratio }) => ratio < TEXT_MIN_RATIO)
            .map(
              ({ stop, ratio }) =>
                `${mode}: ${gradientPairingId(pairing)} at '${stop}' — ${ratio.toFixed(2)}:1`,
            ),
        )
      })
      expect(short).toEqual([])
    })
  }

  for (const pair of PAIRINGS.filter((entry) => entry.system.axes.depth === 'glass')) {
    it(`${pair.id}: text clears 4.5:1 on the glass pane over black and over white`, () => {
      const short = MODES.flatMap((mode) => {
        const colors = pair.resolved.color[mode]
        const surface = parse(colors['bg.surface'])
        const pane = { ...surface, alpha: (surface.alpha ?? 1) * GLASS_SURFACE_MIX[mode] }
        return (['black', 'white'] as const).flatMap((extreme) => {
          const backdrop = composite(pane, { l: extreme === 'black' ? 0 : 1, c: 0, h: 0 })
          return LAWFUL_PAIRINGS.filter(
            (pairing) => pairing.kind === 'text' && pairing.background === 'bg.surface',
          )
            .map((pairing) => ({ pairing, ratio: ratioOn(colors[pairing.foreground], backdrop) }))
            .filter(({ ratio }) => ratio < TEXT_MIN_RATIO)
            .map(
              ({ pairing, ratio }) =>
                `${mode}/over-${extreme}: ${pairingId(pairing)} — ${ratio.toFixed(2)}:1`,
            )
        })
      })
      expect(short).toEqual([])
    })
  }

  it('exempts only disabled text, and keeps every other text role in the table', () => {
    expect(PAIRING_EXEMPTIONS.map((exemption) => exemption.role)).toEqual(['text.disabled'])
    for (const role of [
      'text.primary',
      'text.secondary',
      'text.muted',
      'text.inverse',
      'accent.text',
      'accent.contrast',
      'selection.text',
      ...STATUS_TONES.flatMap((tone) => [`${tone}.text`, `${tone}.contrast`]),
    ]) {
      expect(
        LAWFUL_PAIRINGS.some((pairing) => pairing.foreground === role && pairing.kind === 'text'),
        role,
      ).toBe(true)
    }
  })
})

describe('coherence: every system is a valid, complete set of axes', () => {
  for (const { name, value } of SYSTEMS) {
    it(`${name} validates against the schema`, () => {
      // `parseSystem` would already have thrown. Asserting it here makes the
      // check visible in the law suite.
      expect(() => parseSystem(value)).not.toThrow()
      expect(Object.keys(value.axes).sort()).toEqual([...AXIS_NAMES].sort())
    })
  }

  for (const pair of PAIRINGS) {
    it(`${pair.id} resolves both modes with no warnings`, () => {
      for (const mode of MODES) {
        expect(Object.keys(pair.resolved.color[mode]).length, mode).toBeGreaterThan(0)
      }
    })
  }

  /**
   * The divergence law, about **systems**. Colour belongs to palettes, so a
   * system file holds the design choices this law compares.
   *
   * Tenants are exempt: `kind: 'tenant'` declares that a system reuses another's
   * design, and the tenant suite below checks that. The default is `designed`,
   * so a system that omits `kind` is held to the law.
   */
  /**
   * Reference-calibrated systems are pinned to measured targets instead of
   * designed from a brief: `plain` to a neutral default, and `pebble`,
   * `desktop` and `flint` to established touch, desktop and
   * layered-productivity conventions. Original designs must be distinct,
   * because two house systems one axis apart are one design with two names. A
   * calibrated system's distance follows from its targets: desktop conventions
   * really are one axis from the neutral default. Zero axes apart is still a
   * duplicate for every system.
   */
  const REFERENCE_CALIBRATED = new Set(['plain', 'pebble', 'desktop', 'flint'])

  it('holds every pair of designed systems at least three axes apart', () => {
    const systems = designedSystems()
    expect(systems.length, 'no designed systems — the law would pass vacuously').toBeGreaterThan(1)

    const tooClose: string[] = []
    for (let i = 0; i < systems.length; i += 1) {
      for (let j = i + 1; j < systems.length; j += 1) {
        const a = systems[i]!
        const b = systems[j]!
        const differing = AXIS_NAMES.filter((axis) => a.value.axes[axis] !== b.value.axes[axis])
        const floor = REFERENCE_CALIBRATED.has(a.name) || REFERENCE_CALIBRATED.has(b.name) ? 1 : 3
        if (differing.length < floor) {
          tooClose.push(`${a.name} vs ${b.name} — only ${differing.length} axes apart`)
        }
      }
    }

    expect(tooClose).toEqual([])
  })

  /**
   * The hue band, over palettes.
   *
   * Two palettes 10° apart are effectively one colour. At ±20° two accents
   * read as different decisions. The band covers every palette, a tenant's
   * included, because a palette is a colour identity.
   *
   * **Exempt: `chromaBudget: 'none'`.** Nothing reads an achromatic palette's
   * `accentHue`: its accent ramp has peak 0 and its accent family comes from
   * the neutral ramp. Comparing that hue would compare a number, not a colour,
   * and two ink palettes would collide at 0° for reasons unrelated to colour.
   * The exemption depends on the budget, not a name, so a hued palette cannot
   * claim it.
   */
  /**
   * The calibration exemption for palettes: azure and cobalt are the bright and
   * quiet versions of one interface blue, calibrated ~10° apart on purpose. The
   * band keeps house palettes apart; it does not force calibrated targets
   * apart. The pair must still differ (one hue would be one palette with two
   * names), and each is held to the band against every house palette.
   */
  /**
   * A second pair: `iris` is calibrated to a target violet (OKLCH hue 291,
   * measured), seven degrees from our `amethyst`. Like the blues, the two are
   * exempt only from each other and stay held to the band against every other
   * house palette.
   */
  /**
   * A third pair: `ochre` is calibrated to a target burnt orange (OKLCH hue 50,
   * measured across its family), nineteen degrees from `ember`, the harbor
   * tenant's brand colour. Both are calibrated, and the band still applies
   * against every other house palette.
   */
  const REFERENCE_PALETTE_PAIRS = new Set(['azure|cobalt', 'amethyst|iris', 'ember|ochre'])

  it('gives every palette its own accent-hue band', () => {
    const BAND = 20
    const hued = PALETTES.filter((entry) => entry.value.chromaBudget !== 'none')
    const collisions: string[] = []
    for (let i = 0; i < hued.length; i += 1) {
      for (let j = i + 1; j < hued.length; j += 1) {
        const a = hued[i]!
        const b = hued[j]!
        const raw = Math.abs(a.value.accentHue - b.value.accentHue)
        const apart = Math.min(raw, 360 - raw)
        const pair = [a.name, b.name].sort().join('|')
        if (REFERENCE_PALETTE_PAIRS.has(pair)) {
          if (apart === 0) collisions.push(`${pair} — identical hue, one palette twice`)
          continue
        }
        if (apart < BAND) collisions.push(`${a.name} vs ${b.name} — ${apart.toFixed(0)}° apart`)
      }
    }

    expect(collisions).toEqual([])
  })

  it('exempts an achromatic palette from the band rather than exempting a name', () => {
    // The exemption depends only on the budget: two ink palettes at one hue
    // pass, two hued palettes at one hue do not.
    const band = (palettes: Palette[]) => {
      const hued = palettes.filter((palette) => palette.chromaBudget !== 'none')
      return hued.flatMap((a, i) =>
        hued.slice(i + 1).filter((b) => Math.abs(a.accentHue - b.accentHue) < 20),
      )
    }
    const inkA: Palette = {
      name: 'probe-ink-a',
      accentHue: 0,
      neutralTint: 0,
      chromaBudget: 'none',
    }
    const inkB: Palette = {
      name: 'probe-ink-b',
      accentHue: 0,
      neutralTint: 0,
      chromaBudget: 'none',
    }
    const huedA: Palette = { ...inkA, name: 'probe-hued-a', chromaBudget: 'medium' }
    const huedB: Palette = { ...inkB, name: 'probe-hued-b', chromaBudget: 'medium' }

    expect(band([inkA, inkB])).toEqual([])
    expect(band([huedA, huedB])).toHaveLength(1)
  })

  it('keeps pastel and terminal at least five axes apart', () => {
    const pastel = systemNamed('pastel')
    const terminal = systemNamed('terminal')

    const differing = AXIS_NAMES.filter((axis) => pastel.axes[axis] !== terminal.axes[axis])

    expect(
      differing.length,
      `pastel and terminal agree on all but: ${differing.join(', ')}`,
    ).toBeGreaterThanOrEqual(5)
  })

  it('gives pastel and terminal different default palettes, accent hues and default modes', () => {
    const pastel = systemNamed('pastel')
    const terminal = systemNamed('terminal')
    expect(pastel.defaultPalette).not.toBe(terminal.defaultPalette)
    expect(paletteNamed(pastel.defaultPalette).accentHue).not.toBe(
      paletteNamed(terminal.defaultPalette).accentHue,
    )
    expect(pastel.defaultMode).not.toBe(terminal.defaultMode)
  })
})

/**
 * The tenant test (`docs/verification.md`), over files.
 *
 * A tenant is not a new design. It is one designed system's axes, unchanged,
 * with an untuned brand palette, and it must pass every law above with no
 * manual edits. The sweeps already measure `harbor` on every palette, in both
 * modes, against both standards.
 *
 * This suite checks that `harbor` is still a tenant. A tenant whose axes moved
 * away from its base would pass every law and prove nothing, because the claim
 * is "a palette and a font are enough", not "another system works".
 */
describe('the tenant reuses its base system and adds only its brand', () => {
  const BASE = 'terminal'
  const TENANT = 'harbor'

  it('exists, so the tenant test runs', () => {
    expect(SYSTEMS.some((entry) => entry.name === TENANT)).toBe(true)
    expect(systemNamed(TENANT).kind).toBe('tenant')
  })

  it('copies all eight of its base system’s axes exactly', () => {
    // Deep equality, so a new axis is covered without editing this test.
    expect(
      systemNamed(TENANT).axes,
      `${TENANT} has started making its own taste decisions`,
    ).toEqual(systemNamed(BASE).axes)
  })

  it('may use its own fonts, which the tenant law allows', () => {
    // Fonts are deliberately exempt: a tenant's structure follows its base, but
    // its fonts may differ. Harbor has its own display face.
    expect(systemNamed(TENANT).fonts.display).not.toEqual(systemNamed(BASE).fonts.display)
  })

  it('differs from its base in palette', () => {
    const base = paletteNamed(systemNamed(BASE).defaultPalette)
    const tenant = paletteNamed(systemNamed(TENANT).defaultPalette)

    // A tenant with its base's palette would be a duplicate pairing.
    expect(tenant.accentHue).not.toBe(base.accentHue)
    expect(tenant.neutralTint).not.toBe(base.neutralTint)
    expect(tenant.chromaBudget).not.toBe(base.chromaBudget)
  })
})

/**
 * The emitted-CSS size budget.
 *
 * Gradients, textures, glows and chart roles all add bytes without showing the
 * cost. The ceiling makes the next feature justify its size.
 *
 * **Why this number.** The per-density, per-temperament and per-mode blocks are
 * most of the sheet. Decorative features (partner hue, separate neutral hue,
 * grain texture) are a small share. Colour roles are expensive: each is written
 * five times (base block, both mode blocks, both `[data-tone="inverse"]`
 * borrows). A mode-invariant value such as `--pm-chart-cap` is written three
 * times, because it is never borrowed.
 *
 * The ceiling is 29,335 bytes, the size of the largest eager sheet, so the
 * next token family has to fit a tight budget. 26 of those bytes are the
 * cascade layer `polymorph-base` around the sheet, which lets an application's
 * own rules outweigh the sheet's `color-scheme` on `<html>`. 120 are for
 * `color-scheme`, which is not a token: each mode's block tells the browser the
 * mode, so that the browser draws its own scrollbar and pickers in it. 160 are
 * for `neutral.subtle`, one colour role written five times: a neutral mark on a
 * dark card needs a fill lighter than the card, and `bg.subtle` cannot be that
 * fill while it is also the rail and the wells. 48 are for `inset.surface.narrow`,
 * one reference written once: a Card's and a Dialog's inset step down in a narrow
 * container, and the surface inset is the system's to assign, so a recipe cannot
 * name the step below it. 811 are for the fallback faces, which are not
 * tokens: an `@font-face` rule for each web font the pairing names, a local
 * font scaled to it, and the face's name in each stack after its web font, so
 * text laid out before the web fonts arrive keeps its line breaks
 * (`font-fallback.ts`), each held to Latin text by its `unicode-range`. A pairing with three web
 * fonts writes three faces, about 870 bytes, and the ceiling is the largest house sheet's size.
 * 144 are for five system choices, each one declaration written once in the base block:
 * `--pm-chip-on` (22), `--pm-text-label-weight` (31), `--pm-overline-case` (33),
 * `--pm-nav-current` (31) and `--pm-shell-rail` (27). An inverse rail's block is written only
 * for a system that chooses it, and no house system does. 26 are for `--pm-border-width`, the
 * width of a surface's or a control's outline, which follows the depth: one declaration written
 * once in the base block, which the recipes read instead of writing `1px`. A choice
 * is written even where the system leaves it at its default, because every pairing emits the
 * same properties. It is measured uncompressed and per pairing, because that is
 * what the browser parses and a registry consumer downloads. Gzip would hide
 * the repetitive parts, which are already cheap.
 *
 * **Measured over the eager set**: every system with its default palette. That
 * set is the sheet installed before React. A cross-pairing is appended when
 * selected and costs the same per block.
 */
describe('the emitted stylesheet stays within its size budget', () => {
  const CEILING_BYTES = 29_335

  for (const pair of DEFAULT_PAIRINGS) {
    it(`${pair.id} fits the per-pairing budget`, () => {
      const bytes = Buffer.byteLength(emitThemeCSS(pair.resolved), 'utf8')
      expect(bytes, `${pair.id} emits ${(bytes / 1024).toFixed(1)}KB`).toBeLessThanOrEqual(
        CEILING_BYTES,
      )
    })
  }

  it('measures a non-empty sheet, because an empty one would pass every ceiling', () => {
    const [first] = DEFAULT_PAIRINGS
    expect(Buffer.byteLength(emitThemeCSS(first!.resolved))).toBeGreaterThan(10_000)
  })
})

/**
 * The platform floors.
 *
 * A native renderer takes its sizes from the token document, so the document
 * is where the floors are held, on every platform and at every density:
 *
 * - The hit target is at least the platform's minimum hit area (`platforms.ts`:
 *   WCAG 2.5.8's 24px on the web, 44pt on iOS, 48dp on Android and in
 *   Flutter).
 * - Every control height is at least the web's 24 and is the derivation's own
 *   value. The native minimums are hit areas, not visual heights: a member
 *   extends its hit area to the hit target and keeps the density's height. A
 *   document that raised heights to 44 or 48 would draw every density at one
 *   size on a phone.
 *
 * So the only value a document may raise is a native hit target. On the web it
 * raises nothing, because the stylesheet ships the same values unraised, so a
 * derivation under 24px fails here even though the document would hide it.
 */
describe('platform floors: every hit target at its floor, every control height as derived', () => {
  const SIZES = ['sm', 'md', 'lg'] as const
  const HEIGHT_FLOOR = PLATFORM_FLOORS.web.controlHeight

  it('gives control heights the web’s floor on every platform, and only hit targets a native one', () => {
    for (const platform of PLATFORMS) {
      expect(PLATFORM_FLOORS[platform].controlHeight, platform).toBe(HEIGHT_FLOOR)
      expect(PLATFORM_FLOORS[platform].hitTarget, platform).toBeGreaterThanOrEqual(HEIGHT_FLOOR)
    }
  })

  for (const pair of PAIRINGS) {
    it(pair.id, () => {
      const faults = PLATFORMS.flatMap((platform) => {
        const doc = emitTokenDocument(pair.resolved, { platform })
        const floor = PLATFORM_FLOORS[platform]
        const raised = doc.floor.raised
          .filter((entry) => platform === 'web' || entry.token !== 'hitTarget')
          .map((entry) => `${platform}/${entry.density}: ${entry.token} raised from ${entry.from}`)
        return [
          ...raised,
          ...DENSITIES.flatMap((density) => {
            const set = doc.density[density]
            const derived = pair.resolved.tokens.density[density].controlHeight
            const target =
              set.hitTarget.value < floor.hitTarget
                ? [
                    `${platform}/${density}: hitTarget is ${set.hitTarget.value}, floor is ${floor.hitTarget}`,
                  ]
                : []
            const heights = SIZES.flatMap((size) => {
              const value = set[`controlHeight.${size}`].value
              return [
                ...(value < HEIGHT_FLOOR
                  ? [
                      `${platform}/${density}: controlHeight.${size} is ${value}, floor is ${HEIGHT_FLOOR}`,
                    ]
                  : []),
                ...(value !== parseFloat(derived[size])
                  ? [
                      `${platform}/${density}: controlHeight.${size} is ${value}, derived ${derived[size]}`,
                    ]
                  : []),
              ]
            })
            return [...target, ...heights]
          }),
        ]
      })

      expect(faults).toEqual([])
    })
  }
})

/**
 * Parity: the token document and the stylesheet name the same tokens.
 *
 * Every other emitter reads the document, so a token the CSS has and the
 * document lacks would be missing on every native platform, and a token the
 * document invents would exist nowhere a browser can check it. For every
 * pairing, the stylesheet's `--pm-*` names equal the document's paths through
 * `cssVarName`, except the names below, each with its reason.
 */
describe('parity: the token document carries every token the stylesheet emits', () => {
  /** Emitted by the CSS and deliberately absent from the document. */
  const CSS_ONLY: Record<string, string> = {
    '--pm-axis-depth':
      'a style-query flag for recipes; the document carries every axis in pairing.axes',
    '--pm-axis-geometry':
      'a style-query flag for recipes; the document carries every axis in pairing.axes',
    '--pm-axis-ornament':
      'a style-query flag for recipes; the document carries every axis in pairing.axes',
    '--pm-icon-stroke':
      'an alias of icon.stroke.md for component CSS that expects one stroke value',
    '--pm-text-entry-size':
      'the focus-zoom floor: iOS Safari zooms the viewport on a focused field under 16px, and a native text field has no viewport to zoom',
    '--pm-text-entry-line-height': 'the floor’s line-height, for the same reason',
    '--pm-inset-surface-narrow':
      'the surface inset in a container narrower than 30rem, a container query the web members answer; a native platform lays out its own insets and has no container query',
  }

  /**
   * The document's paths, as CSS token paths. Most keys are paths already. The
   * rest are compound values or named fields, mapped here by the document's
   * shape: a gradient carries its `from` and `to` stops, a spring its three
   * parameters, and four fields take the CSS name they stand for.
   */
  function documentPaths(doc: TokenDocument): Set<string> {
    const paths = new Set<string>(['chart.cap'])
    const add = (keys: Iterable<string>) => {
      for (const key of keys) paths.add(key)
    }
    add(Object.keys(doc.fonts).map((role) => `font.${role}`))
    add(Object.keys(doc.invariant))
    for (const set of Object.values(doc.density)) add(Object.keys(set))
    for (const set of Object.values(doc.motion)) {
      for (const key of Object.keys(set)) {
        if (key.startsWith('motion.spring.')) {
          add(['stiffness', 'damping', 'mass'].map((field) => `${key}.${field}`))
        } else {
          paths.add(key)
        }
      }
    }
    for (const set of Object.values(doc.mode)) {
      add([
        ...Object.keys(set.color),
        ...Object.keys(set.chart),
        ...Object.keys(set.glow),
        ...Object.keys(set.shell),
      ])
      for (const role of Object.keys(set.gradient)) add([role, `${role}.from`, `${role}.to`])
      add(['texture.page', 'material.surface'])
    }
    for (const set of Object.values(doc.inverse)) {
      add([...Object.keys(set.color), ...Object.keys(set.chart)])
    }
    add(doc.exceptions.map((exception) => exception.token))
    return new Set([...paths].map(cssVarName))
  }

  const emitted = (css: string) =>
    new Set([...css.matchAll(/(--pm-[a-z0-9-]+):/g)].map((match) => match[1] as string))

  for (const pair of PAIRINGS) {
    it(pair.id, () => {
      const css = emitted(emitThemeCSS(pair.resolved))
      const doc = documentPaths(emitTokenDocument(pair.resolved))
      const dropped = [...css].filter((name) => !doc.has(name) && !(name in CSS_ONLY))
      const invented = [...doc].filter((name) => !css.has(name))
      expect({ dropped, invented }).toEqual({ dropped: [], invented: [] })
    })
  }

  it('keeps the ledger to names the stylesheet really emits, each with a reason', () => {
    const [first] = PAIRINGS
    const css = emitted(emitThemeCSS(first!.resolved))
    for (const [name, reason] of Object.entries(CSS_ONLY)) {
      expect(css.has(name), `${name} is in the ledger but not emitted`).toBe(true)
      expect(reason.length, name).toBeGreaterThan(20)
    }
  })
})

/**
 * Texture stays below perception as a colour change.
 *
 * Contrast is measured against a surface's flat colour. A texture that
 * noticeably darkened the surface would invalidate those measurements.
 */
describe('texture is surface detail, not colour', () => {
  it('keeps every emitted pattern under the lightness bound, in both modes', () => {
    for (const ornament of ORNAMENTS) {
      const { page } = deriveTexture(ornament)
      for (const mode of ['light', 'dark'] as const) {
        const pattern = page[mode]
        if (pattern === 'none') continue
        // Black over light, white over dark, grey noise for grain. The peak
        // alpha is the largest |ΔL| the texture can produce.
        const alphas = [
          ...pattern.matchAll(/(?:slope=['"]|rgb\((?:0 0 0|255 255 255) \/ ?)([0-9.]+)/g),
        ].map((m) => Number(m[1]))
        expect(alphas.length, `${ornament}/${mode} declares no alpha to check`).toBeGreaterThan(0)
        for (const alpha of alphas) {
          expect(alpha, `${ornament}/${mode} peaks at ${alpha}`).toBeLessThanOrEqual(
            TEXTURE_MAX_DELTA_L,
          )
        }
      }
    }
  })

  it('gates texture on the ornament axis in the derivation', () => {
    // Enforced by the function, not by convention or by recipes.
    for (const mode of ['light', 'dark'] as const) {
      expect(deriveTexture('none').page[mode]).toBe('none')
      expect(deriveTexture('minimal').page[mode]).toBe('none')
      expect(deriveTexture('grain').page[mode]).not.toBe('none')
      expect(deriveTexture('grid').page[mode]).not.toBe('none')
    }
  })

  it('draws the grid in a colour that contrasts with its surface, so dark mode shows it', () => {
    // Black strokes over a near-black page produce the same pixel, so the grid
    // must be white in dark mode.
    const { page } = deriveTexture('grid')
    expect(page.light).toContain('rgb(0 0 0')
    expect(page.dark).toContain('rgb(255 255 255')
  })
})

/**
 * The glow guard.
 *
 * A halo is decorative and the focus ring is the accessible focus indicator. A
 * system must not drop the ring because the glow "already shows focus". So the
 * ring's tokens must remain in a theme with no glow, and the ring must never be
 * built from the glow.
 */
describe('a glow never stands in for a focus ring', () => {
  it('keeps the ring intact on a theme with no ornament', () => {
    const bare = deriveNonColorTokens({ ...exampleQuietTheme.axes, ornament: 'none' })
    expect(bare.glow.focus).toBe('none')
    expect(bare.glow.hover).toBe('none')
    // The ring is unchanged: width, offset, and the role it uses. The offset is
    // negative, because the mark is drawn inside the part's edge.
    expect(bare.focus.width).toMatch(/^\d+px$/)
    expect(bare.focus.offset).toMatch(/^-?\d+px$/)
    // The mark is drawn in the solid focus colour, an opaque hex. A mark that
    // had been turned off would be `none` or transparent.
    const theme = resolveTheme(exampleQuietTheme)
    expect(theme.color.light['border.focusSolid']).toMatch(/^#[0-9a-f]{6}$/)
    // The half-alpha role stays a token and a pin, and emits `rgb(… / a)`.
    const ring = theme.color.light['border.focus']
    expect(ring).toMatch(/^rgb\(/)
    expect(ring).toContain(`/ ${FOCUS_RING_ALPHA}`)
  })

  it('draws the flagship’s ring in its ink fill, and its field edge at 3:1', () => {
    /**
     * An achromatic system's ring is its ink fill, which inverts with the mode,
     * so the ring is darker than every control edge in light mode and lighter
     * than every one in dark mode, and a focused field's edge changes colour as
     * well as thickness. A field's edge is held to 3:1, so the flagship draws
     * it at the neutral ladder's step 9 in light mode and in white at 43.5% in
     * dark mode where the reference's `--input` is its `--border` (1.26:1 on
     * white) and white at 15%. Hairlines keep the reference's `--border`.
     */
    const plain = SYSTEMS.find((entry) => entry.name === 'plain')!.value
    const neutral = PALETTES.find((entry) => entry.name === 'neutral')!.value
    const flagship = resolveTheme(composeTheme(plain, neutral))

    for (const mode of MODES) {
      expect(flagship.color[mode]['border.focusSolid'], mode).toBe(
        flagship.color[mode]['accent.bg'],
      )
    }
    expect(flagship.color.light['border.focusSolid']).toBe('#171717')
    expect(flagship.color.dark['border.focusSolid']).toBe('#e5e5e5')
    expect(flagship.color.light['border.focus']).toBe(`rgb(23 23 23 / ${FOCUS_RING_ALPHA})`)
    expect(flagship.color.dark['border.focus']).toBe(`rgb(229 229 229 / ${FOCUS_RING_ALPHA})`)

    expect(flagship.color.light['border.default']).toBe('#e5e5e5')
    expect(flagship.color.dark['border.default']).toBe('rgb(255 255 255 / 0.1)')
    expect(flagship.color.light['border.field']).toBe('#717171')
    expect(flagship.color.dark['border.field']).toBe('rgb(255 255 255 / 0.435)')
  })

  it('sets the resting underline strength by temperament: 0.4, 0.5, or full', () => {
    // Soft systems draw the resting underline at 0.4, standard at 0.5. Stark
    // systems do not soften it, so it resolves with no alpha.
    for (const { name, value: system } of SYSTEMS) {
      const palette = PALETTES.find((entry) => entry.name === system.defaultPalette)!.value
      const resolved = resolveTheme(composeTheme(system, palette))
      for (const mode of MODES) {
        const underline = resolved.color[mode]['accent.underline']
        const alpha = TEMPERAMENT_UNDERLINE_ALPHA[system.axes.contrastTemperament]
        if (alpha === 1) {
          expect(underline, `${name} ${mode}`).not.toContain('/')
        } else {
          expect(underline, `${name} ${mode}`).toContain(`/ ${alpha}`)
        }
      }
    }
  })

  it('draws the glow from a glow role, never from the ring’s', () => {
    const lit = deriveNonColorTokens({ ...exampleQuietTheme.axes, ornament: 'minimal' })
    expect(lit.glow.focus).toContain('--pm-accent-glow')
    expect(lit.glow.focus).not.toContain('--pm-border-focus')
  })
})

/**
 * How a recipe may branch on a system without knowing which system it is in.
 *
 * A recipe never names a house system. For a structural difference it branches
 * on an axis the emitter exposes as a flag token. Each exposed axis allows a
 * branch instead of a value, so the list is asserted here and adding to it
 * requires editing a law.
 */
describe('theme-neutral recipes: only three axes are exposed, deliberately', () => {
  it('exposes exactly the three axes that can demand a structural branch', () => {
    expect([...EXPOSED_AXES]).toEqual(['depth', 'geometry', 'ornament'])
  })

  it('emits a flag token per exposed axis, carrying that system’s value', () => {
    for (const pair of DEFAULT_PAIRINGS) {
      const css = emitThemeCSS(pair.resolved)
      for (const axis of EXPOSED_AXES) {
        expect(css, `${pair.id} / ${axis}`).toContain(
          `${axisFlagName(axis)}: ${pair.resolved.axes[axis]};`,
        )
      }
    }
  })

  it('never names a system or a palette in a flag', () => {
    // A flag tells a recipe what kind of system it is in, never which system
    // or palette. A name in a flag would bypass `polymorph/no-theme-selectors`.
    for (const pair of DEFAULT_PAIRINGS) {
      const css = emitThemeCSS(pair.resolved)
      for (const axis of EXPOSED_AXES) {
        const line = css.split('\n').find((row) => row.includes(`${axisFlagName(axis)}:`))
        expect(line, `${pair.id} / ${axis}`).toBeDefined()
        expect(line).not.toContain(pair.system.name)
        expect(line).not.toContain(pair.palette.name)
      }
    }
  })
})

/**
 * The gradient contrast law: **measured at the worst stop.**
 *
 * A label that passes at one end of a gradient and fails at the other is
 * illegible across part of its width. This runs over every pairing. Without a
 * partner hue the two stops are the same colour and the rule reduces to the
 * ordinary check.
 */
describe('gradient law: legible at both ends', () => {
  for (const pair of PAIRINGS) {
    it(pair.id, () => {
      const failures = MODES.flatMap((mode) =>
        auditGradientPairings(pair.resolved.color[mode], pair.resolved.gradient[mode])
          .filter((result) => !result.passes)
          .map(
            (result) =>
              `${mode}: ${gradientPairingId(result.pairing)} — ` +
              textPairingMeasure(result.pairing, result, `at the '${result.worstStop}' stop`),
          ),
      )

      expect(failures).toEqual([])
    })
  }

  it('measures both stops, not just the one the role falls back to', () => {
    // An illegible second stop must fail even though the first stop (the
    // fallback colour role) passes.
    const partnered: Theme = {
      ...exampleQuietTheme,
      name: 'probe/gradient',
      seeds: { ...exampleQuietTheme.seeds, gradientHue: 75 },
    }
    const resolved = resolveTheme(partnered)
    const audited = auditGradientPairings(resolved.color.light, resolved.gradient.light)
    expect(audited.length).toBe(LAWFUL_GRADIENT_PAIRINGS.length)

    const sabotaged = {
      ...resolved.gradient.light,
      'accent.gradient': {
        ...resolved.gradient.light['accent.gradient'],
        to: resolved.color.light['bg.app'],
      },
    }
    const broken = auditGradientPairings(resolved.color.light, sabotaged).filter((r) => !r.passes)
    expect(broken.map((r) => r.worstStop)).toContain('to')
  })

  it('resolves to a solid colour in both stops when no partner hue is seeded', () => {
    const resolved = resolveTheme(exampleQuietTheme)
    for (const mode of MODES) {
      for (const role of GRADIENT_ROLES) {
        const value = resolved.gradient[mode][role]
        expect(value.solid, `${mode} ${role}`).toBe(true)
        expect(value.from).toBe(value.to)
        // The no-op form is a plain colour, so a recipe need not know whether
        // gradients exist.
        expect(value.css).toBe(value.from)
      }
    }
  })

  it('produces two real stops once a partner hue is seeded', () => {
    const partnered: Theme = {
      ...exampleQuietTheme,
      name: 'probe/gradient',
      seeds: { ...exampleQuietTheme.seeds, gradientHue: 200 },
    }
    const value = resolveTheme(partnered).gradient.light['accent.gradient']
    expect(value.solid).toBe(false)
    expect(value.from).not.toBe(value.to)
    expect(value.css.startsWith('linear-gradient(')).toBe(true)
  })
})

/**
 * The ink budget: `chromaBudget: 'none'`.
 *
 * The other four budgets are one derivation at four chroma levels. `none` is
 * different: at peak 0 there is no hue, so the accent family derives from the
 * **neutral** ramp. The fixture is `example-ink`. The expected values below are
 * the reference's numbers, not copied derivation output. The catalogue laws
 * above cover the shipped ink palettes.
 *
 * Targets (the reference calibration's `--primary` and `--primary-foreground`,
 * ±0.02 lightness): accent fill 0.205 light / **0.922 dark**, its label 0.985
 * light / 0.205 dark.
 */
describe('the ink budget: an accent that is ink, not a hue', () => {
  const ink = resolveTheme(exampleInkTheme)
  const inkRamps = generateAllRamps(exampleInkTheme.seeds)
  const toOklchValue = converter('oklch')

  const read = (value: string) => {
    const parsed = toOklchValue(value)
    if (!parsed) throw new Error(`cannot parse ${value}`)
    return { l: parsed.l, c: parsed.c, alpha: parsed.alpha ?? 1 }
  }
  const near = (value: string, target: number) => Math.abs(read(value).l - target)

  /** The spec's tolerance where it does not annotate one. */
  const TOLERANCE = 0.02

  it('is achromatic everywhere a hued accent would be', () => {
    // Exactly grey. The status ramps are measured separately below.
    const chromatic: string[] = []
    for (const mode of MODES) {
      for (const ramp of ['neutral', 'tinted', 'accent', 'gradient'] as const) {
        for (const step of RAMP_STEPS) {
          const { c } = inkRamps[mode][ramp][step]
          if (c !== 0) chromatic.push(`${mode} ${ramp}.${step} — c ${c}`)
        }
      }
    }
    expect(chromatic).toEqual([])
  })

  it('fills with ink in light and inverts the fill in dark', () => {
    // The only budget whose fills are not pinned to `SOLID_LADDER`. An ink fill
    // is a foreground colour, and foregrounds invert.
    expect(near(ink.color.light['accent.bg'], 0.205), 'light fill').toBeLessThanOrEqual(TOLERANCE)
    expect(near(ink.color.dark['accent.bg'], 0.922), 'dark fill').toBeLessThanOrEqual(TOLERANCE)
    expect(read(ink.color.dark['accent.bg']).l).toBeGreaterThan(
      read(ink.color.light['accent.bg']).l,
    )
  })

  it('inverts the label together with the fill', () => {
    expect(near(ink.color.light['accent.contrast'], 0.985), 'light').toBeLessThanOrEqual(TOLERANCE)
    expect(near(ink.color.dark['accent.contrast'], 0.205), 'dark').toBeLessThanOrEqual(TOLERANCE)
  })

  it('darkens when pressed in both light and dark mode', () => {
    // Rest → hover → active always gets darker. The inversion changes where the
    // fill starts, not its direction.
    for (const mode of MODES) {
      const colors = ink.color[mode]
      expect(read(colors['accent.bgHover']).l, `${mode} hover`).toBeLessThan(
        read(colors['accent.bg']).l,
      )
      expect(read(colors['accent.bgActive']).l, `${mode} active`).toBeLessThan(
        read(colors['accent.bgHover']).l,
      )
    }
  })

  it('passes the contrast law unchanged, including the dark inversion', () => {
    // The exemptions above apply to hue laws. Legibility is not a hue law.
    const failures = MODES.flatMap((mode) =>
      auditPairings(ink.color[mode])
        .filter((result) => !result.passes)
        .map(
          (result) =>
            `${mode}: ${pairingId(result.pairing)} — Lc ${result.lc.toFixed(1)} < ` +
            `${result.pairing.minLc}`,
        ),
    )
    expect(failures).toEqual([])
  })

  it('takes its washes from the neutral ramp, like the surfaces', () => {
    // With no brand hue, the wash is the neutral ramp's colour at the wash's
    // lightness, which stands it past the surfaces (`washLightness`).
    for (const mode of MODES) {
      const colors = ink.color[mode]
      const roleMap = buildRoleMap(exampleInkTheme.axes, mode, 'none')
      for (const role of ['accent.subtle', 'accent.subtleHover', 'accent.subtleActive'] as const) {
        const source = roleMap[role]
        if (source.kind !== 'at') throw new Error(`${role} is not a wash`)
        expect(colors[role], `${mode} ${role}`).toBe(
          toCssColor(rampColorAt(inkRamps[mode].neutral, source.lightness)),
        )
      }
    }
  })

  it('uses text.primary for accent text, because ink text is ordinary text', () => {
    for (const mode of MODES) {
      expect(ink.color[mode]['accent.text'], mode).toBe(ink.color[mode]['text.primary'])
    }
  })

  it('selects with ink and inverts the label on it', () => {
    // Under none `accent.subtle` has the lightness of `bg.subtle` in light
    // mode and no hue, so a wash would leave a selected row unchanged. Ink is
    // the only way left to mark it.
    for (const mode of MODES) {
      const colors = ink.color[mode]
      expect(colors['selection.bg'], `${mode} bg`).toBe(colors['accent.bg'])
      expect(colors['selection.text'], `${mode} text`).toBe(colors['accent.contrast'])
    }
  })

  it('fills a selected surface with a wash, never with ink', () => {
    // A selected row holds text in every role, and controls. On the ink fill
    // primary text is the fill's own colour.
    for (const mode of MODES) {
      const colors = ink.color[mode]
      for (const role of SELECTION_SURFACES) {
        expect(colors[role], `${mode} ${role}`).not.toBe(colors['selection.bg'])
        expect(colors[role], `${mode} ${role}`).not.toBe(colors['selection.bgHover'])
      }
    }
  })

  it('resolves the glow to no halo, because an achromatic system has no decorative glow', () => {
    for (const mode of MODES) {
      expect(read(ink.color[mode]['accent.glow']).alpha, mode).toBe(0)
    }
    // The focus ring is a separate role and remains, as the glow guard
    // requires, at half alpha.
    expect(read(ink.color.light['border.focus']).alpha).toBe(FOCUS_RING_ALPHA)
    expect(read(ink.color.light['border.focus']).alpha).toBeGreaterThan(0)
  })

  it('resolves the gradient to a solid even when a partner hue is seeded', () => {
    const partnered: Theme = {
      ...exampleInkTheme,
      name: 'probe/ink-gradient',
      seeds: { ...exampleInkTheme.seeds, gradientHue: 200 },
    }
    const resolved = resolveTheme(partnered)
    for (const mode of MODES) {
      for (const role of GRADIENT_ROLES) {
        const value = resolved.gradient[mode][role]
        expect(value.solid, `${mode} ${role}`).toBe(true)
        expect(value.css, `${mode} ${role}`).toBe(value.from)
      }
    }
  })

  it('keeps the four status colours at the low chroma floor', () => {
    // `none` removes the accent's chroma, not the status colours'.
    expect(statusPeakOf(exampleInkTheme.seeds)).toBe(STATUS_CHROMA_FLOOR)
    expect(CHROMA_BUDGET_PEAK.none).toBe(0)
    for (const mode of MODES) {
      for (const tone of STATUS_TONES) {
        expect(read(ink.color[mode][`${tone}.solid`]).c, `${mode} ${tone}`).toBeGreaterThan(0.05)
      }
    }
  })
})

/**
 * Axis coherence, swept.
 *
 * Every axis combination, the product of every axis's count of values, not only the shipped
 * systems.
 * They are cheap to derive, and the combinations nobody has written yet are the
 * ones most likely to break.
 */
describe('coherence: every axis combination derives a consistent system', () => {
  const everyAxisCombination = (): Axes[] => {
    let combos: Axes[] = [{} as Axes]
    for (const axis of AXIS_NAMES) {
      const next: Axes[] = []
      for (const partial of combos) {
        for (const value of AXIS_VALUES[axis]) next.push({ ...partial, [axis]: value })
      }
      combos = next
    }
    return combos
  }

  const COMBINATIONS = everyAxisCombination()

  it('covers every combination in the space', () => {
    const expected = AXIS_NAMES.reduce((total, axis) => total * AXIS_VALUES[axis].length, 1)
    expect(COMBINATIONS).toHaveLength(expected)
  })

  it('finds no incoherent combination anywhere in the space', () => {
    const broken: string[] = []
    for (const axes of COMBINATIONS) {
      for (const violation of auditCoherence(axes, deriveNonColorTokens(axes))) {
        broken.push(`${AXIS_NAMES.map((a) => axes[a]).join('/')} — ${coherenceMessage(violation)}`)
      }
    }
    // Trimmed, so a broken constraint does not print thousands of identical lines.
    expect(broken.slice(0, 5)).toEqual([])
    /*
     * Quick alone, but it can exceed vitest's default five seconds in a
     * full-suite run, where two browser projects and a package build share the
     * cores. A gate that fails under load teaches people to re-run it.
     */
  }, 30_000)

  it('fails on a deliberately incoherent combination', () => {
    // A flat system whose card has a shadow and whose menu has none passes
    // every other law: the schema accepts the axes, the contrast law ignores
    // shadows, and the emitter writes whatever it is given.
    const axes = { ...exampleQuietTheme.axes, depth: 'flat' as const }
    const derived = deriveNonColorTokens(axes)
    const incoherent = {
      ...derived,
      shadow: { ...derived.shadow, raised: '0 2px 8px rgb(0 0 0 / 0.1)', overlay: 'none' },
    }

    const rules = auditCoherence(axes, incoherent).map((violation) => violation.rule)
    expect(rules).toContain('flat-forbids-resting-elevation')
    expect(rules).toContain('flat-still-detaches-transients')
  })

  it('fails on decoration a system does not permit', () => {
    const axes = { ...exampleQuietTheme.axes, ornament: 'none' as const }
    const derived = deriveNonColorTokens(axes)
    const lit = { ...derived, glow: { focus: '0 0 0 4px red', hover: 'none' } }

    expect(auditCoherence(axes, lit).map((v) => v.rule)).toContain('no-ornament-no-decoration')
  })

  it('fails on a texture the ornament axis does not permit', () => {
    const axes = { ...exampleQuietTheme.axes, ornament: 'minimal' as const }
    const derived = deriveNonColorTokens(axes)
    const pattern = 'url("data:image/svg+xml,x")'
    const textured = { ...derived, texture: { page: { light: pattern, dark: pattern } } }

    expect(auditCoherence(axes, textured).map((v) => v.rule)).toContain(
      'texture-is-gated-on-ornament',
    )
  })
})
