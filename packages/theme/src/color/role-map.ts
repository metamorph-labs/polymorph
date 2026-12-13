import type { Axes, ContrastTemperament, Depth } from '../axes'
import type { ColorRole, StatusTone } from '../roles'
import type { ChromaBudget } from '../seeds'
import type { Mode } from '../theme'
import { LIGHTNESS_LADDER, shiftStep, type RampStep } from './ramp'

/**
 * Role -> (ramp, step). This table is the system's colour design: a changed row
 * changes every screen. Nothing downstream may choose a step.
 */

export const RAMP_NAMES = [
  'neutral',
  /** Neutral with a stronger accent tint. Used only by `tinted` themes. */
  'tinted',
  'accent',
  /**
   * The gradient partner, at `gradientHue` if seeded, else `accentHue`. The
   * ramp always exists, and without a partner hue the two stops are identical.
   */
  'gradient',
  'danger',
  'warning',
  'success',
  'info',
] as const
export type RampName = (typeof RAMP_NAMES)[number]

/**
 * `ladder` pins a role to one mode's lightness ladder regardless of the mode
 * being resolved. Only the solid brand fills use it (see `SOLID_LADDER`).
 */
export interface StepRef {
  ramp: RampName
  step: RampStep
  ladder?: Mode
}

export type RoleSource =
  | ({ kind: 'step'; alpha?: number } & StepRef)
  /**
   * The ramp's colour at a lightness between two of its steps: its hue, and
   * the chroma its curve has there. Only the washes use it, because their
   * lightness is derived from the surfaces they are drawn on
   * (`washLightness`), not read from the ladder.
   *
   * `past` names those surfaces and `level` the wash's state, so a wash is
   * placed again where the palette pins one of them (`seedRoles`).
   */
  | { kind: 'at'; ramp: RampName; lightness: number; past: readonly ColorRole[]; level: FillLevel }
  /** Picks the candidate most legible on `against`. A derived decision. */
  | { kind: 'bestOn'; against: ColorRole; candidates: readonly StepRef[] }
  /**
   * The first lawful colour from two lists of candidates, a derived decision
   * as `bestOn` is. `both` are pinned to one ladder, so each is one colour in
   * either mode: the first that passes every pairing the role is held to in
   * both modes is taken, and the role is one colour, as the solid fills are.
   * Where none does, the first of `either` that passes in this mode. When
   * nothing passes, the last of `either`, which the contrast law then nudges
   * or refuses.
   */
  | { kind: 'firstLawful'; both: readonly StepRef[]; either: readonly StepRef[] }

export type RoleMap = Record<ColorRole, RoleSource>

/**
 * Solid brand fills are the same in both modes. This is a design law.
 *
 * APCA has a dead zone around L 0.68-0.76 where neither black nor white
 * reaches Lc 60. The dark ladder's steps 9-11 (0.68 / 0.76 / 0.84) cross it,
 * so no single label colour is legible across rest, hover and active. The
 * light ladder's 9-11 (0.62 / 0.588 / 0.556) are well on the white-label side.
 *
 * So the accent and status fills come from the light ladder in both modes, and
 * only their surroundings change per mode. (Radix does the same: its step 9 is
 * the same hue in both scales.)
 *
 * The one exception is the ink budget: `chromaBudget: 'none'` has no hue to
 * pin, so its accent fills invert (see `INK_FILL` below).
 */
export const SOLID_LADDER: Mode = 'light'

/** A fill's or a wash's state: at rest, under the pointer, pressed. */
export type FillLevel = 'rest' | 'hover' | 'active'

/**
 * The ink budget's accent fills: **the only exception to `SOLID_LADDER`.**
 *
 * `chromaBudget: 'none'` has no hue, so the accent family comes from the
 * neutral ramp. A neutral fill is ink, a foreground colour, so it inverts with
 * the mode. Pinning suits a hue but not ink: a black button on a black page is
 * invisible. Only this budget is affected, and nothing else reads this table.
 *
 * The fill for each mode comes from the other mode's existing ladder steps,
 * because a light theme's text colour is a dark theme's background. Light uses
 * the dark ladder's 3/2/1 (L 0.205 / 0.175 / 0.145), dark uses the light
 * ladder's 6/7/8 (L 0.922 / 0.88 / 0.83).
 *
 * The dark rest step is 6 because the reference's light `--border` and dark
 * `--primary` are both `oklch(0.922 0 0)`. One step serves both, so the ink
 * fill and the borders match the reference together or not at all.
 *
 * In both modes the fill darkens when pressed, like the hued ladder's
 * 9 → 10 → 11. The inversion changes where a fill starts, not its direction.
 */
const INK_FILL: Record<Mode, { ladder: Mode } & Record<FillLevel, RampStep>> = {
  light: { ladder: 'dark', rest: 3, hover: 2, active: 1 },
  dark: { ladder: 'light', rest: 6, hover: 7, active: 8 },
}

/** A hued accent fill uses the pinned solid steps: rest, hover, pressed. */
const ACCENT_SOLID_STEPS: Record<FillLevel, RampStep> = { rest: 9, hover: 10, active: 11 }

/**
 * The two colours a label on an ink fill may use: paper (light) and ink
 * (dark). `accent.contrast` stays a derived choice (`bestOn`), so the switch
 * from paper in light mode to ink in dark mode follows from legibility instead
 * of being stated in a second table that could disagree.
 *
 * **Both poles are the dark ladder's ends.** The ink pole is the light-mode
 * fill's step. The paper pole is the dark ladder's text end, L 0.985, not the
 * light ladder's white step 1, so a label does not look like a hole through
 * the fill. The reference agrees: `--primary-foreground` is 0.985 and
 * `--background` is 1.
 */
const INK_POLES: readonly StepRef[] = [
  { ramp: 'neutral', step: 12, ladder: 'dark' },
  { ramp: 'neutral', step: 3, ladder: 'dark' },
]

interface TemperamentTuning {
  /** Extra distance between the page and the surfaces sitting on it. */
  bgSpread: number
  borderShift: number
}

/**
 * The text steps, the same in every temperament.
 *
 * Every text role a person reads clears both APCA and WCAG's 4.5:1 on every
 * surface it is drawn on (`docs/theming.md`). Muted text at step 10 is the
 * lightest step that clears 4.5:1 on the deepest light surface it is held on,
 * an achromatic system's selected surface at step 6, so no temperament can
 * take a lighter step for its supporting text. Primary text stays at step 12:
 * at step 11 the law would have to nudge it a whole ladder step, more than the
 * nudge budget, so resolution would throw.
 */
const TEXT_STEPS = { primary: 12, secondary: 11, muted: 10 } as const satisfies Record<
  string,
  RampStep
>

/**
 * Softness and starkness go in the surfaces and the borders: a soft system has
 * fainter hairlines, a stark one stronger hairlines and a page that sits below
 * its panels. The text steps are shared (`TEXT_STEPS`).
 * TUNED-IN
 */
const TEMPERAMENT_TUNING: Record<ContrastTemperament, TemperamentTuning> = {
  soft: { bgSpread: 0, borderShift: -1 },
  standard: { bgSpread: 0, borderShift: 0 },
  stark: { bgSpread: 1, borderShift: 1 },
}

/**
 * Flat strengthens its borders, its only separation, and so does outlined,
 * whose heavy outline is its first separation. `borders` does not: a
 * hairline-first system needs more borders, not stronger ones, and the
 * reference draws its many borders faintly. Otherwise temperament sets border
 * strength, which gives terminal its stark edges while plain stays quiet.
 */
const DEPTH_BORDER_SHIFT: Record<Depth, number> = {
  flat: 1,
  borders: 0,
  outlined: 1,
  elevated: 0,
  glass: 0,
}

/**
 * The opacity of `border.focus`, the half-alpha focus role, exported because
 * the law suite reads it.
 */
export const FOCUS_RING_ALPHA = 0.5

/**
 * The inline link's resting underline strength, by temperament. The underline
 * is the non-colour signal accessibility requires in running text, and the law
 * forbids removing it. Full strength is only the browser default, so at rest
 * it uses the link colour at this strength and goes to full on hover, like the
 * thickness. Soft is faint. Standard is half, as with `FOCUS_RING_ALPHA`: a
 * visible line that does not compete with the text. Stark does not soften it.
 */
export const TEMPERAMENT_UNDERLINE_ALPHA: Record<ContrastTemperament, number> = {
  soft: 0.4,
  standard: 0.5,
  stark: 1,
}

/**
 * The scrim's strength by mode, before the depth boost. The scrim law in
 * `laws.test.ts` holds what the result must do in every pairing: it never
 * lightens the page, the page's body text behind it falls below the
 * secondary-text floor, and the panel stays as far from the scrimmed page as
 * from the page.
 */
const SCRIM_ALPHA: Record<Mode, number> = { light: 0.4, dark: 0.6 }

/**
 * The darkest end of the neutral ramp: step 12 in light and step **1** in dark,
 * because the dark ladder runs the other way.
 *
 * Step 12 in both modes would give dark themes a near-white scrim at 0.6 that
 * brightens the page behind a dialog. `bg.inverse` does use step 12 in both
 * modes, because an inverse surface should flip with the mode and a scrim
 * should not.
 */
const SCRIM_STEP: Record<Mode, RampStep> = { light: 12, dark: 1 }

/**
 * A flat theme has no elevation cue behind a dialog, so its scrim is stronger.
 * An outlined dialog's ink shadow is black, which does not show on a dark page,
 * so outlined takes the borders' boost.
 */
const DEPTH_SCRIM_BOOST: Record<Depth, number> = {
  flat: 0.1,
  borders: 0.05,
  outlined: 0.05,
  elevated: 0,
  glass: 0,
}

/**
 * Glow strength by depth. Without shadows a halo is flat's only separation
 * cue, so flat glows strongest. `elevated` already has shadow, so its halo
 * only adds colour.
 */
// Glass matches elevated, because material and shadow provide the separation.
// Outlined matches borders, because a line provides it.
const GLOW_ALPHA: Record<Depth, number> = {
  flat: 0.28,
  borders: 0.22,
  outlined: 0.22,
  elevated: 0.16,
  glass: 0.16,
}

interface BackgroundSteps {
  app: RampStep
  subtle: RampStep
  surface: RampStep
  raised: RampStep
  overlay: RampStep
}

/**
 * Light: surfaces are lightest and shadow shows elevation, so the three surface
 * levels share step 1 and spread moves the page down. Dark: elevation is
 * lightness (`docs/theming.md`), so each level is one step higher, and
 * `bg.subtle` is above `bg.app`. Separate derivation, not inversion.
 */
/**
 * **The light page is white**, not a half-step below the card. The depth axis
 * separates panels: `borders` draws the reference's edge, `elevated` casts a
 * shadow, `flat` moves its borders up a step. `app` and `surface` share step 1,
 * and a stark temperament's `bgSpread` moves the page down to make panels stand
 * out.
 */
const BG_BASE: Record<Mode, BackgroundSteps> = {
  light: { app: 1, subtle: 3, surface: 1, raised: 1, overlay: 1 },
  dark: { app: 1, subtle: 2, surface: 3, raised: 4, overlay: 5 },
}

interface BorderSteps {
  subtle: RampStep
  default: RampStep
  strong: RampStep
}

/**
 * Dark borders are a step higher than light ones. The dark ladder's lower end
 * is compressed, so a step-7 border fails the Lc 15 floor against
 * `bg.overlay`, and the nudge would push `border.default` past `border.strong`.
 * Placing them correctly avoids the repair.
 */
/**
 * The reference's borders are faint lines that group content. Mid-grey dark
 * borders would be the most prominent thing on screen. Temperament moves the
 * whole zone (stark +1 keeps terminal's edges). Depth moves it only for flat
 * (see DEPTH_BORDER_SHIFT).
 */
const BORDER_BASE: Record<Mode, BorderSteps> = {
  // Step 6 is the reference's `--border`, L 0.922, at the default position with
  // no shift. An Lc 15 floor would nudge it three steps darker. The floor is in
  // ΔL instead (`DELINEATION_MIN_DELTA_L`), and 0.922 passes.
  light: { subtle: 5, default: 6, strong: 7 },
  /**
   * In dark mode only the selection edge uses these steps. Neutral borders are
   * off the ladder (see `DARK_BORDER_ALPHA`), and a tone's edge is its step 9.
   */
  dark: { subtle: 5, default: 7, strong: 8 },
}

/**
 * **Dark borders are white with alpha, not a grey.**
 *
 * On the neutral ladder the Lc 15 floor would push dark borders to step 7
 * (L 0.40), three steps heavier than the reference. The reference draws
 * **white at low alpha** (`--border: oklch(1 0 0 / 10%)`, `--input: … / 15%`).
 * So the role resolves to the top of the **light** ladder at an alpha and
 * composites over its surface. That is why the contrast code composites
 * before measuring: measured as opaque, a 10% white hairline is white.
 *
 * The alpha ladder is indexed like the step ladder, so `borderShift` still
 * moves the whole zone with the same arithmetic.
 *
 * Light borders stay opaque steps. Dark borders are white at an alpha, because
 * on a light page a border is a darker colour and in dark mode it is light
 * showing through. Modes are derived separately, not inverted (see `BG_BASE`).
 */
const DARK_BORDER_ALPHA: readonly number[] = [0.04, 0.06, 0.1, 0.15, 0.22]

/** A hairline's level. `border.strong` is a control's edge, not a hairline (`EDGE_STEPS`). */
type HairlineLevel = 'subtle' | 'default'

/** Where each hairline starts on the alpha ladder: the reference's 6% / 10%. */
const DARK_BORDER_ALPHA_BASE: Record<HairlineLevel, number> = {
  subtle: 1,
  default: 2,
}

/** The colour of a dark border: the light ladder's step 1, at an alpha. */
const DARK_BORDER_SOURCE: StepRef = { ramp: 'neutral', step: 1, ladder: 'light' }

/**
 * **A control's edge, held to 3:1.**
 *
 * `border.field` is the edge of a field, a checkbox, a radio and a switch's
 * track at rest, and `border.strong` the same edge under the pointer and a
 * slider thumb's edge. Where the edge is the only thing that shows the
 * control, WCAG 1.4.11 holds it to 3:1 against what is next to it
 * (`BOUNDARY_ROLES`, `NON_TEXT_MIN_RATIO` in `pairings.ts`), on every surface
 * and wash a control is drawn on.
 *
 * Light mode draws both on the neutral ladder, as its hairlines are: the field
 * edge at step 9 (L 0.55), 3.9:1 on the deepest light surface a control sits
 * on (an achromatic selected surface, L 0.922), and the pointer's edge at step
 * 11, a step darker. The ladder has no step between its hairlines (L 0.83 and
 * lighter) and step 9; 3:1 needs about L 0.61 there.
 *
 * Dark mode draws the field edge in the dark borders' white at an alpha
 * (`DARK_FIELD_ALPHA`), because the dark ladder has no step between L 0.5,
 * under 3:1 on a raised dark surface, and L 0.68, which the pointer's edge
 * takes. A translucent edge composites over whatever it sits on, so one alpha
 * gives nearly one ratio on every surface. The alpha is the least that clears
 * 3:1 on every surface and wash of the shipped pairings (0.43, on a stark
 * system's pressed accent wash at the high chroma budget) with a margin of
 * 0.005.
 *
 * These edges are much stronger than the reference's `--input`, which is its
 * `--border` (L 0.922, 1.26:1 on white) in light mode and white at 15% in dark.
 */
const DARK_FIELD_ALPHA = 0.435

/** The neutral steps of a control's edge, at rest and under the pointer, per mode. */
const EDGE_STEPS: Record<Mode, { field?: RampStep; strong: RampStep }> = {
  light: { field: 9, strong: 11 },
  dark: { strong: 9 },
}

function darkBorderAlpha(level: HairlineLevel, shift: number): number {
  const index = clamp(
    DARK_BORDER_ALPHA_BASE[level] + Math.round(shift),
    0,
    DARK_BORDER_ALPHA.length - 1,
  )
  return DARK_BORDER_ALPHA[index] ?? 0.1
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

/**
 * How many steps past the mode's deepest background an achromatic system's
 * selected surface sits (see `selection.surface`).
 *
 * The light ladder's first five steps are 0.015 apart in lightness. One step
 * past the hover fill is a second pale grey that a reader cannot tell from the
 * hover fill beside it, so light takes two. The dark ladder's steps are 0.03
 * or more apart, and one is enough.
 */
const INK_SELECTED_SHIFT: Record<Mode, number> = { light: 2, dark: 1 }

/**
 * The deepest light step an achromatic system's selected surface may take. The
 * wash bears text in every role, and muted text at `TEXT_STEPS.muted` clears
 * 4.5:1 on step 6 and on nothing deeper.
 */
const INK_SELECTED_DEEPEST: RampStep = 6

/**
 * The step of an achromatic system's selected surface.
 *
 * In light mode it goes no deeper than `INK_SELECTED_DEEPEST`. It is always at
 * least one step past the deepest background, so where the bound and the
 * deepest background meet, it is one ladder step from the hover fill.
 */
function inkSelectedStep(mode: Mode, deepest: RampStep): RampStep {
  const wanted = shiftStep(deepest, INK_SELECTED_SHIFT[mode])
  if (mode === 'dark') return wanted
  const bounded = Math.min(wanted, INK_SELECTED_DEEPEST) as RampStep
  return Math.max(bounded, shiftStep(deepest, 1)) as RampStep
}

/**
 * The least lightness difference, in OKLCH, between an achromatic system's
 * selected surface and each background. Exported because the law suite reads
 * it.
 *
 * One step of the light ladder, 0.015, is under the floor, and two are over
 * it. The law therefore fails a selected surface one step from the hover fill.
 */
export const INK_SELECTED_MIN_DELTA_L = 0.025

/**
 * The backgrounds a wash is drawn on: the page and the three surfaces. A
 * soft Badge, an Avatar's initials, an Alert or a selected row can sit on any
 * of them. `bg.subtle` is not one of them: in light mode it is the colour of
 * the neutral wash, `neutral.subtle`, at the wash's own lightness
 * (`washLightness`), and in dark mode it lies below `bg.surface`, so a wash
 * that clears the surfaces clears it too.
 */
export const WASH_SURFACES = [
  'bg.app',
  'bg.surface',
  'bg.raised',
  'bg.overlay',
] as const satisfies readonly ColorRole[]

/** The backgrounds a selected fill stands past: a wash's, and `bg.subtle`, which a rail is drawn in. */
const SELECTION_WASH_SURFACES: readonly ColorRole[] = [...WASH_SURFACES, 'bg.subtle']

/**
 * **A wash is a mark on its surface, so it stands past every surface it is
 * drawn on, towards the mode's text: darker in light mode, lighter in dark
 * mode.**
 *
 * A wash at a fixed ladder step cannot do this. In dark mode the surfaces rise
 * with elevation through steps 1 to 5 (6 under a stark temperament), so a
 * wash at step 3 has the card's lightness and is darker than a raised or
 * overlay surface, and an Avatar's initials or a soft Badge reads as a hole in
 * the card. A mark drawn lighter than its surface in dark mode reads as on it,
 * as a mark drawn darker does in light mode. So a wash's lightness is derived
 * from the surfaces' (`washLightness`), and its hue and chroma are its ramp's
 * at that lightness.
 *
 * The floor is the least lightness difference at which a reader tells a fill
 * from the surface under it, the floor an achromatic selected surface is
 * already held to (`INK_SELECTED_MIN_DELTA_L`): one light step, 0.015, is
 * under it and two are over it. The law suite holds every wash to it on every
 * surface in `WASH_SURFACES`, in both modes.
 */
export const WASH_MIN_DELTA_L = INK_SELECTED_MIN_DELTA_L

/**
 * How far a resting wash stands from the deepest surface (light) or the
 * lightest one (dark): two steps of the light ladder at its surface end, the
 * reference's wash on its page (L 0.97 on 1). A light system with a white page
 * draws its wash at step 3's lightness. The 0.005 over `WASH_MIN_DELTA_L`
 * absorbs the rounding of the emitted channels.
 */
const WASH_LIFT = 0.03

/**
 * The lightness between a wash's states, rest to hover to pressed: the light
 * ladder's step between its washes (0.97, 0.955, 0.94), in both modes. It
 * puts a stark system's dark pressed wash at L 0.39, where accent text clears
 * Lc 60 by little more than 1 and a field's edge clears 3:1 with
 * `DARK_FIELD_ALPHA`'s margin; a larger step would take both under.
 */
const WASH_STATE_STEP = 0.015

const WASH_LEVELS: readonly FillLevel[] = ['rest', 'hover', 'active']

/**
 * A wash's lightness in one state, from the lightnesses of the backgrounds it
 * is drawn on (`WASH_SURFACES`): `WASH_LIFT` past the deepest of them in light
 * mode and past the lightest in dark mode, and `WASH_STATE_STEP` further for
 * each state after rest. Rounded to three places, as the ladders are written.
 */
export function washLightness(mode: Mode, surfaces: readonly number[], level: FillLevel): number {
  const distance = WASH_LIFT + WASH_STATE_STEP * WASH_LEVELS.indexOf(level)
  const lightness =
    mode === 'light' ? Math.min(...surfaces) - distance : Math.max(...surfaces) + distance
  return Math.round(lightness * 1000) / 1000
}

function backgroundSteps(mode: Mode, spread: number, tinted: boolean): BackgroundSteps {
  const base = BG_BASE[mode]
  if (mode === 'light') {
    // sRGB has almost no chroma at L 0.99, so a tint at step 1 clamps to white.
    // Tinted light surfaces start one step down, where the tint survives.
    const tint = tinted ? 1 : 0
    return {
      app: shiftStep(base.app, spread + tint),
      subtle: shiftStep(base.subtle, spread + tint),
      surface: shiftStep(base.surface, tint),
      raised: shiftStep(base.raised, tint),
      overlay: shiftStep(base.overlay, tint),
    }
  }
  return {
    ...base,
    raised: shiftStep(base.raised, spread),
    overlay: shiftStep(base.overlay, spread),
  }
}

export function buildRoleMap(axes: Axes, mode: Mode, chromaBudget: ChromaBudget): RoleMap {
  const tuning = TEMPERAMENT_TUNING[axes.contrastTemperament]

  // Under `none` the accent family is ink from the neutral ramp, so the table
  // needs the budget too, not only the ramps.
  const isInk = chromaBudget === 'none'
  const inkFill = INK_FILL[mode]

  // `quiet` uses the accent only on interactive parts. `tinted` also tints
  // surfaces at low chroma.
  const isTinted = axes.colorStrategy === 'tinted'
  const surfaceRamp: RampName = isTinted ? 'tinted' : 'neutral'

  const bg = backgroundSteps(mode, tuning.bgSpread, isTinted)
  /** An achromatic system's selected surface (see `selection.surface` below). */
  const inkSurface: RoleSource = {
    kind: 'step',
    ramp: surfaceRamp,
    step: inkSelectedStep(
      mode,
      Math.max(bg.app, bg.subtle, bg.surface, bg.raised, bg.overlay) as RampStep,
    ),
  }
  /**
   * -1..1 in both modes. The dark alpha ladder's faintest step (4%) is still
   * visible, so soft can thin its edges in dark mode too.
   */
  const borderShift = clamp(tuning.borderShift + DEPTH_BORDER_SHIFT[axes.depth], -1, 1)
  const borderBase = BORDER_BASE[mode]

  const neutral = (step: RampStep): RoleSource => ({ kind: 'step', ramp: 'neutral', step })
  const accent = (step: RampStep): RoleSource => ({ kind: 'step', ramp: 'accent', step })
  /**
   * Neutral borders: a ladder step in light, white at an alpha in dark (see
   * `DARK_BORDER_ALPHA`).
   */
  const border = (level: HairlineLevel): RoleSource =>
    mode === 'dark'
      ? { kind: 'step', ...DARK_BORDER_SOURCE, alpha: darkBorderAlpha(level, borderShift) }
      : { kind: 'step', ramp: 'neutral', step: shiftStep(borderBase[level], borderShift) }
  /** A control's edge at rest, held to 3:1 (see `EDGE_STEPS`). */
  const fieldStep = EDGE_STEPS[mode].field
  const fieldEdge: RoleSource =
    fieldStep === undefined
      ? { kind: 'step', ...DARK_BORDER_SOURCE, alpha: DARK_FIELD_ALPHA }
      : neutral(fieldStep)

  /** Saturated fills: same colour in both modes (see `SOLID_LADDER`). */
  const solid = (ramp: RampName, step: RampStep): RoleSource => ({
    kind: 'step',
    ramp,
    step,
    ladder: SOLID_LADDER,
  })

  /**
   * The accent's fills, the only family the budget can remove hue from. With a
   * hue this is `solid`. Under `none` it is ink from the neutral ramp, which
   * inverts with the mode (see `INK_FILL`). Status fills always use `solid`:
   * their chroma floor at `low` guarantees a hue to pin.
   */
  const accentSolid = (level: FillLevel): RoleSource =>
    isInk
      ? { kind: 'step', ramp: 'neutral', step: inkFill[level], ladder: inkFill.ladder }
      : solid('accent', ACCENT_SOLID_STEPS[level])

  /** The pole most legible on an accent fill: paper or ink. */
  const accentContrast = (against: ColorRole): RoleSource => ({
    kind: 'bestOn',
    against,
    candidates: isInk
      ? INK_POLES
      : [
          { ramp: 'neutral', step: 1, ladder: SOLID_LADDER },
          { ramp: 'neutral', step: 12, ladder: SOLID_LADDER },
        ],
  })

  const status = (tone: StatusTone, step: RampStep): RoleSource => ({
    kind: 'step',
    ramp: tone,
    step,
  })
  /**
   * A wash: the ramp's colour at the lightness that stands it past every
   * surface it is drawn on (`washLightness`).
   */
  const washSurfaces = [bg.app, bg.surface, bg.raised, bg.overlay].map(
    (step) => LIGHTNESS_LADDER[mode][step - 1] ?? 0,
  )
  const wash = (ramp: RampName, level: FillLevel): RoleSource => ({
    kind: 'at',
    ramp,
    lightness: washLightness(mode, washSurfaces, level),
    past: WASH_SURFACES,
    level,
  })
  /**
   * A selected fill: the accent wash, past `bg.subtle` as well. A navigation
   * rail is `bg.subtle`, and its current item is a selected fill, which a wash
   * at `bg.subtle`'s own lightness marks by hue alone, and by nothing where the
   * accent has little chroma. In dark mode `bg.subtle` lies under the other
   * surfaces, so this is the wash.
   */
  const selectionSurfaces = [...washSurfaces, LIGHTNESS_LADDER[mode][bg.subtle - 1] ?? 0]
  const selectionWash = (level: FillLevel): RoleSource => ({
    kind: 'at',
    ramp: 'accent',
    lightness: washLightness(mode, selectionSurfaces, level),
    past: SELECTION_WASH_SURFACES,
    level,
  })
  /**
   * Glow: the solid fill at low alpha, so a halo matches its element. Pinned to
   * `SOLID_LADDER` like the fills, because a halo that changed with the mode
   * would look like a different signal.
   */
  const glow = (ramp: RampName, alpha = GLOW_ALPHA[axes.depth]): RoleSource => ({
    kind: 'step',
    ramp,
    step: 9,
    ladder: SOLID_LADDER,
    alpha,
  })
  /**
   * A status edge is a step at its own hue in both modes. The alpha form is for
   * neutral edges. A danger border is a signal and would look grey as white
   * alpha. It is step 9 of the mode's own ladder, the solid fill's step,
   * because an invalid field draws its edge in it and the edge is held to 3:1
   * (`BOUNDARY_ROLES`): the border steps 6 to 8 are hairlines, under 2:1 on
   * the page in either mode.
   */
  const statusBorder = (tone: StatusTone): RoleSource => ({
    kind: 'step',
    ramp: tone,
    step: 9,
  })
  /** Mirrors `accent.contrast`: the pole most legible on the tone's fill. */
  const statusContrast = (tone: StatusTone): RoleSource => ({
    kind: 'bestOn',
    against: `${tone}.solid`,
    candidates: [
      { ramp: 'neutral', step: 1, ladder: SOLID_LADDER },
      { ramp: 'neutral', step: 12, ladder: SOLID_LADDER },
    ],
  })

  return {
    'bg.app': neutral(bg.app),
    'bg.subtle': { kind: 'step', ramp: surfaceRamp, step: bg.subtle },
    'bg.surface': { kind: 'step', ramp: surfaceRamp, step: bg.surface },
    'bg.raised': { kind: 'step', ramp: surfaceRamp, step: bg.raised },
    'bg.overlay': { kind: 'step', ramp: surfaceRamp, step: bg.overlay },
    'bg.scrim': {
      kind: 'step',
      ramp: 'neutral',
      step: SCRIM_STEP[mode],
      alpha: clamp(SCRIM_ALPHA[mode] + DEPTH_SCRIM_BOOST[axes.depth], 0, 1),
    },
    'bg.inverse': neutral(12),

    'accent.bg': accentSolid('rest'),
    'accent.bgHover': accentSolid('hover'),
    'accent.bgActive': accentSolid('active'),
    // No branch needed: under `none` the accent ramp is the neutral ramp
    // (`generateRamps`), so these resolve to a neutral wash.
    'accent.subtle': wash('accent', 'rest'),
    'accent.subtleHover': wash('accent', 'hover'),
    'accent.subtleActive': wash('accent', 'active'),
    // An achromatic system has no link colour, so accent text is primary text.
    'accent.text': isInk ? neutral(TEXT_STEPS.primary) : accent(11),
    /**
     * The resting underline: `accent.text` at the temperament's strength (see
     * `TEMPERAMENT_UNDERLINE_ALPHA`). A colour role, so it is derived once and
     * the delineation law can check it on every pairing.
     */
    'accent.underline': isInk
      ? {
          kind: 'step',
          ramp: 'neutral',
          step: TEXT_STEPS.primary,
          alpha: TEMPERAMENT_UNDERLINE_ALPHA[axes.contrastTemperament],
        }
      : {
          kind: 'step',
          ramp: 'accent',
          step: 11,
          alpha: TEMPERAMENT_UNDERLINE_ALPHA[axes.contrastTemperament],
        },
    'accent.contrast': accentContrast('accent.bg'),
    /**
     * No halo under `none`. The role resolves to transparent, so
     * `box-shadow: 0 0 0 4px var(--pm-accent-glow)` draws nothing, not a grey
     * smudge, and no recipe branches on the budget. The focus ring is
     * `border.focus` and is not affected.
     */
    'accent.glow': glow('accent', isInk ? 0 : GLOW_ALPHA[axes.depth]),

    // The neutral wash: the surfaces' own ramp at the resting wash's
    // lightness. In light mode that is `bg.subtle`'s step, so the two are one
    // colour. In dark mode it stands past every surface, where `bg.subtle`
    // lies below the card.
    'neutral.subtle': wash(surfaceRamp, 'rest'),

    'text.primary': neutral(TEXT_STEPS.primary),
    'text.secondary': neutral(TEXT_STEPS.secondary),
    'text.muted': neutral(TEXT_STEPS.muted),
    // Exempt from the contrast law, because disabled must look unavailable.
    'text.disabled': neutral(8),
    'text.inverse': neutral(1),

    'border.subtle': border('subtle'),
    'border.default': border('default'),
    /**
     * The interactive edge under the pointer, and the edge of a part that moves
     * a value, such as a slider's thumb. Held to 3:1 like `border.field` and
     * stronger than it (see `EDGE_STEPS`).
     */
    'border.strong': neutral(EDGE_STEPS[mode].strong),
    /**
     * The interactive edge: the reference's `--input`. Field recipes (Input
     * through Checkbox) and the outline Button use it, and the edge is often
     * the only thing that shows where the control is, so it is held to 3:1
     * (see `EDGE_STEPS`). Cards, separators and toasts stay on
     * `border.default`, a hairline that groups content.
     */
    'border.field': fieldEdge,
    /**
     * The focus colour at half alpha: the reference's half-alpha ring.
     *
     * Nothing in the vocabulary draws in it: the focus ring is a solid line in
     * `border.focusSolid`. The role stays a token and a pin, held to its own
     * floor (`FOCUS_MIN_DELTA_L`), for a palette that pins the pair and for a
     * part an application draws in a translucent focus colour. It is the
     * accent's solid at half alpha, the ink fill in an ink system, as the
     * solid ring is.
     */
    'border.focus': isInk
      ? {
          kind: 'step',
          ramp: 'neutral',
          step: inkFill.rest,
          ladder: inkFill.ladder,
          alpha: FOCUS_RING_ALPHA,
        }
      : { kind: 'step', ramp: 'accent', step: 9, ladder: SOLID_LADDER, alpha: FOCUS_RING_ALPHA },
    /**
     * The focus ring's colour, at full strength. The shared convention draws
     * the ring in it at `focus.width` (`design/components/README.md`, the focus
     * ring), so the colour carries the line, and the contrast law holds it to
     * 3:1 by the WCAG ratio on every background and wash it is drawn on
     * (`FOCUS_MIN_RATIO`). A hued system starts at the accent's solid, step 9
     * on the solid ladder, and moves along that ladder, steps 10 to 12, to the
     * first step that passes in both modes, so the ring is one colour in
     * either mode, as the fills beside it are. Where no step does, each mode
     * moves from step 9 along its own ladder, which darkens in light mode and
     * lightens in dark mode, away from the backgrounds. At the solid's L 0.55
     * that is every shipped hued pairing: the solid is under 3:1 on the raised
     * dark surfaces and washes, so dark mode takes a lighter step. An ink system draws the ring in its ink fill,
     * which inverts with the mode (`INK_FILL`): it is darker than every
     * control edge in light mode and lighter than every one in dark mode, so a
     * focused field's edge changes colour as well as thickness. A filled part
     * draws the ring in its own label colour instead, which the label laws
     * hold on its fill.
     */
    'border.focusSolid': isInk
      ? accentSolid('rest')
      : {
          kind: 'firstLawful',
          both: ([9, 10, 11, 12] as const).map((step) => ({
            ramp: 'accent' as const,
            step,
            ladder: SOLID_LADDER,
          })),
          either: [
            { ramp: 'accent', step: 9, ladder: SOLID_LADDER },
            { ramp: 'accent', step: 10 },
            { ramp: 'accent', step: 11 },
            { ramp: 'accent', step: 12 },
          ],
        },

    // Each status family has the accent family's shape at its own hue: pinned
    // solid fills at steps 9 -> 10 -> 11, three washes past the surfaces
    // (`wash`), step-11 text, a border at its step 9 and a contrast pole
    // chosen for legibility.
    'danger.solid': solid('danger', 9),
    'danger.solidHover': solid('danger', 10),
    'danger.solidActive': solid('danger', 11),
    'danger.subtle': wash('danger', 'rest'),
    'danger.subtleHover': wash('danger', 'hover'),
    'danger.subtleActive': wash('danger', 'active'),
    'danger.text': status('danger', 11),
    'danger.border': statusBorder('danger'),
    'danger.contrast': statusContrast('danger'),
    'danger.glow': glow('danger'),
    'warning.solid': solid('warning', 9),
    'warning.solidHover': solid('warning', 10),
    'warning.solidActive': solid('warning', 11),
    'warning.subtle': wash('warning', 'rest'),
    'warning.subtleHover': wash('warning', 'hover'),
    'warning.subtleActive': wash('warning', 'active'),
    'warning.text': status('warning', 11),
    'warning.border': statusBorder('warning'),
    'warning.contrast': statusContrast('warning'),
    'warning.glow': glow('warning'),
    'success.solid': solid('success', 9),
    'success.solidHover': solid('success', 10),
    'success.solidActive': solid('success', 11),
    'success.subtle': wash('success', 'rest'),
    'success.subtleHover': wash('success', 'hover'),
    'success.subtleActive': wash('success', 'active'),
    'success.text': status('success', 11),
    'success.border': statusBorder('success'),
    'success.contrast': statusContrast('success'),
    'success.glow': glow('success'),
    'info.solid': solid('info', 9),
    'info.solidHover': solid('info', 10),
    'info.solidActive': solid('info', 11),
    'info.subtle': wash('info', 'rest'),
    'info.subtleHover': wash('info', 'hover'),
    'info.subtleActive': wash('info', 'active'),
    'info.text': status('info', 11),
    'info.border': statusBorder('info'),
    'info.contrast': statusContrast('info'),
    'info.glow': glow('info'),

    // Selection is the accent wash one step past `bg.subtle`, the hover fill
    // and the surface a navigation rail is drawn in, with its own text and
    // border (`selectionWash`). A selected row and a hovered row then differ in
    // lightness as well as hue, and a rail's current item stands apart from the
    // rail.
    //
    // Under `none` a wash has no hue to carry the state. An achromatic system
    // selects with its ink fill instead, and the label inverts with it, like
    // `accent.contrast`.
    'selection.bg': isInk ? accentSolid('rest') : selectionWash('rest'),
    'selection.bgHover': isInk ? accentSolid('hover') : selectionWash('hover'),
    'selection.text': isInk ? accentContrast('selection.bg') : accent(11),
    // The border ladder at the accent hue, strong position. A selected row's
    // edge acts like a status edge, and the default position barely reaches the
    // Lc 15 floor over `bg.overlay` in dark mode. It is the one border allowed a
    // step above the neutral borders.
    'selection.border': {
      kind: 'step',
      ramp: 'accent',
      step: shiftStep(borderBase.strong, borderShift),
    },
    // A selected surface that holds content of its own. With a hue it is the
    // selection wash, which every text role can be read on.
    //
    // Under `none` it cannot be the ink fill, because a row's cells hold text
    // in every role, and controls. It is a wash past the deepest background of
    // the mode (`INK_SELECTED_SHIFT`), so a selected row is a visible step from
    // the surface it sits on and from the hover fill, `bg.subtle`. It has no
    // deeper hover step: secondary text is at its floor on this one.
    'selection.surface': isInk ? inkSurface : selectionWash('rest'),
    'selection.surfaceHover': isInk ? inkSurface : selectionWash('hover'),
  }
}
