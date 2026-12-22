/**
 * Blocks as a designer works with them: a selection saved as a block, a block placed after a
 * selection, a placement detached into plain elements, a change made where a block is placed, and
 * where a block is drawn.
 *
 * A block is one element tree the project keeps once (`blocks/<name>.json`) and screens place
 * (`{ "$block": <block id>, "id": <placement id> }`). The run-time walk names an element of a
 * placed block `<placement id>/<element id>`, and so do arrows, threads and Studio's selection
 * (`check.ts`, `@polymorph/spec`'s `lower.ts`). The element operations refuse such an address,
 * because the element is the block's and changes in every place the block is placed. The helpers
 * here build the operations that do each job, the way `duplicateScreen` and `removeElement` do:
 * the caller applies them as one group, and the checker reads the project they make.
 *
 * Every helper keeps lasting ids where the thing stays the same thing. Elements saved as a block
 * keep their ids, and an arrow or a thread on one is repointed through the new placement. A
 * detached placement is a copy, so its elements get fresh ids, and an arrow or a thread on the
 * placement's elements follows them to the copy.
 */

import { newId, type IdKind } from './ids'
import type { Block, Project, Screen, ScreenElement, ScreenValue } from './model'
import { kebab } from './names'
import {
  freshIds,
  stage,
  type Built,
  type OpContext,
  type Operation,
  type OperationFault,
} from './ops'
import { equal, idsIn, isRecord, placeOf, places, type Place } from './places'
import { isElementValue, isPlacement, nodesOf, placedBlocks, type TreeNode } from './tree'

const refusal = (path: string, message: string): { ok: false; faults: OperationFault[] } => ({
  ok: false,
  faults: [{ path, message }],
})

/* -------------------------------------------------------------------------- */
/* Addresses                                                                  */
/* -------------------------------------------------------------------------- */

/** Whether a selection id names an element of a placed block: `<placement id>/<element id>`. */
export const isBlockAddress = (id: string): boolean => id.includes('/')

/** An element of a placed block, found through the placements its address walks. */
export interface BlockAddress {
  /** The placement in the screen's own tree the address starts at. */
  placement: string
  /** The placements walked, outermost first: the screen's own, then each inside a block. */
  chain: string[]
  /** The block that holds the element: the block of the last placement walked. */
  block: string
  /** The element's id in that block's tree. */
  element: string
}

/**
 * The block and element an address names on a screen: `<placement>/<element>`, or through blocks
 * placed inside blocks, `<placement>/<placement>/<element>`. Faults when a part of it is gone.
 */
export function readAddress(
  project: Project,
  screenId: string,
  address: string,
): BlockAddress | OperationFault[] {
  const screen = project.screens[screenId]
  if (screen === undefined) return [{ path: 'screen', message: 'the project has no such screen' }]
  const parts = address.split('/')
  const element = parts.pop() as string
  if (parts.length === 0)
    return [{ path: 'id', message: `\`${address}\` names no element of a block` }]
  let root: ScreenElement = screen.root
  let block = ''
  for (const id of parts) {
    const node = placeOf(root, id)?.node
    if (node === undefined || !isPlacement(node)) {
      return [{ path: 'id', message: `\`${id}\` is no placed block on the screen` }]
    }
    const held = project.blocks[node.$block]
    if (held === undefined)
      return [{ path: 'id', message: `the project has no block \`${node.$block}\`` }]
    block = held.id
    root = held.root
  }
  if (placeOf(root, element) === undefined) {
    return [{ path: 'id', message: `the block holds no element \`${element}\`` }]
  }
  return { placement: parts[0] as string, chain: parts, block, element }
}

/* -------------------------------------------------------------------------- */
/* Where a block is drawn                                                     */
/* -------------------------------------------------------------------------- */

/** One placement of a block: in a screen's own tree, or in another block's. */
export interface PlacementPlace {
  screen?: string
  block?: string
  placement: string
}

/** Each place a block is placed directly, screens first in the project's order, then blocks. */
export function placementsOf(project: Project, blockId: string): PlacementPlace[] {
  const found: PlacementPlace[] = []
  const walk = (root: ScreenElement, where: { screen: string } | { block: string }) => {
    for (const { node } of nodesOf(root)) {
      if (isPlacement(node) && node.$block === blockId) {
        found.push({ ...where, placement: node.id })
      }
    }
  }
  for (const id of project.manifest.screens) {
    const screen = project.screens[id]
    if (screen !== undefined) walk(screen.root, { screen: id })
  }
  for (const id of project.manifest.blocks) {
    const block = project.blocks[id]
    if (block !== undefined && id !== blockId) walk(block.root, { block: id })
  }
  return found
}

/** Where a block is drawn: each screen with how many times, and the blocks that place it. */
export interface BlockReach {
  block: string
  /** Every screen that draws the block, directly or inside another block, in the project's order. */
  screens: { screen: string; name: string; count: number }[]
  /** How many times the screens draw it, all together. */
  count: number
  /** The blocks that place it directly, by id. */
  blocks: string[]
}

/** How often each block draws `target`, through the blocks it places in turn. */
function drawCounter(project: Project, target: string) {
  const known = new Map<string, number>()
  const inside = (root: ScreenElement, seen: ReadonlySet<string>): number => {
    let count = 0
    for (const { node } of nodesOf(root)) {
      if (!isPlacement(node)) continue
      if (node.$block === target) count += 1
      else count += drawn(node.$block, seen)
    }
    return count
  }
  const drawn = (block: string, seen: ReadonlySet<string>): number => {
    const held = known.get(block)
    if (held !== undefined) return held
    // A block placed inside itself is the checker's fault; here it draws nothing more.
    if (seen.has(block)) return 0
    const root = project.blocks[block]?.root
    const count = root === undefined ? 0 : inside(root, new Set([...seen, block]))
    known.set(block, count)
    return count
  }
  return (root: ScreenElement) => inside(root, new Set([target]))
}

/** Where a block is drawn, which is what a change to it reaches. */
export function blockReach(project: Project, blockId: string): BlockReach {
  const count = drawCounter(project, blockId)
  const screens = project.manifest.screens.flatMap((id) => {
    const screen = project.screens[id]
    if (screen === undefined) return []
    const drawn = count(screen.root)
    return drawn > 0 ? [{ screen: id, name: screen.name, count: drawn }] : []
  })
  return {
    block: blockId,
    screens,
    count: screens.reduce((total, screen) => total + screen.count, 0),
    blocks: placementsOf(project, blockId).flatMap((place) =>
      place.block === undefined ? [] : [place.block],
    ),
  }
}

/* -------------------------------------------------------------------------- */
/* Seats                                                                      */
/* -------------------------------------------------------------------------- */

/** Where a node goes: into an element's children, or into one of its props. */
export interface Spot {
  parent: string
  slot?: string
  index: number
  /** Set when the prop holds a list, so a list left empty on the way is written as one again. */
  list?: true
}

/** The spot a node had: the one an insert puts a node into to stand where it stood. */
function spotOf(place: Place): Spot | null {
  const parent = place.parent?.id
  if (parent === undefined) return null
  if (place.seat.kind === 'children') return { parent, index: place.seat.index }
  if (place.seat.kind === 'prop') {
    return {
      parent,
      slot: place.seat.slot,
      index: place.seat.index,
      ...(place.seat.list ? { list: true as const } : {}),
    }
  }
  return null
}

/**
 * The spot just after a node, for something put in after a selection. A node that is the only
 * value of a prop, or sits inside a list drawn from an input, has no spot after it, so the spot
 * is after the nearest element around it that has one. The root, and no node at all, give the end
 * of the root's children. An element of a placed block gives the spot after its placement.
 */
export function spotAfter(screen: Screen, id?: string): Spot {
  const end: Spot = { parent: screen.root.id, index: screen.root.children?.length ?? 0 }
  if (id === undefined) return end
  let place = placeOf(screen.root, id.split('/')[0] as string)
  while (place !== undefined) {
    const seat = place.seat
    if (seat.kind === 'root') return end
    if (seat.kind === 'children' || (seat.kind === 'prop' && seat.list)) {
      const spot = spotOf(place) as Spot
      return { ...spot, index: spot.index + 1 }
    }
    const parent = place.parent
    place = parent === null ? undefined : placeOf(screen.root, parent.id)
  }
  return end
}

const insert = (screen: string, spot: Spot, node: TreeNode): Operation => ({
  type: 'element.insert',
  screen,
  parent: spot.parent,
  ...(spot.slot === undefined ? {} : { slot: spot.slot }),
  index: spot.index,
  node,
  ...(spot.list ? { list: true as const } : {}),
})

/* -------------------------------------------------------------------------- */
/* Arrows and threads that follow                                             */
/* -------------------------------------------------------------------------- */

/**
 * The operations that point the arrows and threads on a screen's elements at new addresses.
 * `moved` gives an element's new address from its old one, or `undefined` to leave it.
 */
function repointed(
  project: Project,
  screen: string,
  moved: (address: string) => string | undefined,
): Operation[] {
  const ops: Operation[] = []
  for (const arrow of project.canvas.arrows) {
    if (arrow.from.screen !== screen) continue
    const element = moved(arrow.from.element)
    if (element !== undefined) {
      ops.push({ type: 'arrow.set', id: arrow.id, from: { screen, element } })
    }
  }
  project.comments.forEach((thread, index) => {
    const on = thread.on
    if ('note' in on || on.screen !== screen || on.element === undefined) return
    const element = moved(on.element)
    if (element === undefined) return
    ops.push(
      { type: 'thread.remove', id: thread.id },
      { type: 'thread.add', thread: { ...thread, on: { ...on, element } }, index },
    )
  })
  return ops
}

/* -------------------------------------------------------------------------- */
/* Saving a selection as a block                                              */
/* -------------------------------------------------------------------------- */

/** The layout members whose own layout a group of their children keeps when it is saved. */
const LAYOUTS: Readonly<Record<string, readonly string[]>> = {
  Stack: ['gap', 'align', 'justify'],
  Inline: ['gap', 'align', 'justify', 'wrap'],
}

/**
 * The element that holds siblings saved together: a `Stack` or an `Inline` laid out as their
 * parent lays them out when the parent is one, and a `Stack` otherwise.
 */
function holder(parent: ScreenElement, slot: string | undefined, id: string): ScreenElement {
  const keeps = slot === undefined ? LAYOUTS[parent.component] : undefined
  if (keeps === undefined) return { id, component: 'Stack' }
  const props = Object.fromEntries(
    keeps.flatMap((name) => {
      const value = parent.props?.[name]
      return value === undefined ? [] : [[name, value]]
    }),
  ) as Record<string, ScreenValue>
  return {
    id,
    component: parent.component,
    ...(Object.keys(props).length > 0 ? { props } : {}),
  }
}

/** A block name no block of the project writes to the same file: the name, then with a number. */
export function freeBlockName(project: Project, name: string): string {
  const taken = new Set(Object.values(project.blocks).map((block) => kebab(block.name)))
  const trimmed = name.trim()
  if (!taken.has(kebab(trimmed))) return trimmed
  for (let n = 2; ; n += 1) if (!taken.has(kebab(`${trimmed} ${n}`))) return `${trimmed} ${n}`
}

/** What saving a selection as a block made: the operations, the block and its placement. */
export type Saved =
  | { ok: true; ops: Operation[]; block: string; placement: string }
  | { ok: false; faults: OperationFault[] }

/**
 * The operations that save elements of a screen as a new block and put a placement of it where
 * they were. One element becomes the block's root. Several must be siblings next to each other,
 * and a `Stack` or `Inline` laid out as their parent holds them (`holder`). The elements keep
 * their ids, now inside the block, and the arrows and threads on them follow them through the
 * placement (`<placement>/<element>`).
 */
export function saveAsBlock(
  project: Project,
  screenId: string,
  ids: readonly string[],
  details: { name: string; purpose?: string },
  ctx: Pick<OpContext, 'newId'> = {},
): Saved {
  const make: (kind: IdKind) => string = ctx.newId ?? newId
  const screen = project.screens[screenId]
  if (screen === undefined) return refusal('screen', 'the project has no such screen')
  if (ids.length === 0) return refusal('ids', 'select the elements to save as a block')
  const inBlock = ids.find(isBlockAddress)
  if (inBlock !== undefined) {
    return refusal(
      'ids',
      'part of the selection is inside a block already — detach that block first',
    )
  }
  if (kebab(details.name) === '') {
    return refusal('name', 'a block’s name has a letter or a digit in it')
  }
  const found = ids.map((id) => placeOf(screen.root, id))
  if (found.some((place) => place === undefined)) {
    return refusal('ids', 'the screen does not hold every element selected')
  }
  const chosen = found as Place[]
  const first = chosen[0] as Place
  if (first.seat.kind === 'root') {
    return refusal('ids', 'the whole screen cannot be a block — select the parts inside it')
  }
  if (chosen.some((place) => place.seat.kind === 'nested')) {
    return refusal('ids', 'an element drawn for each item of a list cannot be saved as a block')
  }
  const spots = chosen.map((place) => spotOf(place) as Spot)
  const start = spots[0] as Spot
  const together = spots.every((spot) => spot.parent === start.parent && spot.slot === start.slot)
  if (!together) return refusal('ids', 'save elements together only when they share a parent')
  const indexes = spots.map((spot) => spot.index).sort((a, b) => a - b)
  if (indexes.some((index, at) => at > 0 && index !== (indexes[at - 1] as number) + 1)) {
    return refusal('ids', 'save elements together only when they sit next to each other')
  }

  const shown = chosen.some((place) =>
    nodesOf(place.node).some(({ node }) => isElementValue(node) && node.states !== undefined),
  )
  if (shown) {
    return refusal(
      'ids',
      'part of the selection shows only in some states, and a block shows in every state of the screen it is on — show it in every state first',
    )
  }
  const ordered = [...chosen].sort((a, b) => (spotOf(a) as Spot).index - (spotOf(b) as Spot).index)
  let root: ScreenElement
  if (ordered.length === 1) {
    const node = first.node
    if (!isElementValue(node)) {
      return refusal('ids', 'this is a placed block already — detach it to save it as another')
    }
    root = node
  } else {
    root = {
      ...holder(first.parent as ScreenElement, start.slot, make('element')),
      children: ordered.map((place) => place.node),
    }
  }
  const block: Block = {
    id: make('block'),
    name: freeBlockName(project, details.name),
    ...(details.purpose !== undefined && details.purpose.trim() !== ''
      ? { purpose: details.purpose.trim() }
      : {}),
    root,
  }
  const placement = { $block: block.id, id: make('element') }
  const moved = new Set(ordered.flatMap((place) => idsIn(place.node)))
  const ops: Operation[] = [
    ...[...ordered]
      .reverse()
      .map((place): Operation => ({ type: 'element.remove', screen: screenId, id: place.node.id })),
    { type: 'block.add', block },
    insert(screenId, { ...start, index: indexes[0] as number }, placement),
    ...repointed(project, screenId, (address) =>
      moved.has(address.split('/')[0] as string) ? `${placement.id}/${address}` : undefined,
    ),
  ]
  return { ok: true, ops, block: block.id, placement: placement.id }
}

/* -------------------------------------------------------------------------- */
/* Placing and detaching                                                      */
/* -------------------------------------------------------------------------- */

/** What placing a block made: the operations and the new placement's id. */
export type Placed =
  { ok: true; ops: Operation[]; placement: string } | { ok: false; faults: OperationFault[] }

/** The operations that place a block on a screen just after a node (`spotAfter`). */
export function placeBlock(
  project: Project,
  blockId: string,
  target: { screen: string; after?: string },
  ctx: Pick<OpContext, 'newId'> = {},
): Placed {
  const make: (kind: IdKind) => string = ctx.newId ?? newId
  if (project.blocks[blockId] === undefined)
    return refusal('block', 'the project has no such block')
  const screen = project.screens[target.screen]
  if (screen === undefined) return refusal('screen', 'the project has no such screen')
  const placement = { $block: blockId, id: make('element') }
  return {
    ok: true,
    ops: [insert(target.screen, spotAfter(screen, target.after), placement)],
    placement: placement.id,
  }
}

/** What detaching made: the operations and the id of the copy that stands in the placement's place. */
export type Detached =
  { ok: true; ops: Operation[]; element: string } | { ok: false; faults: OperationFault[] }

/**
 * The operations that put a copy of a block's tree where one of its placements is, as plain
 * elements of the screen. The block stays, and so do its other placements. The copy's elements
 * have fresh ids, and the arrows and threads on the placement's elements follow them.
 */
export function detachPlacement(
  project: Project,
  screenId: string,
  placementId: string,
  ctx: Pick<OpContext, 'newId'> = {},
): Detached {
  const make: (kind: IdKind) => string = ctx.newId ?? newId
  const screen = project.screens[screenId]
  if (screen === undefined) return refusal('screen', 'the project has no such screen')
  if (isBlockAddress(placementId)) {
    return refusal('placement', 'this block sits inside another block — detach that one first')
  }
  const place = placeOf(screen.root, placementId)
  if (place === undefined || !isPlacement(place.node)) {
    return refusal('placement', 'the screen holds no such placed block')
  }
  const block = project.blocks[place.node.$block]
  if (block === undefined) return refusal('placement', 'the project has no such block')
  const spot = spotOf(place)
  if (spot === null) {
    return refusal('placement', 'a block drawn for each item of a list cannot be detached')
  }
  const { value: copy, ids } = freshIds(block.root, make)
  const alone =
    spot.slot !== undefined &&
    spot.list === true &&
    (place.parent?.props?.[spot.slot] as unknown[] | undefined)?.length === 1
  return {
    ok: true,
    ops: [
      { type: 'element.remove', screen: screenId, id: placementId },
      insert(screenId, { ...spot, ...(alone ? { list: true as const } : {}) }, copy),
      ...repointed(project, screenId, (address) => {
        const [head, next, ...rest] = address.split('/')
        if (head !== placementId || next === undefined) return undefined
        const fresh = ids.get(next)
        return fresh === undefined ? undefined : [fresh, ...rest].join('/')
      }),
    ],
    element: copy.id,
  }
}

/* -------------------------------------------------------------------------- */
/* Changing a block where it is placed                                        */
/* -------------------------------------------------------------------------- */

/** A screen that holds a block's tree for a moment, so the element operations can change it. */
const HOLDER = 'scr_inablock'

/**
 * A block's tree after element operations, which name it as the screen `HOLDER`. Only the
 * operations' own checks run here; the caller's group is checked whole when it is applied.
 */
function changedBlock(
  project: Project,
  blockId: string,
  ops: readonly Operation[],
  ctx: OpContext,
): { ok: true; root: ScreenElement } | { ok: false; faults: OperationFault[] } {
  const block = project.blocks[blockId] as Block
  const { [blockId]: _held, ...blocks } = project.blocks
  const scratch: Project = {
    ...project,
    screens: {
      [HOLDER]: {
        spec: 'polymorph-screen/1',
        id: HOLDER,
        name: block.name,
        purpose: block.purpose ?? '',
        inputs: [],
        root: block.root,
      },
    },
    blocks,
  }
  const staged = stage(scratch, ops, ctx)
  if (!staged.ok) return { ok: false, faults: staged.faults }
  return { ok: true, root: (staged.project.screens[HOLDER] as Screen).root }
}

const ELEMENT_OPS = new Set<Operation['type']>([
  'element.insert',
  'element.remove',
  'element.move',
  'element.wrap',
  'element.unwrap',
  'element.setProp',
  'element.setText',
  'element.setChildren',
  'element.setException',
  'element.setStates',
])

/** An operation on a whole node, which on a block's root is an operation on its placement. */
const ON_THE_NODE = new Set<Operation['type']>([
  'element.remove',
  'element.move',
  'element.wrap',
  'element.unwrap',
])

/** The operations that change the blocks a group of operations changes, and which blocks. */
export type ThroughBlocks =
  { ok: true; ops: Operation[]; blocks: string[] } | { ok: false; faults: OperationFault[] }

/**
 * A group of operations with each element operation that names an element of a placed block
 * (`<placement>/<element>`) turned into the `block.set` that makes the change in the block, so it
 * reaches every place the block is placed. Removing, moving, wrapping or unwrapping a block's
 * root acts on its placement. An operation that names elements of two different places, such as
 * a move out of a block, is refused: detach the block first. The other operations pass as they
 * are, in their order.
 */
export function throughBlocks(
  project: Project,
  ops: readonly Operation[],
  ctx: OpContext,
): ThroughBlocks {
  const out: Operation[] = []
  const touched: string[] = []
  let current = project
  const fail = (faults: OperationFault[], index: number): ThroughBlocks => ({
    ok: false,
    faults: faults.map((fault) => ({ ...fault, path: `ops[${index}].${fault.path}` })),
  })
  const pass = (op: Operation) => {
    out.push(op)
    const staged = stage(current, [op], ctx)
    if (staged.ok) current = staged.project
  }
  for (const [index, op] of ops.entries()) {
    if (!ELEMENT_OPS.has(op.type)) {
      pass(op)
      continue
    }
    const screen = (op as { screen: string }).screen
    const named: { id?: string; parent?: string } = {}
    for (const field of ['id', 'parent'] as const) {
      const value = (op as Record<string, unknown>)[field]
      if (typeof value === 'string') named[field] = value
    }
    // A block's root is its placement where the node as a whole is acted on.
    while (named.id !== undefined && ON_THE_NODE.has(op.type) && isBlockAddress(named.id)) {
      const read = readAddress(current, screen, named.id)
      if (Array.isArray(read)) return fail(read, index)
      if (current.blocks[read.block]?.root.id !== read.element) break
      named.id = named.id.slice(0, named.id.lastIndexOf('/'))
    }
    const fields = Object.entries(named) as [keyof typeof named, string][]
    const addressed = fields.filter(([, value]) => isBlockAddress(value))
    if (addressed.length === 0) {
      pass({ ...op, ...named } as Operation)
      continue
    }
    const reads: [keyof typeof named, BlockAddress][] = []
    for (const [field, value] of fields) {
      const read = isBlockAddress(value) ? readAddress(current, screen, value) : null
      if (Array.isArray(read)) return fail(read, index)
      const block = reads[0]?.[1].block
      if (read === null || (block !== undefined && read.block !== block)) {
        return fail(
          [
            {
              path: 'parent',
              message: 'a part of a block moves only inside its block — detach the block first',
            },
          ],
          index,
        )
      }
      reads.push([field, read])
    }
    const blockId = (reads[0] as [string, BlockAddress])[1].block
    const local = {
      ...op,
      screen: HOLDER,
      ...Object.fromEntries(reads.map(([field, read]) => [field, read.element])),
    } as Operation
    const changed = changedBlock(current, blockId, [local], ctx)
    if (!changed.ok) return fail(changed.faults, index)
    const set: Operation = { type: 'block.set', id: blockId, root: changed.root }
    out.push(set)
    if (!touched.includes(blockId)) touched.push(blockId)
    const staged = stage(current, [set], ctx)
    if (!staged.ok) return fail(staged.faults, index)
    current = staged.project
  }
  return { ok: true, ops: out, blocks: touched }
}

/**
 * The operations that change a block's tree with element operations that name the block's own
 * elements by their ids, as `block.set`. One-offs in a block are undone this way (`fold.ts`).
 */
export function blockEdit(
  project: Project,
  blockId: string,
  ops: readonly Operation[],
  ctx: OpContext,
): Built {
  if (project.blocks[blockId] === undefined)
    return refusal('block', 'the project has no such block')
  const local = ops.map((op) => ({ ...op, screen: HOLDER }) as Operation)
  const changed = changedBlock(project, blockId, local, ctx)
  if (!changed.ok) return changed
  return { ok: true, ops: [{ type: 'block.set', id: blockId, root: changed.root }] }
}

/* -------------------------------------------------------------------------- */
/* Copies that differ only in their text                                      */
/* -------------------------------------------------------------------------- */

/** A tree that differs from a block only in its text, and where it differs. */
export interface NearCopy {
  screen?: string
  block?: string
  /** The copy's element, by its id in the tree that holds it. */
  element: string
  /** What differs, named as a designer reads it: `title`, or `Text` for a line of text. */
  differs: string[]
}

/** What `nearCopies` reads of the vocabulary: each member's props and its parts' props. */
export interface TextVocabulary {
  readonly components: readonly {
    readonly name: string
    readonly props: readonly { readonly name: string; readonly type: string }[]
    readonly parts: readonly {
      readonly name: string
      readonly props: readonly { readonly name: string; readonly type: string }[]
    }[]
  }[]
}

/** The props whose values are text a person reads, by member, from the vocabulary's types. */
function textProps(registry: TextVocabulary) {
  return (component: string): ReadonlySet<string> => {
    const [owner, part] = component.split('.')
    const member = registry.components.find((candidate) => candidate.name === owner)
    const props =
      part === undefined
        ? member?.props
        : member?.parts.find((candidate) => candidate.name === part || candidate.name === component)
            ?.props
    return new Set(
      (props ?? [])
        .filter((prop) => /^\s*string\s*(\|\s*undefined\s*)?$/.test(prop.type))
        .map((prop) => prop.name),
    )
  }
}

/**
 * Where two trees differ when they differ only in their text: text children, and props whose
 * type is free text. `null` when they differ in anything else: a member, a prop that is not
 * text, a node more or less, a binding. Ids are not compared, since a copy has ids of its own.
 */
function textDifferences(
  a: ScreenValue,
  b: ScreenValue,
  texts: (component: string) => ReadonlySet<string>,
): string[] | null {
  const out: string[] = []
  const same = (x: unknown, y: unknown): boolean => {
    if (isElementValue(x) && isElementValue(y)) {
      if (x.component !== y.component) return false
      if (!equal(x.exception, y.exception) || !equal(x.states, y.states)) return false
      const xp = x.props ?? {}
      const yp = y.props ?? {}
      for (const key of new Set([...Object.keys(xp), ...Object.keys(yp)])) {
        const u = xp[key]
        const v = yp[key]
        if (typeof u === 'string' && typeof v === 'string' && texts(x.component).has(key)) {
          if (u !== v) out.push(key)
        } else if (!same(u, v)) return false
      }
      const xc = x.children ?? []
      const yc = y.children ?? []
      if (xc.length !== yc.length) return false
      return xc.every((child, index) => {
        const other = yc[index]
        if (typeof child !== 'string' || typeof other !== 'string') return same(child, other)
        if (child !== other) out.push(x.component)
        return true
      })
    }
    if (isPlacement(x) || isPlacement(y)) {
      return isPlacement(x) && isPlacement(y) && x.$block === y.$block
    }
    if (Array.isArray(x) || Array.isArray(y)) {
      return (
        Array.isArray(x) &&
        Array.isArray(y) &&
        x.length === y.length &&
        x.every((item, index) => same(item, y[index]))
      )
    }
    if (isRecord(x) && isRecord(y)) {
      const keys = new Set([...Object.keys(x), ...Object.keys(y)])
      return [...keys].every((key) => same(x[key], y[key]))
    }
    return x === y
  }
  return same(a, b) ? out : null
}

/**
 * The trees in the project's screens and other blocks that differ from a block only in their
 * text: a placement detached and given words of its own, or a copy made by hand. Each is a sign
 * that the block wants options, which is a member's job (`docs/rules.md`, promoting into the
 * vocabulary).
 */
export function nearCopies(
  project: Project,
  blockId: string,
  registry: TextVocabulary,
): NearCopy[] {
  const block = project.blocks[blockId]
  if (block === undefined) return []
  const texts = textProps(registry)
  const found: NearCopy[] = []
  const walk = (root: ScreenElement, where: { screen: string } | { block: string }) => {
    for (const { node } of nodesOf(root)) {
      if (!isElementValue(node) || node.component !== block.root.component) continue
      const differs = textDifferences(block.root, node, texts)
      if (differs !== null && differs.length > 0) {
        found.push({ ...where, element: node.id, differs: [...new Set(differs)] })
      }
    }
  }
  for (const id of project.manifest.screens) {
    const screen = project.screens[id]
    if (screen !== undefined) walk(screen.root, { screen: id })
  }
  for (const id of project.manifest.blocks) {
    const other = project.blocks[id]
    if (other !== undefined && id !== blockId) walk(other.root, { block: id })
  }
  return found
}

/** The blocks a tree places, at any depth: what a copy of it brings with it. */
export function blocksPlacedBy(project: Project, value: ScreenValue): string[] {
  const found: string[] = []
  const visit = (item: ScreenValue) => {
    for (const id of placedBlocks(item)) {
      if (found.includes(id)) continue
      found.push(id)
      const block = project.blocks[id]
      if (block !== undefined) visit(block.root)
    }
  }
  visit(value)
  return found
}

/** The places of the given nodes on a screen, outermost only, in document order. */
export function outermost(screen: Screen, ids: readonly string[]): Place[] {
  const wanted = new Set(ids)
  const found: Place[] = []
  const inside = new Set<string>()
  for (const place of places(screen.root)) {
    if (inside.has(place.node.id) || !wanted.has(place.node.id)) continue
    found.push(place)
    for (const id of idsIn(place.node)) inside.add(id)
  }
  return found
}
