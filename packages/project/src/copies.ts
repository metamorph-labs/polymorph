/**
 * Copies of elements: what a copy of some elements of a screen holds, and the operations that put
 * it on a screen of the same project or of another one.
 *
 * A copy holds the nodes as the screen holds them, the blocks they place (so a project that lacks
 * one gets it with them), and the inputs and named types their bindings read (so a screen that
 * lacks one gets it with them). Putting a copy on a screen gives every node a fresh id, because
 * the copy is a new thing and the original stays. A block the project holds already, under the
 * same id, is the same block and is placed as it is; a block it lacks is added.
 *
 * Whether the screen can hold the copy where it goes is the checker's to say, when the caller
 * applies the operations: a member that does not go inside another, a part outside its member, a
 * binding to data the screen does not have.
 */

import type { ScreenInput } from '@polymorph/spec/schema'

import { blocksPlacedBy, outermost, readAddress, spotAfter, type Spot } from './blocks'
import { newId, type IdKind } from './ids'
import type { Block, Project, Screen } from './model'
import { kebab } from './names'
import { freshIds, type OpContext, type Operation, type OperationFault } from './ops'
import { isRecord, placeOf } from './places'
import { isElementValue, isNode, nodesOf, type TreeNode } from './tree'

/** Elements copied from a screen, with what they need to stand on another. */
export interface Fragment {
  /** The nodes, in the order the screen draws them. */
  nodes: TreeNode[]
  /** The blocks the nodes place, at any depth, each once. */
  blocks: Block[]
  /** The inputs of the screen the nodes' bindings read. */
  inputs: ScreenInput[]
  /** The named types those inputs' types name. */
  types: Record<string, string[]>
  /** The states of the screen the nodes show in, by id and name, for a screen with states of its own. */
  states: { id: string; name: string }[]
}

/** The names a value's bindings, lists and choices read from its screen: the first word of each. */
function namesRead(value: unknown): Set<string> {
  const found = new Set<string>()
  const walk = (item: unknown) => {
    if (Array.isArray(item)) {
      item.forEach(walk)
      return
    }
    if (!isRecord(item)) return
    for (const key of ['$', '$each', '$when'] as const) {
      const read = item[key]
      if (typeof read === 'string') found.add(read.split('.')[0] as string)
    }
    for (const [key, field] of Object.entries(item)) if (key !== 'id') walk(field)
  }
  walk(value)
  return found
}

/** The named types a list of inputs' types name, from a screen's `types`. */
function typesNamed(
  inputs: readonly ScreenInput[],
  types: Readonly<Record<string, string[]>> | undefined,
): Record<string, string[]> {
  if (types === undefined) return {}
  const words = new Set(inputs.flatMap((input) => input.type.match(/[A-Za-z_]\w*/g) ?? []))
  return Object.fromEntries(Object.entries(types).filter(([name]) => words.has(name)))
}

/**
 * A copy of nodes of a screen, by their ids or their addresses in placed blocks, in the order the
 * screen draws them. A node inside another node chosen is in its copy already, so it is not
 * copied twice.
 */
export function copyNodes(
  project: Project,
  screenId: string,
  ids: readonly string[],
): { ok: true; fragment: Fragment } | { ok: false; faults: OperationFault[] } {
  const screen = project.screens[screenId]
  if (screen === undefined) {
    return { ok: false, faults: [{ path: 'screen', message: 'the project has no such screen' }] }
  }
  const own = ids.filter((id) => !id.includes('/'))
  const nodes: TreeNode[] = outermost(screen, own).map((place) => place.node)
  for (const address of ids.filter((id) => id.includes('/'))) {
    // A part of a placed block is copied from the block: the copy is its own, not the block.
    if (own.includes(address.split('/')[0] as string)) continue
    const read = readAddress(project, screenId, address)
    if (Array.isArray(read)) return { ok: false, faults: read }
    const node = placeOf((project.blocks[read.block] as Block).root, read.element)?.node
    if (node !== undefined) nodes.push(node)
  }
  if (nodes.length === 0) {
    return { ok: false, faults: [{ path: 'ids', message: 'nothing selected is on the screen' }] }
  }
  const blocks = nodes
    .flatMap((node) => blocksPlacedBy(project, node))
    .filter((id, index, all) => all.indexOf(id) === index)
    .flatMap((id) => {
      const block = project.blocks[id]
      return block === undefined ? [] : [block]
    })
  const read = namesRead([...nodes, ...blocks.map((block) => block.root)])
  const inputs = screen.inputs.filter((input) => read.has(input.name))
  const shown = new Set(
    nodes.flatMap((node) =>
      nodesOf(node).flatMap(({ node: each }) => (isElementValue(each) ? (each.states ?? []) : [])),
    ),
  )
  return {
    ok: true,
    fragment: {
      nodes,
      blocks,
      inputs,
      types: typesNamed(inputs, screen.types),
      states: (screen.states ?? [])
        .filter((state) => shown.has(state.id))
        .map((state) => ({ id: state.id, name: state.name })),
    },
  }
}

/** What putting a copy on a screen made: the operations and the ids of the nodes it put there. */
export type Pasted =
  { ok: true; ops: Operation[]; ids: string[] } | { ok: false; faults: OperationFault[] }

/**
 * The operations that put a copy on a screen, just after a node (`spotAfter`), or at the end of
 * the screen's root when no node is named. Every node gets a fresh id. The blocks the project
 * lacks are added, and so are the inputs and named types the screen lacks.
 */
export function pasteNodes(
  project: Project,
  fragment: Fragment,
  target: { screen: string; after?: string },
  ctx: Pick<OpContext, 'newId'> = {},
): Pasted {
  const make: (kind: IdKind) => string = ctx.newId ?? newId
  const screen = project.screens[target.screen]
  if (screen === undefined) {
    return { ok: false, faults: [{ path: 'screen', message: 'the project has no such screen' }] }
  }
  if (fragment.nodes.length === 0) {
    return { ok: false, faults: [{ path: 'fragment', message: 'the copy holds nothing' }] }
  }
  const ops: Operation[] = []

  // Blocks the project lacks come with the copy, each with ids of its own for its elements.
  const blockIds = new Map<string, string>()
  for (const block of fragment.blocks) {
    if (project.blocks[block.id] !== undefined) continue
    blockIds.set(block.id, idTaken(project, block.id) ? make('block') : block.id)
  }
  const repoint = <T>(value: T): T => repointBlocks(value, blockIds)
  const names = new Set(Object.values(project.blocks).map((block) => kebab(block.name)))
  for (const block of fragment.blocks) {
    const id = blockIds.get(block.id)
    if (id === undefined) continue
    let name = block.name
    for (let n = 2; names.has(kebab(name)); n += 1) name = `${block.name} ${n}`
    names.add(kebab(name))
    ops.push({
      type: 'block.add',
      block: { ...block, id, name, root: repoint(freshIds(block.root, make).value) },
    })
  }

  // Inputs and types the screen lacks come with the copy.
  const declared = new Set(screen.inputs.map((input) => input.name))
  const missing = fragment.inputs.filter((input) => !declared.has(input.name))
  if (missing.length > 0) {
    ops.push({
      type: 'screen.set',
      id: screen.id,
      field: 'inputs',
      value: [...screen.inputs, ...missing],
    })
  }
  const missingTypes = Object.entries(fragment.types).filter(
    ([name]) => screen.types?.[name] === undefined,
  )
  if (missingTypes.length > 0) {
    ops.push({
      type: 'screen.set',
      id: screen.id,
      field: 'types',
      value: { ...(screen.types ?? {}), ...Object.fromEntries(missingTypes) },
    })
  }

  // An element shown in some states shows in the screen's states of the same name, or in all.
  const own = new Map((screen.states ?? []).map((state) => [state.id, state.id]))
  const byName = new Map((screen.states ?? []).map((state) => [state.name, state.id]))
  const states = new Map(
    fragment.states.map((state) => [state.id, own.get(state.id) ?? byName.get(state.name)]),
  )
  const spot: Spot = spotAfter(screen, target.after)
  const ids: string[] = []
  fragment.nodes.forEach((node, index) => {
    const copy = restated(repoint(freshIds(node, make).value), states)
    ids.push(copy.id)
    ops.push({
      type: 'element.insert',
      screen: screen.id,
      parent: spot.parent,
      ...(spot.slot === undefined ? {} : { slot: spot.slot }),
      index: spot.index + index,
      node: copy,
      ...(spot.list ? { list: true as const } : {}),
    })
  })
  return { ok: true, ops, ids }
}

/** Whether any part of the project holds an id: a screen, a state, a node, a block, an asset. */
function idTaken(project: Project, id: string): boolean {
  if (Object.hasOwn(project.blocks, id) || Object.hasOwn(project.assets, id)) return true
  return Object.values(project.screens).some(
    (screen: Screen) =>
      screen.states?.some((state) => state.id === id) === true ||
      nodesOf(screen.root).some(({ node }) => node.id === id),
  )
}

/** A value with each placement pointing at its block's new id, where the block has one. */
function repointBlocks<T>(value: T, ids: ReadonlyMap<string, string>): T {
  if (ids.size === 0) return value
  const walk = (item: unknown): unknown => {
    if (Array.isArray(item)) return item.map(walk)
    if (!isRecord(item)) return item
    const next: Record<string, unknown> = {}
    for (const [key, field] of Object.entries(item)) {
      next[key] =
        key === '$block' && typeof field === 'string' && isNode(item)
          ? (ids.get(field) ?? field)
          : walk(field)
    }
    return next
  }
  return walk(value) as T
}

/** A tree with each element's states as the screen it goes on names them; none left means all. */
function restated<T>(value: T, states: ReadonlyMap<string, string | undefined>): T {
  const walk = (item: unknown): unknown => {
    if (Array.isArray(item)) return item.map(walk)
    if (!isRecord(item)) return item
    const next: Record<string, unknown> = {}
    for (const [key, field] of Object.entries(item)) {
      if (key === 'states' && isElementValue(item) && Array.isArray(field)) {
        const kept = field.flatMap((id) => {
          const mapped = states.get(id as string)
          return mapped === undefined ? [] : [mapped]
        })
        if (kept.length > 0) next[key] = kept
      } else next[key] = walk(field)
    }
    return next
  }
  return walk(value) as T
}

/** Whether a value is a copy as `copyNodes` makes it: its shape, before the checker reads it. */
export function isFragment(value: unknown): value is Fragment {
  if (!isRecord(value)) return false
  const { nodes, blocks, inputs, types, states } = value
  return (
    Array.isArray(nodes) &&
    nodes.length > 0 &&
    nodes.every(isNode) &&
    Array.isArray(blocks) &&
    blocks.every(
      (block) =>
        isRecord(block) &&
        typeof block['id'] === 'string' &&
        typeof block['name'] === 'string' &&
        isRecord(block['root']),
    ) &&
    Array.isArray(inputs) &&
    inputs.every(
      (input) =>
        isRecord(input) && typeof input['name'] === 'string' && typeof input['type'] === 'string',
    ) &&
    isRecord(types) &&
    Object.values(types).every(
      (literals) => Array.isArray(literals) && literals.every((item) => typeof item === 'string'),
    ) &&
    Array.isArray(states) &&
    states.every(
      (state) =>
        isRecord(state) && typeof state['id'] === 'string' && typeof state['name'] === 'string',
    )
  )
}
