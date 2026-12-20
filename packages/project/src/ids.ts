import type { Block, Project, Screen, ScreenElement, ScreenState } from './model'
import { isPlacement, mapRoot, nodesOf, type TreeNode, type Visited } from './tree'

/**
 * Lasting ids: a prefix, an underscore and eight base-36 characters (`n_k3x9q0aa`).
 *
 * An id names one thing for as long as it exists, whatever moves or changes around it, so a
 * comment, an arrow, a selection and the history point at ids and never at tree positions. The
 * prefix says what kind of thing it names, which the checker holds.
 */

/** The prefix of each kind of id. */
export const ID_PREFIXES = {
  screen: 'scr',
  state: 'st',
  element: 'n',
  block: 'blk',
  asset: 'ast',
  frame: 'frm',
  group: 'grp',
  arrow: 'arw',
  note: 'nte',
  thread: 'thr',
  comment: 'cmt',
  version: 'ver',
  /** A step of history (`history.ts`), which the log keeps beside the project. */
  history: 'hst',
} as const

export type IdKind = keyof typeof ID_PREFIXES
export type IdPrefix = (typeof ID_PREFIXES)[IdKind]

/** The source of an id: lower-case letters, an underscore and eight base-36 characters. */
export const ID_PATTERN_SOURCE = '^[a-z]+_[a-z0-9]{8}$'
export const ID_PATTERN = new RegExp(ID_PATTERN_SOURCE)

/** The pattern of one kind's ids. */
export const idPattern = (kind: IdKind): string => `^${ID_PREFIXES[kind]}_[a-z0-9]{8}$`

/** Whether a value is an id, of the given kind when one is named. */
export function isId(value: unknown, kind?: IdKind): value is string {
  if (typeof value !== 'string' || !ID_PATTERN.test(value)) return false
  return kind === undefined || value.startsWith(`${ID_PREFIXES[kind]}_`)
}

/** Fills a byte array with random bytes. The default is the platform's `crypto.getRandomValues`. */
export type RandomBytes = (bytes: Uint8Array) => Uint8Array

const platformRandom: RandomBytes = (bytes) => crypto.getRandomValues(bytes)

const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyz'
/** The largest multiple of 36 under 256: a byte at or above it is drawn again, so no digit is likelier. */
const FAIR = 252

/**
 * A new id of a kind, from random bytes. `random` replaces the platform's source, for a test or
 * a generator that must repeat itself.
 */
export function newId(kind: IdKind, random: RandomBytes = platformRandom): string {
  let digits = ''
  while (digits.length < 8) {
    for (const byte of random(new Uint8Array(16))) {
      if (byte < FAIR && digits.length < 8) digits += DIGITS[byte % 36]
    }
  }
  return `${ID_PREFIXES[kind]}_${digits}`
}

/** A source of new ids that never repeats one in `taken`, and adds each it makes to it. */
export function idMaker(
  taken: Set<string>,
  random: RandomBytes = platformRandom,
): (kind: IdKind) => string {
  return (kind) => {
    for (;;) {
      const id = newId(kind, random)
      if (!taken.has(id)) {
        taken.add(id)
        return id
      }
    }
  }
}

/** Every id a project holds, of any kind. */
export function idsOf(project: Project): Set<string> {
  const ids = new Set<string>()
  const add = (id: unknown) => {
    if (typeof id === 'string') ids.add(id)
  }
  for (const screen of Object.values(project.screens)) {
    add(screen.id)
    for (const state of screen.states ?? []) add(state.id)
    for (const { node } of nodesOf(screen.root)) add(node.id)
  }
  for (const block of Object.values(project.blocks)) {
    add(block.id)
    for (const { node } of nodesOf(block.root)) add(node.id)
  }
  Object.values(project.assets).forEach((asset) => add(asset.id))
  for (const list of [project.canvas.frames, project.canvas.groups, project.canvas.arrows]) {
    list.forEach((entry) => add(entry.id))
  }
  project.canvas.notes.forEach((note) => add(note.id))
  for (const thread of project.comments) {
    add(thread.id)
    thread.comments.forEach((comment) => add(comment.id))
  }
  return ids
}

const lacksId = (node: { id?: unknown }) => typeof node.id !== 'string' || node.id === ''

/**
 * Gives every element, placed block and state of the project's screens and blocks that has no id
 * a new one, unique in the project. Nothing else changes, and each screen and block that lacks
 * none is kept as the same object.
 */
export function assignIds(project: Project, random?: RandomBytes): Project {
  const make = idMaker(idsOf(project), random)
  const screens = Object.fromEntries(
    Object.entries(project.screens).map(([key, screen]) => [key, assignScreenIds(screen, make)]),
  )
  const blocks = Object.fromEntries(
    Object.entries(project.blocks).map(([key, block]): [string, Block] => {
      if (!treeLacksId(block.root)) return [key, block]
      return [key, { ...block, root: mapRoot(block.root, fillWith(make)) }]
    }),
  )
  return { ...project, screens, blocks }
}

/** Whether a node of a tree has no id. */
const treeLacksId = (root: ScreenElement): boolean =>
  nodesOf(root).some(({ node }) => lacksId(node))

const fillWith =
  (make: (kind: IdKind) => string) =>
  (node: TreeNode): TreeNode =>
    lacksId(node) ? { ...node, id: make('element') } : node

/**
 * A screen with an id on itself, its states and every node that lacked one. A screen that lacks
 * none comes back as the same object.
 */
export function assignScreenIds(screen: Screen, make: (kind: IdKind) => string): Screen {
  const states = screen.states?.some(lacksId) === true
  const root = treeLacksId(screen.root)
  if (!lacksId(screen) && !states && !root) return screen
  const out: Screen = {
    ...screen,
    id: lacksId(screen) ? make('screen') : screen.id,
    root: root ? mapRoot(screen.root, fillWith(make)) : screen.root,
  }
  if (screen.states !== undefined && states) {
    out.states = screen.states.map((state) =>
      lacksId(state) ? { ...state, id: make('state') } : state,
    )
  }
  return out
}

/* -------------------------------------------------------------------------- */
/* Matching a screen edited outside Studio                                    */
/* -------------------------------------------------------------------------- */

export interface MatchOptions {
  /** Ids the rest of the project holds. An id in `next` that is one of them, and not in `previous`, is replaced. */
  taken?: ReadonlySet<string>
  random?: RandomBytes
}

/** What a node is, for matching: its member, or the block it places. */
const kindOf = (node: TreeNode): string =>
  isPlacement(node) ? `$block:${node.$block}` : node.component

/** A value with every lasting id left out, as canonical text: two equal values give one text. */
function withoutIds(value: unknown): string {
  const strip = (at: unknown): unknown => {
    if (Array.isArray(at)) return at.map(strip)
    if (typeof at === 'object' && at !== null) {
      return Object.fromEntries(
        Object.keys(at)
          .filter((key) => key !== 'id')
          .sort()
          .map((key) => [key, strip((at as Record<string, unknown>)[key])]),
      )
    }
    return at
  }
  return JSON.stringify(strip(value))
}

/** A node's own content: its props and the text among its children. */
function contentOf(node: TreeNode): string {
  if (isPlacement(node)) return ''
  const text = (node.children ?? []).filter(
    (child) => typeof child === 'string' || typeof child === 'number',
  )
  return withoutIds({ props: node.props ?? {}, text })
}

/** A tree's root with every node given an id by the rules `matchIds` states. */
function matchTree(
  previous: ScreenElement | undefined,
  next: ScreenElement,
  options: MatchOptions,
  extra: Iterable<string> = [],
): { root: ScreenElement; make: (kind: IdKind) => string } {
  const taken = options.taken ?? new Set<string>()
  const before = previous === undefined ? [] : nodesOf(previous)
  const beforeById = new Map(before.map((entry) => [entry.node.id, entry]))
  /** The nodes of `previous` by the id of their parent (`null` at the root), with their content. */
  const beforeByParent = new Map<
    string | null,
    { entry: Visited; kind: string; content: string }[]
  >()
  for (const entry of before) {
    const key = entry.parent === null ? null : entry.parent.id
    const list = beforeByParent.get(key) ?? []
    list.push({ entry, kind: kindOf(entry.node), content: contentOf(entry.node) })
    beforeByParent.set(key, list)
  }
  const beforeByPath = new Map(before.map((entry) => [entry.path, entry]))
  const after = nodesOf(next)
  const used = new Set<string>()
  const given = new Map<TreeNode, string>()

  // 1. Ids kept.
  for (const { node } of after) {
    const id = node.id as unknown
    if (!isId(id, 'element') || used.has(id)) continue
    if (beforeById.has(id) || !taken.has(id)) {
      given.set(node, id)
      used.add(id)
    }
  }

  // 2 and 3, a parent's children at a time, from the root down.
  const groups = new Map<TreeNode | null, Visited[]>()
  for (const entry of after) {
    const group = groups.get(entry.parent) ?? []
    group.push(entry)
    groups.set(entry.parent, group)
  }
  for (const [parent, group] of groups) {
    const parentId = parent === null ? null : given.get(parent)
    const siblings =
      parentId === undefined || (parentId !== null && !beforeById.has(parentId))
        ? []
        : (beforeByParent.get(parentId) ?? [])
    for (const entry of group) {
      if (given.has(entry.node) || siblings.length === 0) continue
      const kind = kindOf(entry.node)
      const content = contentOf(entry.node)
      const candidates = siblings.filter(
        (old) => !used.has(old.entry.node.id) && old.kind === kind && old.content === content,
      )
      const chosen = candidates.find((old) => old.entry.within === entry.within) ?? candidates[0]
      if (chosen !== undefined) {
        given.set(entry.node, chosen.entry.node.id)
        used.add(chosen.entry.node.id)
      }
    }
    for (const entry of group) {
      if (given.has(entry.node)) continue
      const old = beforeByPath.get(entry.path)
      if (old !== undefined && !used.has(old.node.id) && kindOf(old.node) === kindOf(entry.node)) {
        given.set(entry.node, old.node.id)
        used.add(old.node.id)
      }
    }
  }

  // 4. New ids, unique among the tree's and the project's. `mapRoot` with no change copies every
  // node, and a walk of the copy visits them in the order `after` holds the originals.
  const all = new Set<string>([...used, ...taken, ...beforeById.keys(), ...extra])
  const make = idMaker(all, options.random)
  const root = mapRoot(next, (node) => node)
  nodesOf(root).forEach((copy, index) => {
    const original = after[index]?.node
    const id = original === undefined ? undefined : given.get(original)
    ;(copy.node as { id: string }).id = id ?? make('element')
  })
  return { root, make }
}

/**
 * Gives a screen edited outside Studio (by an agent or by hand, with its ids kept, removed or
 * mixed up) the ids of its counterparts in the version before.
 *
 * Each element and placed block of `next` is given, in this order:
 * 1. its own id, when it has one that is well formed, appears once, and is not another part of
 *    the project's (`taken`) unless `previous` holds it too;
 * 2. else the id of an element of `previous` with the same member, the same props and the same
 *    text, in the same parent (the parent matched first, from the root down), preferring the
 *    one at the same place in that parent;
 * 3. else the id of the element of `previous` at the same path with the same member;
 * 4. else a new id.
 *
 * The second rule comes before the third because an edit that moves an element shifts the paths
 * of those after it, and matching by place first would give a moved element its neighbour's id.
 * An id is given once. The screen's own id is kept when well formed, else taken from `previous`;
 * a state keeps its id by the first rule, else takes the id of the state of the same name.
 */
export function matchIds(
  previous: Screen | undefined,
  next: Screen,
  options: MatchOptions = {},
): Screen {
  const stateIds = (next.states ?? []).flatMap((state) =>
    isId(state.id, 'state') ? [state.id] : [],
  )
  const { root, make } = matchTree(previous?.root, next.root, options, stateIds)
  const screenId = isId(next.id, 'screen')
    ? next.id
    : previous !== undefined
      ? previous.id
      : make('screen')
  const out: Screen = { ...next, id: screenId, root }
  if (next.states !== undefined) {
    const stateUsed = new Set<string>()
    const taken = options.taken ?? new Set<string>()
    const held = new Set((previous?.states ?? []).map((state) => state.id))
    /** A state's id as the file wrote it, and the id it is given, where they differ. */
    const renamed = new Map<string, string>()
    out.states = next.states.map((state): ScreenState => {
      const own = state.id as unknown
      if (isId(own, 'state') && !stateUsed.has(own) && (held.has(own) || !taken.has(own))) {
        stateUsed.add(own)
        return state
      }
      const named = previous?.states?.find(
        (old) => old.name === state.name && !stateUsed.has(old.id),
      )
      const id = named?.id ?? make('state')
      stateUsed.add(id)
      if (typeof own === 'string') renamed.set(own, id)
      return { ...state, id }
    })
    // An element shows in the states it named, under their new ids.
    if (renamed.size > 0) {
      out.root = mapRoot(out.root, (node) =>
        'states' in node && Array.isArray(node.states)
          ? { ...node, states: node.states.map((state) => renamed.get(state) ?? state) }
          : node,
      )
    }
  }
  return out
}

/** `matchIds` for a block: its elements by the same rules, and its own id kept or taken from `previous`. */
export function matchBlockIds(
  previous: Block | undefined,
  next: Block,
  options: MatchOptions = {},
): Block {
  const { root, make } = matchTree(previous?.root, next.root, options)
  const id = isId(next.id, 'block') ? next.id : (previous?.id ?? make('block'))
  return { ...next, id, root }
}
