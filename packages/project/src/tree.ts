/**
 * The element tree of a screen or a block, read and rewritten by lasting id.
 *
 * A node is what has a place of its own in a tree and carries an id: an element, or a placed
 * block (`{ "$block": … }`). A node sits at the root, in an element's `children`, or in one of
 * its props, as the prop's one value or as an item of a list. A node inside a value form (`$each`,
 * `$when`, `$object`, or a list in a list) is a node too, and its id is as lasting, but it has no
 * place an operation can insert into or take from: the form decides where it is drawn.
 *
 * Every function here returns new objects for what changes and keeps the rest, so a rewrite that
 * changes nothing returns the same object it was given.
 */

import type { AssetReference, BlockPlacement, Element } from './model'

/** Whether a value is a plain object: not `null`, not a list. */
export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** Whether a value is an element: an object that names a `component`. */
export const isElementNode = (value: unknown): value is Element =>
  isRecord(value) && typeof value['component'] === 'string'

/** Whether a value is a placed block. */
export const isPlacement = (value: unknown): value is BlockPlacement =>
  isRecord(value) && typeof value['$block'] === 'string'

/** Whether a value names an asset where a string goes. */
export const isAssetReference = (value: unknown): value is AssetReference =>
  isRecord(value) && typeof value['$asset'] === 'string'

/** A node: an element or a placed block. */
export type TreeNode = Element | BlockPlacement

export const isTreeNode = (value: unknown): value is TreeNode =>
  isElementNode(value) || isPlacement(value)

/** Where a node sits in the element that holds it. */
export type Seat =
  | { kind: 'root' }
  | { kind: 'children'; index: number }
  /** In a prop: its one value (`list: false`, index 0) or an item of a list. */
  | { kind: 'prop'; slot: string; index: number; list: boolean }
  /** Inside a value form, where no operation places or takes a node. */
  | { kind: 'nested' }

/** A node with what holds it. */
export interface Place {
  node: TreeNode
  /** The nearest element that holds it; `null` for the root. */
  parent: Element | null
  seat: Seat
  /** The spec path of the node from the tree's root: `root.children[1].props.control`. */
  path: string
}

/** Every node of a tree, in document order: an element before what it holds. */
export function places(root: Element, path = 'root'): Place[] {
  const found: Place[] = []
  const seated = (value: unknown, parent: Element | null, seat: Seat, at: string) => {
    if (isTreeNode(value)) {
      found.push({ node: value, parent, seat, path: at })
      if (isElementNode(value)) inside(value, at)
      return
    }
    nested(value, parent, at)
  }
  const nested = (value: unknown, parent: Element | null, at: string) => {
    if (isTreeNode(value)) {
      seated(value, parent, { kind: 'nested' }, at)
    } else if (Array.isArray(value)) {
      value.forEach((item, index) => nested(item, parent, `${at}[${index}]`))
    } else if (isRecord(value)) {
      if (typeof value['$each'] === 'string') nested(value['element'], parent, `${at}.element`)
      else if (typeof value['$when'] === 'string' && isRecord(value['cases'])) {
        for (const [literal, branch] of Object.entries(value['cases'])) {
          nested(branch, parent, `${at}.cases.${literal}`)
        }
      } else if (isRecord(value['$object'])) {
        for (const [key, field] of Object.entries(value['$object'])) {
          nested(field, parent, `${at}.$object.${key}`)
        }
      }
    }
  }
  const inside = (element: Element, at: string) => {
    for (const [name, value] of Object.entries(element.props ?? {})) {
      if (Array.isArray(value)) {
        value.forEach((item, index) =>
          seated(
            item,
            element,
            { kind: 'prop', slot: name, index, list: true },
            `${at}.props.${name}[${index}]`,
          ),
        )
      } else {
        seated(
          value,
          element,
          { kind: 'prop', slot: name, index: 0, list: false },
          `${at}.props.${name}`,
        )
      }
    }
    ;(element.children ?? []).forEach((child, index) =>
      seated(child, element, { kind: 'children', index }, `${at}.children[${index}]`),
    )
  }
  seated(root, null, { kind: 'root' }, path)
  return found
}

/** The place of the node with this id, or `undefined`. */
export function placeOf(root: Element, id: string): Place | undefined {
  return places(root).find((place) => place.node.id === id)
}

/** Every id in a value: the ids of the nodes it holds, at any depth, in document order. */
export function idsIn(value: unknown): string[] {
  const ids: string[] = []
  const walk = (item: unknown) => {
    if (Array.isArray(item)) {
      item.forEach(walk)
      return
    }
    if (!isRecord(item)) return
    if (isTreeNode(item) && typeof item.id === 'string') ids.push(item.id)
    for (const [key, field] of Object.entries(item)) {
      if (key !== 'id') walk(field)
    }
  }
  walk(value)
  return ids
}

/** Every block id a value places, at any depth. */
export function blocksIn(value: unknown): string[] {
  const found: string[] = []
  const walk = (item: unknown) => {
    if (Array.isArray(item)) item.forEach(walk)
    else if (isRecord(item)) {
      if (isPlacement(item)) found.push(item.$block)
      Object.values(item).forEach(walk)
    }
  }
  walk(value)
  return found
}

/** Every asset id a value names, at any depth. */
export function assetsIn(value: unknown): string[] {
  const found: string[] = []
  const walk = (item: unknown) => {
    if (Array.isArray(item)) item.forEach(walk)
    else if (isRecord(item)) {
      if (isAssetReference(item)) found.push(item.$asset)
      Object.values(item).forEach(walk)
    }
  }
  walk(value)
  return found
}

/**
 * The tree with the node of this id replaced by what `rewrite` returns. Only the objects on the
 * way to the node are new; the tree is the same object when no node has the id.
 */
export function rewriteNode(
  root: Element,
  id: string,
  rewrite: (node: TreeNode) => TreeNode,
): Element {
  const walk = (value: unknown): unknown => {
    if (Array.isArray(value)) {
      let changed = false
      const next = value.map((item) => {
        const written = walk(item)
        if (written !== item) changed = true
        return written
      })
      return changed ? next : value
    }
    if (!isRecord(value)) return value
    if (isTreeNode(value) && value.id === id) return rewrite(value)
    let changed = false
    const next: Record<string, unknown> = {}
    for (const [key, field] of Object.entries(value)) {
      const written = walk(field)
      if (written !== field) changed = true
      next[key] = written
    }
    return changed ? next : value
  }
  return walk(root) as Element
}

/**
 * An element with the item at a seat in it taken out. A list left empty is left out, and so is a
 * `props` left with no prop, as a file would have neither.
 */
export function takeFrom(element: Element, seat: Seat): Element {
  if (seat.kind === 'children') {
    const children = [...(element.children ?? [])]
    children.splice(seat.index, 1)
    return withChildren(element, children)
  }
  if (seat.kind !== 'prop') return element
  const props = { ...(element.props ?? {}) }
  const value = props[seat.slot]
  if (seat.list && Array.isArray(value)) {
    const items = [...value]
    items.splice(seat.index, 1)
    if (items.length > 0) props[seat.slot] = items
    else delete props[seat.slot]
  } else {
    delete props[seat.slot]
  }
  return withProps(element, props)
}

/** An element with these children, and no `children` key when there are none. */
export function withChildren(element: Element, children: readonly unknown[]): Element {
  const { children: _left, ...rest } = element
  return children.length > 0 ? ({ ...rest, children } as Element) : (rest as Element)
}

/** An element with these props, and no `props` key when there are none. */
export function withProps(element: Element, props: Record<string, unknown>): Element {
  const { props: _left, ...rest } = element
  return Object.keys(props).length > 0 ? ({ ...rest, props } as Element) : (rest as Element)
}

/** The value with every node's `id` and every element's `states` left out, at any depth. */
export function withoutIds(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withoutIds)
  if (!isRecord(value)) return value
  const next: Record<string, unknown> = {}
  for (const [key, field] of Object.entries(value)) {
    if (isTreeNode(value) && (key === 'id' || (key === 'states' && isElementNode(value)))) continue
    next[key] = withoutIds(field)
  }
  return next
}

/**
 * Whether two values are equal key for key and byte for byte, in any key order. A key whose value
 * is `undefined` counts as a key. The same object is equal to itself without a look inside, so
 * two projects that share most of their parts compare quickly.
 */
export function equal(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (a instanceof Uint8Array || b instanceof Uint8Array) {
    return (
      a instanceof Uint8Array &&
      b instanceof Uint8Array &&
      a.length === b.length &&
      a.every((byte, index) => byte === b[index])
    )
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((item, index) => equal(item, b[index]))
    )
  }
  if (!isRecord(a) || !isRecord(b)) return false
  const keys = Object.keys(a)
  if (keys.length !== Object.keys(b).length) return false
  return keys.every((key) => key in b && equal(a[key], b[key]))
}
