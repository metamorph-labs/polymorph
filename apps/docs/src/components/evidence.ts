import type { RegistryComponent } from '@polymorph/registry'
import {
  auditPairings,
  cssVarName,
  isDelineation,
  MODES,
  type Mode,
  type Pairing,
  type ResolvedTheme,
} from '@polymorph/theme'

/**
 * The evidence a component page's Accessibility section shows, computed from the registry and
 * the theme's contrast law with nothing drawn, so a test in Node can hold it.
 */

/** The focus ring's colour as the contrast law holds it (`packages/theme/src/pairings.ts`). */
export const FOCUS_ROLE = 'border.focusSolid'

/** What a reader calls each class of pair the law holds to a WCAG ratio. */
export const KIND_WORDS: Record<Exclude<Pairing['kind'], 'delineation'>, string> = {
  text: 'Text',
  boundary: 'Control edge',
  focus: 'Focus ring',
}

export interface ContrastRow {
  role: string
  kind: Exclude<Pairing['kind'], 'delineation'>
  /** The floor the law holds this role to, as a WCAG ratio. */
  floor: number
  /** How many backgrounds the law holds it on. */
  backgrounds: number
  /** The lowest ratio it reaches on those backgrounds, per mode. */
  worst: Record<Mode, number>
}

/** Whether a member has something a person focuses: a key in its contract, or a focus width it reads. */
export function isFocusable(component: RegistryComponent): boolean {
  return (
    component.tokens.includes('--pm-focus-width') ||
    component.behaviour.some((statement) => statement.kind === 'key')
  )
}

/**
 * One row per colour the member draws text, a control's edge or its focus ring in, with the
 * worst WCAG ratio that colour reaches on every background the law holds it on. A hairline
 * (a delineation pair) is held in ΔL, not a WCAG ratio, so it is left out.
 */
export function contrastRows(component: RegistryComponent, theme: ResolvedTheme): ContrastRow[] {
  const reads = new Set(component.tokens)
  const focusable = isFocusable(component)
  const rows = new Map<string, ContrastRow>()
  for (const mode of MODES) {
    for (const result of auditPairings(theme.color[mode])) {
      const { pairing } = result
      if (isDelineation(pairing) || pairing.minRatio === undefined) continue
      const kind = pairing.kind as ContrastRow['kind']
      const drawn =
        pairing.foreground === FOCUS_ROLE ? focusable : reads.has(cssVarName(pairing.foreground))
      if (!drawn) continue
      const row = rows.get(pairing.foreground) ?? {
        role: pairing.foreground,
        kind,
        floor: pairing.minRatio,
        backgrounds: 0,
        worst: { light: Infinity, dark: Infinity } as Record<Mode, number>,
      }
      row.floor = Math.max(row.floor, pairing.minRatio)
      if (mode === MODES[0]) row.backgrounds += 1
      row.worst[mode] = Math.min(row.worst[mode], result.ratio)
      rows.set(pairing.foreground, row)
    }
  }
  const order = Object.keys(KIND_WORDS)
  return [...rows.values()].sort(
    (a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || a.role.localeCompare(b.role),
  )
}

export function ratio(value: number): string {
  return `${value.toFixed(value >= 10 ? 1 : 2)}:1`
}

/** The WCAG 2.2 success criteria the member's checks support, each with what supports it. */
export function criteria(component: RegistryComponent, rows: ContrastRow[]): [string, string][] {
  const has = (kind: RegistryComponent['behaviour'][number]['kind']) =>
    component.behaviour.some((statement) => statement.kind === kind)
  const list: [string, string][] = []
  if (rows.some((row) => row.kind === 'text')) {
    list.push(['1.4.3 Contrast (Minimum)', 'every text colour above is held to 4.5:1'])
  }
  if (rows.some((row) => row.kind !== 'text')) {
    list.push(['1.4.11 Non-text Contrast', 'control edges and the focus ring are held to 3:1'])
  }
  if (has('key')) list.push(['2.1.1 Keyboard', 'every key in the table above is tested'])
  if (isFocusable(component)) {
    list.push([
      '2.4.7 Focus Visible',
      'the focus ring is drawn, and stays drawn under forced colours',
    ])
  }
  if (has('focus')) {
    list.push(['2.4.3 Focus Order', 'where focus goes when it opens and closes is tested'])
  }
  if (has('role') || has('name')) {
    list.push(['4.1.2 Name, Role, Value', 'its role and how it gets its name are tested'])
  }
  return list
}
