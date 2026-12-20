/**
 * The system of a project, read and changed: the tokens a pairing resolves to and where each value
 * comes from, the operations that set a system-wide override, a member exception or a palette pin,
 * and the readability verdict on a pairing, with each fault naming the field that causes it.
 *
 * The verdict runs the same checks, in the same order and with the same words, as the
 * workbench's draft studio (`apps/workbench/src/studio/draft.ts`) and the docs site's engine
 * (`apps/docs/src/studio/engine/audit.ts`), so a pairing reads the same in every tool.
 */

import { auditExceptions, memberSlug } from '@polymorph/registry/exceptions'
import type { SpecMember, SpecProp } from '@polymorph/spec/validate'
import {
  auditCoherence,
  auditGlassPairings,
  auditGradientPairings,
  auditPairings,
  coherenceMessage,
  composeTheme,
  ContrastLawError,
  cssVarName,
  emitThemeCSS,
  GLASS_SURFACE_MIX,
  gradientPairingId,
  MODES,
  pairingId,
  pairingMeasure,
  paletteSchema,
  resolveTheme,
  systemSchema,
  textPairingMeasure,
  type ComponentException,
  type Mode,
  type Palette,
  type ResolvedTheme,
  type System,
} from '@polymorph/theme'

import type { Pairing, Project, ProjectRegistry } from './model'
import type { Built, DocumentPath, OperationFault } from './ops'
import { isRecord } from './places'

/**
 * What the system work reads of the registry beyond what the checker reads: the tokens each
 * member's stylesheet reads, the theme's colour roles and custom properties, and the named data
 * types a prop takes. The registry (`@polymorph/registry`'s `Registry`) holds them, and the
 * run-time vocabulary table does not, so the token table, the reach of a change and a decision
 * take the registry itself.
 */
export interface SystemRegistry extends ProjectRegistry {
  readonly components: readonly (SpecMember & { readonly tokens: readonly string[] })[]
  readonly theme: {
    readonly colorRoles: Readonly<Record<string, readonly string[]>>
    readonly customProperties: readonly string[]
  }
  readonly dataTypes: readonly { readonly name: string; readonly fields: readonly SpecProp[] }[]
}

/* -------------------------------------------------------------------------- */
/* The token table                                                            */
/* -------------------------------------------------------------------------- */

/** Where a token's value comes from. */
export type TokenSource = 'derived' | 'override' | 'pin'

/** One token of a resolved pairing, in one mode. */
export interface TokenRow {
  /** The custom property, `--pm-…`. */
  name: string
  value: string
  /** The family the token belongs to: a colour family the registry names, or a scale. */
  family: string
  /**
   * `pin` when the palette pins the colour in this mode, `override` when the system's overrides
   * change the value from what the axes derive, `derived` otherwise.
   */
  source: TokenSource
}

export type TokenTable = Record<Mode, TokenRow[]>

export type TokenTableResult =
  { ok: true; table: TokenTable; theme: ResolvedTheme } | { ok: false; faults: OperationFault[] }

/** The system and the palette a pairing names, or the faults when the project lacks either. */
function documents(
  project: Project,
  pairing: Pairing,
): { system: System; palette: Palette } | OperationFault[] {
  const faults: OperationFault[] = []
  const system = project.systems[pairing.system]
  const palette = project.palettes[pairing.palette]
  if (system === undefined) {
    faults.push({
      path: 'pairing.system',
      message: `the project has no system \`${pairing.system}\``,
    })
  }
  if (palette === undefined) {
    faults.push({
      path: 'pairing.palette',
      message: `the project has no palette \`${pairing.palette}\``,
    })
  }
  return system === undefined || palette === undefined ? faults : { system, palette }
}

/**
 * The declarations of the emitted sheet that hold the pairing's tokens: the block every mode
 * reads, and each mode's own block. The blocks scoped to a density, a motion setting or an
 * inverse tone are contextual and left out.
 */
function declarations(css: string): Record<Mode | 'base', Map<string, string>> {
  const blocks: Record<Mode | 'base', Map<string, string>> = {
    base: new Map(),
    light: new Map(),
    dark: new Map(),
  }
  let selector = ''
  let open = false
  let current: Map<string, string> | undefined
  let pending: { name: string; value: string } | undefined
  for (const line of css.split('\n')) {
    const text = line.trim()
    if (!open) {
      if (text.endsWith('{')) {
        selector += text
        open = true
        const first = selector.split(',')[0] ?? ''
        current = undefined
        if (selector.includes('data-system') && !/data-(tone|density|motion)/.test(first)) {
          const mode = /\[data-mode="(light|dark)"\]/.exec(first)?.[1] as Mode | undefined
          current = blocks[mode ?? 'base']
        }
      } else if (text.length > 0 && !text.startsWith('@layer') && text !== '}') selector += text
      continue
    }
    if (text === '}') {
      open = false
      selector = ''
      continue
    }
    if (current === undefined) continue
    if (pending !== undefined) {
      pending.value += ` ${text}`
    } else {
      const match = /^(--pm-[\w-]+):\s*(.*)$/.exec(text)
      if (match === null) continue
      pending = { name: match[1] as string, value: match[2] as string }
    }
    if (pending.value.endsWith(';')) {
      current.set(pending.name, pending.value.slice(0, -1).trim())
      pending = undefined
    }
  }
  return blocks
}

function tokensByMode(theme: ResolvedTheme): Record<Mode, Map<string, string>> {
  const blocks = declarations(emitThemeCSS(theme))
  const merged = (mode: Mode) => new Map([...blocks.base, ...blocks[mode]])
  return { light: merged('light'), dark: merged('dark') }
}

/** A token's family by its name: the registry's colour family for a colour role, else its scale. */
export function familyOf(registry: SystemRegistry): (name: string) => string {
  const colours = new Map<string, string>()
  for (const [family, roles] of Object.entries(registry.theme.colorRoles)) {
    for (const role of roles) colours.set(cssVarName(role), family)
  }
  const scales: [RegExp, string][] = [
    [/^--pm-space-/, 'space'],
    [/^--pm-(text-(xs|sm|md|lg|xl|2xl|3xl)-|display-|text-label-)/, 'type'],
    [/^--pm-radius-/, 'radius'],
    [/^--pm-shadow-/, 'shadow'],
    [/^--pm-glow-/, 'glow'],
    [/^--pm-icon-/, 'icon'],
    [/^--pm-(duration|easing|spring|stagger)-/, 'motion'],
    [/^--pm-control-height-/, 'control'],
    [/^--pm-inset-/, 'inset'],
    [/^--pm-chart-/, 'chart'],
    [/^--pm-font-/, 'font'],
  ]
  return (name) =>
    colours.get(name) ??
    scales.find(([pattern]) => pattern.test(name))?.[1] ??
    (/^--pm-([a-z0-9]+)/.exec(name)?.[1] as string)
}

/**
 * The tokens a pairing resolves to, per mode, each with its family and where its value comes
 * from. A pairing the theme refuses has no tokens, and the faults say why.
 */
export function tokenTable(
  project: Project,
  pairing: Pairing,
  registry: SystemRegistry,
): TokenTableResult {
  const found = documents(project, pairing)
  if (Array.isArray(found)) return { ok: false, faults: found }
  const { system, palette } = found
  let theme: ResolvedTheme
  try {
    theme = resolveTheme(composeTheme(system, palette))
  } catch (error) {
    return { ok: false, faults: [{ path: 'pairing', message: messageOf(error) }] }
  }
  const tokens = tokensByMode(theme)
  let plain: Record<Mode, Map<string, string>> | undefined
  if (system.overrides !== undefined) {
    const { overrides: _left, ...bare } = system
    try {
      plain = tokensByMode(resolveTheme(composeTheme(bare as System, palette)))
    } catch {
      plain = undefined
    }
  }
  const family = familyOf(registry)
  const pinned = (mode: Mode) =>
    new Set(Object.keys(palette.pins?.[mode] ?? {}).map((role) => cssVarName(role)))
  const rows = (mode: Mode): TokenRow[] => {
    const pins = pinned(mode)
    return [...tokens[mode]]
      .map(([name, value]) => ({
        name,
        value,
        family: family(name),
        source: pins.has(name)
          ? ('pin' as const)
          : plain !== undefined && plain[mode].get(name) !== value
            ? ('override' as const)
            : ('derived' as const),
      }))
      .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
  }
  return { ok: true, table: { light: rows('light'), dark: rows('dark') }, theme }
}

/* -------------------------------------------------------------------------- */
/* Operations on a system and a palette                                       */
/* -------------------------------------------------------------------------- */

/**
 * The path and value of a change to a document, so that a removal leaves no empty object behind:
 * when the value removed is the last key of its parent, the parent goes instead, and so on up.
 */
function tidy(
  document: unknown,
  path: DocumentPath,
  value: unknown,
): { path: DocumentPath; value?: unknown } {
  if (value !== undefined) return { path, value }
  let at = path
  while (at.length > 1) {
    let parent: unknown = document
    for (const key of at.slice(0, -1)) parent = isRecord(parent) ? parent[key as string] : undefined
    if (!isRecord(parent) || Object.keys(parent).some((key) => key !== at.at(-1))) break
    at = at.slice(0, -1)
  }
  return { path: at }
}

const missing = (document: 'system' | 'palette', name: string): Built => ({
  ok: false,
  faults: [{ path: document, message: `the project has no ${document} \`${name}\`` }],
})

/**
 * The operation that sets one of a system's overrides, the path read inside `overrides`
 * (`['radius', 'md']`, `['assign', 'inset', 'surface']`); with no value it removes the override,
 * and any object the removal leaves empty.
 */
export function setOverride(
  project: Project,
  name: string,
  path: DocumentPath,
  value?: unknown,
): Built {
  const system = project.systems[name]
  if (system === undefined) return missing('system', name)
  const change = tidy(system, ['overrides', ...path], value)
  return { ok: true, ops: [{ type: 'system.set', name, ...change }] }
}

/** The operation that sets one of a system's axes. */
export function setAxis(project: Project, name: string, axis: string, value: string): Built {
  if (project.systems[name] === undefined) return missing('system', name)
  return { ok: true, ops: [{ type: 'system.set', name, path: ['axes', axis], value }] }
}

/** What names a member exception: the member, the family and the class it re-points. */
export type ExceptionKey = Pick<ComponentException, 'component' | 'family' | 'class'>

const sameException = (a: ExceptionKey, b: ExceptionKey) =>
  a.component === b.component && a.family === b.family && a.class === b.class

/**
 * The operation that gives a member its own step for one class of one family, system-wide: it
 * replaces the exception for the same member, family and class, or adds one. `component` may be
 * the member's name or its slug.
 *
 * An exception for a member the registry does not hold, or for a class the member's stylesheet
 * does not read, is refused, as the registry's exception audit refuses it. The project checker
 * cannot hold this, because the vocabulary it reads names no member's tokens.
 */
export function setMemberException(
  project: Project,
  name: string,
  exception: ComponentException,
  registry: SystemRegistry,
): Built {
  const system = project.systems[name]
  if (system === undefined) return missing('system', name)
  const next = { ...exception, component: memberSlug(exception.component) } as ComponentException
  const audit = auditExceptions(registry.components, [next])
  if (audit.length > 0) {
    return { ok: false, faults: audit.map((message) => ({ path: 'exception', message })) }
  }
  const list = system.overrides?.exceptions ?? []
  const at = list.findIndex((item) => sameException(item, next))
  const exceptions =
    at === -1 ? [...list, next] : list.map((item, index) => (index === at ? next : item))
  return {
    ok: true,
    ops: [{ type: 'system.set', name, path: ['overrides', 'exceptions'], value: exceptions }],
  }
}

/** The operation that removes a member exception; nothing when the system has none for it. */
export function removeMemberException(project: Project, name: string, key: ExceptionKey): Built {
  const system = project.systems[name]
  if (system === undefined) return missing('system', name)
  const target = { ...key, component: memberSlug(key.component) }
  const list = system.overrides?.exceptions ?? []
  const left = list.filter((item) => !sameException(item, target))
  if (left.length === list.length) return { ok: true, ops: [] }
  const change = tidy(system, ['overrides', 'exceptions'], left.length === 0 ? undefined : left)
  return { ok: true, ops: [{ type: 'system.set', name, ...change }] }
}

/**
 * The operation that pins one colour role of a palette in one mode to an exact colour; with no
 * value it removes the pin, and the derived colour returns. A gradient stop is pinned in both
 * modes or in neither, which the palette's schema holds, so pin it with both operations in one
 * group.
 */
export function setPin(
  project: Project,
  name: string,
  mode: Mode,
  role: string,
  value?: string,
): Built {
  const palette = project.palettes[name]
  if (palette === undefined) return missing('palette', name)
  const change = tidy(palette, ['pins', mode, role], value)
  return { ok: true, ops: [{ type: 'palette.set', name, ...change }] }
}

/** A name the project does not use yet for a document: the name with `-copy`, then a number. */
function freeName(taken: Record<string, unknown>, name: string): string {
  if (taken[`${name}-copy`] === undefined) return `${name}-copy`
  for (let n = 2; ; n += 1) if (taken[`${name}-copy-${n}`] === undefined) return `${name}-copy-${n}`
}

/** The operation that adds a copy of a system under a free name, or under `as`. */
export function duplicateSystem(project: Project, name: string, as?: string): Built {
  const system = project.systems[name]
  if (system === undefined) return missing('system', name)
  const copy = { ...system, name: as ?? freeName(project.systems, name) }
  return { ok: true, ops: [{ type: 'system.add', system: copy }] }
}

/** The operation that adds a copy of a palette under a free name, or under `as`. */
export function duplicatePalette(project: Project, name: string, as?: string): Built {
  const palette = project.palettes[name]
  if (palette === undefined) return missing('palette', name)
  const copy = { ...palette, name: as ?? freeName(project.palettes, name) }
  return { ok: true, ops: [{ type: 'palette.add', palette: copy }] }
}

/* -------------------------------------------------------------------------- */
/* The readability verdict                                                    */
/* -------------------------------------------------------------------------- */

/** A field of a system or a palette a person can change to clear a fault. */
export interface Control {
  document: 'system' | 'palette'
  name: string
  path: DocumentPath
}

export type ReadabilityKind =
  'resolve' | 'coherence' | 'schema' | 'exception' | 'contrast' | 'gradient' | 'glass'

/** One fault of a pairing, in the words the theme's laws use, with the fields that cause it. */
export interface ReadabilityFault {
  kind: ReadabilityKind
  message: string
  mode?: Mode
  controls: Control[]
}

/** The theme's laws on a pairing: whether it passes, how many pairings were measured, the faults. */
export interface Readability {
  lawful: boolean
  checked: number
  faults: ReadabilityFault[]
}

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error))

/** The axes and overrides each coherence rule reads, as paths in the system. */
const COHERENCE_CONTROLS: Record<string, DocumentPath[]> = {
  'flat-forbids-resting-elevation': [
    ['axes', 'depth'],
    ['overrides', 'assign', 'shadow'],
    ['overrides', 'shadow'],
  ],
  'flat-still-detaches-transients': [
    ['axes', 'depth'],
    ['overrides', 'assign', 'shadow'],
  ],
  'flat-has-no-light-source': [
    ['axes', 'depth'],
    ['overrides', 'shadow'],
  ],
  'material-is-gated-on-depth': [['axes', 'depth']],
  'glass-still-casts': [
    ['axes', 'depth'],
    ['overrides', 'shadow'],
  ],
  'outline-follows-depth': [['axes', 'depth']],
  'outlined-casts-hard': [
    ['axes', 'depth'],
    ['overrides', 'shadow'],
  ],
  'no-ornament-no-decoration': [['axes', 'ornament']],
  'texture-is-gated-on-ornament': [['axes', 'ornament']],
  'none-means-none': [['axes', 'motionTemperament']],
  'overshoot-only-where-expressive': [['axes', 'motionTemperament']],
}

/**
 * The fields that set a colour role in a mode: its pin when the palette pins it, otherwise the
 * palette's seeds for the role's family, and the system's contrast temperament.
 */
function colourControls(
  registry: SystemRegistry,
  pairing: Pairing,
  palette: Palette,
  mode: Mode,
  roles: readonly string[],
): Control[] {
  const controls: Control[] = []
  const add = (control: Control) => {
    if (
      !controls.some(
        (known) =>
          known.document === control.document && known.path.join('.') === control.path.join('.'),
      )
    ) {
      controls.push(control)
    }
  }
  const families = registry.theme.colorRoles
  for (const role of roles) {
    const pins = palette.pins?.[mode] as Record<string, unknown> | undefined
    if (pins?.[role] !== undefined) {
      add({ document: 'palette', name: pairing.palette, path: ['pins', mode, role] })
      continue
    }
    const family = Object.entries(families).find(([, list]) => list.includes(role))?.[0]
    const seeds =
      family === 'accent' || role.startsWith('accent.')
        ? ['accentHue', 'chromaBudget']
        : family === 'background' ||
            family === 'text' ||
            family === 'border' ||
            family === 'neutral'
          ? ['neutralHue', 'neutralTint']
          : ['chromaBudget']
    for (const seed of seeds) add({ document: 'palette', name: pairing.palette, path: [seed] })
  }
  add({ document: 'system', name: pairing.system, path: ['axes', 'contrastTemperament'] })
  return controls
}

/**
 * The readability verdict on a pairing: the theme's laws, each fault with the fields of the
 * system or the palette that cause it. A pairing the theme cannot resolve has one fault, and
 * nothing else is measured.
 */
export function readability(
  project: Project,
  pairing: Pairing,
  registry: SystemRegistry,
): Readability {
  const found = documents(project, pairing)
  if (Array.isArray(found)) {
    return {
      lawful: false,
      checked: 0,
      faults: found.map((fault) => ({ kind: 'resolve', message: fault.message, controls: [] })),
    }
  }
  const { system, palette } = found
  const systemControl = (path: DocumentPath): Control => ({
    document: 'system',
    name: pairing.system,
    path,
  })
  let theme: ResolvedTheme
  try {
    theme = resolveTheme(composeTheme(system, palette))
  } catch (error) {
    return {
      lawful: false,
      checked: 0,
      faults: [
        {
          kind: 'resolve',
          message: messageOf(error),
          ...(error instanceof ContrastLawError ? { mode: error.mode } : {}),
          controls:
            error instanceof ContrastLawError
              ? colourControls(registry, pairing, palette, error.mode, [
                  error.pairing.foreground,
                  error.pairing.background,
                ])
              : [systemControl(['axes']), { document: 'palette', name: pairing.palette, path: [] }],
        },
      ],
    }
  }

  const faults: ReadabilityFault[] = auditCoherence(theme.axes, theme.tokens).map((violation) => ({
    kind: 'coherence',
    message: coherenceMessage(violation),
    controls: (COHERENCE_CONTROLS[violation.rule] ?? [['axes']]).map(systemControl),
  }))

  const parsed = systemSchema.safeParse(system)
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      faults.push({
        kind: 'schema',
        message: `${issue.path.join('.')}: ${issue.message}`,
        controls: [systemControl(issue.path as DocumentPath)],
      })
    }
  }
  const parsedPalette = paletteSchema.safeParse(palette)
  if (!parsedPalette.success) {
    for (const issue of parsedPalette.error.issues) {
      faults.push({
        kind: 'schema',
        message: `${issue.path.join('.')}: ${issue.message}`,
        controls: [
          { document: 'palette', name: pairing.palette, path: issue.path as DocumentPath },
        ],
      })
    }
  }

  ;(system.overrides?.exceptions ?? []).forEach((exception, index) => {
    for (const message of auditExceptions(registry.components, [exception])) {
      faults.push({
        kind: 'exception',
        message,
        controls: [systemControl(['overrides', 'exceptions', index])],
      })
    }
  })

  let checked = 0
  for (const mode of MODES) {
    for (const result of auditPairings(theme.color[mode])) {
      checked += 1
      if (result.passes) continue
      faults.push({
        kind: 'contrast',
        mode,
        message:
          `${theme.name} (${mode}): ${pairingId(result.pairing)} reached ` +
          `${pairingMeasure(result.pairing, result)}.`,
        controls: colourControls(registry, pairing, palette, mode, [
          result.pairing.foreground,
          result.pairing.background,
        ]),
      })
    }
    for (const result of auditGradientPairings(theme.color[mode], theme.gradient[mode])) {
      checked += 1
      if (result.passes) continue
      faults.push({
        kind: 'gradient',
        mode,
        message:
          `${theme.name} (${mode}): ${gradientPairingId(result.pairing)} reached ` +
          `${textPairingMeasure(result.pairing, result, `at its '${result.worstStop}' stop`)}.`,
        controls: [
          ...colourControls(registry, pairing, palette, mode, [
            result.pairing.foreground,
            'accent.gradientTo',
          ]),
          { document: 'palette', name: pairing.palette, path: ['gradientHue'] },
        ],
      })
    }
    if (theme.axes.depth === 'glass') {
      for (const result of auditGlassPairings(theme.color[mode], GLASS_SURFACE_MIX[mode])) {
        checked += 1
        if (result.passes) continue
        faults.push({
          kind: 'glass',
          mode,
          message:
            `${theme.name} (${mode}, pane over ${result.extreme}): ` +
            `${pairingId(result.pairing)} reached ${textPairingMeasure(result.pairing, result)}.`,
          controls: [
            systemControl(['axes', 'depth']),
            ...colourControls(registry, pairing, palette, mode, [
              result.pairing.foreground,
              result.pairing.background,
            ]),
          ],
        })
      }
    }
  }
  return { lawful: faults.length === 0, checked, faults }
}
