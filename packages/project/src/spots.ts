/**
 * Where something may go on a screen: the spots a new element, a placed block or the nodes a
 * designer moves may be put, each checked the way the change itself would be.
 *
 * A spot is a gap in a list of nodes: an element's children, or a prop that takes something drawn
 * (a node-typed prop such as a Card's `footer` or an AppShell's `sidebar`). Gap 0 is before the
 * list's first item, and the last gap is after its last. A prop that holds nothing has one gap. A
 * prop that holds one node has two, before and after it, and a drop there makes the prop a list
 * of both. Text and the value forms (`$each`, `$when`) between children count as items.
 *
 * The seats are read from the tree and the vocabulary: every element of the screen, in reading
 * order, with its node-typed props first (those it holds, in the order they are written, then the
 * empty ones in the vocabulary's order) and its children after them. The verdict on each is the
 * project's own check, run on the project the drop would make (`applyAll`), so a spot listed
 * lawful takes the drop, and a seat listed refused refuses it with the check's reason.
 *
 * One rule here is stricter than the check: a component's part is offered only in its component
 * (`strayReason`). The check takes a Table's row in a Card, because a document may be
 * put together in any order. A person who drops one there sees something broken.
 *
 * The check is run once for each list, not once for each gap, where the gap cannot change the
 * answer: the usage rules read the order of Buttons and Separators among their siblings, and
 * nothing else the check reads depends on where in one list a node goes. A Button, a Separator
 * and a placed block (which may hold either) are checked at every gap. The law in `spots.test.ts`
 * holds the shortcut to the check gap by gap.
 */

import { takesNodeType } from '@polymorph/spec/validate'

import type { Project, ProjectRegistry, Screen, ScreenElement, ScreenValue } from './model'
import {
  applyAll,
  stage,
  type Built,
  type OpContext,
  type Operation,
  type OperationFault,
} from './ops'
import { idsIn, isRecord, placeOf, places, type Place } from './places'
import { isElementValue, isNode, isPlacement, type TreeNode } from './tree'

/** What is put somewhere: a node made for the drop, or nodes of the screen moved there. */
export type Carried =
  /**
   * A new element or placed block, with its id. `ops` are applied first, in the same group: the
   * inputs and the states' data a new element with sample data needs (`newElementWithData`).
   */
  | { kind: 'new'; node: TreeNode; ops?: readonly Operation[] }
  /** Nodes of the screen, by id, moved together and kept in the order the screen holds them. */
  | { kind: 'move'; ids: readonly string[] }

/** A gap in a list of nodes: in an element's children, or in one of its props. */
export interface DropSpot {
  /** The element whose list it is. */
  parent: string
  /** The prop, for a node-typed prop; the children when absent. */
  slot?: string
  /** The gap, counted in the list as it stands before anything moves: 0 is before its first item. */
  index: number
}

/** A seat of the screen, and what the check says of the carried nodes there. */
export interface SpotReading {
  spot: DropSpot
  /**
   * `lawful`: the carried nodes may go here. `refused`: the check refuses them here, or a part is
   * out of its component, for `reason`. `here`: where moved nodes are now, so a drop here changes nothing.
   */
  verdict: 'lawful' | 'refused' | 'here'
  /** Why, for a refused seat. */
  reason?: string
}

/** The members whose place among their siblings the usage rules read (`checkUsage`). */
const ORDERED_MEMBERS = new Set(['Button', 'Separator'])

/** The parts of a Table, each with what it goes straight into. */
const TABLE_PARTS: Readonly<Record<string, readonly string[]>> = {
  'Table.Head': ['Table'],
  'Table.Body': ['Table'],
  'Table.Foot': ['Table'],
  'Table.Row': ['Table.Head', 'Table.Body', 'Table.Foot'],
  'Table.Header': ['Table.Row'],
  'Table.Cell': ['Table.Row'],
}

/** What only a Table's parts go straight into. */
const TABLE_FRAME = new Set(Object.values(TABLE_PARTS).flat())

/**
 * The parts that go anywhere, because each holds elements and is not held by its component: a
 * group of avatars, a group of settings rows, and what a tour points at.
 */
const FREE_PARTS = new Set(['Avatar.Group', 'SettingsRow.Group', 'Tour.Target'])

/** What may stand between a part and its component: a component that only lays out. */
const LAYOUT = new Set(['Stack', 'Inline', 'Grid'])

/** The places of an AppShell its parts go in. The page it frames, its children, is not one. */
const SHELL_PLACES = new Set(['sidebar', 'sidebarFooter'])

/** An element that holds a spot, and which of its places the spot is in or under. */
interface Holder {
  member: string
  /** The prop; the children, or a place no operation reaches, when absent. */
  slot: string | undefined
}

/**
 * Why a node would be out of its place at a spot, or `null`. A Table's parts go in their order and
 * nothing else goes between them. Another component's part goes in its component, straight or
 * through layout and the component's other parts. `within` is what holds the spot, nearest first.
 * A placed block is not judged, because what it holds is the block's.
 */
function strayReason(node: TreeNode, within: readonly Holder[]): string | null {
  if (!isElementValue(node)) return null
  const member = node.component
  const parent = (within[0] as Holder).member
  const [owner, part] = member.split('.') as [string, string | undefined]
  const homes = TABLE_PARTS[member]
  if (homes !== undefined) {
    if (homes.includes(parent)) return null
    const names = homes.map((home) => `\`${home}\``)
    const last = names.pop() as string
    const either = names.length === 0 ? last : `${names.join(', ')} or ${last}`
    return `\`${member}\` goes only straight into ${either}`
  }
  if (TABLE_FRAME.has(parent)) {
    return `\`${member}\` goes in a cell of the table, not straight into \`${parent}\``
  }
  if (part === undefined || FREE_PARTS.has(member)) return null
  const home = within.find(
    (each) => !LAYOUT.has(each.member) && !each.member.startsWith(`${owner}.`),
  )
  if (owner === 'AppShell') {
    if (home?.member === owner && SHELL_PLACES.has(home.slot ?? '')) return null
    return `\`${member}\` goes only in the sidebar of \`${owner}\``
  }
  return home?.member === owner ? null : `\`${member}\` goes only straight into \`${owner}\``
}

/** Whether two spots are the same gap. */
export const sameSpot = (a: DropSpot, b: DropSpot): boolean =>
  a.parent === b.parent && a.slot === b.slot && a.index === b.index

/** The props of a member or a compound part, or an exception primitive, as the vocabulary has them. */
function propsOf(
  member: string,
  registry: ProjectRegistry,
): readonly { name: string; type: string }[] {
  const [owner, part] = member.split('.') as [string, string | undefined]
  const component = registry.components.find((candidate) => candidate.name === owner)
  if (part !== undefined) return component?.parts.find((each) => each.name === part)?.props ?? []
  return (
    component?.props ??
    registry.exceptions.primitives.find((candidate) => candidate.name === owner)?.props ??
    []
  )
}

/** The props of an element that take something drawn: those it holds first, then the empty ones. */
function nodeSlots(element: ScreenElement, registry: ProjectRegistry): string[] {
  const declared = propsOf(element.component, registry).filter(
    (prop) => prop.name !== 'children' && !prop.name.includes('.') && takesNodeType(prop.type),
  )
  const names = new Set(declared.map((prop) => prop.name))
  const written = Object.keys(element.props ?? {}).filter((name) => names.has(name))
  const empty = declared.map((prop) => prop.name).filter((name) => !written.includes(name))
  return [...written, ...empty]
}

/** Whether an element takes children, by the vocabulary. */
const takesChildren = (element: ScreenElement, registry: ProjectRegistry): boolean =>
  propsOf(element.component, registry).some((prop) => prop.name === 'children')

/** The list at a seat as it stands: the children, a prop's list, its one node, or nothing. */
function listAt(element: ScreenElement, slot: string | undefined): readonly unknown[] {
  if (slot === undefined) return element.children ?? []
  const held = element.props?.[slot]
  if (held === undefined) return []
  return Array.isArray(held) ? held : [held]
}

const idOf = (value: unknown): string | null =>
  isNode(value) && typeof value.id === 'string' ? value.id : null

/** The outermost of the nodes named, in the order the screen holds them. */
function outermostPlaces(screen: Screen, ids: readonly string[]): Place[] {
  const wanted = new Set(ids)
  const inside = new Set<string>()
  const found: Place[] = []
  for (const place of places(screen.root)) {
    const id = place.node.id as string
    if (inside.has(id) || !wanted.has(id)) continue
    found.push(place)
    for (const held of idsIn(place.node)) inside.add(held)
  }
  return found
}

/**
 * Every seat of a screen the carried nodes could be put in, in reading order, before any check:
 * each gap of each element's node-typed props and children. A seat inside the moved nodes is left
 * out, as a node cannot go into itself. The gaps where moved nodes already are come with `here`,
 * and so do both gaps of a prop whose one value is moved.
 */
export function seatsOf(
  screen: Screen,
  carried: Carried,
  registry: ProjectRegistry,
): { spot: DropSpot; here: boolean }[] {
  const moved = carried.kind === 'move' ? outermostPlaces(screen, carried.ids) : []
  const movedIds = new Set(moved.map((place) => place.node.id as string))
  const within = new Set(moved.flatMap((place) => idsIn(place.node)))
  const seats: { spot: DropSpot; here: boolean }[] = []

  /** The gaps of one list, with the seats of each node in it between them. */
  const list = (element: ScreenElement, slot: string | undefined) => {
    const items = listAt(element, slot)
    const single = slot !== undefined && items.length === 1 && !Array.isArray(element.props?.[slot])
    // A moved node that is a prop's one value leaves the prop empty: both gaps are where it is.
    if (single && movedIds.has(idOf(items[0]) ?? '')) {
      seats.push({ spot: spotOf(element, slot, 0), here: true })
      seats.push({ spot: spotOf(element, slot, 1), here: true })
      return
    }
    // The moved nodes in this list, by index, for the gaps where they already are.
    const at = items.flatMap((item, index) => (movedIds.has(idOf(item) ?? '') ? [index] : []))
    const contiguous =
      at.length > 0 &&
      at.length === movedIds.size &&
      at.every((index, step) => index === (at[0] as number) + step)
    const here = (gap: number) =>
      contiguous && gap >= (at[0] as number) && gap <= (at.at(-1) as number) + 1
    items.forEach((item, index) => {
      seats.push({ spot: spotOf(element, slot, index), here: here(index) })
      visit(item)
    })
    seats.push({ spot: spotOf(element, slot, items.length), here: here(items.length) })
  }

  /** The seats in a node, and in the value forms an item may be. */
  const visit = (value: unknown) => {
    if (isPlacement(value)) return
    if (isElementValue(value)) {
      if (within.has(value.id)) return
      for (const slot of nodeSlots(value, registry)) list(value, slot)
      if (takesChildren(value, registry)) list(value, undefined)
      else for (const child of value.children ?? []) visit(child)
      return
    }
    if (Array.isArray(value)) {
      value.forEach(visit)
      return
    }
    if (!isRecord(value)) return
    if (typeof value['$each'] === 'string') visit(value['element'])
    else if (typeof value['$when'] === 'string' && isRecord(value['cases'])) {
      for (const branch of Object.values(value['cases'])) visit(branch)
    }
  }

  visit(screen.root)
  return seats
}

const spotOf = (element: ScreenElement, slot: string | undefined, index: number): DropSpot => ({
  parent: element.id,
  ...(slot === undefined ? {} : { slot }),
  index,
})

/** The element a spot is in, on a screen as it stands. */
function parentAt(screen: Screen, spot: DropSpot): ScreenElement | null {
  const node = placeOf(screen.root, spot.parent)?.node
  return node !== undefined && isElementValue(node) ? node : null
}

const refused = (path: string, message: string): Built => ({
  ok: false,
  faults: [{ path, message }],
})

/**
 * The prop at a spot, made a list when it holds one node, so a second can go beside it: one
 * `element.setProp`, or nothing.
 */
function listed(screenId: string, element: ScreenElement, slot: string | undefined): Operation[] {
  if (slot === undefined) return []
  const held = element.props?.[slot]
  if (held === undefined || Array.isArray(held)) return []
  return [
    {
      type: 'element.setProp',
      screen: screenId,
      id: element.id,
      name: slot,
      value: [held] as ScreenValue,
    },
  ]
}

/**
 * The operations that put the carried nodes at a spot, as one group: an insert of a new node, or
 * a move of each moved node, in the order the screen holds them, so they stand side by side in
 * that order. A prop that holds one node becomes a list first. The group is not checked here;
 * `applyAll` checks it.
 */
export function dropOps(
  project: Project,
  screenId: string,
  carried: Carried,
  spot: DropSpot,
  ctx: OpContext,
): Built {
  const screen = project.screens[screenId]
  if (screen === undefined) return refused('screen', 'the project has no such screen')
  const parent = parentAt(screen, spot)
  if (parent === null)
    return refused('spot.parent', `the screen holds no element \`${spot.parent}\``)
  const items = listAt(parent, spot.slot)
  if (spot.index < 0 || spot.index > items.length) {
    return refused('spot.index', 'is past the end of the list')
  }
  const slotted = spot.slot === undefined ? {} : { slot: spot.slot }

  if (carried.kind === 'new') {
    return {
      ok: true,
      ops: [
        ...(carried.ops ?? []),
        ...listed(screenId, parent, spot.slot),
        {
          type: 'element.insert',
          screen: screenId,
          parent: parent.id,
          ...slotted,
          index: spot.index,
          node: carried.node,
        },
      ],
    }
  }

  const moved = outermostPlaces(screen, carried.ids)
  if (moved.length === 0) return refused('carried.ids', 'the screen holds none of these nodes')
  const movedIds = new Set(moved.map((place) => place.node.id as string))
  if (moved.some((place) => idsIn(place.node).includes(spot.parent))) {
    return refused('spot.parent', 'a node cannot go into itself')
  }
  // How many items that stay come before the gap: the moved nodes go after the last of them.
  const before = items.slice(0, spot.index).filter((item) => !movedIds.has(idOf(item) ?? '')).length

  const ops: Operation[] = []
  let current = project
  let previous: string | null = null
  for (const place of moved) {
    const id = place.node.id as string
    const now = current.screens[screenId] as Screen
    const target = parentAt(now, spot) as ScreenElement
    const wrap = listed(screenId, target, spot.slot)
    const held = wrap.length > 0 ? [target.props?.[spot.slot as string]] : listAt(target, spot.slot)
    // The list as it is once this node has left it, which is how `element.move` counts.
    const rest = held.filter((item) => idOf(item) !== id)
    let index: number
    if (previous !== null) {
      index = rest.findIndex((item) => idOf(item) === previous) + 1
    } else if (before === 0) {
      index = 0
    } else {
      let staying = 0
      index = rest.length
      for (const [at, item] of rest.entries()) {
        if (movedIds.has(idOf(item) ?? '')) continue
        staying += 1
        if (staying === before) {
          index = at + 1
          break
        }
      }
    }
    const step: Operation[] = [
      ...wrap,
      {
        type: 'element.move',
        screen: screenId,
        id,
        parent: target.id,
        ...slotted,
        index,
        ...(spot.slot !== undefined && held.length === 0 && moved.length > 1
          ? { list: true as const }
          : {}),
      },
    ]
    const staged = stage(current, step, ctx)
    if (!staged.ok) return { ok: false, faults: staged.faults }
    ops.push(...step)
    current = staged.project
    previous = id
  }
  return { ok: true, ops }
}

/** The first fault's message, as the reason a seat refuses the drop. */
const reasonOf = (faults: readonly OperationFault[]): string =>
  faults[0]?.message ?? 'the check refuses it here'

/** Whether where in a list the carried nodes go can change the check's answer. */
function ordered(screen: Screen, carried: Carried): boolean {
  const tops: TreeNode[] =
    carried.kind === 'new'
      ? [carried.node]
      : outermostPlaces(screen, carried.ids).map((place) => place.node)
  return tops.some(
    (node) =>
      isPlacement(node) ||
      (isElementValue(node) && ORDERED_MEMBERS.has(node.component.split('.')[0] as string)),
  )
}

/**
 * Every seat of a screen, in reading order, with the check's verdict on putting the carried nodes
 * there (`SpotReading`). Nodes inside a placed block (`<placement>/<element>`) are the block's,
 * and are moved in the block, so carrying one finds no seat.
 */
export function readSpots(
  project: Project,
  screenId: string,
  carried: Carried,
  ctx: OpContext,
): SpotReading[] {
  const screen = project.screens[screenId]
  if (screen === undefined) return []
  if (carried.kind === 'move' && carried.ids.some((id) => id.includes('/'))) return []
  const seats = seatsOf(screen, carried, ctx.registry)
  const byOrder = ordered(screen, carried)
  // The verdict of a list, by the gap first checked in it, where the gap cannot change it.
  const lists = new Map<string, { ok: true } | { ok: false; reason: string }>()
  const nodes: TreeNode[] =
    carried.kind === 'new'
      ? [carried.node]
      : outermostPlaces(screen, carried.ids).map((place) => place.node)
  const held = new Map(places(screen.root).map((place) => [place.node.id, place]))
  /** What holds a spot, nearest first. */
  const holders = (spot: DropSpot): Holder[] => {
    const around: Holder[] = []
    let place = held.get(spot.parent)
    let slot = spot.slot
    while (place !== undefined) {
      if (isElementValue(place.node)) around.push({ member: place.node.component, slot })
      slot = place.seat.kind === 'prop' ? place.seat.slot : undefined
      place = place.parent === null ? undefined : held.get(place.parent.id)
    }
    return around
  }
  const judge = (spot: DropSpot): { ok: true } | { ok: false; reason: string } => {
    const within = holders(spot)
    for (const node of nodes) {
      const stray = strayReason(node, within)
      if (stray !== null) return { ok: false, reason: stray }
    }
    const built = dropOps(project, screenId, carried, spot, ctx)
    if (!built.ok) return { ok: false, reason: reasonOf(built.faults) }
    const applied = applyAll(project, built.ops, ctx)
    return applied.ok ? { ok: true } : { ok: false, reason: reasonOf(applied.faults) }
  }
  return seats.map(({ spot, here }) => {
    if (here) return { spot, verdict: 'here' }
    const key = `${spot.parent}\u0000${spot.slot ?? ''}`
    let verdict = byOrder ? undefined : lists.get(key)
    if (verdict === undefined) {
      verdict = judge(spot)
      if (!byOrder) lists.set(key, verdict)
    }
    return verdict.ok
      ? { spot, verdict: 'lawful' }
      : { spot, verdict: 'refused', reason: verdict.reason }
  })
}

/** Every spot the carried nodes may go on a screen, in reading order. */
export function lawfulSpots(
  project: Project,
  screenId: string,
  carried: Carried,
  ctx: OpContext,
): DropSpot[] {
  return readSpots(project, screenId, carried, ctx)
    .filter((reading) => reading.verdict === 'lawful')
    .map((reading) => reading.spot)
}

/** The gap where moved nodes are now, when they stand side by side: the first gap beside them. */
export function spotOfNodes(screen: Screen, ids: readonly string[]): DropSpot | null {
  const moved = outermostPlaces(screen, ids)
  const first = moved[0]
  if (first === undefined || first.parent === null) return null
  const seat = first.seat
  if (seat.kind === 'children') return { parent: first.parent.id, index: seat.index }
  if (seat.kind === 'prop') return { parent: first.parent.id, slot: seat.slot, index: seat.index }
  return null
}
