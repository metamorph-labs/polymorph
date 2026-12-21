/**
 * The choice between a one-off and a system update, for a wish on one element.
 *
 * A wish is a change a person wants on one element: a space step, a radius step, an inverse tone
 * or a density. The one-off is the lowest rung of the exception ladder (`docs/rules.md`) that
 * expresses it: the element's own prop (rung 1), a `DensityScope` or `ToneScope` around it
 * (rung 2), its `patch` prop where its member has one (rung 3), or a `Bespoke` zone (rung 4).
 * Every rung above the first states its reason. The system update is the change that gives every
 * element of the member the same thing: a member exception, or an axis of the system, with what
 * it reaches. Either is refused when it would break an accessibility floor: a contrast pairing
 * below its floor, or a control below the target size.
 *
 * `oneOffs` lists the one-offs a project holds, and `repeated` the ones that make the same wish
 * on the same member in more than one place, which is the sign the system should decide it.
 */

import type { ComponentException } from '@polymorph/theme'

import { impact, memberOf, pairingOf, type Change, type Impact } from './impact'
import { newId } from './ids'
import type { Pairing, Project, Screen, ScreenElement, ScreenValue } from './model'
import { applyAll, type OpContext, type Operation, type OperationFault } from './ops'
import { isRecord, placeOf, places } from './places'
import { readability, setAxis, setMemberException, tokenTable, type SystemRegistry } from './system'
import { isElementValue } from './tree'

/* -------------------------------------------------------------------------- */
/* Wishes                                                                     */
/* -------------------------------------------------------------------------- */

export const RADIUS_STEPS = ['none', 'sm', 'md', 'lg', 'pill'] as const
export const DENSITIES = ['compact', 'standard', 'comfortable'] as const

/** A change a person wants on one element. */
export type Wish =
  /** A step of the spacing ladder for the gap or the padding: all sides, inline or block. */
  | { kind: 'space'; side: 'gap' | 'p' | 'px' | 'py'; step: number }
  | { kind: 'radius'; step: (typeof RADIUS_STEPS)[number] }
  /** The section drawn in the opposite mode: a dark band on a light page. */
  | { kind: 'tone'; value: 'inverse' }
  | { kind: 'density'; value: (typeof DENSITIES)[number] }

/** The prop a wish sets where a member offers it, and the value it sets. */
function wishProp(wish: Wish): { name: string; value: string | number } {
  switch (wish.kind) {
    case 'space':
      return { name: wish.side, value: wish.step }
    case 'radius':
      return { name: 'radius', value: wish.step }
    case 'tone':
      return { name: 'tone', value: wish.value }
    case 'density':
      return { name: 'density', value: wish.value }
  }
}

function wishFaults(wish: unknown): OperationFault[] {
  const fault = (message: string): OperationFault[] => [{ path: 'wish', message }]
  if (!isRecord(wish)) return fault('a wish is an object whose `kind` names it')
  switch (wish['kind']) {
    case 'space':
      if (!['gap', 'p', 'px', 'py'].includes(wish['side'] as string)) {
        return fault('a space wish names its side: gap, p, px or py')
      }
      return Number.isInteger(wish['step']) &&
        (wish['step'] as number) >= 0 &&
        (wish['step'] as number) <= 10
        ? []
        : fault('a space wish names a step of the ladder, 0 to 10')
    case 'radius':
      return (RADIUS_STEPS as readonly unknown[]).includes(wish['step'])
        ? []
        : fault(`a radius wish names a step: ${RADIUS_STEPS.join(', ')}`)
    case 'tone':
      return wish['value'] === 'inverse' ? [] : fault('a tone wish is `inverse`')
    case 'density':
      return (DENSITIES as readonly unknown[]).includes(wish['value'])
        ? []
        : fault(`a density wish names one of ${DENSITIES.join(', ')}`)
    default:
      return fault('a wish is a space step, a radius step, a tone or a density')
  }
}

/** Whether a prop's type, as the registry writes it, allows a value. */
function allows(type: string, value: string | number): boolean {
  const literal = typeof value === 'number' ? String(value) : `"${value}"`
  return type.split('|').some((part) => part.trim() === literal)
}

type Props = readonly { name: string; type: string }[]

/** The props of a member or of one of its parts, as the registry records them. */
function propsOf(registry: SystemRegistry, component: string): Props | undefined {
  const [owner, part] = component.split('.') as [string, string | undefined]
  const member = registry.components.find((candidate) => candidate.name === owner)
  if (member === undefined) return undefined
  if (part === undefined) return member.props
  return member.parts.find((candidate) => candidate.name === component || candidate.name === part)
    ?.props
}

/** The fields of the data type a `patch` prop takes, or none when the member has no patch. */
function patchFields(registry: SystemRegistry, props: Props): Props {
  const patch = props.find((prop) => prop.name === 'patch')
  if (patch === undefined) return []
  const name = patch.type.split('|')[0]?.trim()
  return registry.dataTypes.find((type) => type.name === name)?.fields ?? []
}

/** What a decision needs beyond the project: the registry with its tokens and data types. */
export interface DecideContext extends OpContext {
  registry: SystemRegistry
}

/* -------------------------------------------------------------------------- */
/* The decision                                                               */
/* -------------------------------------------------------------------------- */

/** The one-off: the rung and the operations that make it. */
export type OneOffWay =
  { ok: true; rung: 1 | 2 | 3 | 4; ops: Operation[] } | { ok: false; faults: OperationFault[] }

/** The system update: the operations, the system they change, and what the change reaches. */
export type SystemWay =
  | { ok: true; system: string; ops: Operation[]; impact: Impact }
  | { ok: false; faults: OperationFault[] }

export interface Decision {
  oneOff: OneOffWay
  update: SystemWay
}

const words = (text: string) => text.trim().split(/\s+/).filter(Boolean).length

/** The smallest control height and the target size in a pairing's tokens, by name, in px. */
function belowTarget(
  project: Project,
  pairing: Pairing,
  registry: SystemRegistry,
): OperationFault[] {
  const table = tokenTable(project, pairing, registry)
  if (!table.ok) return table.faults
  const faults: OperationFault[] = []
  for (const row of table.table.light) {
    if (!/^--pm-(control-height-(sm|md|lg)|hit-target)$/.test(row.name)) continue
    const px = /^(\d+(?:\.\d+)?)px$/.exec(row.value)
    if (px !== null && Number(px[1]) < 24) {
      faults.push({
        path: row.name,
        message: `${row.name} would be ${row.value}, below the 24px a pointer target needs`,
      })
    }
  }
  return faults
}

/** The contrast faults of a pairing, as plain faults. */
function contrastFaults(
  project: Project,
  pairing: Pairing,
  registry: SystemRegistry,
): OperationFault[] {
  return readability(project, pairing, registry)
    .faults.filter((fault) => ['resolve', 'contrast', 'gradient', 'glass'].includes(fault.kind))
    .map((fault) => ({ path: 'readability', message: fault.message }))
}

/** The project with a system's density changed, for measuring what a density does. */
function withDensity(project: Project, system: string, density: string): Project {
  const document = project.systems[system]
  if (document === undefined) return project
  return {
    ...project,
    systems: {
      ...project.systems,
      [system]: { ...document, axes: { ...document.axes, density } } as typeof document,
    },
  }
}

/**
 * The one-off and the system update for a wish on one element of a screen. Both come with the
 * operations that make them, checked by applying them; either may be refused, with the reason.
 * `because` is the reason a one-off above rung 1 and a member exception state, in at least four
 * words.
 */
export function decide(
  project: Project,
  screenId: string,
  id: string,
  wish: Wish,
  because: string,
  ctx: DecideContext,
): Decision {
  const refuse = (faults: OperationFault[]) =>
    ({ oneOff: { ok: false, faults }, update: { ok: false, faults } }) as Decision
  const invalid = wishFaults(wish)
  if (invalid.length > 0) return refuse(invalid)
  const screen = project.screens[screenId]
  if (screen === undefined)
    return refuse([{ path: 'screen', message: 'the project has no such screen' }])
  const node = placeOf(screen.root, id)?.node
  if (node === undefined || !isElementValue(node)) {
    return refuse([{ path: 'element', message: `the screen holds no element \`${id}\`` }])
  }
  return {
    oneOff: oneOff(project, screen, node, wish, because, ctx),
    update: systemUpdate(project, screen, node, wish, because, ctx),
  }
}

function checked(
  project: Project,
  rung: 1 | 2 | 3 | 4,
  ops: Operation[],
  ctx: DecideContext,
): OneOffWay {
  const result = applyAll(project, ops, ctx)
  return result.ok ? { ok: true, rung, ops } : { ok: false, faults: result.faults }
}

function oneOff(
  project: Project,
  screen: Screen,
  element: ScreenElement,
  wish: Wish,
  because: string,
  ctx: DecideContext,
): OneOffWay {
  const props = propsOf(ctx.registry, element.component)
  if (props === undefined) {
    return {
      ok: false,
      faults: [
        { path: 'element', message: `the vocabulary has no member \`${element.component}\`` },
      ],
    }
  }
  const id = element.id as string
  const { name, value } = wishProp(wish)
  const own = props.find((prop) => prop.name === name)
  if (own !== undefined && allows(own.type, value)) {
    return checked(
      project,
      1,
      [{ type: 'element.setProp', screen: screen.id, id, name, value }],
      ctx,
    )
  }
  if (words(because) < 4) {
    return {
      ok: false,
      faults: [
        {
          path: 'because',
          message: 'a one-off above rung 1 states its reason in at least four words',
        },
      ],
    }
  }
  const pairing = pairingOf(project, screen)
  const make = ctx.newId ?? newId
  const wrap = (
    component: string,
    wrapperProps: Record<string, unknown>,
    rung: 2 | 4,
  ): Operation => ({
    type: 'element.wrap',
    screen: screen.id,
    id,
    wrapper: {
      id: make('element'),
      component,
      props: wrapperProps,
      exception: { rung, because },
    } as ScreenElement,
  })

  if (wish.kind === 'density') {
    const target = belowTarget(
      withDensity(project, pairing.system, wish.value),
      pairing,
      ctx.registry,
    )
    if (target.length > 0) return { ok: false, faults: target }
    return checked(project, 2, [wrap('DensityScope', { value: wish.value }, 2)], ctx)
  }
  if (wish.kind === 'tone') {
    const contrast = contrastFaults(project, pairing, ctx.registry)
    if (contrast.length > 0) return { ok: false, faults: contrast }
    return checked(project, 2, [wrap('ToneScope', { value: 'inverse' }, 2)], ctx)
  }

  const field = patchFields(ctx.registry, props).find((candidate) => candidate.name === name)
  if (field !== undefined && allows(field.type, value)) {
    const patch = element.props?.['patch']
    const fields = isRecord(patch) && isRecord(patch['$object']) ? patch['$object'] : {}
    return checked(
      project,
      3,
      [
        {
          type: 'element.setProp',
          screen: screen.id,
          id,
          name: 'patch',
          value: { $object: { ...(fields as Record<string, ScreenValue>), [name]: value } },
        },
        { type: 'element.setException', screen: screen.id, id, exception: { rung: 3, because } },
      ],
      ctx,
    )
  }
  return checked(project, 4, [wrap('Bespoke', { reason: because }, 4)], ctx)
}

/** The class of a family a member reads, preferring the surface, then the control. */
function classRead(
  registry: SystemRegistry,
  member: string,
  family: 'radius' | 'inset',
): string | undefined {
  const classes =
    family === 'radius' ? ['surface', 'control', 'detail'] : ['surface', 'pane', 'list']
  const tokens = registry.components.find((component) => component.name === member)?.tokens ?? []
  return classes.find((name) => tokens.includes(`--pm-${family}-${name}`))
}

function systemUpdate(
  project: Project,
  screen: Screen,
  element: ScreenElement,
  wish: Wish,
  because: string,
  ctx: DecideContext,
): SystemWay {
  return systemWay(
    project,
    pairingOf(project, screen),
    memberOf(element.component),
    wish,
    because,
    ctx,
  )
}

/**
 * The system update for a wish on every element of a member, in the system of a pairing: the
 * operations, with what they reach, or the reason there is none. `decide` gives it for one
 * element of a screen; a one-off folded into the system (`foldOneOffs`) asks it for the member
 * the one-off changes.
 */
export function systemWay(
  project: Project,
  pairing: Pairing,
  member: string,
  wish: Wish,
  because: string,
  ctx: DecideContext,
): SystemWay {
  const invalid = wishFaults(wish)
  if (invalid.length > 0) return { ok: false, faults: invalid }
  const refuse = (message: string): SystemWay => ({
    ok: false,
    faults: [{ path: 'wish', message }],
  })
  let ops: Operation[]
  let change: Change | Change[]
  if (wish.kind === 'tone') {
    return refuse(
      'an inverse tone is where a section sits on the page, which a system does not decide',
    )
  }
  if (wish.kind === 'space' && wish.side === 'gap') {
    return refuse('a gap is the layout’s own choice, and the system has no class for it')
  }
  if (wish.kind === 'space' && wish.side !== 'p') {
    return refuse(
      'an inset exception sets every side, so the system has no update for one axis alone',
    )
  }
  if (wish.kind === 'density') {
    const built = setAxis(project, pairing.system, 'density', wish.value)
    if (!built.ok) return built
    ops = built.ops
    const before = tokenTable(project, pairing, ctx.registry)
    const after = tokenTable(
      withDensity(project, pairing.system, wish.value),
      pairing,
      ctx.registry,
    )
    const changed =
      before.ok && after.ok
        ? after.table.light
            .filter(
              (row) => before.table.light.find((old) => old.name === row.name)?.value !== row.value,
            )
            .map((row) => row.name)
        : []
    change = { kind: 'tokens', names: changed }
  } else {
    const family = wish.kind === 'radius' ? 'radius' : 'inset'
    const name = classRead(ctx.registry, member, family)
    if (name === undefined) {
      return refuse(`\`${member}\` reads no ${family} class, so no member exception reaches it`)
    }
    if (words(because) < 4) {
      return {
        ok: false,
        faults: [
          {
            path: 'because',
            message: 'a member exception states its reason in at least four words',
          },
        ],
      }
    }
    const exception = {
      component: member,
      family,
      class: name,
      step: wish.step,
      because,
    } as ComponentException
    const built = setMemberException(project, pairing.system, exception, ctx.registry)
    if (!built.ok) return built
    ops = built.ops
    change = { kind: 'exception', component: member, family, class: name } as Change
  }
  const result = applyAll(project, ops, ctx)
  if (!result.ok) return { ok: false, faults: result.faults }
  const known = new Set(
    contrastFaults(project, pairing, ctx.registry).map((fault) => fault.message),
  )
  const floors = [
    ...contrastFaults(result.project, pairing, ctx.registry).filter(
      (fault) => !known.has(fault.message),
    ),
    ...belowTarget(result.project, pairing, ctx.registry),
  ]
  if (floors.length > 0) return { ok: false, faults: floors }
  return {
    ok: true,
    system: pairing.system,
    ops,
    impact: impact(project, pairing.system, change, ctx.registry),
  }
}

/* -------------------------------------------------------------------------- */
/* The one-offs a project holds                                               */
/* -------------------------------------------------------------------------- */

/** An element that declares an exception, where it is, and the wish it makes. */
export interface OneOffPlace {
  /** The screen that holds the element; absent when a block holds it. */
  screen?: string
  /** The block that holds the element; absent when a screen holds it. */
  block?: string
  element: string
  component: string
  /** The member the one-off changes: the element's own, or the one a scope or zone wraps. */
  member: string
  rung: 2 | 3 | 4
  because: string
  /** What the one-off does, the same text for the same wish wherever it is made. */
  wish: string
}

const SCOPES = new Set(['DensityScope', 'ToneScope'])

/** The members a scope or a zone holds, looking through the scopes inside it. */
function membersInside(element: ScreenElement): string[] {
  return (element.children ?? [])
    .filter(isElementValue)
    .flatMap((child) =>
      SCOPES.has(child.component) ? membersInside(child) : [memberOf(child.component)],
    )
}

/** What a one-off does and to which member, in words that are equal for equal wishes. */
function wishOf(element: ScreenElement): { member: string; wish: string } {
  const props = element.props ?? {}
  const wrapped = membersInside(element)
  const inside = wrapped.length > 0 ? wrapped.join(' ') : memberOf(element.component)
  switch (element.component) {
    case 'DensityScope':
      return { member: inside, wish: `density ${String(props['value'])}` }
    case 'ToneScope':
      return { member: inside, wish: `tone ${String(props['value'])}` }
    case 'Bespoke':
    case 'ThirdParty':
      return {
        member: inside,
        wish: `${element.component.toLowerCase()} ${String(props['reason'] ?? props['library'] ?? '')}`,
      }
    default: {
      const patch = props['patch']
      const fields = isRecord(patch) && isRecord(patch['$object']) ? patch['$object'] : patch
      const sorted = isRecord(fields)
        ? Object.fromEntries(Object.entries(fields).sort(([a], [b]) => (a < b ? -1 : 1)))
        : fields
      return {
        member: memberOf(element.component),
        wish: `patch ${JSON.stringify(sorted ?? null)}`,
      }
    }
  }
}

/** Every element that declares an exception, in the project's order: screens, then blocks. */
export function oneOffs(project: Project): OneOffPlace[] {
  const found: OneOffPlace[] = []
  const walk = (root: ScreenElement, where: { screen: string } | { block: string }) => {
    for (const place of places(root)) {
      const node = place.node
      if (!isElementValue(node) || node.exception === undefined) continue
      found.push({
        ...where,
        element: node.id as string,
        component: node.component,
        rung: node.exception.rung as 2 | 3 | 4,
        because: node.exception.because,
        ...wishOf(node),
      })
    }
  }
  for (const id of project.manifest.screens) {
    const screen = project.screens[id]
    if (screen !== undefined) walk(screen.root, { screen: id })
  }
  for (const id of project.manifest.blocks) {
    const block = project.blocks[id]
    if (block !== undefined && isElementValue(block.root)) walk(block.root, { block: id })
  }
  return found
}

/** One-offs that make the same wish on the same member in more than one place. */
export interface Repeat {
  member: string
  wish: string
  rung: 2 | 3 | 4
  places: OneOffPlace[]
}

/**
 * The one-offs that repeat: the same wish on the same member in more than one place, which is
 * the sign to decide it in the system. Listed in the order their first place comes.
 */
export function repeated(project: Project): Repeat[] {
  const groups = new Map<string, Repeat>()
  for (const place of oneOffs(project)) {
    const key = `${place.rung} ${place.member} ${place.wish}`
    const group = groups.get(key) ?? {
      member: place.member,
      wish: place.wish,
      rung: place.rung,
      places: [],
    }
    group.places.push(place)
    groups.set(key, group)
  }
  return [...groups.values()].filter((group) => group.places.length > 1)
}
