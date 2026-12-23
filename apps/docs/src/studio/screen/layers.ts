import {
  placeOf,
  places,
  readAddress,
  type Place,
  type Project,
  type Screen,
  type ScreenElement,
  type ScreenState,
  type ScreenValue,
  type TreeNode,
} from '@polymorph/project'

import { drawnData } from '../../screen/expand'
import type { StudioView } from '../state/view-store'
import { memberWords, screenTitle } from './names'

/**
 * A screen's tree as Studio's layers show it, and the selection read against it.
 *
 * Every element and placed block has a lasting id, which the selection holds. A row of the
 * layers is an element (its member's name and the text it shows), a placed block (the block's
 * name), or a place in an element that holds others: a node-typed prop such as `brand` or
 * `cardFooter`. An element's `children` are its rows directly. A place's row has an id of its own
 * that no lasting id can be (`place:<element id>:<prop>`), so it is never selected.
 */

/** One row of the layers. */
export interface Layer {
  /** The node's lasting id, or a place's own id. */
  id: string
  kind: 'element' | 'block' | 'place'
  /** The member's name in words, the block's name or the place's name in words. */
  name: string
  /** What the node shows, in a few words: its text or label, or the input it is bound to. */
  content: string | null
  /** Whether it is drawn in the state on show. */
  shown: boolean
  /** How it is drawn where it is not drawn once: for each item of a list, or for one value. */
  drawn: string | null
  children: Layer[]
}

/** The prefix of a place's id. A lasting id has no colon. */
const PLACE = 'place:'

/** The id of the row for the place `prop` of the element `element`. */
export const placeId = (element: string, prop: string) => `${PLACE}${element}:${prop}`

/** Whether an id names a place, not a node. */
export const isPlaceId = (id: string) => id.startsWith(PLACE)

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isElement = (value: unknown): value is ScreenElement =>
  isRecord(value) && typeof value['component'] === 'string' && typeof value['id'] === 'string'

const isPlacement = (value: unknown): value is { $block: string; id: string } =>
  isRecord(value) && typeof value['$block'] === 'string' && typeof value['id'] === 'string'

const isBinding = (value: unknown): value is { $: string } =>
  isRecord(value) && typeof value['$'] === 'string' && Object.keys(value).length === 1

/** The props whose names are short for something a designer calls by its whole name. */
const PROP_WORDS: Record<string, string> = {
  p: 'Padding',
  px: 'Side padding',
  py: 'Top and bottom padding',
  gap: 'Space between',
  justify: 'Spread',
  href: 'Link address',
  src: 'File or address',
  alt: 'Description for a screen reader',
}

/** A prop name in words, in sentence case: `cardFooter` is "Card footer". */
export function propWords(name: string): string {
  const known = Object.hasOwn(PROP_WORDS, name) ? PROP_WORDS[name] : undefined
  if (known !== undefined) return known
  const words = name
    .replace(/^aria-/, 'aria ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .split(/[^A-Za-z0-9]+/)
    .filter((word) => word !== '')
    .map((word) => word.toLowerCase())
  const sentence = words.join(' ')
  return sentence.charAt(0).toUpperCase() + sentence.slice(1)
}

/** The props whose text a person reads, in the order an element's content is looked for. */
export const TEXT_PROPS = [
  'label',
  'title',
  'heading',
  'text',
  'name',
  'description',
  'message',
  'value',
  'placeholder',
  'alt',
] as const

/** The props whose text an element draws as text, which Studio edits in place. */
export const DRAWN_TEXT_PROPS = ['label', 'title', 'heading', 'text', 'description', 'message']

/** At most this many characters of content are shown in a row. */
const CONTENT_LENGTH = 40

const clipped = (text: string) =>
  text.length > CONTENT_LENGTH ? `${text.slice(0, CONTENT_LENGTH - 1).trimEnd()}…` : text

/** What the data holds at a binding's path, or `undefined`. */
const readPath = (data: Readonly<Record<string, unknown>>, path: string): unknown =>
  path.split('.').reduce<unknown>((held, key) => (isRecord(held) ? held[key] : undefined), data)

/**
 * A value as content, when it is text or bound to data: what the data holds there, else the
 * data's name in words, "Ticket › Subject".
 */
function textOf(
  value: ScreenValue | undefined,
  data: Readonly<Record<string, unknown>>,
): string | null {
  if (typeof value === 'string') return value.trim() === '' ? null : clipped(value.trim())
  if (typeof value === 'number') return String(value)
  if (isBinding(value)) {
    const held = readPath(data, value.$)
    if (typeof held === 'number' || (typeof held === 'string' && held.trim() !== '')) {
      return clipped(String(held).trim())
    }
    return value.$.split('.').map(screenTitle).join(' › ')
  }
  return null
}

/** What an element shows, in a few words, or `null`. `data` is what its screen is drawn with. */
export function contentOf(
  element: ScreenElement,
  data: Readonly<Record<string, unknown>> = {},
): string | null {
  for (const child of element.children ?? []) {
    const text = textOf(child, data)
    if (text !== null) return text
  }
  for (const prop of TEXT_PROPS) {
    const text = textOf(element.props?.[prop], data)
    if (text !== null) return text
  }
  return null
}

/** Where an element's text is: a text child, by its index, or a prop that holds text. */
export type TextTarget =
  { kind: 'child'; index: number; text: string } | { kind: 'prop'; name: string; text: string }

/**
 * The text a person edits in place on an element: its first text child, else the first prop it
 * draws as text that holds plain text. `null` for an element with neither, or whose text is bound
 * to an input.
 */
export function textTarget(element: ScreenElement): TextTarget | null {
  const children = element.children ?? []
  for (let index = 0; index < children.length; index += 1) {
    const child = children[index]
    if (typeof child === 'string') return { kind: 'child', index, text: child }
  }
  for (const name of DRAWN_TEXT_PROPS) {
    const value = element.props?.[name]
    if (typeof value === 'string') return { kind: 'prop', name, text: value }
  }
  return null
}

/** The nodes in a value that is not a node: a list, a list drawn from an input, a choice. */
function nodesWithin(
  value: unknown,
  drawn: string | null,
  out: { node: TreeNode; drawn: string | null }[],
) {
  if (isElement(value) || isPlacement(value)) {
    out.push({ node: value as TreeNode, drawn })
    return
  }
  if (Array.isArray(value)) {
    for (const item of value) nodesWithin(item, drawn, out)
    return
  }
  if (!isRecord(value)) return
  if (typeof value['$each'] === 'string') {
    nodesWithin(value['element'], `For each item of ${value['$each']}`, out)
  } else if (typeof value['$when'] === 'string' && isRecord(value['cases'])) {
    for (const [literal, branch] of Object.entries(value['cases'])) {
      nodesWithin(branch, `When ${value['$when']} is ${literal}`, out)
    }
  } else if (isRecord(value['$object'])) {
    for (const field of Object.values(value['$object'])) nodesWithin(field, drawn, out)
  }
}

/**
 * The layers of a screen, in document order: an element's places first, in the order its props
 * are written, then its children. `state` is the state on show, which decides what is drawn.
 * `empty` names, by element id, places to show though they hold nothing yet, after the places that
 * hold something: the selected element's, so a drag can be let go in one.
 */
export function layersOf(
  screen: Screen,
  project: Project,
  state: string | null,
  empty: ReadonlyMap<string, readonly string[]> = new Map(),
): Layer[] {
  const data = drawnData(screen as unknown as Record<string, unknown>, state ?? undefined)
  // `prefix` addresses the rows inside a placed block: `<placement>/`, so each row's id is the
  // address the selection, the stage and the inspector name its element by. `within` holds the
  // blocks being walked, so a block that places itself is not walked again.
  const layer = (
    node: TreeNode,
    shown: boolean,
    drawn: string | null,
    prefix = '',
    within: readonly string[] = [],
  ): Layer => {
    const id = `${prefix}${node.id as string}`
    if (isPlacement(node)) {
      const block = project.blocks[node.$block]
      const inside =
        block === undefined || within.includes(block.id)
          ? []
          : [layer(block.root, shown, drawn, `${id}/`, [...within, block.id])]
      return {
        id,
        kind: 'block',
        name: block?.name ?? 'Block',
        content: null,
        shown,
        drawn,
        children: inside,
      }
    }
    const element = node as ScreenElement
    const here =
      shown && (element.states === undefined || state === null || element.states.includes(state))
    const children: Layer[] = []
    for (const [prop, value] of Object.entries(element.props ?? {})) {
      const held: { node: TreeNode; drawn: string | null }[] = []
      nodesWithin(value, drawn, held)
      if (held.length === 0) continue
      children.push({
        id: placeId(id, prop),
        kind: 'place',
        name: propWords(prop),
        content: null,
        shown: here,
        drawn: null,
        children: held.map((item) => layer(item.node, here, item.drawn, prefix, within)),
      })
    }
    for (const prop of empty.get(id) ?? []) {
      if (element.props?.[prop] !== undefined) continue
      children.push({
        id: placeId(id, prop),
        kind: 'place',
        name: propWords(prop),
        content: 'Nothing yet',
        shown: here,
        drawn: null,
        children: [],
      })
    }
    for (const child of element.children ?? []) {
      const held: { node: TreeNode; drawn: string | null }[] = []
      nodesWithin(child, drawn, held)
      for (const item of held) children.push(layer(item.node, here, item.drawn, prefix, within))
    }
    return {
      id,
      kind: 'element',
      name: memberWords(element.component),
      content: contentOf(element, data),
      shown: here,
      drawn,
      children,
    }
  }
  return [layer(screen.root, true, null)]
}

/* -------------------------------------------------------------------------- */
/* The screen on show and the selection                                       */
/* -------------------------------------------------------------------------- */

/** The screen on show: the one the view names, else the project's first. */
export function shownScreen(project: Project, view: Pick<StudioView, 'screen'>): Screen | null {
  const named = view.screen === null ? undefined : project.screens[view.screen]
  if (named !== undefined) return named
  for (const id of project.manifest.screens) {
    const screen = project.screens[id]
    if (screen !== undefined) return screen
  }
  return null
}

/** The state on show: the one the view names, else the screen's first, or `null`. */
export function shownState(screen: Screen, view: Pick<StudioView, 'state'>): ScreenState | null {
  const states = screen.states ?? []
  return states.find((state) => state.id === view.state) ?? states[0] ?? null
}

/** Every node of a screen with its place, by id. */
export function placesById(screen: Screen): Map<string, Place> {
  return new Map(places(screen.root).map((place) => [place.node.id as string, place]))
}

/**
 * The place of an element inside a placed block, by its address (`<placement>/<element>`): its
 * place in the block's tree, with the node named by the address, so a change made to it names the
 * address and reaches the block (`blocks/dispatch.ts`). `undefined` when a part of it is gone.
 */
export function addressedPlace(
  project: Project,
  screen: Screen,
  address: string,
): Place | undefined {
  const read = readAddress(project, screen.id, address)
  if (Array.isArray(read)) return undefined
  const block = project.blocks[read.block]
  if (block === undefined) return undefined
  const place = placeOf(block.root, read.element)
  if (place === undefined) return undefined
  return { ...place, node: { ...place.node, id: address } as Place['node'] }
}

/** Whether a selected id is on a screen: a node of its own, or an element of a block placed on it. */
const holdsId = (project: Project, screen: Screen, held: Map<string, Place>, id: string) =>
  held.has(id) || (id.includes('/') && addressedPlace(project, screen, id) !== undefined)

/**
 * The selection with every id the screen on show no longer holds left out: an undo, a redo or a
 * change made outside Studio may remove what was selected, and it leaves the selection silently.
 * The same list when nothing is left out.
 */
export function liveSelection(project: Project, view: Pick<StudioView, 'screen' | 'selection'>) {
  const screen = shownScreen(project, view)
  if (screen === null) return view.selection.length === 0 ? view.selection : []
  const held = placesById(screen)
  const live = view.selection.filter((id) => holdsId(project, screen, held, id))
  return live.length === view.selection.length ? view.selection : live
}

/** What the inspector shows: the screen, and what of it is selected, each with its place. */
export interface Inspected {
  screen: Screen
  /** The selected elements and placed blocks, in the order selected; empty for the screen. */
  ids: readonly string[]
  /** Each selected node with its place in the screen's tree, in the same order. */
  places: readonly Place[]
}

/** The selection read against the project, or `null` when the project has no screen. */
export function inspected(
  project: Project,
  view: Pick<StudioView, 'screen' | 'selection'>,
): Inspected | null {
  const screen = shownScreen(project, view)
  if (screen === null) return null
  const held = placesById(screen)
  const found = view.selection.flatMap((id) => {
    const place =
      held.get(id) ?? (id.includes('/') ? addressedPlace(project, screen, id) : undefined)
    return place === undefined ? [] : [place]
  })
  return { screen, ids: found.map((place) => place.node.id as string), places: found }
}

/**
 * The depth of each node of a screen: the root is 0, and a node in a place is one below its
 * element. With `project`, the elements of each placed block are counted too, by their addresses,
 * below their placement.
 */
export function depths(screen: Screen, project?: Project): Map<string, number> {
  const found = places(screen.root)
  const depth = new Map<string, number>()
  for (const place of found) {
    const parent = place.parent === null ? undefined : depth.get(place.parent.id)
    depth.set(place.node.id as string, parent === undefined ? 0 : parent + 1)
  }
  if (project !== undefined) {
    for (const [address, level] of blockElements(screen, project, (_place, at) => at)) {
      depth.set(address, level)
    }
  }
  return depth
}

/**
 * Each element inside the blocks placed on a screen, by its address, with what `read` makes of
 * it and its depth: one below its placement, and one more for each level in the block.
 */
function blockElements<T>(
  screen: Screen,
  project: Project,
  read: (place: Place, depth: number) => T,
): Map<string, T> {
  const out = new Map<string, T>()
  const walk = (root: ScreenElement, prefix: string, base: number, within: readonly string[]) => {
    const level = new Map<string, number>()
    for (const place of places(root)) {
      const parent = place.parent === null ? undefined : level.get(place.parent.id)
      const at = parent === undefined ? base : parent + 1
      level.set(place.node.id as string, at)
      const id = `${prefix}${place.node.id as string}`
      if (prefix !== '') out.set(id, read(place, at))
      if (isPlacement(place.node)) {
        const block = project.blocks[place.node.$block]
        if (block !== undefined && !within.includes(block.id)) {
          walk(block.root, `${id}/`, at + 1, [...within, block.id])
        }
      }
    }
  }
  walk(screen.root, '', 0, [])
  return out
}

/** The member's name in words, or the block's, of each node of a screen, by id, for the stage's marks. */
export function namesById(screen: Screen, project: Project): Map<string, string> {
  const name = (node: TreeNode) =>
    isPlacement(node)
      ? (project.blocks[node.$block]?.name ?? 'Block')
      : memberWords((node as ScreenElement).component)
  const names = new Map(
    places(screen.root).map((place) => [place.node.id as string, name(place.node)]),
  )
  for (const [address, named] of blockElements(screen, project, (place) => name(place.node))) {
    names.set(address, named)
  }
  return names
}
