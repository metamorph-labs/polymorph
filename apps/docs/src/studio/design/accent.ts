import type { Operation, Palette } from '@polymorph/project'
import { oklchOf, toHex, type ChromaBudget, type Mode } from '@polymorph/theme'

import { hueWords, STRENGTH } from './words'

/**
 * The accent colour, as the simple controls set it. A palette whose colour strength is None draws
 * its accent as ink, so a new hue would change nothing on the page. Setting the hue there also
 * raises the strength, in the same step, to the strength a house palette with colour most often
 * has.
 */

/** The strength most of the house palettes that carry colour have. `accent.test.ts` holds it. */
export const COLOURED_STRENGTH: ChromaBudget = 'medium'

/** The operations that set the accent's hue, and the history's label for them. */
export function accentChange(
  palette: Pick<Palette, 'name'>,
  hue: number,
  raise: boolean,
): { ops: Operation[]; label: string } {
  const set = (field: string, value: unknown): Operation => ({
    type: 'palette.set',
    name: palette.name,
    path: [field],
    value,
  })
  const colour = `Accent colour: ${hueWords(hue)}`
  if (!raise) return { ops: [set('accentHue', hue)], label: colour }
  return {
    ops: [set('accentHue', hue), set('chromaBudget', COLOURED_STRENGTH)],
    label: `${colour}, and colour strength: ${STRENGTH[COLOURED_STRENGTH].label}`,
  }
}

/** How closely the accent keeps a brand colour: exactly in both modes, in light alone, or its hue. */
export type BrandFit = 'both' | 'light' | 'hue'

/** The pins a brand colour sets: the accent's fill at rest, pointed at and pressed. */
const FILLS = ['accent.bg', 'accent.bgHover', 'accent.bgActive'] as const

/** How much darker than the brand colour its fill is while pointed at and while pressed, in OKLCH. */
const DARKER = { 'accent.bg': 0, 'accent.bgHover': 0.03, 'accent.bgActive': 0.06 } as const

/** A brand colour a step darker, at its own hue. */
function darker(hex: string, by: number): string {
  const read = oklchOf(hex)
  if (read === null || by === 0) return hex
  return toHex({ l: Math.max(0, read.l - by), c: read.c, h: read.h ?? 0 })
}

/**
 * The palette's pins with the accent's fill at an exact colour in the modes given, and derived in
 * the others. With `states` the fill pointed at and pressed is that colour a little darker: the
 * engine derives both from the hue, and beside a bright brand colour they are so much darker that
 * the words on the button cannot be read on all three.
 */
function brandPins(
  palette: Pick<Palette, 'name' | 'pins'>,
  fill: Partial<Record<Mode, string>>,
  states = false,
): Operation {
  const pins: Record<string, Record<string, unknown>> = {}
  for (const mode of ['light', 'dark'] as const) {
    const was = (palette.pins?.[mode] ?? {}) as Record<string, unknown>
    // The shades a brand colour brought leave with it. One pinned with no fill is the designer's.
    const leaves = was['accent.bg'] === undefined ? [] : FILLS
    const next = Object.fromEntries(
      Object.entries(was).filter(([role]) => !(leaves as readonly string[]).includes(role)),
    )
    const hex = fill[mode]
    if (hex !== undefined) {
      for (const role of states ? FILLS : (['accent.bg'] as const)) {
        next[role] = darker(hex, DARKER[role])
      }
    }
    if (Object.keys(next).length > 0) pins[mode] = next
  }
  const set: Operation = { type: 'palette.set', name: palette.name, path: ['pins'] }
  return Object.keys(pins).length > 0 ? { ...set, value: pins } : set
}

/** Whether the palette keeps the accent's fill at an exact colour in either mode. */
const keepsBrand = (palette: Pick<Palette, 'pins'>) =>
  palette.pins?.light?.['accent.bg'] !== undefined ||
  palette.pins?.dark?.['accent.bg'] !== undefined

/** The operations that take the exact brand colour off the accent, where a palette pins it. */
export function unpinBrand(palette: Pick<Palette, 'name' | 'pins'>): Operation[] {
  return keepsBrand(palette) ? [brandPins(palette, {})] : []
}

/**
 * The operations that make a brand colour the accent, as near to it as stays readable: the exact
 * colour in both modes, else exactly in light with a derived one in dark, else the nearest colour
 * the engine derives from its hue. `passes` tries a group on the project. A grey has no hue, so it
 * is only ever kept exactly.
 */
export function brandChange(
  palette: Pick<Palette, 'name' | 'pins' | 'chromaBudget'>,
  hex: string,
  hue: number | null,
  passes: (ops: readonly Operation[]) => boolean,
): { ops: Operation[]; fit: BrandFit } | null {
  const accent = hue === null ? [] : accentChange(palette, hue, palette.chromaBudget === 'none').ops
  for (const [fit, fill] of [
    ['both', { light: hex, dark: hex }],
    ['light', { light: hex }],
  ] as const) {
    for (const states of [false, true]) {
      const ops = [...accent, brandPins(palette, fill, states)]
      if (passes(ops)) return { ops, fit }
    }
  }
  return hue === null ? null : { ops: [...unpinBrand(palette), ...accent], fit: 'hue' }
}
