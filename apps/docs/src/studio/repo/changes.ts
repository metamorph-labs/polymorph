import {
  compare,
  equal,
  places,
  type Changes,
  type Pairing,
  type Place,
  type Project,
  type ScreenElement,
  type TreeChanges,
} from '@polymorph/project'

import type { HealthTarget } from '../handoff/health'
import { contentOf, TEXT_PROPS } from '../screen/layers'
import {
  counted,
  fieldWords,
  isTreeNode,
  listed,
  nodeWords,
  quoted,
  screenWords,
  type FileKind,
} from './words'

/**
 * What a change made outside Studio did to the project, as lines a designer reads: "Button
 * “Start” now reads “Begin”" on "Welcome", "Spacing is now Roomy" in the system "plain". The
 * core's `compare` says which parts and which elements changed, by id; these lines name each one
 * and say what changed in it. Each line shows what it names when picked: an element on its
 * screen, a screen, or a system in the design panel (`handoff/health.ts` `viewFor`).
 */

export interface ChangeLine {
  /** Stable for one change: the line's key. */
  key: string
  /** What changed, as a sentence. */
  title: string
  /** Where it changed, in words: a screen, a block, a system, a palette or the canvas. */
  where?: string
  /** What showing the line shows. */
  target: HealthTarget
}

/** At most this many lines tell one screen's or one block's elements; a last line counts the rest. */
const ELEMENT_LINES = 5

const NONE: HealthTarget = { kind: 'none' }

/** A sentence's first letter as a capital. */
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/** A field's words inside a sentence: "Corners" is "corners". */
const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1)

/** The props whose value is part of the tree: elements, which other lines tell. */
const holdsNodes = (value: unknown) =>
  isTreeNode(value) || (Array.isArray(value) && value.some(isTreeNode))

/** The text an element holds as children, apart from the elements among them. */
const textChildren = (node: Record<string, unknown>) =>
  (Array.isArray(node['children']) ? node['children'] : []).filter(
    (child) => typeof child === 'string' || typeof child === 'number',
  )

/** What changed in one element itself, apart from the elements it holds, as one sentence. */
function elementLine(
  was: Record<string, unknown>,
  is: Record<string, unknown>,
  before: Project,
  after: Project,
): string | null {
  const name = nodeWords(was, before)
  if (was['component'] !== is['component'] && typeof is['component'] === 'string') {
    return `${capital(name)} became ${is['component']}`
  }
  const props = (node: Record<string, unknown>) => (node['props'] ?? {}) as Record<string, unknown>
  const changed = [...new Set([...Object.keys(props(was)), ...Object.keys(props(is))])].filter(
    (key) =>
      !equal(props(was)[key], props(is)[key]) &&
      !holdsNodes(props(was)[key]) &&
      !holdsNodes(props(is)[key]),
  )
  const text = !equal(textChildren(was), textChildren(is))
  const other = Object.keys({ ...was, ...is }).filter(
    (key) => !['id', 'component', 'props', 'children'].includes(key) && !equal(was[key], is[key]),
  )
  if (changed.length === 0 && !text && other.length === 0) return null
  const reads = contentOf(was as unknown as ScreenElement)
  const now = contentOf(is as unknown as ScreenElement)
  const textOnly =
    other.length === 0 && changed.every((key) => (TEXT_PROPS as readonly string[]).includes(key))
  if (textOnly && reads !== now) {
    return now === null
      ? `${capital(name)} shows no text now`
      : `${capital(name)} now reads ${quoted(now)}`
  }
  const words = [
    ...(text ? ['text'] : []),
    ...[...changed, ...other].map((key) =>
      lower(
        fieldWords('element', key in props(is) || key in props(was) ? ['props', key] : [key]).what,
      ),
    ),
  ]
  return `Changed the ${listed([...new Set(words)])} of ${nodeWords(is, after)}`
}

/** The nodes of a tree by id, with what holds each. */
function byId(root: unknown): Map<string, Place> {
  if (!isTreeNode(root)) return new Map()
  return new Map(places(root as ScreenElement).map((place) => [place.node.id as string, place]))
}

/**
 * The lines for the elements of one screen or one block: each element added or removed with
 * what it holds as one line, each element changed in itself, and each one moved.
 */
function treeLines(
  key: string,
  tree: TreeChanges,
  roots: { before: unknown; after: unknown },
  projects: { before: Project; after: Project },
  where: string,
  target: (element: string | null) => HealthTarget,
): ChangeLine[] {
  const was = byId(roots.before)
  const is = byId(roots.after)
  const added = new Set(tree.added)
  const removed = new Set(tree.removed)
  const lines: ChangeLine[] = []
  const line = (id: string, title: string, shown: boolean) =>
    lines.push({
      key: `${key} ${id} ${String(lines.length)}`,
      title,
      where,
      target: target(shown ? id : null),
    })
  for (const id of tree.added) {
    const place = is.get(id)
    if (place === undefined || (place.parent !== null && added.has(place.parent.id))) continue
    line(id, `Added ${nodeWords(place.node, projects.after)}`, true)
  }
  for (const id of tree.removed) {
    const place = was.get(id)
    if (place === undefined || (place.parent !== null && removed.has(place.parent.id))) continue
    line(id, `Removed ${nodeWords(place.node, projects.before)}`, false)
  }
  for (const id of tree.changed) {
    const before = was.get(id)?.node
    const after = is.get(id)?.node
    if (before === undefined || after === undefined) continue
    const title = elementLine(
      before as unknown as Record<string, unknown>,
      after as unknown as Record<string, unknown>,
      projects.before,
      projects.after,
    )
    if (title !== null) line(id, title, true)
  }
  for (const id of tree.moved) {
    const place = is.get(id)
    if (place === undefined || added.has(id)) continue
    const into = place.parent === null ? '' : ` in ${nodeWords(place.parent, projects.after)}`
    line(id, `Moved ${nodeWords(place.node, projects.after)}${into}`, true)
  }
  if (lines.length <= ELEMENT_LINES) return lines
  const rest = lines.length - (ELEMENT_LINES - 1)
  return [
    ...lines.slice(0, ELEMENT_LINES - 1),
    {
      key: `${key} more`,
      title: `And ${counted(rest, 'other change')}`,
      where,
      target: target(null),
    },
  ]
}

/** The keys of two records whose values differ, in the later record's order. */
function changedKeys(a: object, b: object): string[] {
  const left = a as Record<string, unknown>
  const right = b as Record<string, unknown>
  return [...new Set([...Object.keys(right), ...Object.keys(left)])].filter(
    (key) => !equal(left[key], right[key]),
  )
}

/** The lines for one system's or one palette's fields: "Spacing is now Roomy". */
function fieldLines(
  kind: FileKind,
  key: string,
  was: Record<string, unknown>,
  is: Record<string, unknown>,
  where: string,
  target: HealthTarget,
): ChangeLine[] {
  const keys = changedKeys(was, is).flatMap((field) =>
    field === 'axes'
      ? changedKeys((was['axes'] ?? {}) as object, (is['axes'] ?? {}) as object).map((axis) => [
          'axes',
          axis,
        ])
      : [[field]],
  )
  return keys.map((path) => {
    const words = fieldWords(kind, path)
    const value = path.reduce<unknown>(
      (inner, step) => (inner as Record<string, unknown> | undefined)?.[step],
      is,
    )
    const read = words.value?.(value) ?? null
    const title =
      value === undefined
        ? `Cleared the ${lower(words.what)}`
        : read === null || read.startsWith('Other ')
          ? `Changed the ${lower(words.what)}`
          : `${words.what} is now ${read}`
    return { key: `${key} ${path.join('.')}`, title, where, target }
  })
}

/** Lines that count what changed of one kind on the canvas or in the comments. */
function countedLines(key: string, changes: Changes, one: string, where: string): ChangeLine[] {
  const lines: ChangeLine[] = []
  const add = (verb: string, ids: string[]) => {
    if (ids.length > 0) {
      lines.push({
        key: `${key} ${verb}`,
        title: `${verb} ${counted(ids.length, one)}`,
        where,
        target: NONE,
      })
    }
  }
  add('Added', changes.added)
  add('Removed', changes.removed)
  add('Changed', changes.changed)
  return lines
}

/** The pairing that shows a system in the design panel: the main one, or one a screen wears. */
function pairingFor(project: Project, system: string): Pairing {
  const main = project.manifest.main
  if (main.system === system) return main
  const worn = Object.values(project.screens).find((screen) => screen.theme?.system === system)
  return worn?.theme ?? { system, palette: project.systems[system]?.defaultPalette ?? main.palette }
}

/** What changed from `before` to `after`, as lines a designer reads, in the order of the project. */
export function changesInWords(before: Project, after: Project): ChangeLine[] {
  const comparison = compare(before, after)
  if (comparison.same) return []
  const lines: ChangeLine[] = []
  const projects = { before, after }
  const project = (key: string, title: string) =>
    lines.push({ key: `project ${key}`, title, target: NONE })

  // The project's own fields.
  if (comparison.project.includes('name')) {
    project('name', `Renamed the project to ${quoted(after.manifest.name)}`)
  }
  if (comparison.project.includes('main')) {
    const { system, palette } = after.manifest.main
    project('main', `The main look is now ${quoted(system)} with ${quoted(palette)}`)
  }
  if (comparison.project.includes('screens')) project('screens', 'Reordered the screens')
  if (comparison.project.includes('blocks')) project('blocks', 'Reordered the blocks')

  // Systems and palettes.
  for (const [kind, changes, noun] of [
    ['system', comparison.systems, 'system'],
    ['palette', comparison.palettes, 'palette'],
  ] as const) {
    const held = (project: Project) => (kind === 'system' ? project.systems : project.palettes)
    for (const name of changes.added) {
      lines.push({
        key: `${kind} ${name} added`,
        title: `Added the ${noun} ${quoted(name)}`,
        target: kind === 'system' ? { kind: 'system', pairing: pairingFor(after, name) } : NONE,
      })
    }
    for (const name of changes.removed) {
      lines.push({
        key: `${kind} ${name} removed`,
        title: `Removed the ${noun} ${quoted(name)}`,
        target: NONE,
      })
    }
    for (const name of changes.changed) {
      const target: HealthTarget =
        kind === 'system' ? { kind: 'system', pairing: pairingFor(after, name) } : { kind: 'none' }
      lines.push(
        ...fieldLines(
          kind,
          `${kind} ${name}`,
          held(before)[name] as unknown as Record<string, unknown>,
          held(after)[name] as unknown as Record<string, unknown>,
          `The ${noun} ${quoted(name)}`,
          target,
        ),
      )
    }
  }

  // Screens, and their elements.
  for (const id of comparison.screens.added) {
    const screen = after.screens[id]
    if (screen === undefined) continue
    lines.push({
      key: `screen ${id} added`,
      title: `Added the screen ${screenWords(screen.name)}`,
      target: { kind: 'screen', screen: id },
    })
  }
  for (const id of comparison.screens.removed) {
    const screen = before.screens[id]
    if (screen === undefined) continue
    lines.push({
      key: `screen ${id} removed`,
      title: `Removed the screen ${screenWords(screen.name)}`,
      target: NONE,
    })
  }
  for (const id of comparison.screens.changed) {
    const was = before.screens[id]
    const is = after.screens[id]
    if (was === undefined || is === undefined) continue
    const where = `On ${screenWords(is.name)}`
    const target = (element: string | null): HealthTarget => ({
      kind: 'screen',
      screen: id,
      ...(element === null ? {} : { selection: [element] }),
    })
    if (was.name !== is.name) {
      lines.push({
        key: `screen ${id} name`,
        title: `Renamed the screen ${screenWords(was.name)} to ${screenWords(is.name)}`,
        target: target(null),
      })
    }
    const fields = changedKeys(was, is).filter(
      (key) => !['root', 'name', 'id', 'spec'].includes(key),
    )
    if (fields.length > 0) {
      lines.push({
        key: `screen ${id} fields`,
        title: `Changed the ${listed(fields.map((key) => lower(fieldWords('screen', [key]).what)))}`,
        where,
        target: target(null),
      })
    }
    const tree = comparison.screens.elements[id]
    if (tree !== undefined) {
      lines.push(
        ...treeLines(
          `screen ${id}`,
          tree,
          { before: was.root, after: is.root },
          projects,
          where,
          target,
        ),
      )
    }
  }

  // Blocks, and their elements.
  for (const id of comparison.blocks.added) {
    const block = after.blocks[id]
    if (block !== undefined) {
      lines.push({
        key: `block ${id} added`,
        title: `Added the block ${quoted(block.name)}`,
        target: NONE,
      })
    }
  }
  for (const id of comparison.blocks.removed) {
    const block = before.blocks[id]
    if (block !== undefined) {
      lines.push({
        key: `block ${id} removed`,
        title: `Removed the block ${quoted(block.name)}`,
        target: NONE,
      })
    }
  }
  for (const id of comparison.blocks.changed) {
    const was = before.blocks[id]
    const is = after.blocks[id]
    if (was === undefined || is === undefined) continue
    const where = `In the block ${quoted(is.name)}`
    if (was.name !== is.name) {
      lines.push({
        key: `block ${id} name`,
        title: `Renamed the block ${quoted(was.name)} to ${quoted(is.name)}`,
        target: NONE,
      })
    }
    const tree = comparison.blocks.elements[id]
    if (tree !== undefined) {
      lines.push(
        ...treeLines(
          `block ${id}`,
          tree,
          { before: was.root, after: is.root },
          projects,
          where,
          () => NONE,
        ),
      )
    }
  }

  // Assets.
  const asset = (project: Project, id: string) => {
    const held = project.assets[id]
    return held === undefined ? 'an asset' : `the ${held.kind} ${quoted(held.name)}`
  }
  for (const [verb, ids, project] of [
    ['Added', comparison.assets.added, after],
    ['Removed', comparison.assets.removed, before],
    ['Changed', comparison.assets.changed, after],
  ] as const) {
    for (const id of ids) {
      lines.push({
        key: `asset ${id} ${verb}`,
        title: `${verb} ${asset(project, id)}`,
        target: NONE,
      })
    }
  }

  // The canvas and the comments.
  const canvas = 'On the canvas'
  lines.push(
    ...countedLines('frames', comparison.canvas.frames, 'frame', canvas),
    ...countedLines('groups', comparison.canvas.groups, 'group', canvas),
    ...countedLines('arrows', comparison.canvas.arrows, 'arrow', canvas),
    ...countedLines('notes', comparison.canvas.notes, 'note', canvas),
    ...countedLines('comments', comparison.comments, 'comment thread', 'In the comments'),
  )
  return lines
}
