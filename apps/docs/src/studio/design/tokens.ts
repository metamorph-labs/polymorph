import {
  setOverride,
  setPin,
  type Built,
  type Operation,
  type Pairing,
  type Project,
  type TokenRow,
  type TokenTable,
} from '@polymorph/project'
import {
  cssVarName,
  oklchOf,
  pinnedColor,
  DENSITY_MULTIPLIER,
  FIELD_FOCUS_STYLES,
  CHIP_ON_FILLS,
  HEADING_WEIGHT_RANGE,
  LABEL_WEIGHT_RANGE,
  NAV_CURRENT_FILLS,
  NUMERIC_ALIGNS,
  OVERLINE_CASES,
  PIN_ROLES,
  RADIUS_ASSIGNMENT_CLASSES,
  RADIUS_STEPS,
  SHADOW_ASSIGNMENT_CLASSES,
  SHADOW_STEPS,
  SHELL_RAILS,
  TYPE_BASE_RANGE_PX,
  UNFILLED_HOVERS,
  INSET_ASSIGNMENT_CLASSES,
  type Density,
  type Mode,
} from '@polymorph/theme'

import { familyName, SPACING } from './words'

/**
 * Editing a token in the token table. A token is what the theme derives from the system and the
 * palette, so a value typed into the table becomes the override, the assignment or the pin that
 * makes the theme derive it. A token no override sets says which setting it follows.
 */

/** An edit the table can make: the operations and the history's name for them, or why not. */
export type Edited = { ok: true; ops: Operation[]; label: string } | { ok: false; reason: string }

export interface TokenEditor {
  /** What to type, in a designer's words. */
  hint: string
  edit: (project: Project, pairing: Pairing, mode: Mode, text: string, table: TokenTable) => Edited
}

const PREFIX = '--pm-'
const bare = (name: string) => (name.startsWith(PREFIX) ? name.slice(PREFIX.length) : name)

/** A length as px: `12`, `12px`, or `0.75rem` at the browser's 16px root. */
export function readPx(text: string): number | undefined {
  const match = /^\s*(-?\d+(?:\.\d+)?)\s*(px|rem)?\s*$/i.exec(text)
  if (match === null) return undefined
  const value = Number(match[1])
  return match[2]?.toLowerCase() === 'rem' ? value * 16 : value
}

/** A plain number: `600`, `1.25`. */
function readNumber(text: string): number | undefined {
  const match = /^\s*(-?\d+(?:\.\d+)?)\s*$/.exec(text)
  return match === null ? undefined : Number(match[1])
}

/** The step a token refers to, typed bare (`md`) or as the reference the table shows. */
function readStep(text: string, family: string): string {
  const reference = new RegExp(`^\\s*var\\(--pm-${family}-([\\w-]+)\\)\\s*$`).exec(text)
  return (reference?.[1] ?? text).trim()
}

/**
 * A colour as a palette pins it: `#rrggbb` in lower case, or a translucent line in the engine's
 * form, with its alpha to two decimals. Three hex digits are read as six. The theme's own reading
 * decides what a pin takes, so the table accepts what the palette's schema accepts.
 */
export function readColour(text: string): string | undefined {
  const value = text.trim().toLowerCase().replace(/\s+/g, ' ')
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(value)
  const long =
    short === null ? value : `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`
  return oklchOf(long) === null ? undefined : pinnedColor(long)
}

const refuse = (reason: string): Edited => ({ ok: false, reason })

const fromBuilt = (built: Built, label: string): Edited =>
  built.ok
    ? { ok: true, ops: built.ops, label }
    : refuse(built.faults.map((fault) => fault.message).join(' '))

const list = (values: readonly (string | number)[]) =>
  values.length <= 2
    ? values.join(' or ')
    : `${values.slice(0, -1).join(', ')} or ${String(values.at(-1))}`

/** The density a system draws at, which scales its space and its control heights. */
function densityOf(project: Project, pairing: Pairing): Density {
  return project.systems[pairing.system]?.axes.density ?? 'standard'
}

/** The theme's rounding of a scaled length, to an even number of px and never below 2. */
const roundEven = (px: number) => Math.max(2, Math.round(px / 2) * 2)

/**
 * The base length, at standard density, that draws a length at a density, or the lengths the
 * density can draw nearest to it. Space and control heights are overridden at standard density,
 * and every density scales the base and rounds it to an even number of px.
 */
export function baseFor(
  wanted: number,
  density: Density,
  range: { min: number; max: number },
): { base: number } | { nearest: number[] } {
  const multiplier = DENSITY_MULTIPLIER[density]
  let best: number | undefined
  const drawn = new Set<number>()
  for (let base = range.min; base <= range.max; base += 1) {
    const length = roundEven(base * multiplier)
    drawn.add(length)
    if (length !== wanted) continue
    if (
      best === undefined ||
      Math.abs(base * multiplier - wanted) < Math.abs(best * multiplier - wanted)
    )
      best = base
  }
  if (best !== undefined) return { base: best }
  const sorted = [...drawn].sort((a, b) => a - b)
  const below = sorted.filter((length) => length < wanted).at(-1)
  const above = sorted.find((length) => length > wanted)
  return { nearest: [below, above].filter((length) => length !== undefined) }
}

function scaledEditor(
  path: (name: string) => string[],
  range: { min: number; max: number },
  what: string,
): TokenEditor {
  return {
    hint: 'A size in px',
    edit: (project, pairing, _mode, text) => {
      const wanted = readPx(text)
      if (wanted === undefined) return refuse('Type a size in px.')
      const density = densityOf(project, pairing)
      const found = baseFor(wanted, density, range)
      if ('nearest' in found) {
        return refuse(
          `At ${SPACING[density].label} spacing, ${what} can be ${list(found.nearest.map((px) => `${String(px)}px`))}, not ${String(wanted)}px.`,
        )
      }
      return fromBuilt(
        setOverride(project, pairing.system, path(''), found.base),
        `${what[0]?.toUpperCase() ?? ''}${what.slice(1)}: ${String(wanted)}px`,
      )
    },
  }
}

function pxEditor(
  path: string[],
  range: { min: number; max: number; step: number },
  label: string,
): TokenEditor {
  return {
    hint: `A size in px, from ${String(range.min)} to ${String(range.max)}`,
    edit: (project, pairing, _mode, text) => {
      const value = readPx(text)
      const steps = value === undefined ? NaN : (value - range.min) / range.step
      if (
        value === undefined ||
        value < range.min ||
        value > range.max ||
        Math.abs(steps - Math.round(steps)) > 1e-9
      ) {
        const each =
          range.step === 1 ? 'a whole number of px' : `px in steps of ${String(range.step)}`
        return refuse(`${label} takes ${each} from ${String(range.min)} to ${String(range.max)}.`)
      }
      return fromBuilt(
        setOverride(project, pairing.system, path, value),
        `${label}: ${String(value)}px`,
      )
    },
  }
}

function weightEditor(
  path: string[],
  range: { min: number; max: number },
  label: string,
  shift = 0,
): TokenEditor {
  return {
    hint:
      shift === 0
        ? `A weight in hundreds, from ${String(range.min)} to ${String(range.max)}`
        : `A weight that ends in ${String(100 - shift)}`,
    edit: (project, pairing, _mode, text) => {
      const typed = readNumber(text)
      const value = typed === undefined ? undefined : typed + shift
      if (value === undefined || value % 100 !== 0 || value < range.min || value > range.max) {
        return refuse(
          shift === 0
            ? `${label} takes a weight in hundreds, from ${String(range.min)} to ${String(range.max)}.`
            : `This step is drawn ${String(shift)} lighter than the ${label.toLowerCase()}, which is in hundreds, so type a weight that ends in ${String(100 - shift)}.`,
        )
      }
      return fromBuilt(
        setOverride(project, pairing.system, path, value),
        `${label}: ${String(value)}`,
      )
    },
  }
}

function choiceEditor(path: string[], values: readonly string[], label: string): TokenEditor {
  return {
    hint: `One of ${list(values)}`,
    edit: (project, pairing, _mode, text) => {
      const value = text.trim()
      if (!values.includes(value)) return refuse(`${label} is one of ${list(values)}.`)
      return fromBuilt(setOverride(project, pairing.system, path, value), `${label}: ${value}`)
    },
  }
}

function stepEditor(
  path: string[],
  family: string,
  values: readonly (string | number)[],
  label: string,
): TokenEditor {
  return {
    hint: `One of ${list(values)}`,
    edit: (project, pairing, _mode, text) => {
      const step = readStep(text, family)
      const value = values.find((candidate) => String(candidate) === step)
      if (value === undefined) return refuse(`${label} is one of ${list(values)}.`)
      return fromBuilt(setOverride(project, pairing.system, path, value), `${label}: ${step}`)
    },
  }
}

/** The pin roles a palette may pin, and the gradient's last stop. */
const PINNED = [...PIN_ROLES, 'accent.gradientTo'] as const

function pinEditor(role: string): TokenEditor {
  return {
    hint: 'A colour as #rrggbb',
    edit: (project, pairing, mode, text, table) => {
      const colour = readColour(text)
      if (colour === undefined)
        return refuse(
          'Type a colour as # and six hex digits. A see-through line is written as the table shows it, with two decimals at most.',
        )
      const ops: Operation[] = []
      const built = setPin(project, pairing.palette, mode, role, colour)
      if (!built.ok) return fromBuilt(built, '')
      ops.push(...built.ops)
      // A gradient's last stop is pinned in both modes or neither when the palette has no
      // gradient hue, so pinning it in one mode pins the other at the colour it has now.
      const palette = project.palettes[pairing.palette]
      const other: Mode = mode === 'light' ? 'dark' : 'light'
      if (
        role === 'accent.gradientTo' &&
        palette?.gradientHue === undefined &&
        palette?.pins?.[other]?.['accent.gradientTo'] === undefined
      ) {
        const current = table[other].find((row) => row.name === cssVarName(role))?.value
        const kept = current === undefined ? colour : (readColour(current) ?? colour)
        const pair = setPin(project, pairing.palette, other, role, kept)
        if (!pair.ok) return fromBuilt(pair, '')
        ops.push(...pair.ops)
      }
      return { ok: true, ops, label: `Pinned colour: ${role} in ${mode} mode` }
    },
  }
}

const SPACE_STEP = /^space-(10|[1-9])$/

/** The editor for a token, or `undefined` when no override, assignment or pin sets it. */
export function tokenEditor(name: string): TokenEditor | undefined {
  const token = bare(name)
  const pinned = PINNED.find((role) => cssVarName(role) === name)
  if (pinned !== undefined) return pinEditor(pinned)
  const space = SPACE_STEP.exec(token)
  if (space !== null) {
    return scaledEditor(
      () => ['space', space[1] ?? ''],
      { min: 2, max: 128 },
      `space step ${space[1] ?? ''}`,
    )
  }
  const height = /^control-height-(sm|md|lg)$/.exec(token)
  if (height !== null) {
    const size = height[1] ?? 'md'
    return scaledEditor(
      () => ['controlHeight', size],
      { min: 24, max: 64 },
      `the ${size} control height`,
    )
  }
  const radius = /^radius-(sm|md|lg)$/.exec(token)
  if (radius !== null) {
    return pxEditor(
      ['radius', radius[1] ?? 'md'],
      { min: 0, max: 64, step: 1 },
      `Corner ${radius[1] ?? ''}`,
    )
  }
  const assigned = /^(radius|shadow|inset)-([a-z]+)$/.exec(token)
  if (assigned !== null) {
    const [, family = '', cls = ''] = assigned
    if (family === 'radius' && (RADIUS_ASSIGNMENT_CLASSES as readonly string[]).includes(cls)) {
      return stepEditor(['assign', 'radius', cls], 'radius', RADIUS_STEPS, `Corners of ${cls}`)
    }
    if (family === 'shadow' && (SHADOW_ASSIGNMENT_CLASSES as readonly string[]).includes(cls)) {
      return stepEditor(['assign', 'shadow', cls], 'shadow', SHADOW_STEPS, `Shadow of ${cls}`)
    }
    if (family === 'inset' && (INSET_ASSIGNMENT_CLASSES as readonly string[]).includes(cls)) {
      const steps = Array.from({ length: 11 }, (_, step) => step)
      return stepEditor(['assign', 'inset', cls], 'space', steps, `Padding of ${cls}`)
    }
  }
  switch (token) {
    case 'text-md-size':
      return pxEditor(['type', 'base'], { ...TYPE_BASE_RANGE_PX, step: 0.5 }, 'Text size')
    case 'text-sm-size':
      return pxEditor(['type', 'sm'], { min: 10, max: 20, step: 0.5 }, 'Small text')
    case 'text-xs-size':
      return pxEditor(['type', 'xs'], { min: 10, max: 20, step: 0.5 }, 'Smallest text')
    case 'text-2xl-weight':
    case 'text-3xl-weight':
      return weightEditor(['type', 'titleWeight'], HEADING_WEIGHT_RANGE, 'Title weight')
    case 'display-sm-weight':
    case 'display-md-weight':
      return weightEditor(['type', 'displayWeight'], HEADING_WEIGHT_RANGE, 'Display weight')
    case 'display-lg-weight':
      return weightEditor(['type', 'displayWeight'], HEADING_WEIGHT_RANGE, 'Display weight', 50)
    case 'text-label-weight':
      return weightEditor(['type', 'labelWeight'], LABEL_WEIGHT_RANGE, 'Label weight')
    case 'overline-case':
      return choiceEditor(['type', 'overline'], OVERLINE_CASES, 'Overline case')
    case 'focus-width':
      return pxEditor(['focus', 'width'], { min: 2, max: 6, step: 1 }, 'Focus width')
    case 'focus-offset':
      return pxEditor(['focus', 'offset'], { min: -6, max: 4, step: 1 }, 'Focus offset')
    case 'focus-field':
      return choiceEditor(['focus', 'field'], FIELD_FOCUS_STYLES, 'Field focus')
    case 'hover-unfilled':
      return choiceEditor(['hover', 'unfilled'], UNFILLED_HOVERS, 'Hover on plain controls')
    case 'chip-on':
      return choiceEditor(['chip', 'on'], CHIP_ON_FILLS, 'Chosen chips')
    case 'nav-current':
      return choiceEditor(['nav', 'current'], NAV_CURRENT_FILLS, 'Current page in navigation')
    case 'shell-rail':
      return choiceEditor(['shell', 'rail'], SHELL_RAILS, 'Side rail')
    case 'numeric-align':
      return choiceEditor(['numeric', 'align'], NUMERIC_ALIGNS, 'Numbers in tables')
    default:
      return undefined
  }
}

/** The setting a token follows, for a token no override sets, in the panel's words. */
const FOLLOWS: readonly [RegExp, string][] = [
  [/^axis-/, 'Corners, Depth and Texture'],
  [/^(font-|text-.*-family|display-.*-family)/, 'the fonts'],
  [/^(text-|display-)/, 'Type'],
  [/^motion-/, 'Motion'],
  [/^(shadow-|material-|glow-)/, 'Depth'],
  [/^(radius-)/, 'Corners'],
  [/^(space-|inset-)/, 'Spacing'],
  [/^(chart-|status-)/, 'the accent, its strength and Contrast'],
  [/^(accent-|selection-|gradient-|bg-|border-|neutral-|text-)/, 'the palette and Contrast'],
  [/^(icon-|hit-|z-|texture-)/, 'the system as a whole'],
]

/** Why a token cannot be edited in the table: the setting it follows. */
export function tokenFollows(name: string): string {
  const token = bare(name)
  const found = FOLLOWS.find(([pattern]) => pattern.test(token))?.[1] ?? 'the system as a whole'
  return `Follows ${found}. No override sets it.`
}

/** Where a row's value comes from, in the panel's words. */
export const SOURCE_WORDS: Record<TokenRow['source'], string> = {
  derived: 'Derived',
  override: 'Override',
  pin: 'Pinned',
}

/** The rows that match a search: by name, value, or family in words or by its key, ignoring case. */
export function matching(rows: readonly TokenRow[], search: string): TokenRow[] {
  const words = search.trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (words.length === 0) return [...rows]
  return rows.filter((row) => {
    const text =
      `${row.name} ${row.value} ${row.family} ${familyName(row.family)} ${row.source}`.toLowerCase()
    return words.every((word) => text.includes(word))
  })
}

/** The rows by family, the families in the order of their names in words. */
export function byFamily(rows: readonly TokenRow[]): [string, TokenRow[]][] {
  const groups = new Map<string, TokenRow[]>()
  for (const row of rows) groups.set(row.family, [...(groups.get(row.family) ?? []), row])
  return [...groups.entries()].sort(([a], [b]) => familyName(a).localeCompare(familyName(b), 'en'))
}

/**
 * The custom properties a family's tokens are named under, as a designer who writes CSS reads
 * them: `--pm-bg-*`. Tokens whose names start alike are one pattern, cut at the last hyphen they
 * share, and a token alone is its own name.
 */
export function familyPattern(names: readonly string[]): string {
  const stems = new Map<string, string[]>()
  for (const name of names) {
    const stem = /^--pm-[a-z0-9]+/.exec(name)?.[0] ?? name
    stems.set(stem, [...(stems.get(stem) ?? []), name])
  }
  return [...stems.values()]
    .map((group) => {
      if (group.length === 1) return group[0] as string
      let shared = group[0] as string
      for (const name of group) {
        while (!name.startsWith(shared)) shared = shared.slice(0, -1)
      }
      return `${shared.slice(0, shared.lastIndexOf('-') + 1)}*`
    })
    .sort()
    .join(', ')
}
