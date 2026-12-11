import { z } from 'zod'

import type { ColorRole, GradientRole } from './roles'

/**
 * Seeds: the brand inputs a tenant supplies (`docs/theming.md`): hue, neutral
 * temperature, chroma budget, font families. The axes decide how the system
 * looks; the seeds supply its colours and fonts.
 */

/**
 * `ink` is for an accent that looks like ink, a warm near-neutral fill, as a
 * document system wants. `low`'s 0.09 peak is a muted colour: at that chroma an
 * accent sits with the harmonized status colours, and hue alone is not enough
 * to keep their meanings apart. At ink's 0.035 no status colour is close.
 *
 * `none` is **the ink budget**: not a quieter `ink`, but no hue at all. At
 * peak 0 the accent family derives from the ends of the *neutral* ramp (see
 * `role-map.ts`, `INK_FILL`). The order is a chroma scale,
 * none < ink < low < medium < high, and `seeds.test.ts` checks that
 * `CHROMA_BUDGET_PEAK` increases along it.
 */
export const CHROMA_BUDGETS = ['none', 'ink', 'low', 'medium', 'high'] as const
export type ChromaBudget = (typeof CHROMA_BUDGETS)[number]
export const chromaBudgetSchema = z.enum(CHROMA_BUDGETS)

/**
 * The font roles. `heading` is last because a system file may leave it out:
 * the heading steps then draw in the body slot (`fontSlot`).
 */
export const FONT_ROLES = ['body', 'display', 'mono', 'heading'] as const
export type FontRole = (typeof FONT_ROLES)[number]

/**
 * Neutrals carry a trace of the accent hue (`docs/theming.md`), at most 3%
 * chroma, above which they stop looking neutral.
 */
export const MAX_NEUTRAL_TINT = 0.03

/**
 * The fallback class a family uses before its webfont loads.
 *
 * `typePersonality` alone cannot express a serif display over a sans body, the
 * most common pairing. The class belongs to the family, so it is seeded with
 * the family name.
 */
export const FALLBACK_CLASSES = ['sans', 'serif', 'mono'] as const
export type FallbackClass = (typeof FALLBACK_CLASSES)[number]

/**
 * The local font each fallback class's metric-matched face draws
 * (`deriveFallbackFaces`). macOS and Windows both ship each of them, so the
 * face is there before any web font arrives.
 */
export const LOCAL_FALLBACK_FONTS: Readonly<Record<FallbackClass, string>> = {
  sans: 'Arial',
  serif: 'Times New Roman',
  mono: 'Courier New',
}

/**
 * A font's vertical metrics and mean advance, in its own units: what a
 * fallback face is matched to. The names and units are those of the font's
 * `head` and `hhea` tables, and those Capsize's metrics use, so a row from
 * `@capsizecss/metrics` can be copied as it is.
 */
export const fontMetricsSchema = z.strictObject({
  unitsPerEm: z.number().int().min(16).max(16384),
  ascent: z.number().min(0),
  /** Below the baseline, so zero or negative. */
  descent: z.number().max(0),
  lineGap: z.number().min(0),
  /** The mean advance of a character of English text, lowercase letters and the space. */
  xWidthAvg: z.number().positive(),
})

export type FontMetrics = z.infer<typeof fontMetricsSchema>

export const fontSpecSchema = z.strictObject({
  family: z.string().min(1),
  /** When omitted, the personality's default class applies. */
  fallback: z.enum(FALLBACK_CLASSES).optional(),
  /**
   * The slot's font-style, a property of the chosen face like its fallback
   * class. Only the display derivation reads it. Body and mono stay upright by
   * convention, not by schema, and so does the heading slot.
   */
  style: z.enum(['normal', 'italic']).optional(),
  /**
   * The family's metrics, for a family the house catalogue does not measure
   * (`font-metrics.gen.ts`). With them, the stylesheet emits a fallback face
   * scaled to the family. Without them, a family the catalogue does not
   * measure falls back to the class's stack as it is.
   */
  metrics: fontMetricsSchema.optional(),
})
export type FontSpec = z.infer<typeof fontSpecSchema>

export const fontFamiliesSchema = z.strictObject({
  body: fontSpecSchema,
  display: fontSpecSchema,
  mono: fontSpecSchema,
  /**
   * The face of the heading steps (`HEADING_TEXT_STEPS`). Optional: a system
   * that leaves it out draws its headings in the body slot, so every system
   * file written without it resolves to the type it had.
   */
  heading: fontSpecSchema.optional(),
})

export type FontFamilies = z.infer<typeof fontFamiliesSchema>

/**
 * The slot a role draws in: the one the system file states, and for a
 * `heading` it leaves out, the body slot. Every reader of a role goes through
 * it, so an absent heading slot is the body slot everywhere.
 */
export function fontSlot(fonts: FontFamilies, role: FontRole): FontSpec {
  return role === 'heading' ? (fonts.heading ?? fonts.body) : fonts[role]
}

/**
 * Exported because a palette seeds three hues and a pairing's seeds are the
 * palette's fields plus the system's fonts, so both schemas share it.
 */
export const hueSchema = z.number().min(0).max(360)
export const neutralTintSchema = z.number().min(0).max(MAX_NEUTRAL_TINT)

/**
 * The roles a palette may pin to an exact colour. A brand that owns a colour
 * states it here instead of in application CSS: the accent fills, the label on
 * them, the link colour and the focus pair, and the page, the surfaces, the
 * neutral wash, the text roles and the neutral borders. A pin replaces the
 * derived value after derivation (`color/resolve.ts`), the contrast law never
 * moves it, and admission measures it like any derived value (`admit.ts`). The
 * accent gradient's last stop is pinned in the same `pins` (`GRADIENT_PINS`).
 *
 * The status families, the accent washes, the selection roles, the glows and
 * the scrim are not pinned. Each is derived from the palette's seeds and
 * placed against the surfaces, pinned or derived, so it follows a pinned page.
 */
export const PIN_ROLES = [
  'accent.bg',
  'accent.bgHover',
  'accent.bgActive',
  'accent.contrast',
  'border.focus',
  'border.focusSolid',
  'accent.text',
  'bg.app',
  'bg.subtle',
  'bg.surface',
  'bg.raised',
  'bg.overlay',
  'bg.inverse',
  'neutral.subtle',
  'text.primary',
  'text.secondary',
  'text.muted',
  'text.disabled',
  'text.inverse',
  'border.subtle',
  'border.default',
  'border.strong',
  'border.field',
] as const satisfies readonly ColorRole[]
export type PinRole = (typeof PIN_ROLES)[number]

/**
 * The gradient stops a palette may pin. `accent.gradientTo` is the colour
 * `accent.gradient` runs to from the accent fill. The stylesheet writes that
 * stop as `--pm-accent-gradient-to`, the name `cssVarName` gives the key.
 *
 * A stop is not a colour role, so it is not in `PIN_ROLES`: no colour role is
 * chosen against it, the contrast law measures it only as a stop
 * (`auditGradientPairings`), and only the gradient's `to` and `stops` carry it.
 * It sits in `pins` beside the colour roles because a palette states both the
 * same way, per mode.
 */
export const GRADIENT_PINS = ['accent.gradientTo'] as const
export type GradientPin = (typeof GRADIENT_PINS)[number]

/**
 * The pin that sets each gradient role's last stop. `bg.wash` has none, so a
 * page wash is always what `hasGradient` makes it.
 */
export const GRADIENT_STOP_PINS: Record<GradientRole, GradientPin | undefined> = {
  'accent.gradient': 'accent.gradientTo',
  'bg.wash': undefined,
}

const OPAQUE_PIN = /^#[0-9a-fA-F]{6}$/
const TRANSLUCENT_PIN = /^rgb\((\d{1,3}) (\d{1,3}) (\d{1,3}) \/ (0?\.\d{1,2})\)$/

/**
 * A fill, a gradient stop or a label is opaque, because the contrast law
 * measures a background as drawn and composites only a foreground.
 */
const opaquePinSchema = z
  .string()
  .regex(OPAQUE_PIN, 'a pinned fill or label is an opaque #rrggbb colour')

/**
 * A surface is opaque for the same reason. A text colour is opaque because a
 * person reads it on every surface, and an alpha would make it a different
 * colour on each.
 */
const solidPinSchema = z
  .string()
  .regex(OPAQUE_PIN, 'a pinned surface or text colour is an opaque #rrggbb colour')

/**
 * The ring may also be translucent, as the derived ring is, in the form the
 * engine emits. Two decimals of alpha are enough for a ring, and every native
 * emitter prints them exactly.
 */
function isLineColor(value: string): boolean {
  if (OPAQUE_PIN.test(value)) return true
  const match = TRANSLUCENT_PIN.exec(value)
  return match !== null && [match[1], match[2], match[3]].every((channel) => Number(channel) <= 255)
}

const ringPinSchema = z
  .string()
  .refine(
    isLineColor,
    'the pinned ring is #rrggbb, or rgb(r g b / a) with channels 0–255 and alpha below 1 to two decimals',
  )

/**
 * Whether a text is a colour as a palette writes one: `#rrggbb`, or the
 * ring's `rgb(r g b / a)`. The ring's schema is the widest a pin takes.
 */
export function isPinColor(value: string): boolean {
  return isLineColor(value)
}

/**
 * A neutral border may be translucent too, as the derived dark borders are:
 * white at an alpha, composited over whatever the line is drawn on.
 */
const linePinSchema = z
  .string()
  .refine(
    isLineColor,
    'a pinned border is #rrggbb, or rgb(r g b / a) with channels 0–255 and alpha below 1 to two decimals',
  )

export const modePinsSchema = z.strictObject({
  'accent.bg': opaquePinSchema.optional(),
  'accent.bgHover': opaquePinSchema.optional(),
  'accent.bgActive': opaquePinSchema.optional(),
  'accent.contrast': opaquePinSchema.optional(),
  'border.focus': ringPinSchema.optional(),
  'border.focusSolid': opaquePinSchema.optional(),
  'accent.text': solidPinSchema.optional(),
  'bg.app': solidPinSchema.optional(),
  'bg.subtle': solidPinSchema.optional(),
  'bg.surface': solidPinSchema.optional(),
  'bg.raised': solidPinSchema.optional(),
  'bg.overlay': solidPinSchema.optional(),
  'bg.inverse': solidPinSchema.optional(),
  'neutral.subtle': solidPinSchema.optional(),
  'text.primary': solidPinSchema.optional(),
  'text.secondary': solidPinSchema.optional(),
  'text.muted': solidPinSchema.optional(),
  'text.disabled': solidPinSchema.optional(),
  'text.inverse': solidPinSchema.optional(),
  'border.subtle': linePinSchema.optional(),
  'border.default': linePinSchema.optional(),
  'border.strong': linePinSchema.optional(),
  'border.field': linePinSchema.optional(),
  'accent.gradientTo': opaquePinSchema.optional(),
})
export type ModePins = z.infer<typeof modePinsSchema>

/** Pins per mode. A mode it omits keeps every derived value. */
export const pinsSchema = z.strictObject({
  light: modePinsSchema.optional(),
  dark: modePinsSchema.optional(),
})
export type Pins = z.infer<typeof pinsSchema>

/**
 * A pin as the stylesheet writes it: hex in lower case, a translucent ring in
 * the engine's `rgb(r g b / a)` form. The audit re-reads the emitted string, so
 * the value measured is the value written.
 */
export function pinnedColor(value: string): string {
  const match = TRANSLUCENT_PIN.exec(value)
  if (match === null) return value.toLowerCase()
  return `rgb(${Number(match[1])} ${Number(match[2])} ${Number(match[3])} / ${Number(match[4])})`
}

export const seedsSchema = z.strictObject({
  /** OKLCH hue angle, degrees. */
  accentHue: hueSchema,
  /**
   * The partner hue for gradient roles. **Usually absent**, which is normal:
   * every gradient role then resolves to a solid colour, so recipes need no
   * branch. A pinned `accent.gradientTo` is the one exception
   * (`gradientStopPin`).
   */
  gradientHue: hueSchema.optional(),
  /**
   * The neutral ramp's hue, when it is not the accent's.
   *
   * Without it, warm neutrals under a cool accent are impossible, because the
   * neutral ramp otherwise uses `accentHue`.
   */
  neutralHue: hueSchema.optional(),
  /** OKLCH chroma mixed into the neutral ramp. */
  neutralTint: neutralTintSchema,
  chromaBudget: chromaBudgetSchema,
  /**
   * Exact colours for the roles in `PIN_ROLES` and the stops in
   * `GRADIENT_PINS`, per mode. Usually absent.
   */
  pins: pinsSchema.optional(),
  fonts: fontFamiliesSchema,
})

export type Seeds = z.infer<typeof seedsSchema>

/** Peak chroma at ramp steps 9-10, before per-hue gamut clamping. */
export const CHROMA_BUDGET_PEAK: Record<ChromaBudget, number> = {
  /** Exactly zero. The accent ramp is a grey ramp. */
  none: 0,
  ink: 0.035,
  low: 0.09,
  medium: 0.15,
  high: 0.21,
}

/**
 * Status colours harmonize toward a budget, never below legibility.
 *
 * The four status families take the theme's chroma so they match the accent.
 * Under `ink` that would scale status to 0.035, near-grey, and a warning must
 * still look like a warning. Status carries information, so its chroma has a
 * floor at `low`.
 *
 * `none` follows the same rule: a palette with no accent hue still ships four
 * coloured status families. `none` applies to the accent only.
 */
export const STATUS_CHROMA_FLOOR = CHROMA_BUDGET_PEAK.low

export function statusPeakOf(seeds: Seeds): number {
  return Math.max(CHROMA_BUDGET_PEAK[seeds.chromaBudget], STATUS_CHROMA_FLOOR)
}

/**
 * The least `neutralTint` at which a reader sees the neutral ramp's hue: under
 * it the page, the surfaces and the borders are grey to the eye whatever hue
 * the ramp is drawn at.
 */
export const VISIBLE_NEUTRAL_TINT = 0.005

/** The neutral ramp's hue: the seeded one, or else the accent's. */
export function neutralHueOf(seeds: Seeds): number {
  return seeds.neutralHue ?? seeds.accentHue
}

/**
 * Whether the palette derives a second stop for its gradient roles from a
 * partner hue. Without one, a gradient role is one colour, unless the palette
 * pins its last stop (`gradientStopPin`). The derivation and the laws share
 * it, so "no partner hue means no derived stop" is defined once.
 *
 * Under `none` the answer is no even with a partner hue: both stops would be
 * the same grey, a `linear-gradient` that costs bytes and draws a solid. So an
 * achromatic palette need not omit the field.
 */
export function hasGradient(seeds: Pick<Seeds, 'chromaBudget' | 'gradientHue'>): boolean {
  return seeds.chromaBudget !== 'none' && seeds.gradientHue !== undefined
}

/**
 * The colour a palette pins as a gradient role's last stop in one mode, as the
 * stylesheet writes it, or `undefined` where it pins none. A pinned stop gives
 * the role two stops whether or not `hasGradient` holds, because the palette
 * states both colours: the fill and the stop.
 */
export function gradientStopPin(
  seeds: Pick<Seeds, 'pins'>,
  mode: keyof Pins,
  role: GradientRole,
): string | undefined {
  const pin = GRADIENT_STOP_PINS[role]
  const value = pin === undefined ? undefined : seeds.pins?.[mode]?.[pin]
  return value === undefined ? undefined : pinnedColor(value)
}

/**
 * Why a palette's gradient pins are unlawful, or `undefined` when they are
 * lawful. The palette schema reports the sentence and the derivation refuses
 * the seeds with it.
 *
 * A gradient role has one shape in both modes, two stops or one colour,
 * because the SwiftUI renderer draws one geometry with a colour per mode
 * (`emit-swift.ts` refuses a gradient whose shape differs). With a partner hue,
 * a mode that pins no stop takes the derived one, so both modes have two
 * stops. Without one there is no derived stop, so a stop pinned in one mode
 * must be pinned in the other too.
 */
export function gradientPinFault(
  seeds: Pick<Seeds, 'chromaBudget' | 'gradientHue' | 'pins'>,
): string | undefined {
  if (hasGradient(seeds)) return undefined
  const reason =
    seeds.chromaBudget === 'none'
      ? 'chromaBudget none derives no gradient stop'
      : 'the palette seeds no gradientHue'
  for (const pin of GRADIENT_PINS) {
    const pinned = (['light', 'dark'] as const).filter(
      (mode) => seeds.pins?.[mode]?.[pin] !== undefined,
    )
    const [mode] = pinned
    if (pinned.length !== 1 || mode === undefined) continue
    const other = mode === 'light' ? 'dark' : 'light'
    return (
      `${pin} is pinned in ${mode} mode only and ${reason}, so ${other} mode would draw a ` +
      `solid where ${mode} mode draws a gradient — a gradient has one shape in both modes: ` +
      `pin ${pin} in ${other} mode too` +
      (seeds.chromaBudget === 'none' ? '' : ', or seed gradientHue')
    )
  }
  return undefined
}

/**
 * `"Plus Jakarta Sans Variable"` -> `@fontsource-variable/plus-jakarta-sans`;
 * `"IBM Plex Mono"` -> `@fontsource/ibm-plex-mono`.
 *
 * Applies Fontsource's naming convention. A `Variable` suffix selects the
 * variable packages; without it, the static ones, so static-only faces are
 * allowed. It sits with the font seeds because admission (`admit.ts`) uses it
 * to tell a guest application what to install, and the registry imports it
 * instead of keeping a copy.
 */
export function fontPackage(family: string): string {
  const variable = /\s+Variable$/.test(family)
  const slug = family
    .replace(/\s+Variable$/, '')
    .toLowerCase()
    .replace(/\s+/g, '-')
  return `${variable ? '@fontsource-variable' : '@fontsource'}/${slug}`
}
