import type { Project, ProjectRegistry, System, TokenRow } from '@polymorph/project'
import type { Registry, RegistryComponent } from '@polymorph/registry'
import { memberSlug } from '@polymorph/registry/exceptions'
import { RADIUS_STEPS, SHADOW_STEPS, SPACE_STEPS, type ComponentException } from '@polymorph/theme'

import { matchingEntries, type EntryMatch, type ForcedState } from '../../frame-look'

/**
 * What the system sheet shows of the vocabulary: each member with a states fixture, the states a
 * person can ask to see, the decisions a member exception can change for it, and the words each
 * is shown in. The registry is the source: it lists each member's fixture entries, the selectors
 * its stylesheet draws a state with, and the tokens it reads.
 */

/** A member the sheet draws. */
export interface SheetMember {
  name: string
  /** The member as a system's exceptions name it: `date-picker`. */
  slug: string
  tier: string
  purpose: string
  /** The names of its states fixture's entries, in order. */
  entries: readonly string[]
  /** The selectors its stylesheet draws a state with that no prop sets: `:hover`. */
  selectors: readonly string[]
  /** Every `--pm-*` its stylesheet reads. */
  tokens: readonly string[]
}

/** The categories, as the registry's tiers, with their plain names, in the order they show. */
export const CATEGORIES: readonly { tier: string; label: string }[] = [
  { tier: 'controls', label: 'Controls' },
  { tier: 'overlays', label: 'Overlays' },
  { tier: 'structure', label: 'Content and structure' },
  { tier: 'layout', label: 'Layout' },
  { tier: 'charts', label: 'Charts' },
  { tier: 'ai', label: 'Conversation' },
  { tier: 'archetypes', label: 'Page layouts' },
  { tier: 'icon', label: 'Icons' },
]

const toMember = (component: RegistryComponent): SheetMember => ({
  name: component.name,
  slug: memberSlug(component.name),
  tier: component.tier,
  purpose: component.purpose,
  entries: component.states,
  selectors: component.requiredSelectors,
  tokens: component.tokens,
})

/** Every member with a states fixture, by category, each category in the registry's order. */
export function sheetMembers(registry: Registry): SheetMember[] {
  const order = new Map(CATEGORIES.map((category, index) => [category.tier, index]))
  return registry.components
    .filter((component) => component.states.length > 0)
    .map(toMember)
    .map((member, index) => ({ member, index }))
    .sort(
      (a, b) =>
        (order.get(a.member.tier) ?? CATEGORIES.length) -
          (order.get(b.member.tier) ?? CATEGORIES.length) || a.index - b.index,
    )
    .map(({ member }) => member)
}

/** The members whose name or purpose holds the words, in the category when one is chosen. */
export function filterMembers(
  members: readonly SheetMember[],
  query: string,
  category: string | null,
): SheetMember[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  return members.filter(
    (member) =>
      (category === null || member.tier === category) &&
      words.every(
        (word) =>
          member.name.toLowerCase().includes(word) || member.purpose.toLowerCase().includes(word),
      ),
  )
}

/* -------------------------------------------------------------------------- */
/* States                                                                     */
/* -------------------------------------------------------------------------- */

export type SheetState = 'rest' | ForcedState | 'disabled' | 'error'

/** The states a person can ask the sheet to draw, in plain words. */
export const SHEET_STATES: readonly { value: SheetState; label: string }[] = [
  { value: 'rest', label: 'As drawn' },
  { value: 'hover', label: 'Hover' },
  { value: 'focus', label: 'Focus' },
  { value: 'pressed', label: 'Pressed' },
  { value: 'disabled', label: 'Disabled' },
  { value: 'error', label: 'Error' },
]

const FORCED_BY: Record<ForcedState, readonly string[]> = {
  hover: [':hover'],
  focus: [':focus-visible', ':focus-within', ':focus'],
  pressed: [':active'],
}

/** What a frame draws for a state: the entries its names match, all when absent, and the forced state. */
export interface StateDrawing {
  match?: EntryMatch
  force?: ForcedState
}

/**
 * What the frames draw for a member in a state, or `null` when the member has no such state:
 * hover, focus and pressed where its stylesheet draws them, forced on every entry; disabled and
 * error where its fixture has entries in them, those entries alone. The registry lists the entries
 * a fixture names in its source, and a fixture may add entries it builds in a loop, so the frame
 * matches the names again against the whole gallery.
 */
export function stateDrawing(member: SheetMember, state: SheetState): StateDrawing | null {
  if (state === 'rest') return {}
  if (state === 'disabled' || state === 'error') {
    return matchingEntries(member.entries, state).length === 0 ? null : { match: state }
  }
  return FORCED_BY[state].some((selector) => member.selectors.includes(selector))
    ? { force: state }
    : null
}

/* -------------------------------------------------------------------------- */
/* Member exceptions                                                          */
/* -------------------------------------------------------------------------- */

/** A decision a member exception can change, with its plain name. */
export interface Decision {
  family: ComponentException['family']
  class: ComponentException['class']
  label: string
  /** The class token the member reads when the decision is its to change. */
  token: string
}

/** Every decision a member exception can change. */
export const DECISIONS: readonly Decision[] = [
  { family: 'radius', class: 'control', label: 'Corners of buttons and fields' },
  { family: 'radius', class: 'detail', label: 'Corners of small details' },
  { family: 'radius', class: 'surface', label: 'Corners of cards and panels' },
  { family: 'shadow', class: 'seat', label: 'Shadow under buttons and fields' },
  { family: 'shadow', class: 'resting', label: 'Shadow of cards' },
  { family: 'shadow', class: 'transient', label: 'Shadow of floating panels' },
  { family: 'inset', class: 'surface', label: 'Padding of cards and dialogs' },
  { family: 'inset', class: 'pane', label: 'Padding of small panels' },
  { family: 'inset', class: 'list', label: 'Padding of menus and lists' },
].map((decision) => ({
  ...decision,
  family: decision.family as ComponentException['family'],
  class: decision.class as ComponentException['class'],
  token: `--pm-${decision.family}-${decision.class}`,
}))

/** The decisions a member reads, so an exception for it changes how it draws. */
export const memberDecisions = (member: SheetMember): Decision[] =>
  DECISIONS.filter((decision) => member.tokens.includes(decision.token))

/** The key a decision is chosen by in a list. */
export const decisionKey = (decision: Pick<Decision, 'family' | 'class'>): string =>
  `${decision.family}.${decision.class}`

const RADIUS_WORDS: Record<(typeof RADIUS_STEPS)[number], string> = {
  none: 'Square',
  sm: 'Small',
  md: 'Medium',
  lg: 'Large',
  pill: 'Fully round',
}

const SHADOW_WORDS: Record<(typeof SHADOW_STEPS)[number], string> = {
  control: 'Faint',
  raised: 'Soft',
  overlay: 'Strong',
}

/**
 * The steps a decision can take, each with its plain name. A padding step says the space it is
 * in the pairing, read from its token table when one is given.
 */
export function stepChoices(
  family: ComponentException['family'],
  rows: readonly TokenRow[] = [],
): { value: string; label: string }[] {
  if (family === 'radius') {
    return RADIUS_STEPS.map((step) => ({ value: step, label: RADIUS_WORDS[step] }))
  }
  if (family === 'shadow') {
    return SHADOW_STEPS.map((step) => ({ value: step, label: SHADOW_WORDS[step] }))
  }
  const values = new Map(rows.map((row) => [row.name, row.value]))
  return SPACE_STEPS.map((step) => {
    const value = values.get(`--pm-space-${String(step)}`)
    return {
      value: String(step),
      label:
        step === 0 ? 'None' : `Step ${String(step)}${value === undefined ? '' : ` · ${value}`}`,
    }
  })
}

/** An exception's step in plain words. */
export function stepLabel(exception: ComponentException, rows: readonly TokenRow[] = []): string {
  const value = String(exception.step)
  return (
    stepChoices(exception.family, rows).find((choice) => choice.value === value)?.label ?? value
  )
}

/** The decision an exception changes, in plain words. */
export const decisionLabel = (exception: Pick<ComponentException, 'family' | 'class'>): string =>
  DECISIONS.find((decision) => decisionKey(decision) === decisionKey(exception))?.label ??
  `${exception.family} ${exception.class}`

/** The exception a decision, step and reason make for a member. */
export function exceptionFor(
  member: SheetMember,
  decision: Decision,
  step: string,
  because: string,
): ComponentException {
  const base = { component: member.slug, class: decision.class, because: because.trim() }
  if (decision.family === 'inset') {
    return { ...base, family: 'inset', step: Number(step) } as ComponentException
  }
  return { ...base, family: decision.family, step } as ComponentException
}

/** The exceptions a system holds for a member. */
export const exceptionsOf = (
  system: System | undefined,
  member: SheetMember,
): ComponentException[] =>
  (system?.overrides?.exceptions ?? []).filter(
    (exception) => memberSlug(exception.component) === member.slug,
  )

/** How many exceptions a system holds for each member, by slug. */
export function exceptionCounts(system: System | undefined): Map<string, number> {
  const counts = new Map<string, number>()
  for (const exception of system?.overrides?.exceptions ?? []) {
    const slug = memberSlug(exception.component)
    counts.set(slug, (counts.get(slug) ?? 0) + 1)
  }
  return counts
}

/* -------------------------------------------------------------------------- */
/* Tokens                                                                     */
/* -------------------------------------------------------------------------- */

/** The plain name of each family a token belongs to. */
const FAMILY_WORDS: Record<string, string> = {
  background: 'Background colour',
  accent: 'Accent colour',
  neutral: 'Neutral colour',
  text: 'Text colour',
  border: 'Border colour',
  status: 'Status colour',
  selection: 'Selection colour',
  gradient: 'Gradient',
  chart: 'Chart colour',
  space: 'Spacing',
  type: 'Type',
  radius: 'Corners',
  shadow: 'Shadow',
  glow: 'Glow',
  icon: 'Icon size',
  motion: 'Motion',
  control: 'Control height',
  inset: 'Padding',
  font: 'Font',
  focus: 'Focus ring',
}

/** A family's plain name. */
export const familyLabel = (family: string): string =>
  FAMILY_WORDS[family] ?? family.charAt(0).toUpperCase() + family.slice(1)

/** Where a token's value comes from, in plain words. */
export const SOURCE_WORDS: Record<TokenRow['source'], string> = {
  derived: 'Your system',
  override: 'Your setting',
  pin: 'Your exact colour',
}

/** One token a member reads, with its value in each mode. */
export interface MemberToken {
  name: string
  family: string
  light: string
  dark: string
  /** Where the value comes from; a pin in either mode wins, then a setting. */
  source: TokenRow['source']
}

/** The tokens a member reads, as the pairing resolves them, in the order it reads them. */
export function memberTokens(
  member: SheetMember,
  table: { light: readonly TokenRow[]; dark: readonly TokenRow[] },
): MemberToken[] {
  const light = new Map(table.light.map((row) => [row.name, row]))
  const dark = new Map(table.dark.map((row) => [row.name, row]))
  return member.tokens.flatMap((name) => {
    const day = light.get(name)
    const night = dark.get(name)
    if (day === undefined && night === undefined) return []
    const sources = [day?.source, night?.source]
    const source = sources.includes('pin')
      ? 'pin'
      : sources.includes('override')
        ? 'override'
        : 'derived'
    return [
      {
        name,
        family: day?.family ?? night?.family ?? '',
        light: day?.value ?? '',
        dark: night?.value ?? '',
        source,
      },
    ]
  })
}

/** The words that say where a change reaches: "Card on 4 screens". */
export function impactWords(
  member: string,
  screens: readonly { name: string }[],
  wearing: number,
): string {
  if (wearing === 0) return 'No screen wears this system yet.'
  if (screens.length === 0) return `No screen draws a ${member} yet.`
  return `${member} on ${String(screens.length)} ${screens.length === 1 ? 'screen' : 'screens'}`
}

/** The project's main pairing, or the one chosen when the project still holds it. */
export function sheetPairing(
  project: Project,
  chosen: { system: string; palette: string } | null,
): { system: string; palette: string } {
  if (
    chosen !== null &&
    Object.hasOwn(project.systems, chosen.system) &&
    Object.hasOwn(project.palettes, chosen.palette)
  ) {
    return chosen
  }
  return project.manifest.main
}

/** Whether a registry is the whole registry the sheet reads, and not the run-time table. */
export const isFullRegistry = (registry: ProjectRegistry): registry is Registry =>
  'theme' in registry && 'version' in registry
