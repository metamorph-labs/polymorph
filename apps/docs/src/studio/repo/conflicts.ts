import {
  equal,
  textOf,
  valueAt,
  WHOLE_FILE,
  type ConflictChoices,
  type FileConflict,
  type FileContent,
  type Project,
} from '@polymorph/project'

import type { HealthTarget } from '../handoff/health'
import { propWords } from '../screen/layers'
import {
  fieldWords,
  fileKind,
  isTreeNode,
  nodeWords,
  quoted,
  screenWords,
  valueWords,
  type FileKind,
} from './words'

/**
 * The questions a change made outside Studio asks where it met a change of Studio's own, in a
 * designer's words. The core's merge (`reconcile`) names each place where the two sides meet, as a
 * JSON path. A person answers for a thing, not a path: an element and its props, a state of a
 * screen, a frame on the canvas, a system. So the places of one thing are one question, titled by
 * that thing ("Button “Start” on “Welcome”"), with a row for each place that says what each side
 * holds there ("Label": “Begin” here, “Go” in the folder). One answer settles every place of the
 * question.
 *
 * An element one side removed, or moved, is answered with what holds it: the outermost element
 * that is on one side only, since keeping an element needs the element around it.
 */

/** A person's answer to one question: Studio's version, or the folder's. */
export type Answer = 'mine' | 'theirs'

/** One thing both sides changed: what it is, and what each side holds. */
export interface ConflictRow {
  /** What the row is about ("Label"), or `null` for the element or the file itself. */
  what: string | null
  mine: string
  theirs: string
  /** What both started from, where there was something. */
  before?: string
}

/** One question: a thing both sides changed, which one answer settles. */
export interface OutsideConflict {
  /** Stable while the conflict stands: the file's path and the thing in it. */
  id: string
  /** The file. */
  path: string
  /** The places one answer settles, as `reconcile` names them. */
  at: string[]
  /** The thing, in words: "Button “Start” on “Welcome”". */
  title: string
  rows: ConflictRow[]
  /** What showing the thing shows. */
  target: HealthTarget
}

const NONE: HealthTarget = { kind: 'none' }

/** A sentence's first letter as a capital. */
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/** A title inside a sentence: "The screen" is "the screen". */
const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1)

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** A file's JSON, or `undefined` where it is not there or not JSON. */
function json(content: FileContent | null): unknown {
  if (content === null) return undefined
  const text = textOf(content)
  if (text === null) return undefined
  try {
    return JSON.parse(text) as unknown
  } catch {
    return undefined
  }
}

/** Where each node of a screen or a block is: the node, and the id of the node that holds it. */
type Tree = Map<string, { node: Record<string, unknown>; parent: string | null }>

function treeOf(document: unknown): Tree {
  const tree: Tree = new Map()
  const walk = (value: unknown, parent: string | null) => {
    if (Array.isArray(value)) {
      for (const item of value) walk(item, parent)
      return
    }
    if (!isRecord(value)) return
    if (isTreeNode(value)) {
      tree.set(value.id, { node: value, parent })
      for (const inner of Object.values(value)) walk(inner, value.id)
      return
    }
    for (const inner of Object.values(value)) walk(inner, parent)
  }
  walk(document, null)
  return tree
}

/** The three sides of one file, read. */
interface Sides {
  base: unknown
  ours: unknown
  theirs: unknown
}

/**
 * The element a question about `id` is asked of: `id` itself when both sides hold it, else the
 * outermost element around it that the side holding it holds and the other side does not.
 */
function presenceRoot(id: string, ours: Tree, theirs: Tree): string {
  if (ours.has(id) === theirs.has(id)) return id
  const [holding, other] = ours.has(id) ? [ours, theirs] : [theirs, ours]
  let root = id
  for (let parent = holding.get(root)?.parent; parent != null; parent = holding.get(root)?.parent) {
    if (other.has(parent)) break
    root = parent
  }
  return root
}

/** What one side did to an element, in a word or two. */
function presence(id: string, side: Tree, base: Tree, project: Project, theirs: Tree): string {
  const held = side.get(id)
  const was = base.get(id)
  if (held === undefined) return 'Removed'
  if (was === undefined) return 'Added'
  if (held.parent !== was.parent && held.parent !== null) {
    const parent = side.get(held.parent)?.node ?? theirs.get(held.parent)?.node
    return `Moved into ${nodeWords(parent, project)}`
  }
  return equal(held.node, was.node) ? 'As it was' : 'Changed'
}

/** The key a place is asked under: the thing it belongs to in its file. */
function groupOf(at: string, kind: FileKind, trees: { ours: Tree; theirs: Tree } | null): string {
  const element = /^#([^.[\]]+)/.exec(at)?.[1]
  if (element !== undefined && trees !== null) {
    return `#${presenceRoot(element, trees.ours, trees.theirs)}`
  }
  if (kind === 'system' || kind === 'palette') return '$'
  return /^\$\.[^.[\]]+(\[[^\]]*\])?/.exec(at)?.[0] ?? at
}

/** The keys a place steps through, with the lists' items left out: `$.frames[f].x` is `frames.x`. */
const keysIn = (at: string) =>
  [...at.replace(/^(\$|#[^.[\]]+)/, '').matchAll(/\.([^.[\]]+)/g)].map((step) => step[1] as string)

/**
 * The rows for one place of a question: what is there, and what each side holds. A place that
 * holds a set of values on both sides, such as a system's `axes`, has a row for each value the
 * two sides hold differently.
 */
function placeRows(
  conflict: FileConflict,
  at: string,
  kind: FileKind,
  group: string,
  project: Project,
): ConflictRow[] {
  const mine = valueAt(conflict.ours, at)
  const theirs = valueAt(conflict.theirs, at)
  if (isRecord(mine) && isRecord(theirs) && !isTreeNode(mine) && !isTreeNode(theirs)) {
    const keys = [...new Set([...Object.keys(mine), ...Object.keys(theirs)])].filter(
      (key) => /^[^.[\]]+$/.test(key) && !equal(mine[key], theirs[key]),
    )
    if (keys.length > 0) {
      return keys.flatMap((key) => placeRows(conflict, `${at}.${key}`, kind, group, project))
    }
  }
  return [placeRow(conflict, at, kind, group, project)]
}

/** A row for one place of a question: what is there, and what each side holds. */
function placeRow(
  conflict: FileConflict,
  at: string,
  kind: FileKind,
  group: string,
  project: Project,
): ConflictRow {
  const keys = keysIn(at)
  const inItem = /\[[^\]]*\]/.test(group)
  const words = at.startsWith('#')
    ? fieldWords('element', keys)
    : inItem && kind !== 'canvas'
      ? { what: propWords(keys.at(-1) ?? '') }
      : fieldWords(kind, keys)
  const sides = {
    mine: valueAt(conflict.ours, at),
    theirs: valueAt(conflict.theirs, at),
    before: valueAt(conflict.base, at),
  }
  const text = (value: unknown) =>
    Array.isArray(value) &&
    keys.at(-1) === 'children' &&
    value.every((item) => typeof item === 'string')
      ? valueWords(value.join(' '), project)
      : (words.value?.(value) ?? valueWords(value, project))
  const textual =
    keys.at(-1) === 'children' &&
    [sides.mine, sides.theirs].every(
      (value) => Array.isArray(value) && value.every((item) => typeof item === 'string'),
    )
  return {
    what: textual ? 'Text' : words.what,
    mine: text(sides.mine),
    theirs: text(sides.theirs),
    ...(sides.before === undefined ? {} : { before: text(sides.before) }),
  }
}

/** A part of the project a whole file holds, in words. */
function fileTitle(path: string, kind: FileKind, sides: Sides, project: Project): string {
  const document = [sides.ours, sides.theirs, sides.base].find(isRecord)
  const name = typeof document?.['name'] === 'string' ? document['name'] : null
  if (kind === 'screen') return name === null ? 'A screen' : `The screen ${screenWords(name)}`
  if (kind === 'block') return name === null ? 'A block' : `The block ${quoted(name)}`
  if (kind === 'system' || kind === 'palette') {
    return `The ${kind} ${quoted(path.replace(/^[^/]+\//, '').replace(/\.json$/, ''))}`
  }
  if (kind === 'manifest') return 'The project'
  if (kind === 'canvas') return 'The canvas'
  if (kind === 'comments') return 'The comments'
  if (kind === 'assets') return 'The list of fonts, icons and images'
  const asset = Object.values(project.assets).find((held) => path.endsWith(`/${held.file}`))
  return asset === undefined ? 'A file' : `The ${asset.kind} ${quoted(asset.name)}`
}

/** What one side did to a whole file, in a word or two. */
function fileWords(path: string, side: FileContent | null, base: FileContent | null): string {
  if (side === null) return 'Removed'
  if (base === null) return 'Added'
  if (path.endsWith('.json') && json(side) === undefined) return 'Can’t be read'
  return 'Changed'
}

/** An item of a list in a file, by its id, from whichever side holds it. */
function itemOf(sides: Sides, group: string): Record<string, unknown> | null {
  for (const side of [sides.ours, sides.theirs, sides.base]) {
    const value = valueAt(JSON.stringify(side ?? null), group)
    if (isRecord(value)) return value
  }
  return null
}

/** The title of a question about one thing in a file that is not a screen's tree. */
function partTitle(
  group: string,
  kind: FileKind,
  sides: Sides,
  where: string,
  project: Project,
): string {
  const list = /^\$\.([^.[\]]+)/.exec(group)?.[1] ?? ''
  const item = itemOf(sides, group)
  if (kind === 'canvas') {
    if (item === null) return `The order of the ${propWords(list).toLowerCase()} on the canvas`
    if (list === 'frames') {
      const screen = project.screens[String(item['screen'])]
      return screen === undefined
        ? 'A frame on the canvas'
        : `The frame of ${screenWords(screen.name)} on the canvas`
    }
    if (list === 'notes') {
      return typeof item['text'] === 'string'
        ? `The note ${quoted(item['text'])} on the canvas`
        : 'A note on the canvas'
    }
    if (list === 'groups') {
      return typeof item['name'] === 'string'
        ? `The group ${quoted(item['name'])} on the canvas`
        : 'A group on the canvas'
    }
    return 'An arrow on the canvas'
  }
  if (kind === 'comments') {
    const on = isRecord(item?.['on']) ? item['on'] : null
    const screen = on === null ? undefined : project.screens[String(on['screen'])]
    return screen === undefined
      ? 'A comment thread'
      : `A comment thread on ${screenWords(screen.name)}`
  }
  if (kind === 'assets' && item !== null) {
    return `The ${String(item['kind'] ?? 'asset')} ${quoted(String(item['name'] ?? ''))}`
  }
  if ((kind === 'screen' || kind === 'block') && list === 'states' && item !== null) {
    return `The state ${quoted(String(item['name'] ?? ''))} of ${lowerFirst(where)}`
  }
  return capital(where)
}

/**
 * The questions a merge's conflicts ask, one for each thing both sides changed, in the order of
 * the files and of the places in them. `project` is Studio's, for the names of screens, blocks and
 * assets.
 */
export function conflictsInWords(
  conflicts: readonly FileConflict[],
  project: Project,
): OutsideConflict[] {
  const questions: OutsideConflict[] = []
  for (const conflict of conflicts) {
    const kind = fileKind(conflict.path)
    const sides: Sides = {
      base: json(conflict.base),
      ours: json(conflict.ours),
      theirs: json(conflict.theirs),
    }
    const where = fileTitle(conflict.path, kind, sides, project)
    if (conflict.at.length === 0) {
      questions.push({
        id: conflict.path,
        path: conflict.path,
        at: [WHOLE_FILE],
        title: where,
        rows: [
          {
            what: null,
            mine: fileWords(conflict.path, conflict.ours, conflict.base),
            theirs: fileWords(conflict.path, conflict.theirs, conflict.base),
          },
        ],
        target: NONE,
      })
      continue
    }
    const isTree = kind === 'screen' || kind === 'block'
    const trees = isTree
      ? { base: treeOf(sides.base), ours: treeOf(sides.ours), theirs: treeOf(sides.theirs) }
      : null
    const screen =
      kind === 'screen' ? [sides.ours, sides.theirs, sides.base].find(isRecord) : undefined
    const screenId = typeof screen?.['id'] === 'string' ? screen['id'] : null
    const groups = new Map<string, string[]>()
    for (const at of conflict.at) {
      const group = groupOf(at, kind, trees)
      groups.set(group, [...(groups.get(group) ?? []), at])
    }
    for (const [group, places] of groups) {
      const id = `${conflict.path} ${group}`
      const element = group.startsWith('#') ? group.slice(1) : null
      if (element !== null && trees !== null) {
        // Named as the designer has it, or as it was before the other side changed it.
        const node =
          trees.ours.get(element)?.node ??
          trees.base.get(element)?.node ??
          trees.theirs.get(element)?.node
        const onScreen =
          kind === 'screen' ? `on ${where.replace(/^The screen /, '')}` : `in ${lowerFirst(where)}`
        // An element only one side holds is answered whole, with what it holds.
        const whole =
          trees.ours.has(element) !== trees.theirs.has(element) || places.includes(group)
        const rows: ConflictRow[] = whole
          ? [
              {
                what: null,
                mine: presence(element, trees.ours, trees.base, project, trees.theirs),
                theirs: presence(element, trees.theirs, trees.base, project, trees.ours),
              },
            ]
          : []
        for (const at of places) {
          if (/^#[^.[\]]+$/.test(at)) continue
          rows.push(...placeRows(conflict, at, kind, group, project))
        }
        questions.push({
          id,
          path: conflict.path,
          at: whole && !places.includes(group) ? [group, ...places] : places,
          title: `${capital(nodeWords(node, project))} ${onScreen}`,
          rows,
          target:
            screenId !== null && trees.ours.has(element)
              ? { kind: 'screen', screen: screenId, selection: [element] }
              : NONE,
        })
        continue
      }
      questions.push({
        id,
        path: conflict.path,
        at: places,
        title: partTitle(group, kind, sides, where, project),
        rows: places.flatMap((at) => placeRows(conflict, at, kind, group, project)),
        target: screenId === null ? NONE : { kind: 'screen', screen: screenId },
      })
    }
  }
  return questions
}

/**
 * The core's choices for a person's answers, by question id. An answer keyed by a file's path
 * answers every question in that file.
 */
export function conflictChoices(
  conflicts: readonly OutsideConflict[],
  answers: Readonly<Record<string, Answer>>,
): ConflictChoices {
  const choices: Record<string, Record<string, 'ours' | 'theirs'>> = {}
  for (const conflict of conflicts) {
    const answer = answers[conflict.id] ?? answers[conflict.path]
    if (answer === undefined) continue
    const file = (choices[conflict.path] ??= {})
    for (const at of conflict.at) file[at] = answer === 'mine' ? 'ours' : 'theirs'
  }
  return choices
}
