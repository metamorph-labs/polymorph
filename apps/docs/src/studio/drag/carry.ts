import { memberWords } from '../screen/names'
import {
  dropOps,
  newElementWithData,
  newId,
  placeOf,
  readSpots,
  sameSpot,
  spotOfNodes,
  type Carried,
  type DropSpot,
  type Place,
  type Project,
  type Screen,
  type SpotReading,
} from '@polymorph/project'

import { withFirstContent } from '../insert/first-content'
import { placesById, shownScreen } from '../screen/layers'
import type { StudioSlotProps } from '../shell/slots'
import type { Carry } from './store'
import { carriedWords, refusalWords } from './words'

/**
 * What a designer picks up, and what a drop does: a new element of a member, a block placed, or
 * the selected nodes moved. Each is read against the screen once when it is picked up: every seat
 * with the check's verdict (`readSpots`), so the stage, the layers and the keys offer lawful spots
 * only. A drop is one step of history.
 */

/** A carry, or why nothing can be picked up. */
export type Picked = { ok: true; carry: Carry } | { ok: false; reason: string }

const picked = (
  project: Project,
  screen: Screen,
  carried: Carried,
  name: string,
  slot: StudioSlotProps,
): Picked => {
  const readings = readSpots(project, screen.id, carried, { registry: slot.registry })
  if (!readings.some((reading) => reading.verdict === 'lawful')) {
    const reason = readings.find((reading) => reading.reason !== undefined)?.reason
    return {
      ok: false,
      reason:
        reason === undefined
          ? `${name} can’t go anywhere on this screen.`
          : `${name} can’t go anywhere on this screen. ${refusalWords(reason)}`,
    }
  }
  return {
    ok: true,
    carry: {
      screen: screen.id,
      carried,
      name,
      by: 'pointer',
      readings,
      spot: null,
      refusal: null,
      refusedAt: null,
    },
  }
}

/** A new element of a member or a part, with sample data where it needs data, to put in. */
export function carryMember(slot: StudioSlotProps, member: string): Picked {
  const screen = shownScreen(slot.project, slot.view)
  if (screen === null) return { ok: false, reason: 'Add a screen first.' }
  const made = newElementWithData(slot.project, screen.id, member, slot.registry)
  if (!made.ok) {
    return {
      ok: false,
      reason: refusalWords(made.faults[0]?.message ?? `Can’t add ${memberWords(member)}`),
    }
  }
  return picked(
    slot.project,
    screen,
    { kind: 'new', node: withFirstContent(made.element), ops: made.ops },
    member,
    slot,
  )
}

/** A new placement of a block, to put in. */
export function carryBlock(slot: StudioSlotProps, block: string): Picked {
  const screen = shownScreen(slot.project, slot.view)
  if (screen === null) return { ok: false, reason: 'Add a screen first.' }
  const name = slot.project.blocks[block]?.name
  if (name === undefined) return { ok: false, reason: 'That block is gone.' }
  return picked(
    slot.project,
    screen,
    { kind: 'new', node: { $block: block, id: newId('element') } },
    `the block “${name}”`,
    slot,
  )
}

/** Nodes of the screen on show, to move. */
export function carryNodes(slot: StudioSlotProps, ids: readonly string[]): Picked {
  const screen = shownScreen(slot.project, slot.view)
  if (screen === null || ids.length === 0) return { ok: false, reason: 'Select something to move.' }
  if (ids.some((id) => id.includes('/'))) {
    return {
      ok: false,
      reason: 'This is part of a block. Move the whole block, or edit the block itself.',
    }
  }
  const held = placesById(screen)
  const nodes: Place[] = ids.flatMap((id) => {
    const place = held.get(id)
    return place === undefined ? [] : [place]
  })
  if (nodes.some((place) => place.seat.kind === 'root')) {
    return { ok: false, reason: 'The outermost element can’t be moved.' }
  }
  if (nodes.some((place) => place.seat.kind === 'nested')) {
    return {
      ok: false,
      reason: 'This comes from the screen’s data, so it can’t be moved.',
    }
  }
  return picked(
    slot.project,
    screen,
    { kind: 'move', ids },
    carriedWords(
      slot.project,
      nodes.map((place) => place.node),
    ),
    slot,
  )
}

/**
 * The readings a walk stops at: the lawful spots, and where moved nodes are now. The gaps on
 * either side of what is moved are one place to a person, so the walk stops at the first of them.
 */
export function stops(readings: readonly SpotReading[]): SpotReading[] {
  const walk: SpotReading[] = []
  for (const reading of readings) {
    if (reading.verdict === 'refused') continue
    const previous = walk.at(-1)
    const sameList =
      previous !== undefined &&
      previous.spot.parent === reading.spot.parent &&
      previous.spot.slot === reading.spot.slot
    if (reading.verdict === 'here' && previous?.verdict === 'here' && sameList) continue
    walk.push(reading)
  }
  return walk
}

/** The reading of a spot, if the carry has one. */
export const readingOf = (carry: Carry, spot: DropSpot): SpotReading | undefined =>
  carry.readings.find((reading) => sameSpot(reading.spot, spot))

/**
 * Where an insert starts: the first lawful spot after the selection. That is the gap just after
 * the last selected node, or after the nearest element around it with a lawful gap after it, and
 * failing those, the next lawful spot in reading order. With nothing selected, it is the end of
 * the screen.
 */
export function firstSpotAfter(
  screen: Screen,
  readings: readonly SpotReading[],
  selection: readonly string[],
): DropSpot | null {
  const lawful = readings.filter((reading) => reading.verdict === 'lawful')
  const isLawful = (spot: DropSpot) => lawful.some((reading) => sameSpot(reading.spot, spot))
  const last = selection.at(-1)?.split('/')[0]
  const end: DropSpot = { parent: screen.root.id, index: screen.root.children?.length ?? 0 }
  if (last === undefined) return isLawful(end) ? end : (lawful[0]?.spot ?? null)
  let place = placeOf(screen.root, last)
  let gap: DropSpot | null = null
  while (place !== undefined && place.parent !== null) {
    const seat = place.seat
    const after: DropSpot | null =
      seat.kind === 'children'
        ? { parent: place.parent.id, index: seat.index + 1 }
        : seat.kind === 'prop'
          ? { parent: place.parent.id, slot: seat.slot, index: seat.index + 1 }
          : null
    if (after !== null) {
      gap ??= after
      if (isLawful(after)) return after
    }
    place = placeOf(screen.root, place.parent.id)
  }
  // The next lawful spot after the first gap after the selection, in reading order.
  const from = gap === null ? -1 : readings.findIndex((reading) => sameSpot(reading.spot, gap))
  return lawful.find((reading) => readings.indexOf(reading) > from)?.spot ?? lawful[0]?.spot ?? null
}

/** Where a move starts: where the moved nodes are now. */
export function startOf(screen: Screen, carry: Carry): DropSpot | null {
  if (carry.carried.kind !== 'move') return null
  return spotOfNodes(screen, carry.carried.ids)
}

/** What a drop did, for the live region and the selection. */
export type Dropped =
  { ok: true; changed: boolean; label: string; selection: string[] } | { ok: false; reason: string }

/** The label of the step a drop makes. */
function labelOf(carry: Carry): string {
  if (carry.carried.kind === 'move') return `Move ${carry.name}`
  return '$block' in carry.carried.node
    ? `Place ${carry.name.replace(/^the block /, '')}`
    : `Insert ${carry.name}`
}

/**
 * Puts what is carried at its spot, as one step, and selects it there. A spot where moved nodes
 * already are changes nothing.
 */
export function dropCarry(slot: StudioSlotProps, carry: Carry): Dropped {
  const spot = carry.spot
  if (spot === null) return { ok: false, reason: 'It can’t go here.' }
  const reading = readingOf(carry, spot)
  const selection =
    carry.carried.kind === 'move' ? [...carry.carried.ids] : [carry.carried.node.id as string]
  if (reading?.verdict === 'here') return { ok: true, changed: false, label: '', selection }
  if (reading?.verdict !== 'lawful') {
    return { ok: false, reason: refusalWords(reading?.reason ?? 'It can’t go here.') }
  }
  const built = dropOps(slot.project, carry.screen, carry.carried, spot, {
    registry: slot.registry,
  })
  if (!built.ok) return { ok: false, reason: refusalWords(built.faults[0]?.message ?? '') }
  const label = labelOf(carry)
  const done = slot.dispatch(built.ops, { label })
  if (!done.ok) return { ok: false, reason: refusalWords(done.faults[0]?.message ?? '') }
  slot.setView({ screen: carry.screen, selection, hover: null })
  return { ok: true, changed: true, label, selection }
}
