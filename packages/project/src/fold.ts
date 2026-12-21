/**
 * What becomes of a one-off once it is made: it is undone, or it is folded into the system.
 *
 * A one-off (`decide.ts`) keeps a change on one element through the exception ladder: a scope or
 * a zone around it, or its `patch` with a declared exception. Undoing it takes the scope or zone
 * away, or the patch and its exception, so the element draws as the system says again. Folding it
 * makes the system decide what the one-off said, for every element of the member, and then undoes
 * the one-off, and every other one-off that said the same, since the system now says it.
 */

import {
  DENSITIES,
  RADIUS_STEPS,
  systemWay,
  type DecideContext,
  type OneOffPlace,
  type Wish,
} from './decide'
import { blockEdit, blockReach } from './blocks'
import { pairingOf, type Impact } from './impact'
import type { Pairing, Project, ScreenElement } from './model'
import { applyAll, type Built, type OpContext, type Operation, type OperationFault } from './ops'
import { isRecord, placeOf } from './places'
import { isElementValue } from './tree'

const refused = (path: string, message: string): { ok: false; faults: OperationFault[] } => ({
  ok: false,
  faults: [{ path, message }],
})

/** The element a one-off is declared on, in the screen or the block that holds it. */
function elementOf(project: Project, place: OneOffPlace): ScreenElement | undefined {
  const root =
    place.screen !== undefined
      ? project.screens[place.screen]?.root
      : place.block !== undefined
        ? project.blocks[place.block]?.root
        : undefined
  const node = root === undefined ? undefined : placeOf(root, place.element)?.node
  return node !== undefined && isElementValue(node) ? node : undefined
}

/** The wrappers a one-off is: the scopes of rung 2 and the zones of rung 4. */
const WRAPPERS = new Set(['DensityScope', 'ToneScope', 'Bespoke', 'ThirdParty'])

/**
 * The operations that undo a one-off: a scope or a zone is unwrapped, so what it held stands in
 * its place, and a patch is removed with its exception. In a block, the block changes, so the
 * one-off is undone wherever the block is placed.
 */
export function undoOneOff(project: Project, place: OneOffPlace, ctx: OpContext): Built {
  const element = elementOf(project, place)
  if (element === undefined || element.exception === undefined) {
    return refused('place', 'the one-off is not there any more')
  }
  if (element.component === 'ThirdParty') {
    return refused(
      'place',
      'a part from another library has nothing of the system to fall back on — remove it, or ask for a member that does its job',
    )
  }
  // In a block, `blockEdit` names the screen that holds the block's tree while it changes.
  const screen = place.screen ?? ''
  const ops: Operation[] = WRAPPERS.has(element.component)
    ? [{ type: 'element.unwrap', screen, id: element.id }]
    : [
        { type: 'element.setProp', screen, id: element.id, name: 'patch' },
        { type: 'element.setException', screen, id: element.id },
      ]
  if (place.screen !== undefined) return { ok: true, ops }
  return blockEdit(project, place.block as string, ops, ctx)
}

/** The wishes a one-off makes, or why the system has no way to say it. */
export type OneOffWishes = { ok: true; wishes: Wish[] } | { ok: false; faults: OperationFault[] }

/** The wishes a one-off makes: a density, an inverse tone, or the steps its patch sets. */
export function wishesOf(project: Project, place: OneOffPlace): OneOffWishes {
  const element = elementOf(project, place)
  if (element === undefined) return refused('place', 'the one-off is not there any more')
  const props = element.props ?? {}
  switch (element.component) {
    case 'DensityScope': {
      const value = props['value']
      return (DENSITIES as readonly unknown[]).includes(value)
        ? { ok: true, wishes: [{ kind: 'density', value } as Wish] }
        : refused('place', 'the scope names no density')
    }
    case 'ToneScope':
      return { ok: true, wishes: [{ kind: 'tone', value: 'inverse' }] }
    case 'Bespoke':
    case 'ThirdParty':
      return refused(
        'place',
        'a zone is drawn outside the system, so the system has nothing to take from it — ask for a member that does its job',
      )
  }
  const patch = props['patch']
  const fields = isRecord(patch) && isRecord(patch['$object']) ? patch['$object'] : patch
  if (!isRecord(fields)) return refused('place', 'the one-off sets nothing the system can take')
  const wishes: Wish[] = []
  for (const [name, value] of Object.entries(fields)) {
    if (name === 'radius' && (RADIUS_STEPS as readonly unknown[]).includes(value)) {
      wishes.push({ kind: 'radius', step: value as (typeof RADIUS_STEPS)[number] })
    } else if (['p', 'px', 'py', 'gap'].includes(name) && Number.isInteger(value)) {
      wishes.push({ kind: 'space', side: name as 'p' | 'px' | 'py' | 'gap', step: value as number })
    } else {
      return refused('place', `the one-off sets \`${name}\`, which no system setting holds`)
    }
  }
  return wishes.length > 0
    ? { ok: true, wishes }
    : refused('place', 'the one-off sets nothing the system can take')
}

/** The pairing a one-off is drawn in: its screen's, or for a block, the first screen's that draws it. */
function pairingFor(project: Project, place: OneOffPlace): Pairing {
  const screen =
    place.screen ??
    (place.block === undefined ? undefined : blockReach(project, place.block).screens[0]?.screen)
  const held = screen === undefined ? undefined : project.screens[screen]
  return held === undefined ? project.manifest.main : pairingOf(project, held)
}

/** What folding one-offs into the system made, or why it cannot. */
export type Folded =
  | {
      ok: true
      ops: Operation[]
      /** The system that now says what the one-offs said. */
      system: string
      /** What the system change reaches, one for each wish. */
      impact: Impact[]
      /** The one-offs undone, since the system now says what they said. */
      folded: OneOffPlace[]
    }
  | { ok: false; faults: OperationFault[] }

/**
 * The operations that fold one-offs into the system: the system update for what the first one
 * says (`systemWay`), with its reason as the update's reason, then each one-off undone. The
 * one-offs are those of one wish on one member (`repeated` groups them). Only those drawn in the
 * first one's system are folded; a one-off on a screen that wears another system stays.
 */
export function foldOneOffs(
  project: Project,
  places: readonly OneOffPlace[],
  ctx: DecideContext,
): Folded {
  const first = places[0]
  if (first === undefined) return refused('places', 'name a one-off to fold')
  const read = wishesOf(project, first)
  if (!read.ok) return read
  const pairing = pairingFor(project, first)
  const folded = places.filter(
    (place) => place.screen === undefined || pairingFor(project, place).system === pairing.system,
  )
  let current = project
  const ops: Operation[] = []
  const impact: Impact[] = []
  for (const wish of read.wishes) {
    const way = systemWay(current, pairing, first.member, wish, first.because, ctx)
    if (!way.ok) return way
    const applied = applyAll(current, way.ops, ctx)
    if (!applied.ok) return { ok: false, faults: applied.faults }
    ops.push(...way.ops)
    impact.push(way.impact)
    current = applied.project
  }
  for (const place of folded) {
    const undone = undoOneOff(current, place, ctx)
    if (!undone.ok) return undone
    const applied = applyAll(current, undone.ops, ctx)
    if (!applied.ok) return { ok: false, faults: applied.faults }
    ops.push(...undone.ops)
    current = applied.project
  }
  return { ok: true, ops, system: pairing.system, impact, folded }
}
