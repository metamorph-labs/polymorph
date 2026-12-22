import { sameSpot, type DropSpot, type Place, type ScreenElement } from '@polymorph/project'

import type { StageModel } from './stage'
import { itemsAt } from './stage'
import type { Found } from './store'

/**
 * Where a drop goes in the layers, and how the tree draws it. The tree's rows are the screen's
 * elements and the places in them, so a spot is a line before or after a row, at that row's
 * level, or the row of an element that holds nothing there yet.
 *
 * Over an element's row, the top quarter is the gap before it and the bottom quarter the gap after
 * it, in what holds it; the middle puts it inside the element, at the end. An open branch's bottom
 * quarter puts it inside too, first, since its first row is drawn just below. A row of an element
 * that holds nothing has only a top half and a bottom half.
 */

/** Where the tree draws a spot. */
export interface LayerMark {
  /** The row it is drawn at. */
  id: string
  /** A line before or after the row, or the row itself for an element that holds nothing there. */
  at: 'before' | 'after' | 'into'
}

const isNode = (value: unknown): value is { id: string } =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as { id?: unknown }).id === 'string' &&
  ('component' in value || '$block' in value)

/** The row and edge a spot is drawn at. */
export function layerMarkOf(places: ReadonlyMap<string, Place>, spot: DropSpot): LayerMark | null {
  const parent = places.get(spot.parent)?.node
  if (parent === undefined || !('component' in parent)) return null
  const all = itemsAt(parent as ScreenElement, spot.slot)
  const after = all.slice(spot.index).find(isNode)
  if (after !== undefined) return { id: after.id, at: 'before' }
  const before = all.slice(0, spot.index).findLast(isNode)
  if (before !== undefined) return { id: before.id, at: 'after' }
  return { id: spot.parent, at: 'into' }
}

/** The part of a row the pointer is over. */
export type RowZone = 'before' | 'into' | 'into-first' | 'after'

/**
 * The zone of a row at a share of its height from its top: 0 at the top, 1 at the bottom. `holds`
 * is whether the row's element takes content, and `open` whether its branch is open below it.
 */
export function zoneOf(share: number, holds: boolean, open: boolean): RowZone {
  if (!holds) return share < 0.5 ? 'before' : 'after'
  if (share < 0.25) return 'before'
  if (share > 0.75) return open ? 'into-first' : 'after'
  return 'into'
}

const nothing: Found = { spot: null, refusal: null, refusedAt: null }

/** The spot of a reading if it may be dropped at, else why not and where. */
function judged(model: StageModel, spot: DropSpot, at: string): Found {
  const reading = model.readings.find((each) => sameSpot(each.spot, spot))
  if (reading === undefined) return nothing
  if (reading.verdict !== 'refused') return { spot: reading.spot, refusal: null, refusedAt: null }
  return { spot: null, refusal: reading.reason ?? null, refusedAt: at }
}

/** The spot inside an element: its first or its last that takes the drop, in reading order. */
function inside(model: StageModel, id: string, first: boolean): Found {
  const seats = model.readings.filter((reading) => reading.spot.parent === id)
  const taking = seats.filter((reading) => reading.verdict !== 'refused')
  const chosen = first ? taking[0] : taking.at(-1)
  if (chosen !== undefined) return { spot: chosen.spot, refusal: null, refusedAt: null }
  const element = model.places.get(id)?.node
  if (element === undefined || !('component' in element)) return nothing
  if (!model.holdsContent(element as ScreenElement)) return nothing
  const reason = seats.find((reading) => reading.reason !== undefined)?.reason ?? null
  return { spot: null, refusal: reason, refusedAt: reason === null ? null : id }
}

/** The spot at a row of the tree, for the zone of the row the pointer is over. */
export function layerSpotAt(model: StageModel, row: string, zone: RowZone): Found {
  const place = /^place:(.+):([^:]+)$/.exec(row)
  if (place !== null) {
    const [, element = '', slot = ''] = place
    const node = model.places.get(element)?.node
    if (node === undefined || !('component' in node) || model.carried.has(element)) return nothing
    const count = itemsAt(node as ScreenElement, slot).length
    return judged(model, { parent: element, slot, index: zone === 'before' ? 0 : count }, element)
  }
  const at = model.places.get(row)
  if (at === undefined) return nothing
  // Inside what is carried is nowhere; beside it is where it is now.
  const moved = model.carried.has(row)
  const top = moved && (at.parent === null || !model.carried.has(at.parent.id))
  if (moved && !top) return nothing
  const seat = at.seat
  // Beside an element drawn from data is no place of its own: its list or its choice is.
  if (seat.kind === 'nested' && (moved || !zone.startsWith('into'))) return nothing
  if (seat.kind === 'root' || seat.kind === 'nested' || zone === 'into' || zone === 'into-first') {
    if (moved) return nothing
    return inside(model, row, zone === 'into-first')
  }
  const parent = at.parent
  if (parent === null) return nothing
  const index = seat.index + (zone === 'after' ? 1 : 0)
  const spot: DropSpot =
    seat.kind === 'prop'
      ? { parent: parent.id, slot: seat.slot, index }
      : { parent: parent.id, index }
  return judged(model, spot, parent.id)
}
