import {
  ACCENT_SOLID_ROLES,
  CODE_COLORS,
  CODE_TOKEN_KINDS,
  type CodeTokenKind,
  STATUS_TONES,
  statusSolidRoles,
  TEXT_BEARING_BACKGROUNDS,
  type ColorRole,
  type GradientRole,
  SELECTION_SURFACES,
} from './roles'

/**
 * The contrast law, as data (`docs/theming.md`): every lawful (foreground,
 * background) pair with its floors. The colour engine enforces it in
 * `resolveTheme`, and `laws.test.ts` checks every system × palette × mode.
 *
 * A text pair is held to two standards at once: an APCA Lc floor and the WCAG
 * 2.x AA ratio, 4.5:1. A colour that passes one and fails the other is
 * refused. APCA `Lc` is signed (positive dark-on-light, negative
 * light-on-dark). Floors are magnitudes; checkers compare `Math.abs(Lc)`.
 */

export interface Pairing {
  foreground: ColorRole
  background: ColorRole
  /**
   * Minimum |Lc| under APCA. **0 for the delineation, focus and boundary
   * classes**, which use `minDeltaL` and `minRatio` because APCA does not
   * score lines (see `DELINEATION_MIN_DELTA_L`, `NON_TEXT_MIN_RATIO`).
   */
  minLc: number
  /**
   * Minimum |ΔL| in OKLCH, on the composite, so a translucent border is
   * measured as drawn. Delineation class only.
   */
  minDeltaL?: number
  /**
   * Minimum WCAG 2 contrast ratio, on the composite: `TEXT_MIN_RATIO` for every
   * text pair, `NON_TEXT_MIN_RATIO` for the focus and boundary classes.
   * Delineation pairs have none.
   */
  minRatio?: number
  kind: 'text' | 'delineation' | 'focus' | 'boundary'
  reason: string
}

/** APCA guidance, expressed as the floors this system enforces. */
export const LC_FLOORS = {
  /** Body text and anything a user must read comfortably. */
  bodyText: 75,
  /** Secondary text: less prominent, still readable. */
  secondaryText: 60,
  /** Muted text: timestamps, hints. Below this floor text is only decoration. */
  mutedText: 45,
  /** Foreground on a solid fill (button labels). */
  onSolid: 60,
} as const

/**
 * **The WCAG 2.x AA floor for text: 4.5:1** (SC 1.4.3), held on every text pair
 * alongside its APCA floor.
 *
 * WCAG lets text at its large size (24px, or 18.66px bold) take 3:1. No colour
 * role is bound to a size, so no pair takes the large floor: a role a person
 * reads is held to 4.5:1 wherever it is drawn. `text.disabled` is the one role
 * out of the table (`PAIRING_EXEMPTIONS`), because WCAG exempts inactive
 * components.
 */
export const TEXT_MIN_RATIO = 4.5

/**
 * **The WCAG 2.x AA floor for a non-text part that carries meaning: 3:1**
 * (SC 1.4.11). It holds the focus ring's colour and the boundary of a control
 * whose edge is the only thing that shows where it is.
 */
export const NON_TEXT_MIN_RATIO = 3

/**
 * The smallest size, in px, at which text of a weight reads at
 * `LC_FLOORS.bodyText`: the Lc 75 row of APCA's font lookup table
 * (`fontMatrixAscend` in the reference implementation, `apca-w3`), for the
 * weights a heading step may take (`HEADING_WEIGHT_RANGE`).
 *
 * The colour floors above hold a colour on a background at every size. APCA
 * also ties the contrast a text needs to its size and weight: lighter strokes
 * need a larger size to read at the same Lc. Every heading step is drawn in
 * `text.primary`, which every palette holds to Lc 75 on every background, so
 * `systemSchema` holds each heading step's weight to the size here at the size
 * the step derives. The system cannot know its palette, so the floor is the
 * measure, not the Lc a palette reaches.
 */
export const BODY_TEXT_MIN_SIZE_PX: Readonly<Record<300 | 400 | 500 | 600 | 700, number>> = {
  300: 24,
  400: 18,
  500: 16,
  600: 15,
  700: 14,
}

/**
 * The smallest size, in px, at which text of `weight` reads at the body-text
 * floor. A weight between two rows is judged by the lighter row, which asks
 * for the larger size. `undefined` under 300, the lightest weight a heading
 * step may take.
 */
export function minSizeForWeight(weight: number): number | undefined {
  const row = Math.min(700, Math.floor(weight / 100) * 100)
  return BODY_TEXT_MIN_SIZE_PX[row as keyof typeof BODY_TEXT_MIN_SIZE_PX]
}

/**
 * **Delineation is measured in ΔL, not APCA.**
 *
 * An APCA border floor of `Lc 15` fails on the flagship's reference at once
 * (arithmetic in `pairings.test.ts`):
 *
 * - the reference's light `--border` (L 0.922) scores **Lc 12.9** on its own
 *   background, which would nudge our border three steps darker;
 * - on the reference's wash (L 0.97) it scores **Lc 0.0**;
 * - the reference's dark `--border` (white at 10%) scores **Lc 0.0** on every
 *   dark surface.
 *
 * APCA clips below |Lc| ≈ 8 to exactly zero, because it models text and a
 * hairline is not text. So delineation uses **ΔL in OKLCH**, which still
 * distinguishes them.
 *
 * The floor is the reference's smallest delineation rounded down: its border
 * on its wash differs by ΔL 0.048, so **0.04**. Text floors stay in APCA and
 * the WCAG ratio, so this keeps hairlines at the reference's weight without
 * affecting text. A hairline groups content and is never the only thing that
 * shows a control, so WCAG 1.4.11's 3:1 does not apply to it; a control's
 * edge is a boundary pair (`BOUNDARY_ROLES`).
 */
export const DELINEATION_MIN_DELTA_L = 0.04

/**
 * **The half-alpha focus colour's floor: twice the hairline floor, in the
 * same measure.**
 *
 * `border.focus` is a translucent line, so APCA scores it as poorly as a
 * border, and the reference's half-alpha ring scores close to zero on dark
 * surfaces. ΔL measures it, on the composite. Its floor is twice the
 * hairline's, because a focus indicator must stand out from the borders it is
 * drawn beside, not merely match them. No member draws in it; it is held
 * because a palette may pin it and a part may draw a translucent focus colour.
 */
export const FOCUS_MIN_DELTA_L = DELINEATION_MIN_DELTA_L * 2

/**
 * **The focus floor: 3:1 by the WCAG contrast ratio.**
 *
 * The focus ring is a 2px line in `border.focusSolid`, so the colour carries
 * it, and WCAG 1.4.11 asks 3:1 of a component's visual state against what is
 * next to it. APCA does not score a line, and ΔL does not track the luminance
 * a ratio measures, so the ring is held to the ratio itself, on every
 * background and every wash it is drawn on (`FOCUS_WASHES`), in both modes,
 * whichever field style (`overrides.focus.field`) draws it. A pinned focus
 * colour is held like a derived one. The layout measure
 * (`packages/engine/src/testing/measure.ts`) reports a focus mark under the
 * same 3:1 as faint, so the law and the measure agree.
 */
export const FOCUS_MIN_RATIO = NON_TEXT_MIN_RATIO

/**
 * The roles a control's edge is drawn in where the edge is the only thing that
 * shows the control: `border.field` at rest (a field, a checkbox, a radio, a
 * switch's track), `border.strong` under the pointer and on a slider's thumb,
 * and each tone's border, which an invalid field draws its edge in. WCAG 1.4.11
 * holds such an edge to 3:1 against what is next to it, so each is held to
 * `NON_TEXT_MIN_RATIO` on every background a control is drawn on.
 */
export const BOUNDARY_ROLES: readonly ColorRole[] = [
  'border.field',
  'border.strong',
  ...STATUS_TONES.map((tone): ColorRole => `${tone}.border`),
]

/**
 * The washes a focusable part may be drawn on besides the text-bearing
 * backgrounds: the accent and status washes at rest, hovered and pressed, and
 * the selected surfaces. The focus mark sits inside the part's edge, on this
 * fill, so `border.focusSolid` is held to the focus floor on each.
 */
export const FOCUS_WASHES: readonly ColorRole[] = [
  'accent.subtle',
  'accent.subtleHover',
  'accent.subtleActive',
  ...STATUS_TONES.flatMap((tone): ColorRole[] => [
    `${tone}.subtle`,
    `${tone}.subtleHover`,
    `${tone}.subtleActive`,
  ]),
  ...SELECTION_SURFACES,
]

/** Whether a pairing is measured in ΔL instead of APCA Lc. */
export function isDelineation(pairing: Pairing): boolean {
  return pairing.kind === 'delineation'
}

/** Whether a pairing is the focus ring's colour, measured by the WCAG ratio alone. */
export function isFocus(pairing: Pairing): boolean {
  return pairing.kind === 'focus'
}

/** Whether a pairing is a control's edge, measured by the WCAG ratio alone. */
export function isBoundary(pairing: Pairing): boolean {
  return pairing.kind === 'boundary'
}

/** What a pairing achieved, in every measure the law states a floor in. */
export interface PairingMeasures {
  lc: number
  deltaL: number
  ratio: number
}

/**
 * How a pairing's measure and floor are written in a report: `ΔL 0.031, floor
 * is 0.04`. A text pair is held to two floors, and a report names the one it
 * missed, or both: `Lc 62.1, floor is 60, and 3.95:1, floor is 4.5:1`. A text
 * pair that meets both is written with both.
 */
export function pairingMeasure(pairing: Pairing, achieved: PairingMeasures): string {
  if (isDelineation(pairing)) {
    return `ΔL ${achieved.deltaL.toFixed(3)}, floor is ${pairing.minDeltaL}`
  }
  const ratio = `${achieved.ratio.toFixed(2)}:1, floor is ${pairing.minRatio}:1`
  if (isFocus(pairing) || isBoundary(pairing)) return ratio
  return textMeasure(pairing, achieved, ratio)
}

function textMeasure(
  floors: { minLc: number; minRatio?: number },
  achieved: { lc: number; ratio: number },
  ratio = `${achieved.ratio.toFixed(2)}:1, floor is ${floors.minRatio}:1`,
): string {
  const lc = `Lc ${achieved.lc.toFixed(1)}, floor is ${floors.minLc}`
  if (floors.minRatio === undefined) return lc
  const lcShort = achieved.lc < floors.minLc
  const ratioShort = achieved.ratio < floors.minRatio
  if (lcShort && !ratioShort) return lc
  if (ratioShort && !lcShort) return ratio
  return `${lc}, and ${ratio}`
}

/**
 * How a gradient or glass pairing's result is written, as `pairingMeasure`
 * writes a text pair's. `where` places the result, such as `at its 'to'
 * stop`, between the value and its floor: `Lc 31.9 at its 'to' stop, floor is
 * 60`, `3.44:1 at its 'to' stop, floor is 4.5:1`, or both values and both
 * floors.
 */
export function textPairingMeasure(
  floors: { minLc: number; minRatio?: number },
  achieved: { lc: number; ratio: number },
  where?: string,
): string {
  if (where === undefined) return textMeasure(floors, achieved)
  const lc = `Lc ${achieved.lc.toFixed(1)}`
  const ratio = `${achieved.ratio.toFixed(2)}:1`
  const lcShort = achieved.lc < floors.minLc
  const ratioShort = floors.minRatio !== undefined && achieved.ratio < floors.minRatio
  if (floors.minRatio === undefined || (lcShort && !ratioShort)) {
    return `${lc} ${where}, floor is ${floors.minLc}`
  }
  if (ratioShort && !lcShort) return `${ratio} ${where}, floor is ${floors.minRatio}:1`
  return `${lc} and ${ratio} ${where}, floors are ${floors.minLc} and ${floors.minRatio}:1`
}

function delineationPairings(
  foreground: ColorRole,
  reason: string,
  minDeltaL = DELINEATION_MIN_DELTA_L,
): readonly Pairing[] {
  return TEXT_BEARING_BACKGROUNDS.map((background) => ({
    foreground,
    background,
    minLc: 0,
    minDeltaL,
    kind: 'delineation' as const,
    reason,
  }))
}

/** A text pair: its APCA floor and the WCAG floor every text pair shares. */
function text(
  foreground: ColorRole,
  background: ColorRole,
  minLc: number,
  reason: string,
): Pairing {
  return { foreground, background, minLc, minRatio: TEXT_MIN_RATIO, kind: 'text', reason }
}

function textPairings(foreground: ColorRole, minLc: number, reason: string): readonly Pairing[] {
  return TEXT_BEARING_BACKGROUNDS.map((background) => text(foreground, background, minLc, reason))
}

function boundaryPairings(
  foreground: ColorRole,
  backgrounds: readonly ColorRole[],
  reason: string,
): readonly Pairing[] {
  return backgrounds.map((background) => ({
    foreground,
    background,
    minLc: 0,
    minRatio: NON_TEXT_MIN_RATIO,
    kind: 'boundary' as const,
    reason,
  }))
}

/**
 * The surfaces highlighted code is drawn on: the code surface CodeBlock and
 * Diff draw, `bg.subtle`. A Diff's added and removed washes stop at the
 * marker cell, so its code is on the code surface too. Each kind's colour
 * (`CODE_COLORS`) is held to its text floor on each of them, in both modes.
 */
export const CODE_SURFACES: readonly ColorRole[] = ['bg.subtle']

/**
 * The floor each kind of code token is read at. A comment is supporting text,
 * as muted text is, and reads at the muted floor. Every other kind is part of
 * the code a reader reads, and reads at the secondary floor, as status text
 * and links do. Every kind is held to 4.5:1, as every text pair is.
 */
const CODE_FLOORS: Readonly<Record<CodeTokenKind, number>> = {
  comment: LC_FLOORS.mutedText,
  keyword: LC_FLOORS.secondaryText,
  string: LC_FLOORS.secondaryText,
  number: LC_FLOORS.secondaryText,
  function: LC_FLOORS.secondaryText,
  punctuation: LC_FLOORS.secondaryText,
}

const BASE_PAIRINGS: readonly Pairing[] = [
  ...textPairings('text.primary', LC_FLOORS.bodyText, 'primary body copy'),
  ...textPairings('text.secondary', LC_FLOORS.secondaryText, 'subordinate copy'),
  ...textPairings('text.muted', LC_FLOORS.mutedText, 'hints, metadata and placeholders'),
  ...textPairings('accent.text', LC_FLOORS.secondaryText, 'links and accent labels'),
  // The inline link's resting underline is a 1px line, so it takes the hairline
  // floor. That limits `TEMPERAMENT_UNDERLINE_ALPHA`: faint, never invisible.
  ...delineationPairings('accent.underline', 'the inline link’s rest underline'),

  // `[data-tone="inverse"]` switches to the opposite mode, so this pair must be
  // lawful for any inverted subtree to be.
  text('text.inverse', 'bg.inverse', LC_FLOORS.bodyText, 'inverse-tone body copy'),

  ...ACCENT_SOLID_ROLES.map((background) =>
    text('accent.contrast', background, LC_FLOORS.onSolid, 'label on a solid accent fill'),
  ),

  // The accent part of the soft-control rule below, without which the most-used
  // soft variant (Button `soft`/`accent` and its hover wash) would be unchecked.
  text(
    'accent.text',
    'accent.subtle',
    LC_FLOORS.secondaryText,
    'accent text on its own subtle surface',
  ),
  text(
    'accent.text',
    'accent.subtleHover',
    LC_FLOORS.secondaryText,
    'accent text on its hovered subtle surface',
  ),

  ...STATUS_TONES.map((tone) =>
    text(
      `${tone}.text`,
      `${tone}.subtle`,
      LC_FLOORS.secondaryText,
      `${tone} text on its own subtle surface`,
    ),
  ),

  // A soft status control keeps its text while hovered (the Button recipes).
  ...STATUS_TONES.map((tone) =>
    text(
      `${tone}.text`,
      `${tone}.subtleHover`,
      LC_FLOORS.secondaryText,
      `${tone} text on its hovered subtle surface`,
    ),
  ),

  // Labels on solid status fills in every state, as for `accent.contrast`.
  ...STATUS_TONES.flatMap((tone) =>
    statusSolidRoles(tone).map((background) =>
      text(`${tone}.contrast`, background, LC_FLOORS.onSolid, `label on a solid ${tone} fill`),
    ),
  ),

  // The pressed step, so a soft control stays legible when pressed.
  text(
    'accent.text',
    'accent.subtleActive',
    LC_FLOORS.secondaryText,
    'accent text on its pressed subtle surface',
  ),
  ...STATUS_TONES.map((tone) =>
    text(
      `${tone}.text`,
      `${tone}.subtleActive`,
      LC_FLOORS.secondaryText,
      `${tone} text on its pressed subtle surface`,
    ),
  ),

  // Status text on the page and its surfaces: a field's error, a toast's tone
  // word, a figure's change.
  ...STATUS_TONES.flatMap((tone) =>
    textPairings(`${tone}.text`, LC_FLOORS.secondaryText, `${tone} text on a surface`),
  ),

  // A toned Alert or Banner holds body copy, supporting copy and links on its
  // wash.
  ...STATUS_TONES.flatMap((tone): Pairing[] => [
    text('text.primary', `${tone}.subtle`, LC_FLOORS.bodyText, `primary copy on a ${tone} panel`),
    text(
      'text.secondary',
      `${tone}.subtle`,
      LC_FLOORS.secondaryText,
      `subordinate copy on a ${tone} panel`,
    ),
    text('accent.text', `${tone}.subtle`, LC_FLOORS.secondaryText, `a link on a ${tone} panel`),
  ]),

  // A selected row holds text people read, in both its states.
  text('selection.text', 'selection.bg', LC_FLOORS.secondaryText, 'label on a selected surface'),
  text(
    'selection.text',
    'selection.bgHover',
    LC_FLOORS.secondaryText,
    'label on a selected surface being pointed at',
  ),

  // A selected surface holds content of its own, so every text role is held on
  // it at the floor it has on a background.
  ...SELECTION_SURFACES.flatMap((background): Pairing[] => [
    text('text.primary', background, LC_FLOORS.bodyText, 'primary copy on a selected surface'),
    text(
      'text.secondary',
      background,
      LC_FLOORS.secondaryText,
      'subordinate copy on a selected surface',
    ),
    text('text.muted', background, LC_FLOORS.mutedText, 'hints and metadata on a selected surface'),
    text(
      'accent.text',
      background,
      LC_FLOORS.secondaryText,
      'links and accent labels on a selected surface',
    ),
  ]),

  ...delineationPairings('border.default', 'a border must separate from the surface it sits on'),

  ...delineationPairings(
    'selection.border',
    'a selection edge must separate from the surface it sits on',
  ),

  // The half-alpha focus colour, translucent, so it is composited before it is
  // measured.
  ...delineationPairings(
    'border.focus',
    'the softer, half-transparent focus colour must stand out from the surface it is drawn on',
    FOCUS_MIN_DELTA_L,
  ),
  // The focus ring's colour, at the focus floor. The ring is drawn inside the
  // part's edge or a little outside it, so it sits on the part's own
  // background or on the surface behind it. A field and a transparent part
  // draw on a background. A washed part draws on its wash: a soft or a hovered
  // and pressed unfilled Button, a checked choice, a control inside a toned
  // Alert, a selected row. A part with a solid fill draws the ring in its own
  // label colour, which the label laws above hold on the fill.
  ...[...TEXT_BEARING_BACKGROUNDS, ...FOCUS_WASHES].map((background): Pairing => ({
    foreground: 'border.focusSolid',
    background,
    minLc: 0,
    minRatio: FOCUS_MIN_RATIO,
    kind: 'focus',
    reason: FOCUS_WASHES.includes(background)
      ? 'the focus ring must stand out from the fill of the control it is drawn inside'
      : 'the focus ring must stand out from the surface it is drawn on',
  })),

  // A control's edge where nothing else shows the control (`BOUNDARY_ROLES`). A
  // field's edge at rest and under the pointer is drawn wherever a control may
  // be, the places the focus ring is held on. A tone's border edges a field in
  // error, which sits on the page or a surface.
  ...boundaryPairings(
    'border.field',
    [...TEXT_BEARING_BACKGROUNDS, ...FOCUS_WASHES],
    'a control’s edge must show where the control is',
  ),
  ...boundaryPairings(
    'border.strong',
    [...TEXT_BEARING_BACKGROUNDS, ...FOCUS_WASHES],
    'a control’s edge under the pointer must show where the control is',
  ),
  ...STATUS_TONES.flatMap((tone) =>
    boundaryPairings(
      `${tone}.border`,
      TEXT_BEARING_BACKGROUNDS,
      `a ${tone} edge must show where the control it marks is`,
    ),
  ),
]

/**
 * Highlighted code: each kind's colour on each surface code is drawn on
 * (`CODE_SURFACES`). A pair the table above already holds at the same floor or
 * a higher one is held once, so with today's map every pair is one the table
 * already holds; a kind mapped to another role brings its pairs here. Text of
 * no kind is `text.primary`, held at the body floor above.
 */
function codePairings(held: readonly Pairing[]): readonly Pairing[] {
  const pairs = CODE_TOKEN_KINDS.flatMap((kind) =>
    CODE_SURFACES.map((background) =>
      text(CODE_COLORS[kind], background, CODE_FLOORS[kind], `${kind} in highlighted code`),
    ),
  )
  return pairs.filter(
    (pair) =>
      !held.some(
        (other) =>
          other.kind === 'text' &&
          other.foreground === pair.foreground &&
          other.background === pair.background &&
          other.minLc >= pair.minLc,
      ),
  )
}

export const LAWFUL_PAIRINGS: readonly Pairing[] = [
  ...BASE_PAIRINGS,
  ...codePairings(BASE_PAIRINGS),
]

/**
 * The gradient half of the contrast law.
 *
 * **Text over a gradient is measured at its worst stop**, because a label that
 * fails at one end is illegible for part of its width. That is why gradients
 * are a separate catalogue (`GRADIENT_ROLES`), not colour roles the nudge
 * loop could silently adjust.
 *
 * Stops are the ends of a straight OKLCH interpolation, so for any monotonic
 * contrast measure the worst point is an end, and measuring the ends measures
 * the whole gradient.
 */
export interface GradientPairing {
  foreground: ColorRole
  background: GradientRole
  minLc: number
  /** The WCAG floor every text pair shares, `TEXT_MIN_RATIO`. */
  minRatio: number
  reason: string
}

export const LAWFUL_GRADIENT_PAIRINGS: readonly GradientPairing[] = [
  {
    foreground: 'accent.contrast',
    background: 'accent.gradient',
    minLc: LC_FLOORS.onSolid,
    minRatio: TEXT_MIN_RATIO,
    reason: 'label on a gradient brand fill — legible at both ends or at neither',
  },
  {
    foreground: 'text.primary',
    background: 'bg.wash',
    minLc: LC_FLOORS.bodyText,
    minRatio: TEXT_MIN_RATIO,
    reason: 'body copy over a page wash',
  },
  {
    foreground: 'text.secondary',
    background: 'bg.wash',
    minLc: LC_FLOORS.secondaryText,
    minRatio: TEXT_MIN_RATIO,
    reason: 'subordinate copy over a page wash',
  },
  {
    foreground: 'text.muted',
    background: 'bg.wash',
    minLc: LC_FLOORS.mutedText,
    minRatio: TEXT_MIN_RATIO,
    reason: 'hints and metadata over a page wash',
  },
]

export function gradientPairingId(pairing: GradientPairing): string {
  return `${pairing.foreground} on ${pairing.background}`
}

export interface PairingExemption {
  role: ColorRole
  reason: string
}

/**
 * Exemptions are listed, not omitted, so each is a visible decision and a
 * missing row is an oversight.
 */
export const PAIRING_EXEMPTIONS: readonly PairingExemption[] = [
  {
    role: 'text.disabled',
    reason:
      'Disabled controls are exempt from contrast minimums (WCAG 1.4.3 incidental-text ' +
      'exemption, industry standard). Legibility here would defeat the affordance: ' +
      'disabled must read as unavailable.',
  },
]

const EXEMPT: ReadonlySet<ColorRole> = new Set(PAIRING_EXEMPTIONS.map((e) => e.role))

export function isExemptFromContrast(role: ColorRole): boolean {
  return EXEMPT.has(role)
}

/** Stable identifier for a pairing, used in failure messages and gallery keys. */
export function pairingId(pairing: Pairing): string {
  return `${pairing.foreground} on ${pairing.background}`
}

/** Every pairing a given role is part of. Used by the `/tokens` swatches. */
export function pairingsInvolving(role: ColorRole): readonly Pairing[] {
  return LAWFUL_PAIRINGS.filter((p) => p.foreground === role || p.background === role)
}
