import type {
  AssetReference,
  BlockPlacement,
  ProjectEach,
  ProjectObjectValue,
  ProjectWhen,
  ScreenElement,
  ScreenValue,
} from './model'

/**
 * Reading and rebuilding the element tree of a screen or a block.
 *
 * A path here is the one the screen spec's validator writes (`@polymorph/spec/validate`):
 * `$.root`, then `.props.<name>`, `.children[<n>]`, `[<n>]` in a list, `.element` in an `$each`,
 * `.cases.<value>` in a `$when` and `.<key>` in an `$object`. So a fault the validator reports
 * and a place this module names are the same string.
 */

/** A thing that can stand where an element goes and carries a lasting id. */
export type TreeNode = ScreenElement | BlockPlacement

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** Whether a value is an element: an object whose `component` is text. */
export const isElementValue = (value: unknown): value is ScreenElement =>
  isRecord(value) && typeof value['component'] === 'string'

/** Whether a value is a placed block: an object whose `$block` is text. */
export const isPlacement = (value: unknown): value is BlockPlacement =>
  isRecord(value) && typeof value['$block'] === 'string'

/** Whether a value is an asset reference: an object whose `$asset` is text. */
export const isAssetReference = (value: unknown): value is AssetReference =>
  isRecord(value) && typeof value['$asset'] === 'string'

/** Whether a value is a list drawn from an input: an object whose `$each` is text. */
export const isEachValue = (value: unknown): value is ProjectEach =>
  isRecord(value) && typeof value['$each'] === 'string'

/** Whether a value is a choice by an input: an object whose `$when` is text, with `cases`. */
export const isWhenValue = (value: unknown): value is ProjectWhen =>
  isRecord(value) && typeof value['$when'] === 'string' && isRecord(value['cases'])

/** Whether a value is an object written out field by field: an object with `$object`. */
export const isObjectForm = (value: unknown): value is ProjectObjectValue =>
  isRecord(value) && isRecord(value['$object'])

/** Whether a value is an element or a placed block: what can carry a lasting id in a tree. */
export const isNode = (value: unknown): value is TreeNode =>
  isElementValue(value) || isPlacement(value)

/** One node of a tree, where it is, and the node it is inside. */
export interface Visited {
  node: TreeNode
  path: string
  /** The nearest node this one is inside, or `null` at the root. */
  parent: TreeNode | null
  /** The path from the parent's path to this one: `.children[2]`, `.props.icon`. */
  within: string
}

/**
 * Every node in a value, parents before children, in document order: an element's props in the
 * order written, then its children.
 */
export function nodesOf(value: ScreenValue, path = '$.root'): Visited[] {
  const out: Visited[] = []
  const walk = (at: unknown, where: string, parent: TreeNode | null, from: string): void => {
    if (Array.isArray(at)) {
      at.forEach((item, index) => walk(item, `${where}[${index}]`, parent, from))
      return
    }
    if (isPlacement(at)) {
      out.push({ node: at, path: where, parent, within: where.slice(from.length) })
      return
    }
    if (isElementValue(at)) {
      out.push({ node: at, path: where, parent, within: where.slice(from.length) })
      for (const [name, prop] of Object.entries(at.props ?? {})) {
        walk(prop, `${where}.props.${name}`, at, where)
      }
      ;(at.children ?? []).forEach((child, index) =>
        walk(child, `${where}.children[${index}]`, at, where),
      )
      return
    }
    if (isEachValue(at)) {
      walk(at.element, `${where}.element`, parent, from)
      return
    }
    if (isWhenValue(at)) {
      for (const [literal, branch] of Object.entries(at.cases)) {
        walk(branch, `${where}.cases.${literal}`, parent, from)
      }
      return
    }
    if (isObjectForm(at)) {
      for (const [key, item] of Object.entries(at.$object))
        walk(item, `${where}.${key}`, parent, from)
    }
  }
  walk(value, path, null, path)
  return out
}

/**
 * Rebuilds a value with each node replaced by what `change` returns for it. `change` receives the
 * node with its inside already rebuilt. Every object on the way is new; leaves are shared.
 */
export function mapNodes(value: ScreenValue, change: (node: TreeNode) => TreeNode): ScreenValue {
  if (Array.isArray(value)) return value.map((item) => mapNodes(item, change))
  if (isPlacement(value)) return change({ ...value })
  if (isElementValue(value)) {
    const rebuilt: ScreenElement = { ...value }
    if (value.props !== undefined) {
      rebuilt.props = Object.fromEntries(
        Object.entries(value.props).map(([name, prop]) => [name, mapNodes(prop, change)]),
      )
    }
    if (value.children !== undefined) {
      rebuilt.children = value.children.map((child) => mapNodes(child, change))
    }
    return change(rebuilt)
  }
  if (isEachValue(value)) {
    return { ...value, element: mapNodes(value.element, change) as TreeNode }
  }
  if (isWhenValue(value)) {
    return {
      ...value,
      cases: Object.fromEntries(
        Object.entries(value.cases).map(([literal, branch]) => [literal, mapNodes(branch, change)]),
      ),
    }
  }
  if (isObjectForm(value)) {
    return {
      $object: Object.fromEntries(
        Object.entries(value.$object).map(([key, item]) => [key, mapNodes(item, change)]),
      ),
    }
  }
  return value
}

/** Rebuilds an element tree's root, which is always an element. */
export function mapRoot(root: ScreenElement, change: (node: TreeNode) => TreeNode): ScreenElement {
  return mapNodes(root, change) as ScreenElement
}

/** The ids of the blocks a value places, at any depth, each once, in document order. */
export function placedBlocks(value: ScreenValue): string[] {
  const found = new Set<string>()
  for (const { node } of nodesOf(value)) if (isPlacement(node)) found.add(node.$block)
  return [...found]
}

/** The ids of the assets a value names, at any depth, each once, in document order. */
export function namedAssets(value: unknown): string[] {
  const found = new Set<string>()
  const walk = (at: unknown): void => {
    if (Array.isArray(at)) at.forEach(walk)
    else if (isAssetReference(at)) found.add(at.$asset)
    else if (isRecord(at)) Object.values(at).forEach(walk)
  }
  walk(value)
  return [...found]
}
