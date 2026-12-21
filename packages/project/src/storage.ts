import { BUNDLE_EXTENSION, pathFault } from './bundle'
import type { Checked } from './check'
import { fromFiles, toFiles, type ReadOptions } from './files'
import {
  fromLog,
  head,
  historyEntry,
  projectAt,
  record,
  restore,
  sameContent,
  startLog,
  toLog,
  type HistoryEntry,
  type Log,
  type LogOptions,
} from './history'
import type { Fault, Json, Project, ProjectRegistry } from './model'
import { ASSETS_FILE, CANVAS_FILE, COMMENTS_FILE, MANIFEST_FILE } from './names'
import { applyAll, type OpContext, type OperationFault } from './ops'
import { isNode } from './tree'

/**
 * Where a project is kept, and the parts of keeping it that need no browser.
 *
 * Studio keeps a project in one of three places: a folder the designer picks, one project file
 * (`bundle.ts`) it reads back and downloads, or the browser's own storage, which keeps a copy of
 * the open project as a safety net. Each is a `ProjectStore`. A store reads and writes files by
 * the paths of the project's folder (`model.ts`), so the same project is the same files in each.
 * The stores themselves use the browser's APIs and live with Studio
 * (`apps/docs/src/studio/storage/`). This module holds the interface they share and what works on
 * files alone: the layout's paths, the difference between two sets of files, a saver that writes
 * only that difference, and the merge of a change made outside Studio with Studio's own.
 */

/** What a file holds: its text, or its bytes. A store may give either for a text file. */
export type FileContent = string | Uint8Array

/** Files by their path in the project's folder. */
export type StoredFiles = ReadonlyMap<string, FileContent>

/** Changes to files by path: a file's new content, or `null` for a file that is removed. */
export type FileChanges = ReadonlyMap<string, FileContent | null>

/** The three ways a project is kept. */
export type StoreKind = 'folder' | 'file' | 'autosave'

/**
 * One place a project is kept.
 *
 * `read` gives every file of the project the place holds, and only the paths the layout names
 * (`isStorePath`): a folder may hold a README or a repository beside the project, and those are
 * neither read nor written. `write` changes only the files it is given, and a `null` removes one.
 * `watch`, where a store has it, calls back with the files someone else changed, such as an agent
 * that edits the folder, and returns the function that stops watching.
 */
export interface ProjectStore {
  kind: StoreKind
  read(): Promise<Map<string, FileContent>>
  write(changes: FileChanges): Promise<void>
  watch?(onChange: (changes: Map<string, FileContent | null>) => void): () => void
}

/**
 * A project a store cannot read: a project file that is not one, or a folder the browser no longer
 * lets the page read. `faults` says why, in the checker's form.
 */
export class UnreadableProject extends Error {
  readonly faults: Fault[]

  constructor(faults: Fault[]) {
    super(faults.map((fault) => fault.message).join('; ') || 'the project cannot be read')
    this.name = 'UnreadableProject'
    this.faults = faults
  }
}

/* -------------------------------------------------------------------------- */
/* The layout                                                                 */
/* -------------------------------------------------------------------------- */

/** The folder that holds a project's history (`history.ts` writes it). Git leaves it out. */
export const HISTORY_FOLDER = 'history'

/**
 * Every folder a project's files are in, from the top of the project's folder, which is `''`. A
 * store walks these and no other, so a project kept inside a repository never reads the
 * repository.
 */
export const STORE_FOLDERS = [
  '',
  'systems',
  'palettes',
  'screens',
  'blocks',
  'assets',
  'assets/fonts',
  'assets/icons',
  'assets/images',
  HISTORY_FOLDER,
  `${HISTORY_FOLDER}/log`,
  `${HISTORY_FOLDER}/snapshots`,
] as const

/** A file name that is not hidden: a name such as `.DS_Store` is the computer's, not the project's. */
const NAME = '[^/.][^/]*'

/** The paths of the layout, as `model.ts` draws it, with the history the history module writes. */
const LAYOUT = [
  new RegExp(`^(${MANIFEST_FILE}|${CANVAS_FILE}|${COMMENTS_FILE}|${ASSETS_FILE})$`),
  new RegExp(`^(systems|palettes|screens|blocks)/${NAME}\\.json$`),
  new RegExp(`^assets/(fonts|icons|images)/${NAME}$`),
  new RegExp(`^${HISTORY_FOLDER}/(\\.gitignore|versions\\.json)$`),
  new RegExp(`^${HISTORY_FOLDER}/(log|snapshots)/\\d+\\.json$`),
]

/** Whether a path is one the project's folder holds, which a store reads and writes. */
export function isStorePath(path: string): boolean {
  return pathFault(path) === null && LAYOUT.some((pattern) => pattern.test(path))
}

/** Whether a path is in the project's history. */
export const isHistoryPath = (path: string): boolean => path.startsWith(`${HISTORY_FOLDER}/`)

/** The characters a file name may not hold on Windows, macOS or Linux, besides control characters. */
const RESERVED = new Set(['<', '>', ':', '"', '/', '\\', '|', '?', '*'])

/**
 * The name of a project's single file: its name with `.polymorph`, as a person reads it
 * (`Relay.polymorph`). Each run of characters no file system allows in a name becomes one hyphen,
 * and an empty name is `Project`.
 */
export function projectFileName(name: string, extension = BUNDLE_EXTENSION): string {
  let safe = ''
  let replaced = false
  for (const char of name) {
    const code = char.codePointAt(0) ?? 0
    if (code < 0x20 || code === 0x7f || RESERVED.has(char)) {
      if (!replaced) safe += '-'
      replaced = true
    } else {
      safe += char
      replaced = false
    }
  }
  safe = safe.replace(/^[\s.-]+|[\s.]+$/g, '').slice(0, 120)
  return `${safe === '' ? 'Project' : safe}${extension}`
}

/* -------------------------------------------------------------------------- */
/* Comparing files                                                            */
/* -------------------------------------------------------------------------- */

const encoder = new TextEncoder()
const utf8 = new TextDecoder('utf-8', { fatal: true })

/** A file's bytes. Text is UTF-8. */
export const bytesOf = (content: FileContent): Uint8Array =>
  typeof content === 'string' ? encoder.encode(content) : content

/** A file's text, or `null` when its bytes are not UTF-8. */
export function textOf(content: FileContent): string | null {
  if (typeof content === 'string') return content
  try {
    return utf8.decode(content)
  } catch {
    return null
  }
}

/** Whether two files hold the same bytes, whichever form each is in. */
export function sameFile(a: FileContent | undefined, b: FileContent | undefined): boolean {
  if (a === undefined || b === undefined) return a === b
  if (typeof a === 'string' && typeof b === 'string') return a === b
  const left = bytesOf(a)
  const right = bytesOf(b)
  if (left.byteLength !== right.byteLength) return false
  for (let index = 0; index < left.byteLength; index += 1) {
    if (left[index] !== right[index]) return false
  }
  return true
}

/** The paths that differ between two sets of files, each list in path order. */
export interface FileDiff {
  /** In `after` and not in `before`. */
  added: string[]
  /** In both, with other bytes. */
  changed: string[]
  /** In `before` and not in `after`. */
  removed: string[]
}

const byPath = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

/** What changed from one set of files to another, by path. */
export function diffFiles(before: StoredFiles, after: StoredFiles): FileDiff {
  const added: string[] = []
  const changed: string[] = []
  const removed: string[] = []
  for (const [path, content] of after) {
    const was = before.get(path)
    if (was === undefined) added.push(path)
    else if (!sameFile(was, content)) changed.push(path)
  }
  for (const path of before.keys()) if (!after.has(path)) removed.push(path)
  return { added: added.sort(byPath), changed: changed.sort(byPath), removed: removed.sort(byPath) }
}

/** Whether a difference holds no change. */
export const unchanged = (diff: FileDiff): boolean =>
  diff.added.length === 0 && diff.changed.length === 0 && diff.removed.length === 0

/**
 * The changes that turn `before` into `after`, for a store's `write`: each added or changed
 * file's content, and `null` for each removed one. A file whose bytes did not change is not in
 * it, so a save writes only what changed.
 */
export function changesBetween(
  before: StoredFiles,
  after: StoredFiles,
): Map<string, FileContent | null> {
  const diff = diffFiles(before, after)
  const changes = new Map<string, FileContent | null>()
  for (const path of [...diff.added, ...diff.changed]) changes.set(path, after.get(path) ?? null)
  for (const path of diff.removed) changes.set(path, null)
  return changes
}

/** Files with changes applied: a new map, with removed files left out. */
export function withChanges(files: StoredFiles, changes: FileChanges): Map<string, FileContent> {
  const next = new Map(files)
  for (const [path, content] of changes) {
    if (content === null) next.delete(path)
    else next.set(path, content)
  }
  return next
}

/* -------------------------------------------------------------------------- */
/* Saving                                                                     */
/* -------------------------------------------------------------------------- */

/** Writes a project's files to a store, each time only what differs from what the store holds. */
export interface Saver {
  /** The files the store holds, as far as this saver knows: what it read or last wrote. */
  readonly files: ReadonlyMap<string, FileContent>
  /**
   * Writes the files that differ from `files`, and resolves with what differed. Saves run one at
   * a time, in the order they are asked for, and each compares with what the save before it
   * wrote. A save that fails leaves `files` as it was, so the next save writes its changes again.
   */
  save(files: StoredFiles): Promise<FileDiff>
  /**
   * Takes changes the store already holds as part of `files`: what a watch reported someone else
   * wrote, once the page has taken them in. The next save then does not write them back.
   */
  adopt(changes: FileChanges): void
}

/** A saver for a store that holds `files` now: what was read from it, or nothing for a new one. */
export function saver(store: ProjectStore, files: StoredFiles = new Map()): Saver {
  let held: Map<string, FileContent> = new Map(files)
  let queue: Promise<unknown> = Promise.resolve()
  return {
    get files() {
      return held
    },
    save(next) {
      const run = queue.then(async () => {
        const diff = diffFiles(held, next)
        if (unchanged(diff)) return diff
        await store.write(changesBetween(held, next))
        held = new Map(next)
        return diff
      })
      queue = run.catch(() => undefined)
      return run
    },
    adopt(changes) {
      held = withChanges(held, changes)
    },
  }
}

/* -------------------------------------------------------------------------- */
/* Reconciling a change made outside                                          */
/* -------------------------------------------------------------------------- */

/** A file both Studio and someone else changed, in ways that do not merge. */
export interface FileConflict {
  path: string
  /** The file as both last had it; `null` when it was not there. */
  base: FileContent | null
  /** Studio's file; `null` when Studio removed it. */
  ours: FileContent | null
  /** The other change's file; `null` when it was removed. */
  theirs: FileContent | null
  /**
   * Where in the file the two changes meet, as JSON paths, for a JSON file that merged in part. In
   * a screen or a block, a place in an element starts with the element's lasting id
   * (`#n_k3x9q0aa.props.label`).
   */
  at: string[]
  /** In a screen or a block: the lasting ids of the elements both sides changed. */
  elements: string[]
}

/** Which side's change a person keeps where the two changes meet. */
export type ConflictSide = 'ours' | 'theirs'

/**
 * A person's answers to the conflicts of a merge: by a file's path, then by a place its conflict
 * names (`FileConflict.at`). A file whose conflict names no place, because it does not merge by its
 * content, is answered whole under `WHOLE_FILE`.
 */
export type ConflictChoices = Readonly<Record<string, Readonly<Record<string, ConflictSide>>>>

/** The place that stands for a whole file in `ConflictChoices`. */
export const WHOLE_FILE = '$'

/** What `reconcile` gives. */
export interface Reconciled {
  /**
   * Every file after the merge. A file only one side changed is that side's; a file both changed
   * is their merge; a file in conflict is Studio's, so nothing Studio holds is lost before the
   * person chooses.
   */
  files: Map<string, FileContent>
  /** The files whose content is neither side's alone, merged from both. */
  merged: string[]
  conflicts: FileConflict[]
}

/**
 * Merges a change made outside Studio with Studio's own, file by file, from the files both
 * started from (`base`).
 *
 * A file only one side changed, added or removed is that side's. A file both changed to the same
 * bytes is either. A JSON file both changed is merged by its content, if both still parse: each
 * object is merged key by key, where the two changed different keys; a list whose items each
 * carry an `id`, or which holds distinct strings, is merged item by item, with what each side
 * added kept in the place it was added; any other value is one side's when only that side changed
 * it, and a conflict when both did. A screen or a block is merged by its elements' lasting ids,
 * so a change to one element and a change to another merge, and an element one side moved keeps
 * the other side's change to it. An element moved to two places, removed by one side and changed
 * by the other, or left with no place is a conflict. Any other file both changed is a conflict,
 * except a file of the history: Studio writes the history, it records Studio's own steps, and
 * Studio's is kept.
 *
 * With `choices`, each place the person answered takes the side they chose, and the file merges
 * around it. A value is the chosen side's. A list both sides reordered takes the chosen side's
 * order, with what each side added kept. An element answered whole (`#n_k3x9q0aa`) is there or
 * gone, and in its place, as the chosen side has it, and so is every element inside it on either
 * side unless that element is answered whole itself. A file that does not merge by its content is
 * the chosen side's under `WHOLE_FILE`. A conflict lists only the places left unanswered.
 *
 * The merge does not check the project. A merged project can still break a rule neither side
 * broke, so the caller reads the result through `fromFiles` before it takes it.
 */
export function reconcile(
  base: StoredFiles,
  ours: StoredFiles,
  theirs: StoredFiles,
  choices: ConflictChoices = {},
): Reconciled {
  const files = new Map<string, FileContent>()
  const merged: string[] = []
  const conflicts: FileConflict[] = []
  const paths = [...new Set([...base.keys(), ...ours.keys(), ...theirs.keys()])].sort(byPath)
  for (const path of paths) {
    const b = base.get(path)
    const o = ours.get(path)
    const t = theirs.get(path)
    const take = (content: FileContent | undefined) => {
      if (content !== undefined) files.set(path, content)
    }
    if (sameFile(o, t)) take(o)
    else if (sameFile(b, o)) take(t)
    else if (sameFile(b, t) || isHistoryPath(path)) take(o)
    else {
      const chosen = choices[path] ?? {}
      const result = mergeFile(path, b, o, t, chosen)
      const whole = result.at.length === 0 ? chosen[WHOLE_FILE] : undefined
      if (result.content !== undefined) {
        files.set(path, result.content)
        merged.push(path)
      } else if (whole !== undefined) {
        take(whole === 'ours' ? o : t)
      } else {
        take(o)
        conflicts.push({
          path,
          base: b ?? null,
          ours: o ?? null,
          theirs: t ?? null,
          at: result.at,
          elements: result.elements,
        })
      }
    }
  }
  return { files, merged, conflicts }
}

/* ---- merging one JSON file ------------------------------------------------- */

/** A place in a screen's tree where a node stands, in a node's shallow form. */
class NodeRef {
  constructor(readonly id: string) {}
}

/** A JSON value whose nodes may be references. */
type Value = Json | NodeRef | Value[] | { [key: string]: Value }
type Rec = { [key: string]: Value }

const isRec = (value: unknown): value is Rec =>
  typeof value === 'object' &&
  value !== null &&
  !Array.isArray(value) &&
  !(value instanceof NodeRef)

/** Whether two values are equal, whatever the order of their keys. */
function same(a: Value | undefined, b: Value | undefined): boolean {
  if (a === b) return true
  if (a === undefined || b === undefined || a === null || b === null) return false
  if (a instanceof NodeRef || b instanceof NodeRef) {
    return a instanceof NodeRef && b instanceof NodeRef && a.id === b.id
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((item, index) => same(item, b[index]))
    )
  }
  if (isRec(a) && isRec(b)) {
    const keys = Object.keys(a)
    return (
      keys.length === Object.keys(b).length &&
      keys.every((key) => Object.hasOwn(b, key) && same(a[key], b[key]))
    )
  }
  return false
}

/** How a value merges when both sides changed it: key by key, or as one value. */
type Policy = 'fields' | 'whole'

/**
 * Where a merge records the places the two sides meet, with the person's answers: by place, and
 * the elements whose being there, and where, follow one side.
 */
interface Meeting {
  at: string[]
  choose: Readonly<Record<string, ConflictSide>>
  follows: Map<string, ConflictSide>
}

const define = (record: Rec, key: string, value: Value) =>
  Object.defineProperty(record, key, {
    value,
    enumerable: true,
    writable: true,
    configurable: true,
  })

/**
 * The key of each item of a list, when every item has one and no two share it: an object's `id`,
 * a reference's node, or a string itself. `null` when the list cannot be merged item by item.
 */
function keysOf(list: Value[]): string[] | null {
  const keys: string[] = []
  for (const item of list) {
    let key: string
    if (typeof item === 'string') key = `"${item}`
    else if (item instanceof NodeRef) key = `#${item.id}`
    else if (isRec(item) && typeof item['id'] === 'string') key = `@${item['id']}`
    else return null
    if (keys.includes(key)) return null
    keys.push(key)
  }
  return keys
}

/** Whether the keys two lists share are in the same order in both. */
function sameOrder(a: string[], b: string[]): boolean {
  const shared = a.filter((key) => b.includes(key))
  const other = b.filter((key) => a.includes(key))
  return shared.every((key, index) => key === other[index])
}

/** A three-way merge of one value. `undefined` stands for a value that is not there. */
function merge3(
  b: Value | undefined,
  o: Value | undefined,
  t: Value | undefined,
  policy: Policy,
  path: string,
  meeting: Meeting,
): Value | undefined {
  if (same(o, t)) return o
  // An element one side holds here and the other does not, where the person chose whose it is.
  const ref = [o, t, b].find((value) => value instanceof NodeRef)
  const follows = ref instanceof NodeRef ? meeting.follows.get(ref.id) : undefined
  if (follows !== undefined && (o === undefined) !== (t === undefined)) {
    return follows === 'ours' ? o : t
  }
  // A value that holds such an element merges inside, so the element's place follows the choice
  // even where only one side changed the value.
  const steered = meeting.follows.size > 0 && [b, o, t].some((value) => holds(value, meeting))
  if (!steered && same(b, o)) return t
  if (!steered && same(b, t)) return o
  if (Array.isArray(b) && Array.isArray(o) && Array.isArray(t)) {
    const list = mergeList(b, o, t, path, meeting)
    if (list !== null) return list
  } else if ((policy === 'fields' || steered) && isRec(b) && isRec(o) && isRec(t)) {
    return mergeFields(b, o, t, path, meeting)
  }
  if (same(b, o)) return t
  if (same(b, t)) return o
  const side = meeting.choose[path]
  if (side !== undefined) return side === 'ours' ? o : t
  meeting.at.push(path)
  return o
}

/** Whether a value holds an element whose place follows the side the person chose. */
function holds(value: Value | undefined, meeting: Meeting): boolean {
  if (value instanceof NodeRef) return meeting.follows.has(value.id)
  if (Array.isArray(value)) return value.some((item) => holds(item, meeting))
  if (isRec(value)) return Object.values(value).some((item) => holds(item, meeting))
  return false
}

/**
 * Two changes to one object, key by key, in Studio's order of keys with the other side's new keys
 * after them. Under an element, its `props` merge key by key too; any other value is one value.
 */
function mergeFields(b: Rec, o: Rec, t: Rec, path: string, meeting: Meeting): Rec {
  const out: Rec = {}
  const keys = [...new Set([...Object.keys(o), ...Object.keys(t), ...Object.keys(b)])]
  for (const key of keys) {
    const value = merge3(
      Object.hasOwn(b, key) ? b[key] : undefined,
      Object.hasOwn(o, key) ? o[key] : undefined,
      Object.hasOwn(t, key) ? t[key] : undefined,
      key === 'props' ? 'fields' : 'whole',
      `${path}.${key}`,
      meeting,
    )
    if (value !== undefined) define(out, key, value)
  }
  return out
}

/**
 * Two changes to one list whose items each have a key, item by item: an item either side removed
 * is gone, an item either side added is kept after the item it followed on that side, and an item
 * both kept merges as an object. When only one side reordered the items both kept, its order wins;
 * when both reordered them, differently, the list is a conflict. `null` when the lists' items have
 * no keys.
 */
function mergeList(b: Value[], o: Value[], t: Value[], path: string, meeting: Meeting) {
  const bKeys = keysOf(b)
  const oKeys = keysOf(o)
  const tKeys = keysOf(t)
  if (bKeys === null || oKeys === null || tKeys === null) return null
  const item = (list: Value[], keys: string[], key: string) => {
    const index = keys.indexOf(key)
    return index === -1 ? undefined : list[index]
  }
  // Each item, merged.
  const result = new Map<string, Value>()
  for (const key of new Set([...oKeys, ...tKeys, ...bKeys])) {
    const value = merge3(
      item(b, bKeys, key),
      item(o, oKeys, key),
      item(t, tKeys, key),
      'fields',
      `${path}[${key.slice(1)}]`,
      meeting,
    )
    if (value !== undefined) result.set(key, value)
  }
  // The order: the side that reordered what both kept, or the side the person chose where both
  // did, with the other side's additions placed.
  const oursMoved = !sameOrder(bKeys, oKeys)
  const theirsMoved = !sameOrder(bKeys, tKeys)
  const bothMoved = oursMoved && theirsMoved && !sameOrder(oKeys, tKeys)
  const side = bothMoved ? meeting.choose[path] : undefined
  if (bothMoved && side === undefined) {
    meeting.at.push(path)
    return o
  }
  const theirsLead = side === undefined ? theirsMoved && !oursMoved : side === 'theirs'
  const [spine, other] = theirsLead ? [tKeys, oKeys] : [oKeys, tKeys]
  const order = spine.filter((key) => result.has(key))
  other.forEach((key, index) => {
    if (!result.has(key) || order.includes(key)) return
    const before = other
      .slice(0, index)
      .reverse()
      .find((earlier) => order.includes(earlier))
    // After the item it followed, and after what the spine's side added there too, so where both
    // added at one place, Studio's come first.
    let at = before === undefined ? 0 : order.indexOf(before) + 1
    while (at < order.length && !other.includes(order[at] as string)) at += 1
    order.splice(at, 0, key)
  })
  return order.map((key) => result.get(key) as Value)
}

/* ---- merging a screen or a block by its elements -------------------------- */

/** A tree split into its nodes, each with its own nodes replaced by references. */
interface Split {
  /** The document with its root replaced by a reference. */
  top: Rec
  nodes: Map<string, Rec>
}

/** A screen or a block split by lasting id, or `null` when a node has no id or shares one. */
function split(document: Rec): Split | null {
  const nodes = new Map<string, Rec>()
  let lawful = true
  const shallow = (value: Value): Value => {
    if (Array.isArray(value)) return value.map(shallow)
    if (!isRec(value)) return value
    if (isNode(value)) {
      const id = value['id']
      if (typeof id !== 'string' || nodes.has(id)) {
        lawful = false
        return value
      }
      nodes.set(id, {})
      const own: Rec = {}
      for (const [key, inner] of Object.entries(value)) define(own, key, shallow(inner))
      nodes.set(id, own)
      return new NodeRef(id)
    }
    const out: Rec = {}
    for (const [key, inner] of Object.entries(value)) define(out, key, shallow(inner))
    return out
  }
  if (!isNode(document['root'])) return null
  const top: Rec = {}
  for (const [key, value] of Object.entries(document)) {
    define(top, key, key === 'root' ? shallow(value) : value)
  }
  return lawful ? { top, nodes } : null
}

/**
 * The tree put back together from merged nodes. A node with no place, a reference to a node that
 * is gone, and a node in two places are where the two sides meet.
 */
function join(top: Rec, nodes: Map<string, Rec>, meeting: Meeting, elements: Set<string>): Rec {
  const placed = new Set<string>()
  const deep = (value: Value): Value => {
    if (value instanceof NodeRef) {
      const node = nodes.get(value.id)
      if (node === undefined || placed.has(value.id)) {
        meeting.at.push(`#${value.id}`)
        elements.add(value.id)
        return null
      }
      placed.add(value.id)
      return deep(node)
    }
    if (Array.isArray(value)) return value.map(deep)
    if (!isRec(value)) return value
    const out: Rec = {}
    for (const [key, inner] of Object.entries(value)) define(out, key, deep(inner))
    return out
  }
  const whole = deep(top) as Rec
  for (const id of nodes.keys()) {
    if (!placed.has(id)) {
      meeting.at.push(`#${id}`)
      elements.add(id)
    }
  }
  return whole
}

const TREE_FILE = /^(screens|blocks)\/[^/]+\.json$/

const parse = (content: FileContent | undefined): Value | undefined => {
  if (content === undefined) return undefined
  const text = textOf(content)
  if (text === null) return undefined
  try {
    return JSON.parse(text) as Value
  } catch {
    return undefined
  }
}

/** The elements a node holds directly: the references among its values, at any depth. */
function heldBy(node: Rec | undefined): string[] {
  const ids: string[] = []
  const walk = (value: Value) => {
    if (value instanceof NodeRef) ids.push(value.id)
    else if (Array.isArray(value)) value.forEach(walk)
    else if (isRec(value)) Object.values(value).forEach(walk)
  }
  if (node !== undefined) walk(node)
  return ids
}

/**
 * The elements whose being there, and where, follow one side: each element answered whole
 * (`#id`), and every element inside it on either side that is not answered whole itself.
 */
function followers(choose: Readonly<Record<string, ConflictSide>>, ours: Split, theirs: Split) {
  const follows = new Map<string, ConflictSide>()
  const whole = Object.entries(choose).flatMap(([at, side]) =>
    /^#[^.[\]]+$/.test(at) ? [[at.slice(1), side] as const] : [],
  )
  const answered = new Set(whole.map(([id]) => id))
  for (const [id, side] of whole) {
    follows.set(id, side)
    const inside = [id]
    for (let next = inside.pop(); next !== undefined; next = inside.pop()) {
      for (const held of [...heldBy(ours.nodes.get(next)), ...heldBy(theirs.nodes.get(next))]) {
        if (answered.has(held) || follows.has(held)) continue
        follows.set(held, side)
        inside.push(held)
      }
    }
  }
  return follows
}

/** One JSON file both sides changed, merged, or where the two meet. */
function mergeFile(
  path: string,
  b: FileContent | undefined,
  o: FileContent | undefined,
  t: FileContent | undefined,
  choose: Readonly<Record<string, ConflictSide>>,
): { content?: string; at: string[]; elements: string[] } {
  const none = { at: [], elements: [] }
  if (!path.endsWith('.json') || b === undefined || o === undefined || t === undefined) return none
  const base = parse(b)
  const ours = parse(o)
  const theirs = parse(t)
  if (!isRec(base) || !isRec(ours) || !isRec(theirs)) return none
  const meeting: Meeting = { at: [], choose, follows: new Map() }
  const elements = new Set<string>()
  let value: Rec
  const trees = TREE_FILE.test(path) ? [split(base), split(ours), split(theirs)] : null
  if (trees !== null && trees.every((tree) => tree !== null)) {
    const [bt, ot, tt] = trees as [Split, Split, Split]
    meeting.follows = followers(choose, ot, tt)
    const top = mergeFields(bt.top, ot.top, tt.top, '$', meeting)
    const nodes = new Map<string, Rec>()
    for (const id of new Set([...ot.nodes.keys(), ...tt.nodes.keys(), ...bt.nodes.keys()])) {
      const mine = ot.nodes.get(id)
      const other = tt.nodes.get(id)
      const side = meeting.follows.get(id)
      // An element only one side holds, where the person chose whose it is, is that side's.
      if (side !== undefined && (mine === undefined) !== (other === undefined)) {
        const node = side === 'ours' ? mine : other
        if (node !== undefined) nodes.set(id, node)
        continue
      }
      const before = meeting.at.length
      const node = merge3(bt.nodes.get(id), mine, other, 'fields', `#${id}`, meeting)
      if (meeting.at.length > before) elements.add(id)
      if (isRec(node)) nodes.set(id, node)
    }
    value = join(top, nodes, meeting, elements)
  } else {
    value = mergeFields(base, ours, theirs, '$', meeting)
  }
  if (meeting.at.length > 0) return { at: meeting.at, elements: [...elements].sort(byPath) }
  return { content: `${JSON.stringify(value, null, 2)}\n`, ...none }
}

/* ---- reading a place a conflict names ------------------------------------- */

/** A step of a place: `.key` for a key, `[key]` for an item of a list. */
const STEP = /\.([^.[\]]+)|\[([^\]]*)\]/g

/** The node of a document whose lasting id is `id`, wherever it is. */
function nodeIn(document: unknown, id: string): unknown {
  if (Array.isArray(document)) {
    for (const inner of document) {
      const found = nodeIn(inner, id)
      if (found !== undefined) return found
    }
    return undefined
  }
  if (!isRec(document)) return undefined
  if (isNode(document) && document['id'] === id) return document
  return nodeIn(Object.values(document), id)
}

/**
 * The value a place of a conflict (`FileConflict.at`) names in one side's file, for a person to
 * read what each side holds there. A place starts at the top of the file (`$`) or at an element of
 * a screen or a block found by its lasting id (`#n_k3x9q0aa`). `.key` steps into a key, and
 * `[key]` into the item of a list whose `id` is the key, or the string that is the key.
 * `undefined` when the file is not there, is not JSON or holds nothing at the place.
 */
export function valueAt(content: FileContent | null | undefined, at: string): unknown {
  if (content === null || content === undefined) return undefined
  const head = /^(\$|#[^.[\]]+)/.exec(at)?.[0]
  if (head === undefined) return undefined
  const rest = at.slice(head.length)
  const steps = [...rest.matchAll(STEP)]
  if (steps.map((step) => step[0]).join('') !== rest) return undefined
  const document: unknown = parse(content)
  let value = head === '$' ? document : nodeIn(document, head.slice(1))
  for (const [, key, item] of steps) {
    if (key !== undefined)
      value = isRec(value) && Object.hasOwn(value, key) ? value[key] : undefined
    else if (Array.isArray(value)) {
      value = (value as unknown[]).find(
        (inner) => (isRec(inner) && inner['id'] === item) || inner === item,
      )
    } else value = undefined
    if (value === undefined) return undefined
  }
  return value
}

/* -------------------------------------------------------------------------- */
/* A project and its history, as a store holds them                           */
/* -------------------------------------------------------------------------- */

/** The history's `.gitignore`, which keeps the history out of git unless a person adds it. */
const HISTORY_IGNORE = `${HISTORY_FOLDER}/.gitignore`

/**
 * A project's files with its history's, as a store holds them: the folder's files (`toFiles`)
 * and, with a log, the files of `history/` (`toLog`), its `.gitignore` among them.
 */
export function toStore(
  project: Project,
  log?: Log,
  options: Pick<LogOptions, 'chunk'> = {},
): Map<string, FileContent> {
  const files = new Map<string, FileContent>(toFiles(project))
  if (log !== undefined) for (const [path, text] of toLog(log, options)) files.set(path, text)
  return files
}

/** A project read from a store, with its log. */
export interface Stored extends Checked {
  /** The project's log: the one its history holds, brought up to the project, or a new one. */
  log: Log
  /**
   * Why the history was not kept, when it was not: files that do not read as a log, or a log
   * that does not lead to the project. The project opens all the same, with a new log.
   */
  historyFaults: OperationFault[]
}

/** The label of the step a log gains for changes made to the files outside Studio. */
export const OUTSIDE_CHANGES = 'Changes made outside Studio'

/**
 * Reads a project and its history from the files a store holds. The project is read and checked
 * by `fromFiles`, which upgrades an older format; a fault there is the result. The history is read
 * by `fromLog` and brought up to the project (`catchUp`), since a person or an agent may have
 * changed the files while Studio was closed. A history that does not read, or does not lead to
 * the project, is set aside with its faults, and the project starts a new log: a broken history
 * never keeps a project from opening.
 */
export function fromStore(
  files: StoredFiles,
  registry: ProjectRegistry,
  options: ReadOptions = {},
): Stored | { faults: Fault[] } {
  const documents = new Map<string, FileContent>()
  const history = new Map<string, FileContent>()
  for (const [path, content] of files)
    (isHistoryPath(path) ? history : documents).set(path, content)
  const read = fromFiles(documents, registry, options)
  if ('faults' in read) return read
  const fresh = (historyFaults: OperationFault[]): Stored => ({
    ...read,
    log: startLog(read.project),
    historyFaults,
  })
  if (![...history.keys()].some((path) => path !== HISTORY_IGNORE)) return fresh([])
  const texts = new Map<string, string>()
  for (const [path, content] of history) {
    const text = textOf(content)
    if (text === null)
      return fresh([{ file: path, path: '$', message: 'the file is not UTF-8 text' }])
    texts.set(path, text)
  }
  const logged = fromLog(texts)
  if (!logged.ok) return fresh(logged.faults)
  const caught = catchUp(logged.log, read.project, { registry })
  return caught.ok ? { ...read, log: caught.log, historyFaults: [] } : fresh(caught.faults)
}

export type CatchUpResult =
  { ok: true; log: Log; entry?: HistoryEntry } | { ok: false; faults: OperationFault[] }

/**
 * The log brought up to a project. When the project after the log's latest step is the project,
 * the log is as it was. Otherwise the log gains one step, `label`, that turns that project into
 * this one, built by `restore` and checked by applying it, so every later step continues from the
 * project as it is now: one a person or an agent changed outside Studio, while it was closed or
 * while it was open.
 */
export function catchUp(
  log: Log,
  project: Project,
  ctx: OpContext,
  label = OUTSIDE_CHANGES,
): CatchUpResult {
  const latest = projectAt(log, head(log), ctx)
  if (!latest.ok) return latest
  if (sameContent(latest.project, project)) return { ok: true, log }
  const built = restore(latest.project, project, ctx)
  if (!built.ok) return built
  const applied = applyAll(latest.project, built.ops, ctx)
  if (!applied.ok) return { ok: false, faults: applied.faults }
  const entry = historyEntry(built.ops, applied.inverse, { label })
  return { ok: true, log: record(log, entry, project), entry }
}
